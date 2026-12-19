import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { fetchActivity, fetchContributions, fetchRepositories, sumPublicContributions, verifyContribution } from '../scripts/lib/github.mjs';
import { dashboard, groupContributions, languageShares, selectFeatured, starTrend, updateHistory } from '../scripts/lib/model.mjs';
import { renderProfileSvg } from '../scripts/lib/profile-svg.mjs';
import { renderReadme } from '../scripts/lib/readme.mjs';
import { fit, wrap } from '../scripts/lib/svg.mjs';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const snapshot = await read('../data/profile.json');
const history = await read('../data/history.json');
const config = await read('../config/profile.json');

test('svg: every variant renders sane markup', () => {
  const data = dashboard(snapshot, history, config);
  for (const theme of ['light', 'dark']) {
    for (const compact of [false, true]) {
      const svg = renderProfileSvg(data, { compact, theme });
      assert.match(svg, /^<svg xmlns=/);
      assert.ok(svg.trimEnd().endsWith('</svg>'));
      assert.doesNotMatch(svg, /NaN|undefined|null/);
      assert.doesNotMatch(svg, /\u2014/, 'no em-dashes');
      assert.ok(svg.includes('Tripathi'));
      assert.ok(!svg.includes('IIT Madras'));
    }
  }
});

test('svg: renders with no trend, no followers and no contributions', () => {
  const bare = dashboard({ ...snapshot, contributions: [], profile: { ...snapshot.profile, followers: null } }, [], config);
  const svg = renderProfileSvg(bare, { compact: true });
  assert.ok(svg.includes('Tracking since'));
  assert.ok(!svg.includes('Open-source contributions'));
});

test('svg: escapes text from repository descriptions', () => {
  const data = dashboard(snapshot, history, config);
  data.projects[0] = { ...data.projects[0], description: '<script>alert(1)</script> & more' };
  const svg = renderProfileSvg(data);
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('&lt;script&gt;'));
});

test('text helpers truncate and wrap', () => {
  assert.equal(fit('short', 500, 16), 'short');
  assert.ok(fit('a'.repeat(100), 100, 16).endsWith('…'));
  const rows = wrap('one two three four five six seven eight nine ten', 100, 16, 2);
  assert.equal(rows.length, 2);
  assert.ok(rows[1].endsWith('…'));
});

test('readme: replaces only the marked block and rejects missing markers', () => {
  const data = dashboard(snapshot, history, config);
  const out = renderReadme('top\n<!-- dashboard:start -->\nold\n<!-- dashboard:end -->\nbottom', data);
  assert.ok(out.startsWith('top\n<!-- dashboard:start -->'));
  assert.ok(out.endsWith('<!-- dashboard:end -->\nbottom'));
  assert.ok(!out.includes('old'));
  assert.ok(out.includes('<summary>Project links and statistics</summary>'));
  assert.equal(renderReadme('no markers', data), 'no markers');
  assert.throws(() => renderReadme('<!-- dashboard:start -->', data), /markers/);
});

test('model: featured order, language shares, history and trend', () => {
  const repos = [
    { name: 'a', stars: 9, language: 'Python' }, { name: 'b', stars: 5, language: 'Python' },
    { name: 'c', stars: 1, language: 'Rust' }, { name: 'd', stars: 0, language: null },
  ];
  assert.deepEqual(selectFeatured(repos, { featured: ['C'], topRepositories: 2 }).map(r => r.name), ['c', 'a']);
  const shares = languageShares(repos);
  assert.equal(shares[0].name, 'Python');
  assert.equal(shares[0].percentage, 66.7);

  const snap = day => ({ generatedAt: `${day}T10:00:00Z`, metrics: { ownedStars: 10, ownedForks: 0 }, profile: { followers: 1 } });
  let rows = updateHistory([], snap('2026-01-01'));
  rows = updateHistory(rows, snap('2026-01-01'));
  assert.equal(rows.length, 1, 'same day is replaced');

  const past = [{ date: '2026-12-01', stars: 20 }, { date: '2026-12-10', stars: 30 }];
  const trend = starTrend(past, '2026-12-19', 50);
  assert.equal(trend.days, 18);
  assert.equal(trend.change, 30);
  assert.equal(trend.percent, '150.0');
  assert.equal(starTrend([{ date: '2026-10-01', stars: 5 }], '2026-12-19', 50), null, 'too old for a 30 day window');
  assert.equal(starTrend([], '2026-12-19', 50), null);
});

test('model: contributions are grouped by label', () => {
  const groups = groupContributions([{ label: 'A', repo: 'x/a', pr: 1 }, { label: 'B', repo: 'x/b', pr: 2 }, { label: 'A', repo: 'x/a', pr: 3 }]);
  assert.equal(groups[0].label, 'A');
  assert.equal(groups[0].count, 2);
});

