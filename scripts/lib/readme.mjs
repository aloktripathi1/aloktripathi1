import { date, number, plural, signed } from './svg.mjs';

const START = '<!-- dashboard:start -->';
const END = '<!-- dashboard:end -->';

function contributionLines(groups) {
  if (!groups.length) return [];
  const lines = ['**Open-source contributions**', ''];
  for (const group of groups) {
    const [owner, name] = group.repo.split('/');
    lines.push(`- **[${group.label}](https://github.com/${owner}/${name}):**`);
    for (const item of group.items) {
      lines.push(`  - [#${item.pr}](${item.url}) ${item.note ?? item.title ?? ''}`.trimEnd());
    }
  }
  lines.push('');
  return lines;
}

export function renderReadme(markdown, data) {
  const before = markdown.indexOf(START);
  const after = markdown.indexOf(END);
  if (before < 0 && after < 0) return markdown; // no markers: the README has no text block
  if (before < 0 || after < before || before !== markdown.lastIndexOf(START) || after !== markdown.lastIndexOf(END)) {
    throw new Error('Missing or duplicate README dashboard markers');
  }
  const { metrics, profile, projects, groups, trend } = data;
  const lines = [
    '<details>',
    '<summary>Project links and statistics</summary>',
    '',
    `**Snapshot from ${date(data.end)}**`,
    '',
    `I have **${number(metrics.ownedStars)} stars** and ${number(metrics.ownedForks)} forks across ${number(data.repoCount)} public ${plural(data.repoCount, 'repository', 'repositories')}. These totals exclude archived repositories, forks of other projects and this profile repository.`,
    '',
  ];
  if (trend) {
    lines.push(`Over the last ${trend.days} ${plural(trend.days, 'day', 'days')} the star total changed by ${signed(trend.change)}.`, '');
  }
  lines.push('**Featured projects**', '');
  for (const repo of projects) {
    const bits = [repo.language, `${number(repo.stars)} ${plural(repo.stars, 'star', 'stars')}`].filter(Boolean).join(' · ');
    lines.push(`- [${repo.name}](${repo.url}) · ${bits}${repo.description ? `. ${repo.description.replace(/\s+/g, ' ').replace(/\.$/, '')}.` : ''}`);
  }
  lines.push('');
  lines.push(...contributionLines(groups));
  const activity = [
    ['commits', metrics.commits],
    ['pull requests', metrics.pullRequests],
    ['issues', metrics.issues],
    ['reviews', metrics.reviews],
  ].filter(([, value]) => Number.isInteger(value)).map(([label, value]) => `${number(value)} ${label}`);
  if (activity.length) {
    lines.push(`My public activity over ${metrics.windowDays} days included ${new Intl.ListFormat('en-GB').format(activity)}.`, '');
  }
  if (Number.isInteger(profile.followers)) lines.push(`I have ${number(profile.followers)} followers on GitHub.`, '');
  lines.push('[How the statistics are calculated](./STATS.md)', '', '</details>');
  return markdown.slice(0, before + START.length) + '\n\n' + lines.join('\n') + '\n\n' + markdown.slice(after);
}
