import { describe, expect, it } from 'vitest';
import { demoteHeadings, loadChangelog, parseVersion } from './changelog';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** A mirror holding these versions, with 1.0.4 as the newest stable release. */
function mirror(released: string[], latest: string) {
  const requested: string[] = [];
  const fetcher = async (url: string) => {
    requested.push(url);
    const manifest = (version: string) => ({ version, published_at: '2026-12-13T10:17:26+08:00', release_notes: `# TX-5DR ${version}\n\nnotes ${version}` });
    if (url.endsWith('/release/catalog.json')) return json({ products: { app: manifest(latest) } });
    const version = url.match(/builds\/([\d.]+)\//)?.[1] ?? '';
    return released.includes(version) ? json(manifest(version)) : json({}, 404);
  };
  return { fetcher, requested };
}

describe('changelog', () => {
  it('parses plain stable versions only', () => {
    expect(parseVersion('1.0.10')).toEqual([1, 0, 10]);
    expect(parseVersion('1.1.0-nightly.1')).toBeNull();
  });

  it('drops the title and demotes headings outside code blocks', () => {
    const notes = demoteHeadings('# TX-5DR 1.0.4\n\nA\n\n## 升级前请注意\n\n```sh\n# comment\n```');
    expect(notes.startsWith('A')).toBe(true);
    expect(notes).toContain('### 升级前请注意');
    expect(notes).toContain('# comment');
  });

  it('walks back from the newest release, skipping numbers that were never released', async () => {
    const { fetcher } = mirror(['1.0.0', '1.0.1', '1.0.3', '1.0.4'], '1.0.4');
    const entries = await loadChangelog(fetcher);
    expect(entries.map((entry) => entry.version)).toEqual(['1.0.4', '1.0.3', '1.0.1', '1.0.0']);
    expect(entries[0].notes).toBe('notes 1.0.4');
  });

  it('finds every patch of older minors, however many there are', async () => {
    const older = Array.from({ length: 8 }, (_, index) => `1.0.${index}`);
    const { fetcher } = mirror([...older, '1.1.0', '1.1.1'], '1.1.1');
    const entries = await loadChangelog(fetcher);
    expect(entries.map((entry) => entry.version)).toEqual(['1.1.1', '1.1.0', '1.0.7', '1.0.6', '1.0.5', '1.0.4', '1.0.3', '1.0.2', '1.0.1', '1.0.0']);
  });

  it('fails when the catalog has no stable release', async () => {
    await expect(loadChangelog(async () => json({ products: {} }))).rejects.toThrow();
  });
});
