import { TILE_COLORS } from './theme.mjs';
import { changeStyle, date, escapeXml, fit, icon, line, number, plural, signed, text, textWidth } from './svg.mjs';

// ---------------------------------------------------------------- growth

function sparkline(rows, x, y, width, height, palette) {
  const t0 = Date.parse(rows[0].date);
  const span = Math.max(1, Date.parse(rows.at(-1).date) - t0);
  const values = rows.map(row => row.stars);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const range = Math.max(1, high - low);
  const pad = 14;
  const px = row => x + (Date.parse(row.date) - t0) / span * width;
  const py = row => y + pad + (1 - (row.stars - low) / range) * (height - pad * 2);
  const points = rows.map(row => `${px(row).toFixed(1)} ${py(row).toFixed(1)}`);
  const path = 'M' + points.join('L');
  const last = rows.at(-1);
  const guides = [0, 0.5, 1].map(f => `<path d="M${x} ${y + pad + f * (height - pad * 2)}H${x + width}" stroke="currentColor" opacity=".13" stroke-dasharray="1 5" stroke-linecap="round"/>`).join('');
  return guides
    + `<path d="${path}L${px(last).toFixed(1)} ${y + height}L${x} ${y + height}Z" fill="url(#wash)"/>`
    + `<path d="${path}" fill="none" stroke="${palette.accent}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`
    + `<circle cx="${px(last).toFixed(1)}" cy="${py(last).toFixed(1)}" r="11" fill="${palette.accent}" fill-opacity=".16"/>`
    + `<circle cx="${px(last).toFixed(1)}" cy="${py(last).toFixed(1)}" r="5" fill="${palette.accent}" stroke="${palette.paper}" stroke-width="2"/>`;
}

export function growth(data, { left, right, compact, palette }) {
  const { metrics, repoCount, trend, end } = data;
  const total = number(metrics.ownedStars);
  const size = compact ? 72 : 80;
  const body = [
    icon(left, 31, 29, 'star', palette.accent),
    text(left + 41, 55, `Stars across ${number(repoCount)} ${plural(repoCount, 'repository', 'repositories')}`, 'label'),
    text(left - 3, 143, total, 'total'),
  ];
  const x = left + textWidth(total, size, 0.6) + (compact ? 24 : 40);
  if (!trend) {
    body.push(
      text(x, 108, `Tracking since ${date(end)}`, 'small muted'),
      text(x, 136, 'The growth chart fills in over time.', 'small muted'),
    );
    return { body: body.join(''), height: 190 };
  }
  const { change, percent, days, rows } = trend;
  body.push(
    text(x, 112, signed(change) + (percent === null ? '' : ` (${percent}%)`), 'delta ' + changeStyle(change)),
    text(x, 142, `in ${days} ${plural(days, 'day', 'days')}`, 'small muted'),
    sparkline(rows, left + 3, 178, right - left - 16, 119, palette),
    text(left, 339, `${date(rows[0].date, false)} · ${number(rows[0].stars)}`, 'small muted'),
    text(right, 339, `${date(end, false)} · ${number(metrics.ownedStars)}`, 'small muted', 'end'),
  );
  return { body: body.join(''), height: 393 };
}

// ---------------------------------------------------------------- projects

export function projects(data, { left, right, compact, palette }) {
  const rowHeight = compact ? 98 : 78;
  const body = [text(left, 49, 'Featured projects', 'heading'), text(right, 49, 'Stars', 'small muted', 'end')];
  data.projects.forEach((repo, i) => {
    const y = 76 + i * rowHeight;
    const nameSize = compact ? 25 : 22;
    const textLeft = left + 44;
    const descWidth = right - 84 - textLeft;
    body.push(
      line(left, y, right, y),
      icon(left, y + 22, 26, 'repo', palette.accent),
      text(textLeft, y + 36, fit(repo.name, descWidth - 80, nameSize, 0.56), 'project'),
      text(right, y + 36, number(repo.stars), 'value', 'end'),
    );
    if (repo.language) {
      const nameEnd = textLeft + textWidth(fit(repo.name, descWidth - 80, nameSize, 0.56), nameSize, 0.56) + 16;
      const chip = textWidth(repo.language, compact ? 18 : 16) + 18;
      if (nameEnd + chip < right - 70) {
        body.push(
          `<circle cx="${nameEnd + 5}" cy="${y + 30}" r="5" fill="${repo.color}"/>`,
          text(nameEnd + 18, y + 36, repo.language, 'small muted'),
        );
      }
    }
    const desc = fit(repo.description || 'No description yet.', descWidth, compact ? 19 : 16);
    body.push(text(textLeft, y + (compact ? 68 : 60), desc, 'desc muted'));
  });
  const bottom = 76 + data.projects.length * rowHeight;
  body.push(line(left, bottom, right, bottom));
  return { body: body.join(''), height: bottom + 28 };
}

