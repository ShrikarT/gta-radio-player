import { clipPlayRange, type ContentFilter, type CueClip, type QueueItem, type RepeatMode } from './queue';
export { clipPlayRange, itemSpan } from './queue';

export type SleepMode = 'off' | '15' | '30' | '45' | '60' | 'end-of-song';

export function sleepDeadlineMs(mode: SleepMode, nowMs: number): number {
  if (mode === 'off' || mode === 'end-of-song') return 0;
  const mins = Number(mode);
  return Number.isFinite(mins) && mins > 0 ? nowMs + mins * 60_000 : 0;
}

export function isSleepDue(mode: SleepMode, endsAtMs: number, nowMs: number, trackEnded: boolean): boolean {
  if (mode === 'off') return false;
  if (mode === 'end-of-song') return trackEnded;
  return endsAtMs > 0 && nowMs >= endsAtMs;
}

export function formatSleepRemaining(endsAtMs: number, nowMs: number): string {
  const secs = Math.ceil(Math.max(0, endsAtMs - nowMs) / 1000);
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function nextIndexOnAdvance(index: number, length: number, repeat: RepeatMode): number | null {
  if (length <= 0) return null;
  if (repeat === 'one') return index;
  if (repeat === 'off' && index >= length - 1) return null;
  return (index + 1) % length;
}

/** Same-file handoff: if the playhead is already this close, do not seek again. */
export const SAME_FILE_SLACK_S = 0.3;

export function shouldSeekFile(currentTime: number | null, target: number, slack = SAME_FILE_SLACK_S): boolean {
  if (currentTime === null || !Number.isFinite(currentTime) || !Number.isFinite(target)) return true;
  return Math.abs(currentTime - target) > slack;
}

/**
 * A seek to `target` has landed when the file clock is already there.
 * Until it has, the clock still shows the clip the listener just left.
 */
export function fileTimeMatchesTarget(fileTime: number | null, target: number, slack = 2): boolean {
  if (fileTime === null || !Number.isFinite(fileTime) || !Number.isFinite(target)) return false;
  return Math.abs(fileTime - target) <= slack;
}

export type SameFileTuneAction = 'seek' | 'hold' | 'reload';

/**
 * Rapid next/prev on one recording must not reopen the file. Reopening aborts the
 * header download and the aborted request is easy to mistake for a broken file.
 * Seek once metadata is in; otherwise keep the in-flight load and apply the latest start later.
 */
export function sameFileTuneAction(input: {
  sameUrl: boolean;
  forceReload: boolean;
  hasError: boolean;
  srcAssigned: boolean;
  haveMetadata: boolean;
}): SameFileTuneAction {
  if (!input.sameUrl || input.forceReload || input.hasError || !input.srcAssigned) return 'reload';
  return input.haveMetadata ? 'seek' : 'hold';
}

/** MEDIA_ERR_ABORTED. Setting a new src fires this for the load that was cancelled. */
export function isAbortedMediaError(code: number | undefined): boolean {
  return code === 1;
}

/** A second element should open a file only when the next clip is a different recording. */
export function shouldWarmFile(playingYt: string | null, nextYt: string | null): boolean {
  return !!nextYt && nextYt !== playingYt;
}

/**
 * Which recordings a muted element may prefetch.
 * The same file must not be opened again: every element downloads the moov from byte 0,
 * and on these stations that header is megabytes. A prefetch that starts before the
 * current file can play competes with the bytes the listener is waiting on. One other
 * recording at a time, and only once this one is already playing.
 */
export function warmTargets(input: {
  playingYt: string | null;
  playingReady: boolean;
  nextYt: string | null;
  prevYt: string | null;
}): { next: string | null; prev: string | null } {
  if (!input.playingReady) return { next: null, prev: null };
  const next = shouldWarmFile(input.playingYt, input.nextYt) ? input.nextYt : null;
  const prev = next ? null : shouldWarmFile(input.playingYt, input.prevYt) ? input.prevYt : null;
  return { next, prev };
}

/** Milliseconds until the clip ends, at the given playback rate. */
export function clipEndDelayMs(offset: number, span: number, rate = 1): number {
  const speed = rate > 0 && Number.isFinite(rate) ? rate : 1;
  const remain = Math.max(0, span - Math.max(0, offset));
  return Math.round((remain / speed) * 1000);
}

export function indexAtFileTime(
  clips: ReadonlyMap<string, CueClip>,
  queue: readonly QueueItem[],
  fileTime: number,
  includeGlued = false,
): number {
  let containing = -1;
  let upcoming = -1;
  let upcomingStart = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const clip = clips.get(queue[i].key) ?? clips.get(`${queue[i].stationId}:${queue[i].clipId}`);
    if (!clip) continue;
    const range = clipPlayRange(clip, includeGlued);
    if (fileTime >= range.start && fileTime < range.end) containing = i;
    else if (range.start >= fileTime && range.start < upcomingStart) {
      upcoming = i;
      upcomingStart = range.start;
    }
  }
  if (containing >= 0) return containing;
  if (upcoming >= 0) return upcoming;
  return 0;
}

/**
 * Stations whose cues are not split (San Andreas) always play the full broadcast.
 * A Songs-only choice saved on Vice City must not drop their station IDs.
 */
export function effectiveFilter(splitCues: boolean, filter: ContentFilter): ContentFilter {
  return splitCues ? filter : 'full';
}

/** Advance only when the playhead has reached the clip. Otherwise re-arm, or wait if the seek has not landed. */
export function clipEndAction(fileTime: number | null, clipStart: number, clipEnd: number): 'advance' | 'rearm' | 'wait' {
  if (fileTime === null || !Number.isFinite(fileTime) || !Number.isFinite(clipStart) || !Number.isFinite(clipEnd)) return 'wait';
  const offset = fileTime - clipStart;
  if (offset >= clipEnd - clipStart) return 'advance';
  if (offset >= 0) return 'rearm';
  return 'wait';
}

/**
 * After a shuffle pass ends, the rebuilt queue must not open on the song that just finished.
 */
export function shuffleWrapIndex(queue: readonly { key: string }[], previousKey: string | null, delta: number): number {
  if (!queue.length) return 0;
  if (delta < 0) return queue.length - 1;
  if (previousKey && queue[0]?.key === previousKey && queue.length > 1) return 1;
  return 0;
}

export function songSlug(artist: string, title: string): string {
  const raw = `${artist} ${title}`
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (raw || 'song').slice(0, 72);
}

export function stableSongKey(stationId: string, artist: string, title: string): string {
  return `${stationId}:${songSlug(artist, title)}`;
}

export function isStableSongId(id: string): boolean {
  return /^[a-z0-9-]+:[a-z0-9-]+$/.test(id) && !/^(r\d+-song|s\d+|id\d+)$/.test(id.split(':')[1] ?? id);
}

/** A unique slug for one cue. Collisions in the same station get -2, -3, … */
export function uniqueSongHash(artist: string, title: string, used: Set<string>): string {
  const base = songSlug(artist, title);
  let hash = base;
  let n = 2;
  while (used.has(hash)) {
    hash = `${base}-${n}`;
    n += 1;
  }
  used.add(hash);
  return hash;
}
