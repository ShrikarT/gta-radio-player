/** Same generator the station shuffle uses. Kept here so this repo does not ship the clip player. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

import generatedStations from './custom-stations.json';

/**
 * Music stations with a Custom cue file. Written by scripts/build-custom-cues.ts.
 * Talk stations and stations without a usable tracklist are omitted.
 */
export const CUSTOM_STATIONS: Record<string, readonly string[]> = generatedStations;

export function customStationIds(gameId: string): readonly string[] {
  return CUSTOM_STATIONS[gameId] ?? [];
}

export function isCustomStation(gameId: string, stationId: string): boolean {
  return customStationIds(gameId).includes(stationId);
}

export function allCustomStations(): { game: string; stationId: string }[] {
  return Object.entries(CUSTOM_STATIONS).flatMap(([game, ids]) => ids.map((stationId) => ({ game, stationId })));
}

export type CueType =
  | 'song'
  | 'dj-tied'
  | 'dj-generic'
  | 'ad'
  | 'promo'
  | 'skit'
  | 'id'
  | 'stinger'
  | 'news'
  | 'weather'
  | 'unlabeled';

export interface GluedSegment {
  id: string;
  type: CueType;
  role: 'intro' | 'outro';
  start: number;
  end: number;
  title?: string;
  text?: string;
}

export interface CueClip {
  id: string;
  /** Game this cue belongs to. Required once the same station id exists in more than one game. */
  gameId: string;
  stationId: string;
  type: CueType;
  /** Seconds into the station's long recording. */
  start: number;
  end: number;
  title: string;
  artist: string;
  hash: string;
  /** Full transcript. Shown only as a tooltip, never as the row title. */
  text?: string;
  glueTo?: string;
  glueRole?: 'intro' | 'outro';
  /** Optional DJ/ID intro start (< start) glued onto this song clip. */
  introStart?: number;
  /** Optional DJ/ID outro end (> end) glued onto this song clip. */
  outroEnd?: number;
  /** Glued DJ/ID segments attached to this host song clip. */
  glued?: GluedSegment[];
}

export type OrderMode = 'in-order' | 'shuffle';
export type ContentFilter = 'full' | 'songs-dj' | 'songs';
export type BackgroundMode = 'art' | 'blurred' | 'station' | 'game' | 'plain';
export type DjAmount = 'none' | 'some' | 'a-lot';
export type RepeatMode = 'off' | 'one' | 'all';

export interface BreakFilters {
  dj: boolean;
  ads: boolean;
  ids: boolean;
  promos: boolean;
}

export const FULL_BREAKS: BreakFilters = { dj: true, ads: true, ids: true, promos: true };
export const SONGS_DJ_BREAKS: BreakFilters = { dj: true, ads: false, ids: true, promos: false };
export const SONGS_ONLY_BREAKS: BreakFilters = { dj: false, ads: false, ids: false, promos: false };

export function breaksForFilter(filter: ContentFilter): BreakFilters {
  if (filter === 'songs') return { ...SONGS_ONLY_BREAKS };
  if (filter === 'songs-dj') return { ...SONGS_DJ_BREAKS };
  return { ...FULL_BREAKS };
}

export function presetForBreaks(breaks: BreakFilters): ContentFilter | null {
  if (breaks.dj && breaks.ads && breaks.ids && breaks.promos) return 'full';
  if (breaks.dj && !breaks.ads && breaks.ids && !breaks.promos) return 'songs-dj';
  if (!breaks.dj && !breaks.ads && !breaks.ids && !breaks.promos) return 'songs';
  return null;
}

export interface QueueItem {
  gameId: string;
  stationId: string;
  clipId: string;
  key: string;
}

export interface SongGroup {
  stationId: string;
  songId: string;
  /** Intros, the song, outros, then the break that followed the song in the recording. */
  clips: CueClip[];
}

const SONGS_DJ = new Set<CueType>(['song', 'dj-tied', 'dj-generic', 'id', 'stinger']);

export function clipKey(gameId: string, stationId: string, clipId: string): string {
  return `${gameId}/${stationId}:${clipId}`;
}

