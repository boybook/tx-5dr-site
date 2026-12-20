/**
 * The changelog page loads in the visitor's browser, so it always shows the
 * newest stable releases without rebuilding the site. Everything comes from the
 * download mirror (dl.tx5dr.com), which allows cross-origin reads, has no rate
 * limit and is quick to reach from China:
 *
 * - the newest stable version from the release catalog the download section uses;
 * - the versions before it, found by trying each version number's manifest
 *   (`tx-5dr/app/builds/<version>/latest.json`) back to x.0.0 of the same major;
 * - each manifest carries that release's notes and publish time.
 */

export const REPO = 'boybook/tx-5dr';
export const RELEASES_URL = `https://github.com/${REPO}/releases`;
const CATALOG_URL = 'https://dl.tx5dr.com/tx-5dr/release/catalog.json';
const manifestUrl = (version: string) => `https://dl.tx5dr.com/tx-5dr/app/builds/${version}/latest.json`;

export const MAX_RELEASES = 10;

export interface ChangelogEntry {
  version: string;
  publishedAt: string | null;
  notes: string;
  url: string;
}

type Fetcher = (url: string) => Promise<Response>;

/** "1.0.4" → [1, 0, 4]; anything else → null. */
export function parseVersion(version: string): [number, number, number] | null {
  const match = version.match(/^(\d+)\.(\d+)\.(\d+)$/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/**
 * Drops the leading "# TX-5DR x.y.z" title (the page heads each version itself)
 * and moves every other heading one level down, leaving code blocks alone.
 */
export function demoteHeadings(markdown: string): string {
  let fence: string | null = null;
  let titleDropped = false;
  const out: string[] = [];
  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const marker = line.match(/^\s*(```+|~~~+)/);
    if (marker) {
      if (!fence) fence = marker[1][0];
      else if (marker[1][0] === fence) fence = null;
      out.push(line);
      continue;
    }
    const heading = fence ? null : line.match(/^(#{1,5})\s+(.*)$/);
    if (heading) {
      if (!titleDropped && heading[1] === '#' && out.every((l) => l.trim() === '')) {
        titleDropped = true;
        continue;
      }
      out.push(`#${heading[1]} ${heading[2]}`);
      continue;
    }
    out.push(line);
  }
  return out.join('\n').trim();
}

async function getJson<T>(fetcher: Fetcher, url: string): Promise<T> {
  const response = await fetcher(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json() as Promise<T>;
}

interface Manifest {
  version?: string;
  published_at?: string;
  release_notes?: string;
}

function toEntry(version: string, manifest: Manifest): ChangelogEntry {
  return {
    version,
    publishedAt: manifest.published_at ?? null,
    notes: demoteHeadings(manifest.release_notes ?? ''),
    url: `${RELEASES_URL}/tag/v${version}`,
  };
}

/** Patches of an older minor are tried this many at a time, until a batch comes back with a gap at its end. */
const PATCH_BATCH = 6;

/**
 * Up to MAX_RELEASES stable releases, newest first: the catalog's newest, then
 * every earlier version of the same major that has a manifest on the mirror.
 * A version number that was never released (or is not on the mirror) is skipped.
 */
export async function loadChangelog(fetcher: Fetcher = (url) => fetch(url, { cache: 'no-cache' })): Promise<ChangelogEntry[]> {
  const catalog = await getJson<{ products?: { app?: Manifest } }>(fetcher, CATALOG_URL);
  const latest = catalog.products?.app;
  const parts = latest?.version ? parseVersion(latest.version) : null;
  if (!latest || !parts) throw new Error('the release catalog has no stable app release');

  const [major, minor, patch] = parts;
  const entries: ChangelogEntry[] = [toEntry(latest.version!, latest)];
  const tryVersions = async (versions: string[]) => {
    const results = await Promise.allSettled(versions.map((version) => getJson<Manifest>(fetcher, manifestUrl(version))));
    return results.map((result, index) => (result.status === 'fulfilled' ? toEntry(versions[index], result.value) : null));
  };

  // The newest minor: every patch below the newest one.
  const below = Array.from({ length: patch }, (_, index) => `${major}.${minor}.${patch - 1 - index}`);
  entries.push(...(await tryVersions(below)).filter((entry): entry is ChangelogEntry => entry !== null));

  // Older minors: their highest patch is unknown, so count up from .0 until the numbers run out.
  for (let older = minor - 1; older >= 0 && entries.length < MAX_RELEASES; older -= 1) {
    const found: ChangelogEntry[] = [];
    for (let start = 0; ; start += PATCH_BATCH) {
      const batch = await tryVersions(Array.from({ length: PATCH_BATCH }, (_, index) => `${major}.${older}.${start + index}`));
      found.push(...batch.filter((entry): entry is ChangelogEntry => entry !== null));
      if (batch[batch.length - 1] === null) break;
    }
    entries.push(...found.reverse());
  }

  return entries.slice(0, MAX_RELEASES);
}
