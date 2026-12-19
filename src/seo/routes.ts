/**
 * Every game and station has its own URL, so each can rank for its own searches
 * ("gta 5 radio stations", "non-stop-pop fm"). The site is still one app: every URL serves the
 * same player, opened on that game (and station). The build writes one HTML file per URL with
 * its own title, description, structured data and station guide (vite.config.ts); the app
 * reads the URL to pick the game and keeps it in sync as people switch (main.ts).
 */
import type { GameId } from '../data/stations';

export const SITE = 'https://gtamusic.fun';
/** The name search results and link previews show for the site. */
export const SITE_NAME = 'GTA Radio';

/** URL slug, and the name people search for, per game. */
export const GAME_SEO: Record<GameId, { slug: string; label: string; also?: string }> = {
  gta1: { slug: 'gta-1', label: 'GTA 1', also: 'the original GTA' },
  london: { slug: 'gta-london', label: 'GTA London', also: '1969 and 1961' },
  gta2: { slug: 'gta-2', label: 'GTA 2' },
  gta3: { slug: 'gta-3', label: 'GTA 3', also: 'GTA III' },
  vc: { slug: 'gta-vice-city', label: 'GTA Vice City' },
  sa: { slug: 'gta-san-andreas', label: 'GTA San Andreas' },
  advance: { slug: 'gta-advance', label: 'GTA Advance' },
  lcs: { slug: 'gta-liberty-city-stories', label: 'GTA Liberty City Stories' },
  vcs: { slug: 'gta-vice-city-stories', label: 'GTA Vice City Stories' },
  iv: { slug: 'gta-4', label: 'GTA 4', also: 'GTA IV and EFLC' },
  ctw: { slug: 'gta-chinatown-wars', label: 'GTA Chinatown Wars' },
  v: { slug: 'gta-5', label: 'GTA 5', also: 'GTA V' },
  online: { slug: 'gta-online', label: 'GTA Online' },
  vi: { slug: 'gta-6', label: 'GTA 6', also: 'GTA VI' },
};

export interface Route {
  game?: GameId;
  station?: string;
}

export const gamePath = (g: GameId): string => `/${GAME_SEO[g].slug}-radio-stations/`;
export const stationPath = (g: GameId, station: string): string => `${gamePath(g)}${station}/`;
export const pathFor = (r: Route): string => (r.game ? (r.station ? stationPath(r.game, r.station) : gamePath(r.game)) : '/');

/** The game and station a URL opens on; {} for the home page or an unknown path. */
export function routeFromPath(path: string): Route {
  const m = /^\/([a-z0-9-]+)-radio-stations\/(?:([a-z0-9-]+)\/?)?$/.exec(path.replace(/\/?$/, '/'));
  if (!m) return {};
  const game = (Object.keys(GAME_SEO) as GameId[]).find((g) => GAME_SEO[g].slug === m[1]);
  return game ? { game, station: m[2] } : {};
}