export function clipHasGluedTalk(
  clip: Pick<CueClip, 'type' | 'introStart' | 'outroEnd' | 'glued'>,
): boolean {
  return (
    clip.type === 'song' &&
    (clip.introStart !== undefined || clip.outroEnd !== undefined || (clip.glued?.length ?? 0) > 0)
  );
}

export function includesGluedTalk(filter: ContentFilter | BreakFilters): boolean {
  if (typeof filter === 'string') return filter !== 'songs';
  return filter.dj;
}

export function clipPlayRange(
  clip: Pick<CueClip, 'type' | 'start' | 'end' | 'introStart' | 'outroEnd'>,
  includeGlued: boolean,
): { start: number; end: number } {
  if (!includeGlued || clip.type !== 'song') {
    return { start: clip.start, end: clip.end };
  }
  const start = clip.introStart !== undefined && clip.introStart < clip.start ? clip.introStart : clip.start;
  const end = clip.outroEnd !== undefined && clip.outroEnd > clip.end ? clip.outroEnd : clip.end;
  return { start, end };
}

export function itemSpan(
  clip: Pick<CueClip, 'type' | 'start' | 'end' | 'introStart' | 'outroEnd'>,
  includeGlued = false,
): number {
  const { start, end } = clipPlayRange(clip, includeGlued);
  return Math.max(0, end - start);
}

export function gluedTalkNote(
  clip: Pick<CueClip, 'type' | 'glued' | 'introStart' | 'outroEnd' | 'start' | 'end'>,
): string | null {
  if (clip.type !== 'song') return null;
  const hasIntro = (clip.introStart !== undefined && clip.introStart < clip.start) || !!clip.glued?.some((g) => g.role === 'intro');
  const hasOutro = (clip.outroEnd !== undefined && clip.outroEnd > clip.end) || !!clip.glued?.some((g) => g.role === 'outro');
  if (hasIntro && hasOutro) return '+DJ intro & outro';
  if (hasIntro) return '+DJ intro';
  if (hasOutro) return '+DJ outro';
  return null;
}

export function gluedTalkTooltip(clip: Pick<CueClip, 'title' | 'glued'>): string {
  const segs = clip.glued ?? [];
  if (!segs.length) return clip.title;
  const lines = segs.map((g) => {
    const tag = g.role === 'outro' ? 'DJ outro' : 'DJ intro';
    const body = g.text?.trim() || g.title?.trim() || '';
    return body ? `${tag}: ${body}` : tag;
  });
  return [clip.title, ...lines].filter(Boolean).join('\n');
}

export function resolveClipIdAlias(
  clips: readonly CueClip[],
  clipId: string,
  aliases?: Readonly<Record<string, string>>,
): string {
  if (clips.some((c) => c.id === clipId)) return clipId;
  const aliased = aliases?.[clipId];
  if (aliased && clips.some((c) => c.id === aliased)) return aliased;
  for (const clip of clips) {
    if (clip.glued?.some((g) => g.id === clipId)) return clip.id;
  }
  return clipId;
}

/** Shared clip filter predicate used by both queue generation and Tracklist rendering. */
export function clipAllowed(clip: Pick<CueClip, 'type'>, filter: ContentFilter | BreakFilters): boolean {
  if (typeof filter === 'string') {
    if (filter === 'full') return true;
    if (filter === 'songs') return clip.type === 'song';
    return SONGS_DJ.has(clip.type);
  }
  if (clip.type === 'song') return true;
  if (clip.type === 'dj-tied' || clip.type === 'dj-generic' || clip.type === 'stinger') return filter.dj;
  if (clip.type === 'ad') return filter.ads;
  if (clip.type === 'id') return filter.ids;
  return filter.promos;
}

/**
 * One group per song, in recording order.
 * Tied intros and outros travel with the song they name (`glueTo`), even if a
 * label sits a step away from it. Other clips stay in the break after the song
 * they followed. Clips before the first song are the lead.
 */
