export function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export const number = value => Number(value).toLocaleString('en-US');
export const signed = value => (value > 0 ? '+' : '') + number(value);
export const plural = (count, one, many) => (count === 1 ? one : many);

export function date(iso, year = true) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
}

// SVG has no text measurement, so widths are estimated. The factor is deliberately
// on the wide side so text still fits when GitHub falls back to a wider font.
export const textWidth = (value, size, factor = 0.54) => String(value).length * size * factor;

export function fit(value, maxWidth, size, factor = 0.54) {
  const full = String(value);
  if (textWidth(full, size, factor) <= maxWidth) return full;
  const keep = Math.max(1, Math.floor(maxWidth / (size * factor)) - 1);
  return full.slice(0, keep).trimEnd() + '…';
}

// Greedy word wrap into at most `lines` lines; the last line is truncated with an ellipsis.
export function wrap(value, maxWidth, size, lines, factor = 0.54) {
  const words = String(value ?? '').split(/\s+/).filter(Boolean);
  const out = [];
  let i = 0;
  while (i < words.length && out.length < lines) {
    let current = words[i++];
    while (i < words.length && textWidth(current + ' ' + words[i], size, factor) <= maxWidth) {
      current += ' ' + words[i++];
    }
    out.push(current);
  }
  // Anything left over gets folded into the last line and cut with an ellipsis.
  if (i < words.length && out.length) out[out.length - 1] += ' ' + words.slice(i).join(' ');
  return out.map(row => fit(row, maxWidth, size, factor));
}

export function text(x, y, value, style = '', anchor = 'start') {
  return `<text x="${x}" y="${y}" class="${style}" text-anchor="${anchor}">${escapeXml(value)}</text>`;
}

export function line(x, y, endX, endY) {
  return `<path d="M${x} ${y}L${endX} ${endY}" stroke="currentColor" opacity=".13"/>`;
}

export const changeStyle = change => (change > 0 ? 'up' : change < 0 ? 'down' : 'muted');

// Simple 24x24 outline icons, drawn here from basic shapes.
const ICONS = {
  star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  followers: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 3-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2.2.7 3.5 2.6 3.5 5.7"/>',
  repo: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h12"/>',
  fork: '<circle cx="6" cy="5" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="12" cy="19" r="2.5"/><path d="M6 7.5V9c0 2 1.5 3 3.5 3h5c2 0 3.5-1 3.5-3V7.5M12 12v4.5"/>',
  commit: '<circle cx="12" cy="12" r="4"/><path d="M2 12h6M16 12h6"/>',
  pull: '<circle cx="6" cy="5.5" r="2.5"/><circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M6 8v8M18 16V9c0-2-1-3-3-3h-3M14.5 3.5 12 6l2.5 2.5"/>',
  issue: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  review: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4z"/><path d="M8.5 10.5l2.5 2.5 4.5-5"/>',
};

export function icon(x, y, size, kind, color) {
  return `<g aria-hidden="true" color="${color}" transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[kind]}</g>`;
}
