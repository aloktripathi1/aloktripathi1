import { cover } from './cover.mjs';
import { contributions, growth, panel, projects } from './sections.mjs';
import { date, escapeXml, number, text } from './svg.mjs';
import { THEMES } from './theme.mjs';

function content(data, layout) {
  const { compact, left, right } = layout;
  const main = { ...layout, right: compact ? right : 710 };
  const chart = growth(data, main);
  const list = projects(data, main);
  const side = panel(data, { ...layout, left: compact ? left : 756 });
  const sideY = compact ? chart.height + list.height + 25 : 33;
  return {
    height: Math.max(chart.height + list.height, sideY + side.height) + 38,
    body: chart.body
      + `<g transform="translate(0 ${chart.height})">${list.body}</g>`
      + `<g transform="translate(0 ${sideY})">${side.body}</g>`,
  };
}

export function renderProfileSvg(data, { compact = false, theme = 'light' } = {}) {
  const palette = THEMES[theme];
  const { accent, ink, paper, muted, positive, negative } = palette;
  const width = compact ? 540 : 1120;
  const left = compact ? 24 : 44;
  const right = width - left;
  const layout = { width, left, right, compact, palette, theme };

  let y = 0;
  const blocks = [cover, content, contributions].map(render => {
    const { height, body } = render(data, layout);
    if (!height) return '';
    const block = `<g transform="translate(0 ${y})">${body}</g>`;
    y += height;
    return block;
  });
  const height = y + 69;
  const name = escapeXml(data.config.name || data.profile.login);
  const summary = `${number(data.metrics.ownedStars)} stars across ${data.repoCount} public repositories. Featured projects, public activity, languages and open-source contributions on ${data.end}.`;
  const mono = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title description" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" color="${ink}">
  <title id="title">${name} on GitHub</title>
  <desc id="description">${escapeXml(data.config.tagline)} ${summary}</desc>
  <defs>
    <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="${accent}" stop-opacity=".22"/>
      <stop offset="1" stop-color="${accent}" stop-opacity=".015"/>
    </linearGradient>
    <style>
      text {fill:${ink};font:400 ${compact ? 24 : 21}px 'Helvetica Neue',Helvetica,Arial,sans-serif;font-variant-numeric:tabular-nums}
      .name {font-weight:700;font-size:${compact ? 56 : 64}px;letter-spacing:-2.5px}
      .surname {font-family:Georgia,'Liberation Serif',serif;font-style:italic;font-weight:400;letter-spacing:-1.5px}
      .intro {font-size:${compact ? 26 : 28}px;letter-spacing:-.6px}
      .pill {font-size:${compact ? 19 : 17}px;font-weight:500}
      .total {font-size:${compact ? 72 : 80}px;letter-spacing:-3px;font-weight:700}
      .heading {font-size:${compact ? 34 : 32}px;font-weight:700;letter-spacing:-1px}
      .subheading {font-size:${compact ? 29 : 26}px;font-weight:700;letter-spacing:-.6px}
      .label {font-weight:500;font-size:${compact ? 25 : 23}px;letter-spacing:-.3px}
      .small {font-size:${compact ? 22 : 19}px}
      .desc {font-size:${compact ? 19 : 16}px}
      .project {font-size:${compact ? 25 : 22}px;letter-spacing:-.45px;font-weight:500}
      .delta, .value {font-size:${compact ? 25 : 23}px;letter-spacing:-.5px;font-weight:600}
      .monogram {fill:#fff;font-size:${compact ? 24 : 21}px;font-weight:700}
      .handle {fill:${accent};font:600 ${compact ? 28 : 26}px ${mono}}
      .muted {fill:${muted}}
      .up {fill:${positive}}
      .down {fill:${negative}}
    </style>
  </defs>
  <rect width="100%" height="100%" fill="${paper}"/>
  ${blocks.join('\n  ')}
  ${text(left, y + 46, '@' + data.profile.login, 'handle')}
  ${text(right, y + 43, date(data.end), 'small muted', 'end')}
</svg>`;
}
