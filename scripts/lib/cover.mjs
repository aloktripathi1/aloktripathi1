import { escapeXml, text } from './svg.mjs';

// Small seeded generator so the artwork is identical on every render.
function seeded(seedText) {
  let a = 0;
  for (const ch of seedText) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A node-and-edge graph drawn over a rectangle. Opacity ramps up along one axis,
 * so the network fades out behind the text.
 */
export function network(seed, { x0, y0, x1, y1, fade }, color) {
  const random = seeded(seed);
  const cols = fade === 'x' ? 15 : 12;
  const rows = fade === 'x' ? 6 : 3;
  const cw = (x1 - x0) / cols;
  const ch = (y1 - y0) / rows;
  const nodes = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + (c + 0.5 + (random() - 0.5) * 0.7) * cw;
      const y = y0 + (r + 0.5 + (random() - 0.5) * 0.7) * ch;
      const progress = fade === 'x' ? (x - x0) / (x1 - x0) : (y - y0) / (y1 - y0);
      nodes.push({ c, r, x, y, alpha: Math.min(1, Math.max(0, progress)) ** 0.8, size: 1.8 + random() * 1.7 });
    }
  }
  const at = (c, r) => (c >= 0 && c < cols && r >= 0 && r < rows ? nodes[r * cols + c] : null);

  // Edges are grouped into opacity buckets to keep the file small.
  const buckets = [[], [], [], [], []];
  for (const node of nodes) {
    for (const [dc, dr, chance] of [[1, 0, 0.85], [0, 1, 0.6], [1, 1, 0.4], [1, -1, 0.3]]) {
      const other = at(node.c + dc, node.r + dr);
      if (!other || random() > chance) continue;
      const alpha = (node.alpha + other.alpha) / 2;
      const bucket = Math.min(buckets.length - 1, Math.floor(alpha * buckets.length));
      buckets[bucket].push(`M${node.x.toFixed(1)} ${node.y.toFixed(1)}L${other.x.toFixed(1)} ${other.y.toFixed(1)}`);
    }
  }
  const edges = buckets.map((segments, i) => segments.length
    ? `<path d="${segments.join('')}" stroke="${color}" stroke-opacity="${((i + 0.5) / buckets.length * 0.42).toFixed(3)}" stroke-width="1"/>`
    : '').join('');

  const dots = nodes.map(n => `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.size.toFixed(1)}" fill-opacity="${(n.alpha * 0.55).toFixed(2)}"/>`).join('');

  // A handful of brighter hubs, picked from the more visible half of the graph.
  const visible = nodes.filter(n => n.alpha > 0.45);
  const hubs = [];
  for (let i = 0; i < 6 && visible.length; i++) hubs.push(visible.splice(Math.floor(random() * visible.length), 1)[0]);
  const hubMarks = hubs.map(n => `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="11" fill="none" stroke="${color}" stroke-opacity=".25"/><circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="5" fill-opacity=".95"/>`).join('');

  return `<g fill="${color}">${edges}${dots}${hubMarks}</g>`;
}

export function cover(data, layout) {
  const { left, compact, palette, width } = layout;
  const { config, profile } = data;
  const parts = (config.name || profile.name || profile.login).split(/\s+/);
  const surname = parts.length > 1 ? parts.pop() : '';
  const given = parts.join(' ');
  const accent = palette.accent;
  const body = [];
  let height;
  if (compact) {
    height = 262;
    body.push(
      network(profile.login, { x0: 0, y0: 190, x1: width, y1: height, fade: 'y' }, accent),
      `<text x="${left - 2}" y="76" class="name">${escapeXml(given)}</text>`,
      `<text x="${left - 2}" y="136" class="name"><tspan class="surname">${escapeXml(surname)}</tspan><tspan fill="${accent}">.</tspan></text>`,
      text(left, 182, config.tagline, 'intro'),
    );
  } else {
    height = 176;
    const nameMarkup = surname ? ` <tspan class="surname">${escapeXml(surname)}</tspan>` : '';
    body.push(
      network(profile.login, { x0: 640, y0: 0, x1: width, y1: height, fade: 'x' }, accent),
      `<text x="${left - 2}" y="88" class="name">${escapeXml(given)}${nameMarkup}<tspan fill="${accent}">.</tspan></text>`,
      text(left, 134, config.tagline, 'intro'),
    );
  }
  return {
    height,
    body: `<svg width="${width}" height="${height}" overflow="hidden"><rect width="100%" height="100%" fill="${palette.tint}"/>${body.join('')}</svg>`,
  };
}