// ---------------------------------------------------------------- side panel

export function panel(data, { left, right, compact, palette }) {
  const x = left + 29;
  const end = right - 29;
  const step = compact ? 54 : 46;
  const body = [];
  let y = 49;
  const row = (label, value, kind) => {
    body.push(
      icon(x, y - 20, 25, kind, palette.muted),
      text(x + 39, y, label, 'small'),
      text(end, y, number(value), 'value', 'end'),
    );
    y += step;
  };
  const divider = () => {
    body.push(line(x, y - step / 2 + 6, end, y - step / 2 + 6));
    y += 14;
  };

  body.push(text(x, y, 'At a glance', 'subheading'));
  y += 48;
  row('Repositories', data.repoCount, 'repo');
  row('Forks', data.metrics.ownedForks, 'fork');
  if (Number.isInteger(data.profile.followers)) row('Followers', data.profile.followers, 'followers');

  divider();
  y += 28;
  body.push(text(x, y, 'Public activity', 'subheading'), text(end, y, `${data.metrics.windowDays} days`, 'small muted', 'end'));
  y += 48;
  for (const [label, key, kind] of [['Commits', 'commits', 'commit'], ['Pull requests', 'pullRequests', 'pull'], ['Issues', 'issues', 'issue'], ['Reviews', 'reviews', 'review']]) {
    if (Number.isInteger(data.metrics[key])) row(label, data.metrics[key], kind);
  }

  const height = y - 8;
  return {
    height,
    body: `<rect x="${left}" width="${right - left}" height="${height}" rx="22" fill="${palette.tint}"/>${body.join('')}`,
  };
}

// ---------------------------------------------------------------- contributions

function colorFor(label) {
  let hash = 0;
  for (const ch of label) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0;
  return TILE_COLORS[hash % TILE_COLORS.length];
}

export function contributions(data, { left, right, compact, palette }) {
  if (!data.groups.length) return { height: 0, body: '' };
  const columns = compact ? 2 : Math.min(5, Math.max(4, data.groups.length));
  const columnWidth = (right - left) / columns;
  const step = compact ? 84 : 68;
  const size = compact ? 54 : columns > 4 ? 44 : 48;
  const labelSize = compact ? 24 : columns > 4 ? 19 : 21;
  const top = 110;
  const body = [
    line(left, 0, right, 0),
    text(left, 58, 'Open-source contributions', 'heading'),
    text(left, 90, 'Merged pull requests to other projects', 'small muted'),
  ];
  data.groups.forEach((group, i) => {
    const x = left + (i % columns) * columnWidth;
    const y = top + Math.floor(i / columns) * step;
    const logo = data.logos?.[group.repo.split('/')[0].toLowerCase()];
    if (logo) {
      const id = `logo-${i}`;
      body.push(
        `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="14"/></clipPath>`,
        `<image href="${logo}" x="${x}" y="${y}" width="${size}" height="${size}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/>`,
        `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="14" fill="none" stroke="currentColor" stroke-opacity=".15"/>`,
      );
    } else {
      const letters = group.label.replace(/[^A-Za-z0-9]/g, '').slice(0, 2);
      const initials = letters.charAt(0).toUpperCase() + letters.slice(1);
      body.push(
        `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="14" fill="${colorFor(group.label)}"/>`,
        `<text x="${x + size / 2}" y="${y + size / 2 + (compact ? 9 : 8)}" class="monogram" text-anchor="middle">${escapeXml(initials)}</text>`,
      );
    }
    body.push(
      `<text x="${x + size + 14}" y="${y + (compact ? 24 : 21)}" class="project" style="font-size:${labelSize}px">${escapeXml(fit(group.label, columnWidth - size - 22, labelSize, 0.52))}</text>`,
      text(x + size + 14, y + (compact ? 50 : 44), `${group.count} merged ${plural(group.count, 'PR', 'PRs')}`, 'small muted'),
    );
  });
  const rows = Math.ceil(data.groups.length / columns);
  return { height: top + (rows - 1) * step + size + 12, body: body.join('') };
}