export function songGroups(
  clips: readonly CueClip[],
  aliases?: Readonly<Record<string, string>>,
): { lead: CueClip[]; groups: SongGroup[] } {
  const songs = clips.filter((c) => c.type === 'song');
  const songIds = new Set(songs.map((s) => s.id));
  const groups = new Map<string, SongGroup>();
  for (const song of songs) {
    groups.set(song.id, { stationId: song.stationId, songId: song.id, clips: [] });
  }
  const lead: CueClip[] = [];
  let current: SongGroup | null = null;
  for (const clip of clips) {
    if (clip.type === 'dj-tied' && clip.glueTo) {
      const targetId = songIds.has(clip.glueTo) ? clip.glueTo : aliases?.[clip.glueTo];
      if (targetId && songIds.has(targetId)) {
        groups.get(targetId)!.clips.push(clip);
        continue;
      }
    }
    if (clip.type === 'song') {
      current = groups.get(clip.id)!;
      current.clips.push(clip);
      continue;
    }
    if (!current) lead.push(clip);
    else current.clips.push(clip);
  }
  for (const group of groups.values()) {
    const intros = group.clips.filter((c) => c.type === 'dj-tied' && c.glueRole !== 'outro');
    const song = group.clips.find((c) => c.type === 'song');
    const outros = group.clips.filter((c) => c.type === 'dj-tied' && c.glueRole === 'outro');
    const rest = group.clips.filter((c) => c.type !== 'song' && c.type !== 'dj-tied');
    group.clips = [...intros, ...(song ? [song] : []), ...outros, ...rest];
  }
  return { lead, groups: songs.map((s) => groups.get(s.id)!) };
}

function emit(clips: readonly CueClip[], filter: ContentFilter | BreakFilters): QueueItem[] {
  return clips.filter((c) => clipAllowed(c, filter)).map((c) => ({
    gameId: c.gameId,
    stationId: c.stationId,
    clipId: c.id,
    key: clipKey(c.gameId, c.stationId, c.id),
  }));
}

