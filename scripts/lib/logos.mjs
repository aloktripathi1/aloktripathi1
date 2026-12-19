import { mkdir, writeFile } from 'node:fs/promises';

const dir = new URL('../../assets/logos/', import.meta.url);

/**
 * Download the avatar of each organisation or user you contributed to. Failures are
 * ignored: an existing cached file is kept, otherwise the dashboard shows an initials tile.
 */
export async function fetchLogos(contributions, fetchImpl = fetch) {
  await mkdir(dir, { recursive: true });
  const owners = [...new Set(contributions.map(item => item.repo.split('/')[0].toLowerCase()))];
  for (const owner of owners) {
    try {
      const response = await fetchImpl(`https://github.com/${encodeURIComponent(owner)}.png?size=112`, { signal: AbortSignal.timeout(30_000) });
      const type = response.headers.get('content-type') ?? '';
      if (!response.ok || !/^image\/(png|jpeg)$/.test(type.split(';')[0])) continue;
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 150_000) continue;
      await writeFile(new URL(`${owner}.${type.includes('jpeg') ? 'jpg' : 'png'}`, dir), bytes);
    } catch {
      // keep the cached file, if any
    }
  }
}