test('github: only public rows are counted', () => {
  const rows = [
    { repository: { visibility: 'PUBLIC' }, contributions: { totalCount: 3 } },
    { repository: { visibility: 'PRIVATE' }, contributions: { totalCount: 99 } },
  ];
  assert.equal(sumPublicContributions(rows), 3);
  assert.throws(() => sumPublicContributions([{ repository: { visibility: 'PUBLIC' }, contributions: {} }]));
});

test('github: capped activity types are split and summed', async () => {
  const calls = [];
  const api = async (_path, _token, body) => {
    calls.push(body.variables);
    const { from, to } = body.variables;
    const capped = Date.parse(to) - Date.parse(from) > 900_000; // only the full window hits the cap
    const rows = capped
      ? Array.from({ length: 100 }, () => ({ repository: { visibility: 'PUBLIC' }, contributions: { totalCount: 1 } }))
      : [{ repository: { visibility: 'PUBLIC' }, contributions: { totalCount: 7 } }];
    return { data: { user: { contributionsCollection: Object.fromEntries(
      ['commitContributionsByRepository', 'pullRequestContributionsByRepository', 'issueContributionsByRepository', 'pullRequestReviewContributionsByRepository']
        .map(key => [key, key.startsWith('commit') ? rows : []])) } } };
  };
  const end = Date.parse('2026-12-19T00:00:00Z') / 1000;
  const totals = await fetchActivity('me', 't', api, end - 1000, end, undefined, 0);
  assert.equal(totals.commits, 14);
  assert.equal(totals.issues, 0);
  assert.equal(calls.length, 3);
});

const pull = (over = {}) => ({
  number: 5, merged: true, merged_at: '2026-01-01T00:00:00Z', title: 't',
  html_url: 'https://github.com/org/proj/pull/5', user: { login: 'Me' },
  base: { repo: { private: false, full_name: 'org/proj', owner: { login: 'org' } } }, ...over,
});

test('github: contribution verification', async () => {
  const item = { label: 'Proj', repo: 'org/proj', pr: 5, note: 'n' };
  const ok = await verifyContribution(item, 'me', 't', async () => pull());
  assert.equal(ok.url, 'https://github.com/org/proj/pull/5');
  assert.equal(await verifyContribution(item, 'me', 't', async () => pull({ merged: false })), null, 'unmerged');
  assert.equal(await verifyContribution(item, 'me', 't', async () => pull({ user: { login: 'other' } })), null, 'not yours');
  const credited = await verifyContribution({ ...item, credited: true }, 'me', 't', async () => pull({ user: { login: 'other' } }));
  assert.ok(credited, 'credited entries skip the author check');
  assert.equal(await verifyContribution({ ...item, credited: true }, 'me', 't', async () => pull({ user: { login: 'other' }, merged: false })), null, 'credited still needs a merge');
  const own = pull({ base: { repo: { private: false, full_name: 'org/proj', owner: { login: 'me' } } } });
  assert.equal(await verifyContribution(item, 'me', 't', async () => own), null, 'own repository');
  assert.equal(await verifyContribution({ ...item, repo: '../x' }, 'me', 't', async () => pull()), null, 'bad repo name');
});

test('github: an API error keeps the previous entry, a definite no drops it', async () => {
  const cfg = { username: 'me', contributionHighlights: [{ label: 'Proj', repo: 'org/proj', pr: 5 }] };
  const old = [{ label: 'Proj', repo: 'org/proj', pr: 5, url: 'u', note: null }];
  const failing = async () => { throw new Error('boom'); };
  assert.equal((await fetchContributions(cfg, 't', failing, old)).length, 1);
  assert.equal((await fetchContributions(cfg, 't', failing, [])).length, 0);
  assert.equal((await fetchContributions(cfg, 't', async () => pull({ merged: false }), old)).length, 0);
});

test('github: repositories skip forks, archived, private and excluded names', async () => {
  const repo = (id, name, over = {}) => ({
    id, name, private: false, fork: false, archived: false, owner: { login: 'Me' },
    html_url: `https://github.com/me/${name}`, stargazers_count: id, forks_count: 0, language: 'Python', pushed_at: '2026-01-01T00:00:00Z', ...over,
  });
  const api = async () => [repo(1, 'keep'), repo(2, 'fork', { fork: true }), repo(3, 'old', { archived: true }), repo(4, 'secret', { private: true }), repo(5, 'me'), repo(6, 'theirs', { owner: { login: 'x' } })];
  const repos = await fetchRepositories('me', 't', api, ['me']);
  assert.deepEqual(repos.map(r => r.name), ['keep']);
});