function shuffleGroups(groups: readonly SongGroup[], seed: number): SongGroup[] {
  const out = groups.slice();
  const rnd = mulberry32(seed >>> 0);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function filterGroupForDjAmount(
  clips: readonly CueClip[],
  filter: ContentFilter | BreakFilters,
  djAmount: DjAmount,
  keepGenericDj: boolean,
): CueClip[] {
  const allowed = clips.filter((c) => clipAllowed(c, filter));
  if (djAmount === 'a-lot') return allowed;
  if (djAmount === 'none') return allowed.filter((c) => c.type !== 'dj-generic');
  let keptOne = false;
  return allowed.filter((c) => {
    if (c.type !== 'dj-generic') return true;
    if (!keepGenericDj || keptOne) return false;
    keptOne = true;
    return true;
  });
}

export function buildStationQueue(
  clips: readonly CueClip[],
  order: OrderMode,
  filter: ContentFilter | BreakFilters,
  seed = 1,
  djAmount: DjAmount = 'a-lot',
): QueueItem[] {
  const { lead, groups } = songGroups(clips);
  if (order !== 'shuffle') {
    return [...emit(lead, filter), ...groups.flatMap((g) => emit(g.clips, filter))];
  }
  const ordered = shuffleGroups(groups, seed);
  let sinceDj = 1;
  return ordered.flatMap((g) => {
    const hasGenericDj = g.clips.some((c) => c.type === 'dj-generic' && clipAllowed(c, filter));
    const keepGenericDj = hasGenericDj && sinceDj >= 1;
    if (hasGenericDj) sinceDj = keepGenericDj ? 0 : sinceDj + 1;
    else sinceDj += 1;
    return filterGroupForDjAmount(g.clips, filter, djAmount, keepGenericDj).map((c) => ({
      gameId: c.gameId,
      stationId: c.stationId,
      clipId: c.id,
      key: clipKey(c.gameId, c.stationId, c.id),
    }));
  });
}

/** Songs (with tied DJ talk) and standalone non-song clips from several stations. */
export function buildMixtapeQueue(
  catalogs: ReadonlyMap<string, readonly CueClip[]>,
  songs: readonly { gameId: string; stationId: string; clipId: string }[],
  order: OrderMode,
  seed = 1,
  aliases?: ReadonlyMap<string, Readonly<Record<string, string>>>,
): QueueItem[] {
  const stationSongGroups = new Map<string, Map<string, SongGroup>>();
  const stationClipMap = new Map<string, Map<string, CueClip>>();
  const groups: SongGroup[] = [];
  const seenResolved = new Set<string>();

  for (const ref of songs) {
    const stationKey = `${ref.gameId}/${ref.stationId}`;
    const clips = catalogs.get(stationKey);
    if (!clips) continue;
    const stationAliases = aliases?.get(stationKey);
    const resolvedId = resolveClipIdAlias(clips, ref.clipId, stationAliases);
    const dedupKey = `${stationKey}:${resolvedId}`;
    if (seenResolved.has(dedupKey)) continue;
    seenResolved.add(dedupKey);

    let bySong = stationSongGroups.get(stationKey);
    if (!bySong) {
      bySong = new Map(songGroups(clips, stationAliases).groups.map((g) => [g.songId, g]));
      stationSongGroups.set(stationKey, bySong);
    }

    const group = bySong.get(resolvedId);
    if (group) {
      groups.push({
        ...group,
        clips: group.clips.filter((c) => c.type === 'song' || c.type === 'dj-tied'),
      });
      continue;
    }

    let byClip = stationClipMap.get(stationKey);
    if (!byClip) {
      byClip = new Map(clips.map((c) => [c.id, c]));
      stationClipMap.set(stationKey, byClip);
    }
    const clip = byClip.get(resolvedId);
    if (clip && clip.type !== 'song') {
      groups.push({
        stationId: clip.stationId,
        songId: clip.id,
        clips: [clip],
      });
    }
  }

  const ordered = order === 'shuffle' ? shuffleGroups(groups, seed) : groups;
  return ordered.flatMap((g) => emit(g.clips, 'full'));
}

export function songIdsInOrder(clips: readonly CueClip[]): string[] {
  return clips.filter((c) => c.type === 'song').map((c) => c.id);
}

/** No song id appears twice before every song in the pass has played. */
export function shuffleRepeatsEarly(items: readonly QueueItem[], clips: readonly CueClip[]): string | null {
  const songs = new Set(clips.filter((c) => c.type === 'song').map((c) => c.id));
  const seen = new Set<string>();
  for (const item of items) {
    if (!songs.has(item.clipId)) continue;
    if (seen.has(item.clipId)) return item.clipId;
    seen.add(item.clipId);
    if (seen.size === songs.size) break;
  }
  return null;
}

/** Return a shallow copy with the item at `from` moved to `to`. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const copy = items.slice();
  if (from < 0 || from >= copy.length || to < 0 || to >= copy.length || from === to) return copy;
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved);
  return copy;
}

/** Append an item to the user's Up Next queue. */
export function enqueueUpNext(upNext: readonly QueueItem[], item: QueueItem): QueueItem[] {
  return [...upNext, item];
}

export interface PlaybackNextResult {
  source: 'repeat-one' | 'up-next' | 'queue' | 'end';
  item: QueueItem | null;
  nextIndex: number;
  remainingUpNext: QueueItem[];
}

/**
 * Decide what plays next when advancing:
 * 1. `repeat === 'one'` loops the active item without consuming Up Next.
 * 2. User-queued `upNext` items always play before resuming `queue`.
 * 3. Otherwise advance `queue` according to `repeat` (`'all'` wraps, `'off'` stops at end).
 */
export function consumePlaybackNext(
  queue: readonly QueueItem[],
  index: number,
  upNext: readonly QueueItem[],
  repeat: RepeatMode,
  activeItem: QueueItem | null = queue[index] ?? null,
): PlaybackNextResult {
  if (repeat === 'one' && activeItem) {
    return { source: 'repeat-one', item: activeItem, nextIndex: index, remainingUpNext: upNext.slice() };
  }
  if (upNext.length > 0) {
    return {
      source: 'up-next',
      item: upNext[0],
      nextIndex: index,
      remainingUpNext: upNext.slice(1),
    };
  }
  if (!queue.length) {
    return { source: 'end', item: null, nextIndex: 0, remainingUpNext: [] };
  }
  if (repeat === 'off' && index >= queue.length - 1) {
    return { source: 'end', item: null, nextIndex: index, remainingUpNext: [] };
  }
  const nextIndex = (index + 1) % queue.length;
  return { source: 'queue', item: queue[nextIndex] ?? null, nextIndex, remainingUpNext: [] };
}
