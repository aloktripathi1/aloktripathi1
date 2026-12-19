import { LANGUAGE_COLORS } from './theme.mjs';

const DAY = 86_400_000;
const HISTORY_DAYS = 365;

/** Featured repositories first, in the configured order, then the most starred to fill the list. */
export function selectFeatured(repos, { featured = [], topRepositories = 5 } = {}) {
  const wanted = featured.map(name => name.toLowerCase());
  const chosen = [];
  for (const name of wanted) {
    const repo = repos.find(r => r.name.toLowerCase() === name);
    if (repo && !chosen.includes(repo)) chosen.push(repo);
  }
  for (const repo of repos) {
    if (chosen.length >= topRepositories) break;
    if (!chosen.includes(repo)) chosen.push(repo);
  }
  return chosen.slice(0, topRepositories);
}

/** Share of repositories per primary language, largest first. Repositories without a language are skipped. */
export function languageShares(repos) {
  const counts = new Map();
  for (const repo of repos) {
    if (repo.language) counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
    .map(([name, count]) => ({
      name,
      repos: count,
      percentage: Math.round(count / total * 1000) / 10,
      color: LANGUAGE_COLORS[name] ?? '#8b95a5',
    }));
}

/** Combine collected data into the snapshot that gets saved and rendered. */
export function buildSnapshot({ profile, repos, activity, contributions }, config, now) {
  const featured = selectFeatured(repos, config);
  return {
    schemaVersion: 1,
    generatedAt: now.toISOString(),
    profile: {
      login: profile.login,
      name: profile.name ?? null,
      followers: Number.isInteger(profile.followers) ? profile.followers : null,
    },
    repoCount: repos.length,
    metrics: {
      ownedStars: repos.reduce((sum, r) => sum + r.stars, 0),
      ownedForks: repos.reduce((sum, r) => sum + r.forks, 0),
      commits: activity.commits ?? null,
      pullRequests: activity.pullRequests ?? null,
      issues: activity.issues ?? null,
      reviews: activity.reviews ?? null,
      windowDays: config.activityWindowDays,
    },
    projects: featured.map(r => ({
      id: r.id,
      name: r.name,
      url: r.url,
      description: r.description ?? '',
      language: r.language ?? null,
      color: LANGUAGE_COLORS[r.language] ?? '#8b95a5',
      stars: r.stars,
      forks: r.forks,
    })),
    languages: languageShares(repos),
    contributions,
  };
}

/** One row per UTC day, newest last, at most a year of them. */
export function updateHistory(history, snapshot) {
  const day = snapshot.generatedAt.slice(0, 10);
  const row = {
    date: day,
    stars: snapshot.metrics.ownedStars,
    forks: snapshot.metrics.ownedForks,
    followers: snapshot.profile.followers,
  };
  return [...history.filter(r => r.date !== day), row]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-HISTORY_DAYS);
}

/**
 * Star growth over the last 30 days. Uses the oldest recorded day inside that window, so the
 * number is honest about how many days it covers while the history is still short.
 */
export function starTrend(history, end, total) {
  const start = new Date(Date.parse(end) - 30 * DAY).toISOString().slice(0, 10);
  const earlier = history.filter(r => r.date >= start && r.date < end && Number.isInteger(r.stars));
  if (!earlier.length) return null;
  const base = earlier[0];
  const days = Math.round((Date.parse(end) - Date.parse(base.date)) / DAY);
  const change = total - base.stars;
  return {
    days,
    change,
    percent: base.stars > 0 ? (change * 100 / base.stars).toFixed(1) : null,
    rows: [...earlier.map(r => ({ date: r.date, stars: r.stars })), { date: end, stars: total }],
  };
}

export function groupContributions(items = []) {
  const groups = new Map();
  for (const item of items) {
    const group = groups.get(item.label) ?? { label: item.label, repo: item.repo, count: 0, items: [] };
    group.count++;
    group.items.push(item);
    groups.set(item.label, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'en'));
}

/** Everything the renderers need, in one object. */
export function dashboard(snapshot, history, config, logos = {}) {
  const end = snapshot.generatedAt.slice(0, 10);
  return {
    ...snapshot,
    end,
    config: {
      name: config.name,
      tagline: config.tagline,
      links: config.links,
    },
    trend: starTrend(history, end, snapshot.metrics.ownedStars),
    groups: groupContributions(snapshot.contributions),
    logos,
  };
}
