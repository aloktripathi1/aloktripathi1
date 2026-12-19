import { readJson, writeJson, writeProfileAssets } from './lib/assets.mjs';
import { fetchPublicProfile, resolveToken } from './lib/github.mjs';
import { fetchLogos } from './lib/logos.mjs';
import { updateHistory } from './lib/model.mjs';

async function refresh() {
  const config = await readJson('config/profile.json');
  const previous = await readJson('data/profile.json');
  const snapshot = await fetchPublicProfile(config, resolveToken(), new Date(), undefined, previous);
  const history = updateHistory(await readJson('data/history.json'), snapshot);

  await fetchLogos(snapshot.contributions);

  // Render first: if anything throws, no data file is left half updated.
  await writeProfileAssets(snapshot, history, config);
  await writeJson('data/profile.json', snapshot);
  await writeJson('data/history.json', history);
  console.log('Profile updated', snapshot.generatedAt, snapshot.metrics);
}

refresh().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
