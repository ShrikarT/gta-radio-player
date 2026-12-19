import { games } from '../data/stations';
import type { SkipRange } from '../skip';
import { uniqueSongHash } from './playback';
import { clipHasGluedTalk, type CueClip } from './queue';

/** Talk shows and podcasts stay Live-only. `alt` uploads are not talk. */
export const TALK_STATIONS = new Set([
  'gta3/chatterbox-fm',
  'vc/k-chat',
  'vc/vcpr',
  'sa/wctr',
  'lcs/lcfr',
  'vcs/vcpr',
  'iv/wktt',
  'iv/plr',
  'iv/integrity-2-0',
  'v/wctr',
  'v/blaine-county-radio',
  'vi/wktt',
  'vi/the-wipe',
  'vi/drunk-kings',
  'vi/final-act',
  'vi/fuck-marry-murder',
  'vi/the-safe-trap',
  'vi/vice-city-true-stories',
]);

/** Schema 2 only stored Vice City and San Andreas, where these ids do not collide. */
export const SCHEMA2_STATIONS: Record<string, readonly string[]> = {
  vc: ['flash-fm', 'fever-105', 'wave-103', 'emotion-98-3', 'wildstyle', 'v-rock', 'radio-espantoso'],
  sa: ['playback-fm', 'k-rose', 'k-dst', 'bounce-fm', 'sf-ur', 'radio-los-santos', 'radio-x', 'csr-103-9', 'k-jah-west', 'master-sounds-98-3'],
};

const SPLIT_TYPES = new Set(['dj-tied', 'dj-generic', 'ad', 'promo', 'skit', 'news', 'weather', 'stinger', 'unlabeled']);

export const MIN_CUE_SECONDS = 5;
export const MIN_STATION_CUES = 2;

export function isTalkStation(gameId: string, stationId: string): boolean {
  return TALK_STATIONS.has(`${gameId}/${stationId}`);
}

/** Stations excluded from Custom Mode (e.g. YouTube-only with no R2 audio stream). */
export const LIVE_ONLY_CUSTOM_STATIONS = new Set([
  'online/media-player',
]);

export function isLiveOnlyStation(gameId: string, stationId: string): boolean {
  return isTalkStation(gameId, stationId) || LIVE_ONLY_CUSTOM_STATIONS.has(`${gameId}/${stationId}`);
}

/** Short name from the station list for this game, not whichever game is open. */
export function gameShortName(gameId: string | undefined): string | null {
  if (!gameId) return null;
  return games.find((game) => game.id === gameId)?.short ?? null;
}

export function gameStationKey(gameId: string, stationId: string): string {
  return `${gameId}/${stationId}`;
}

/** `vc/flash-fm:hall-and-oates-out-of-touch` */
export function parseClipRef(key: string): { gameId: string; stationId: string; clipId: string } | null {
  const colon = key.indexOf(':');
  if (colon <= 0) return null;
  const head = key.slice(0, colon);
  const clipId = key.slice(colon + 1);
  const slash = head.indexOf('/');
  if (slash <= 0 || !clipId) return null;
  return { gameId: head.slice(0, slash), stationId: head.slice(slash + 1), clipId };
}

/** Filter pills only where DJ, ads, or skits are their own cues. A station-ID row is not enough. */
export function stationSplitsCues(clips: readonly Pick<CueClip, 'type' | 'introStart' | 'outroEnd' | 'glued'>[]): boolean {
  return clips.some((clip) => SPLIT_TYPES.has(clip.type) || clipHasGluedTalk(clip));
}

export interface CueCapabilities {
  splitCues: boolean;
  dj: boolean;
  genericDj: boolean;
  ads: boolean;
  ids: boolean;
  promos: boolean;
}

export function cueCapabilities(clips: readonly Pick<CueClip, 'type' | 'introStart' | 'outroEnd' | 'glued'>[]): CueCapabilities {
  let dj = false;
  let genericDj = false;
  let ads = false;
  let ids = false;
  let promos = false;
  for (const clip of clips) {
    if (clip.type === 'song') {
      if (clipHasGluedTalk(clip)) dj = true;
      continue;
    }
    if (clip.type === 'dj-tied') dj = true;
    else if (clip.type === 'dj-generic' || clip.type === 'stinger') {
      dj = true;
      genericDj = true;
    } else if (clip.type === 'ad') ads = true;
    else if (clip.type === 'id') ids = true;
    else promos = true;
  }
  return {
    splitCues: dj || ads || promos,
    dj,
    genericDj,
    ads,
    ids,
    promos,
  };
}

/** The one game a schema-2 station id belonged to, or null when it is missing or would be a guess. */
export function gameIdForSchema2(stationId: string): string | null {
  const hits = Object.entries(SCHEMA2_STATIONS).filter(([, ids]) => ids.includes(stationId));
  return hits.length === 1 ? hits[0][0] : null;
}

export function splitTrackTitle(raw: string): { artist: string; title: string } | null {
  const match = /^(.+?) [-—–] (.+)$/.exec(raw.trim());
  if (!match) return null;
  return { artist: match[1].trim(), title: match[2].trim() };
}

export function isStationIdent(title: string): boolean {
  return /intro|ident|station id/i.test(title);
}

export function customArtwork(gameId: string, stationId: string, hasLogo: boolean): string {
  return hasLogo ? `/logos/${gameId}/${stationId}.webp` : `/games/${gameId}.png`;
}

/**
 * A track whose start sits inside a skip is dropped.
 * A track that runs into a skip ends at that skip's start. Nothing under 5s is kept.
 */
export function cueSpanAgainstSkip(
  start: number,
  end: number,
  skip: readonly SkipRange[] | undefined,
): { start: number; end: number } | null {
  if (!(end > start)) return null;
  const ranges = [...(skip ?? [])].filter((range) => range[1] > range[0]).sort((a, b) => a[0] - b[0]);
  for (const [from, to] of ranges) {
    if (start >= from && start < to) return null;
  }
  let clipped = end;
  for (const [from] of ranges) {
    if (start < from && clipped > from) clipped = from;
  }
  if (!(clipped > start) || clipped - start < MIN_CUE_SECONDS) return null;
  return { start, end: clipped };
}

export interface BuiltCue {
  id: string;
  type: 'song' | 'id';
  start: number;
  end: number;
  title: string;
  artist: string;
  hash: string;
}

/** Song spans from a published tracklist, with skip ranges and tiny fragments removed. */
export function cuesFromTracklist(
  tracks: readonly { t: number; title: string }[],
  duration: number,
  stationName: string,
  skip: readonly SkipRange[] | undefined,
): { cues: BuiltCue[]; dropped: string[] } {
  const used = new Set<string>();
  const cues: BuiltCue[] = [];
  const dropped: string[] = [];
  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    if (!track) continue;
    const next = tracks[i + 1];
    const start = Number(track.t);
    const rawEnd = next ? Number(next.t) : duration;
    const raw = String(track.title ?? '');
    const span = cueSpanAgainstSkip(start, rawEnd, skip);
    if (!span) {
      dropped.push(`${raw || '(untitled)'} @${start}`);
      continue;
    }
    const split = splitTrackTitle(raw);
    const intro = !split && isStationIdent(raw);
    const title = split ? split.title : raw;
    const artist = split ? split.artist : stationName;
    cues.push({
      id: intro ? `id${i}` : `s${i}`,
      type: intro ? 'id' : 'song',
      start: Math.round(span.start * 1000) / 1000,
      end: Math.round(span.end * 1000) / 1000,
      title,
      artist,
      hash: uniqueSongHash(artist, title, used),
    });
  }
  return { cues, dropped };
}
