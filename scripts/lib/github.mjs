import { execFileSync } from 'node:child_process';

import { buildSnapshot } from './model.mjs';

const API = 'https://api.github.com';
const REPOSITORY_LIMIT = 100;
const MAX_SPLIT_DEPTH = 4;

const ACTIVITY_FIELDS = {
  commits: 'commitContributionsByRepository',
  pullRequests: 'pullRequestContributionsByRepository',
  issues: 'issueContributionsByRepository',
  reviews: 'pullRequestReviewContributionsByRepository',
};

const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isoTime = seconds => new Date(seconds * 1000).toISOString();

export function resolveToken(env = process.env) {
  const token = env.GH_TOKEN || env.GITHUB_TOKEN;
  if (token) return token;
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    throw new Error('Set GITHUB_TOKEN or GH_TOKEN, or sign in with the GitHub CLI, before refreshing the profile.');
  }
}

/** Minimal GitHub client. Pass `graphql` as the path with a body to run a GraphQL query. */
export async function githubApi(path, token, body = null, fetchImpl = fetch) {
  const response = await fetchImpl(path === 'graphql' ? `${API}/graphql` : `${API}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'aloktripathi1-profile',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60_000),
  });
  // The message never includes the token or the response body.
  if (!response.ok) throw new Error(`GitHub request failed for ${path.split('?')[0]} (HTTP ${response.status}).`);
  return response.json();
}

// ---------------------------------------------------------------- repositories

export async function fetchRepositories(username, token, api, exclude = []) {
  const owner = username.toLowerCase();
  const skip = new Set(exclude.map(name => name.toLowerCase()));
  const base = `/users/${encodeURIComponent(username)}/repos?type=owner&sort=created&direction=asc&per_page=100`;
  const repos = new Map();
  for (let page = 1; ; page++) {
    const batch = await api(`${base}&page=${page}`, token);
    if (!Array.isArray(batch)) throw new Error('Expected a list of GitHub repositories.');
    for (const repo of batch) {
      if (repo.private !== false || repo.fork !== false || repo.archived !== false) continue;
      if (repo.owner?.login?.toLowerCase() !== owner || skip.has(String(repo.name).toLowerCase())) continue;
      if (!repo.name || ![repo.id, repo.stargazers_count, repo.forks_count].every(isCount)) {
        throw new Error('Incomplete public repository metadata.');
      }
      repos.set(repo.id, {
        id: repo.id,
        name: repo.name,
        url: repo.html_url,
        description: repo.description ?? '',
        language: repo.language ?? null,
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        pushedAt: repo.pushed_at ?? repo.updated_at,
      });
    }
    if (batch.length < 100) break;
  }
  return [...repos.values()].sort((a, b) =>
    b.stars - a.stars || Date.parse(b.pushedAt) - Date.parse(a.pushedAt) || a.name.localeCompare(b.name, 'en'));
}

// ---------------------------------------------------------------- activity

function contributionsQuery(fields) {
  const selections = fields.map(field => `
    ${ACTIVITY_FIELDS[field]}(maxRepositories: ${REPOSITORY_LIMIT}) {
      repository { visibility }
      contributions(first: 1) { totalCount }
    }`).join('\n');
  return `query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) { contributionsCollection(from: $from, to: $to) { ${selections} } }
  }`;
}

export function sumPublicContributions(rows) {
  if (!Array.isArray(rows)) throw new Error('Missing contribution data.');
  return rows
    .filter(({ repository }) => repository?.visibility === 'PUBLIC')
    .reduce((total, { contributions }) => {
      if (!isCount(contributions?.totalCount)) throw new Error('Invalid public contribution count.');
      return total + contributions.totalCount;
    }, 0);
}

/**
 * Public activity only. GitHub lists at most 100 repositories per type; when a type hits
 * that cap the window is split in two and the halves are added together.
 */
export async function fetchActivity(login, token, api, start, end, fields = Object.keys(ACTIVITY_FIELDS), depth = 0) {
  const result = await api('graphql', token, {
    query: contributionsQuery(fields),
    variables: { login, from: isoTime(start), to: isoTime(end) },
  });
  const collection = result.data?.user?.contributionsCollection;
  if (result.errors?.length || !collection) throw new Error('GitHub did not return complete contribution data.');

  const totals = {};
  const capped = [];
  for (const field of fields) {
    const rows = collection[ACTIVITY_FIELDS[field]];
    if (Array.isArray(rows) && rows.length >= REPOSITORY_LIMIT) capped.push(field);
    else totals[field] = sumPublicContributions(rows);
  }
  if (!capped.length) return totals;
  if (depth >= MAX_SPLIT_DEPTH || start === end) {
    throw new Error(`Contribution data still at the repository limit for ${capped.join(', ')}.`);
  }
  const middle = Math.floor((start + end) / 2);
  const first = await fetchActivity(login, token, api, start, middle, capped, depth + 1);
  const second = await fetchActivity(login, token, api, middle + 1, end, capped, depth + 1);
  for (const field of capped) totals[field] = first[field] + second[field];
  return totals;
}

// ---------------------------------------------------------------- contributions

/** Keep a configured pull request only if it is merged, public, and really yours. */
export async function verifyContribution(item, username, token, api) {
  const { label, repo, pr } = item;
  if (!label?.trim() || !Number.isSafeInteger(pr) || pr < 1 || !/^[a-z0-9-]+\/(?!\.{1,2}$)[a-z0-9._-]+$/i.test(repo)) return null;

  const pull = await api(`/repos/${repo}/pulls/${pr}`, token);
  const base = pull.base?.repo;
  if (!base || base.private !== false || base.full_name?.toLowerCase() !== repo.toLowerCase()) return null;
  if (base.owner?.login?.toLowerCase() === username.toLowerCase()) return null; // your own repo is not a contribution
  // `credited` entries are fixes merged through a maintainer's pull request, so the author check is skipped.
  if (pull.number !== pr || (!item.credited && pull.user?.login?.toLowerCase() !== username.toLowerCase())) return null;
  if (pull.merged !== true || !Number.isFinite(Date.parse(pull.merged_at))) return null;
  const url = `https://github.com/${base.full_name}/pull/${pr}`;
  if (pull.html_url !== url) return null;
  return { label, repo: base.full_name, pr, url, note: item.note ?? null, title: pull.title, mergedAt: pull.merged_at };
}

