import { readJson, writeProfileAssets } from './lib/assets.mjs';

await writeProfileAssets(
  await readJson('data/profile.json'),
  await readJson('data/history.json'),
  await readJson('config/profile.json'),
);
console.log('Rendered desktop and mobile dashboards in both themes.');
