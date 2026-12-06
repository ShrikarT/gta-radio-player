import { describe, expect, it } from 'vitest';
import { games } from '../data/stations';
import { SITE_NAME } from './routes';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, HOSTS, TITLE_MAX, allPages, hostsOf, pageFor } from './guide';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

describe('station hosts', () => {
  it('shows the hosts on every GTA VI station page listed in HOSTS', () => {
    const vi = games.find((g) => g.id === 'vi')!;
    for (const key of Object.keys(HOSTS)) {
      const [game, station] = key.split('/');
      expect(game).toBe('vi');
      expect(vi.stations.some((s) => s.id === station), key).toBe(true);
      const { guide } = pageFor({ game: 'vi', station });
      expect(guide, key).toMatch(/(Hosted by|Shows|Cast): /);
      expect(guide, key).toContain(esc(HOSTS[key]));
    }
  });

  it('gives no hosts to stations of other games, even with the same id', () => {
    const shared: string[] = [];
    for (const g of games) {
      if (g.id === 'vi') continue;
      for (const s of g.stations) {
        if (HOSTS[`vi/${s.id}`]) shared.push(`${g.id}/${s.id}`);
        expect(hostsOf(g.id, s.id), `${g.id}/${s.id}`).toBeUndefined();
        const { guide } = pageFor({ game: g.id, station: s.id });
        expect(guide, `${g.id}/${s.id}`).not.toMatch(/Hosted by|Shows: |Cast: /);
      }
    }
    // The ids GTA VI shares with older games (flash-fm, v-rock, wktt, worldwide-fm...) are covered.
    expect(shared).toEqual(expect.arrayContaining(['vc/flash-fm', 'iv/wktt', 'v/worldwide-fm']));
  });
});

describe('titles and descriptions', () => {
  const pages = allPages();

  it('covers every page: home, each game and each station', () => {
    expect(pages.length).toBe(1 + games.length + games.reduce((a, g) => a + g.stations.length, 0));
  });

  it(`keeps every title within ${TITLE_MAX} characters, ending in the brand`, () => {
    for (const p of pages) {
      expect(p.title.length, `${p.path} ${p.title}`).toBeLessThanOrEqual(TITLE_MAX);
      expect(p.title.endsWith(` | ${SITE_NAME}`), p.path).toBe(true);
    }
  });

  it(`keeps every description within ${DESCRIPTION_MIN} to ${DESCRIPTION_MAX} characters`, () => {
    for (const p of pages) {
      expect(p.description.length, `${p.path} ${p.description}`).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
      expect(p.description.length, `${p.path} ${p.description}`).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
  });

  it('uses GTA Radio as the brand, never gtamusic, outside of the site URL', () => {
    for (const p of pages) {
      expect(`${p.title}\n${p.description}\n${p.h1}\n${p.guide}`, p.path).not.toMatch(/gtamusic/i);
      expect(JSON.stringify(p.jsonLd).replaceAll('https://gtamusic.fun', ''), p.path).not.toMatch(/gtamusic/i);
    }
  });

  it('gives every page its own title and description', () => {
    const dupes = (k: 'title' | 'description') => pages.map((p) => p[k]).filter((v, i, all) => all.indexOf(v) !== i);
    expect(dupes('title')).toEqual([]);
    expect(dupes('description')).toEqual([]);
  });
});