/**
 * A definite "no" drops the entry. A network or API error keeps whatever the last good
 * snapshot said, so one bad run does not make the section flicker.
 */
export async function fetchContributions(config, token, api, previous = []) {
  const kept = [];
  const items = config.contributionHighlights ?? [];
  for (let i = 0; i < items.length; i += 3) {
    const batch = items.slice(i, i + 3);
    const results = await Promise.allSettled(batch.map(item => verifyContribution(item, config.username, token, api)));
    results.forEach((result, n) => {
      const item = batch[n];
      if (result.status === 'fulfilled') {
        if (result.value) kept.push(result.value);
        return;
      }
      const old = previous.find(p => p.repo.toLowerCase() === item.repo.toLowerCase() && p.pr === item.pr);
      if (old) kept.push({ ...old, note: item.note ?? old.note });
    });
  }
  return kept;
}

// ---------------------------------------------------------------- entry point

export async function fetchPublicProfile(config, token, now = new Date(), api = githubApi, previous = null) {
  const { username, activityWindowDays } = config;
  const end = Math.floor(now.getTime() / 1000);
  const start = end - activityWindowDays * 86_400;
  const [profile, repos, activity, contributions] = await Promise.all([
    api(`/users/${encodeURIComponent(username)}`, token),
    fetchRepositories(username, token, api, config.exclude ?? [username]),
    fetchActivity(username, token, api, start, end),
    fetchContributions(config, token, api, previous?.contributions ?? []),
  ]);
  return buildSnapshot({ profile, repos, activity, contributions }, config, now);
}
