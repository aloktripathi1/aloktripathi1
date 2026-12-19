import { readdir, readFile, writeFile } from 'node:fs/promises';

import { dashboard } from './model.mjs';
import { renderProfileSvg } from './profile-svg.mjs';
import { renderReadme } from './readme.mjs';

const root = new URL('../../', import.meta.url);

export async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, root), 'utf8'));
}

export async function writeJson(path, value) {
  await writeFile(new URL(path, root), JSON.stringify(value, null, 2) + '\n');
}

/** Cached organisation avatars in assets/logos, as data URIs (SVG images cannot load remote files). */
export async function loadLogos() {
  const dir = new URL('assets/logos/', root);
  const logos = {};
  let files = [];
  try { files = await readdir(dir); } catch { return logos; }
  for (const file of files.sort()) {
    const match = file.match(/^(.+)\.(png|jpg)$/);
    if (!match) continue;
    const bytes = await readFile(new URL(file, dir));
    logos[match[1].toLowerCase()] = `data:image/${match[2] === 'jpg' ? 'jpeg' : 'png'};base64,${bytes.toString('base64')}`;
  }
  return logos;
}

/** Render the four SVGs (light/dark, desktop/mobile) and refresh the README text block. */
export async function writeProfileAssets(snapshot, history, config) {
  const data = dashboard(snapshot, history, config, await loadLogos());
  const readme = new URL('README.md', root);
  const content = renderReadme(await readFile(readme, 'utf8'), data);
  for (const theme of ['light', 'dark']) {
    for (const compact of [false, true]) {
      const name = `profile${compact ? '-mobile' : ''}${theme === 'dark' ? '-dark' : ''}`;
      await writeFile(new URL(`assets/${name}.svg`, root), renderProfileSvg(data, { compact, theme }) + '\n');
    }
  }
  await writeFile(readme, content);
}
