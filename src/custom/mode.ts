import './custom.css';

/** Station art shipped with this player. Retina backdrops stay on the hosted site. */
function stationBackdropSrc(gameId: string, stationId: string): string {
  return `/logos/${gameId}/${stationId}.webp`;
}

import { games } from '../data/stations';
import {
  buildMixtapeQueue,
  buildStationQueue,
  clipAllowed,
  clipKey,
  clipPlayRange,
  consumePlaybackNext,
  customStationIds,
  enqueueUpNext,
  gluedTalkNote,
  gluedTalkTooltip,
  isCustomStation,
  itemSpan,
  moveItem,
  presetForBreaks,
  resolveClipIdAlias,
  type BackgroundMode,
  type BreakFilters,
  type CueClip,
  type QueueItem,
  type RepeatMode,
} from './queue';
import { cueCapabilities, gameShortName, gameStationKey, parseClipRef } from './cues';
import {
  clipEndAction,
  clipEndDelayMs,
  fileTimeMatchesTarget,
  warmTargets,
  formatSleepRemaining,
  indexAtFileTime,
  shuffleWrapIndex,
  sleepDeadlineMs,
  songSlug,
  isSleepDue,
  type SleepMode,
} from './playback';
import { presentClip, STATION_HOSTS, type PresentedClip } from './present';
import { buildCustomShareUrl, type CustomShare } from './share';
import {
  activeMixtape,
  createMixtape,
  CUSTOM_STORE,
  CUSTOM_UPNEXT_STORE,
  DEFAULT_MIXTAPE_ID,
  DEFAULT_MIXTAPE_NAME,
  deleteMixtape,
  migrateMixtape,
  parseNamedMixtapeImport,
  parseSaved,
  parseUpNext,
  renameMixtape,
  serializeMixtapeExport,
  serializeSaved,
  serializeUpNext,
  setActiveMixtapeItems,
  switchMixtape,
  type CustomSaved,
} from './store';

interface Catalog {
  game: string;
  stationId: string;
  name: string;
  yt: string;
  artwork: string;
  aliases?: Record<string, string>;
  clips: CueClip[];
}

type PresentedWithHost = PresentedClip & { host?: string; subtitle?: string };
type QuickFilter = 'all' | 'songs' | 'dj' | 'breaks';

export interface CustomHost {
  stationId: () => string | null;
  gameId: () => string;
  setSongLabel: (text: string) => void;
  setPaused: (paused: boolean) => void;
  render: () => void;
  hideNotice: () => void;
  tuneFile: (yt: string, seconds: number) => void;
  seekFile: (seconds: number) => void;
  pauseFile: () => void;
  fileTime: () => Promise<number | null>;
  setBackdrop: (kind: BackgroundMode, src: string) => void;
  clearBackdrop: () => void;
  bgMode?: () => BackgroundMode;
  setBgMode?: (mode: BackgroundMode, persist?: boolean, stationSrc?: string) => void;
  setStationLogo?: (src: string) => void;
  closeBgMenu?: () => void;
  syncTransport: () => void;
  /** Mark the page started and select this station without starting Live audio. */
  arm: (stationId: string) => void;
  /** Switch game + station in host state without starting Live audio. */
  switchStation?: (gameId: string, stationId: string) => void;
  /** Start Live for the current station. Custom has already stored mode live. */
  begin: () => void;
  gameShort: () => string;
  setLevel: (level: number, persist: boolean) => void;
  level: () => number;
  isMuted?: () => boolean;
  toggleMute?: () => void;
  volumeEnabled: () => boolean;
  ytFor: (gameId: string, stationId: string) => string | null;
  rate: () => number;
  reportPosition: (offset: number, span: number) => void;
}

export interface CustomController {
  isActive: () => boolean;
  /** True when Custom took the tune and Live must not start. */
  handleTune: (stationId: string) => boolean;
  leave: () => void;
  sync: () => void;
  syncVolume: () => void;
  next: () => void;
  prev: () => void;
  pause: () => void;
  resume: () => void;
  seekFileTime: (fileSeconds: number) => void;
  seekBy: (deltaSeconds: number) => void;
  onClock: (fileSeconds: number) => void;
  onTrackEnded: () => void;
  recover: () => void;
  stationArtwork: () => string | null;
  mediaTitle: () => { title: string; artist: string; album?: string; artworkType?: string } | null;
  onRate: () => void;
  applyShare: (share: CustomShare) => void;
  isShared: () => boolean;
  closePopovers: () => void;
  openPickerForGame: (gameId: string) => void;
}

const ICONS = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.2v14H7zM13.8 5H17v14h-3.2z" fill="currentColor"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h2v12H6zM19 6v12L9 12 19 6z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 6h2v12h-2zM5 6l10 6-10 6V6z" fill="currentColor"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  heartOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" fill="currentColor"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3h5v5M21 3l-7 7M4 18h3.2c1.8 0 2.9-.9 4.2-2.6M16 21h5v-5M21 21l-7-7M4 6h3.2c1.8 0 2.9.9 4.2 2.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  repeatAll: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  repeatOne: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 10.5l1.5-1v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  grip: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="5.5" cy="3.5" r="1.2" fill="currentColor"/><circle cx="10.5" cy="3.5" r="1.2" fill="currentColor"/><circle cx="5.5" cy="8" r="1.2" fill="currentColor"/><circle cx="10.5" cy="8" r="1.2" fill="currentColor"/><circle cx="5.5" cy="12.5" r="1.2" fill="currentColor"/><circle cx="10.5" cy="12.5" r="1.2" fill="currentColor"/></svg>',
  upnext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h10M17 15l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chevronDown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chevronUp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 15l-6-6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  volHigh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.18"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  volMute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.18"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
};

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));
}

function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function readStore(): CustomSaved {
  try {
    return parseSaved(localStorage.getItem(CUSTOM_STORE));
  } catch {
    return parseSaved(null);
  }
}

function writeStore(state: CustomSaved): void {
  try {
    localStorage.setItem(CUSTOM_STORE, serializeSaved(state));
  } catch {
    /* private mode */
  }
}

function readUpNextStore(): QueueItem[] {
  try {
    return parseUpNext(localStorage.getItem(CUSTOM_UPNEXT_STORE));
  } catch {
    return [];
  }
}

function writeUpNextStore(items: readonly QueueItem[]): void {
  try {
    localStorage.setItem(CUSTOM_UPNEXT_STORE, serializeUpNext(items));
  } catch {
    /* private mode */
  }
}

export function mountCustom(host: CustomHost, hasInitialShare = false): CustomController {
  let saved = readStore();
  // Bug #1: Site MUST boot in Live Mode unless URL has a #custom= share link.
  if (!hasInitialShare) saved.mode = 'live';

  const catalogs = new Map<string, Catalog>();
  const clipsOf = new Map<string, Map<string, CueClip>>();
  const inflight = new Map<string, Promise<Catalog>>();
  let active = false;
  let paused = false;
  let minimized = false;
  let prevMinUi = false;
  let pickerMode = false;
  let customizeOpen = false;
  let openMenu: 'dj' | 'sleep' | null = null;
  let stationsOpen = false;
  let stationsReturn: HTMLElement | null = null;
  let stationsGameId = saved.gameId;
  let upNextDesktopOpen = true;
  let quickFilter: QuickFilter = 'all';
  let queue: QueueItem[] = [];
  let upNext: QueueItem[] = hasInitialShare ? [] : readUpNextStore();
  let activeOverride: QueueItem | null = null;
  let tab: 'list' | 'next' | 'mix' = 'list';
  let listSig = '';
  let upNextSig = '';
  let shownLogo = '';
  let mixFetch = false;
  let armedAt = 0;
  let paintedKey = '';
  let sharedSession = hasInitialShare;
  let mixNotice = '';
  let mixFormMode: 'new' | 'rename' | 'delete' | null = null;
  let shareTimer = 0;
  let leaveTimer = 0;
  let leaveGen = 0;
  let sleepMode: SleepMode = 'off';
  let sleepEndsAt = 0;
  let sleepInterval = 0;
  let sleepFadeTimer = 0;
  let sleepRestoreLevel: number | null = null;
  let suppressClickUntil = 0;
  let scrubPointerId: number | null = null;
  let scrubPreOffset = 0;

  const hudEl = document.getElementById('hud') as HTMLElement;
  const cornerEl = hudEl.querySelector('.corner') as HTMLElement | null;
  const modeSlot = document.getElementById('custom-mode-slot') as HTMLElement | null;
  const bgSlot = document.getElementById('custom-bg-slot') as HTMLElement | null;
  const bgCycleEl = document.getElementById('bg-cycle') as HTMLElement | null;
  const bgMenuEl = document.getElementById('bg-menu') as HTMLElement | null;
  const volEl = document.getElementById('volume') as HTMLElement | null;
  const pill = document.getElementById('mode-switch') as HTMLElement;
  const liveBtn = document.getElementById('mode-live') as HTMLButtonElement;
  const customBtn = document.getElementById('mode-custom') as HTMLButtonElement;
  const stage = document.getElementById('custom-stage') as HTMLElement;
  const workspace = document.getElementById('custom-workspace') as HTMLElement;
  const stationsBtn = document.getElementById('custom-stations-btn') as HTMLButtonElement;
  const stationsLogo = document.getElementById('custom-stations-logo') as HTMLImageElement;
  const stationsPop = document.getElementById('custom-stations-pop') as HTMLElement;
  const stationsGamesEl = document.getElementById('custom-stations-games') as HTMLElement;
  const sgPrevBtn = document.getElementById('custom-sg-prev') as HTMLButtonElement | null;
  const sgNextBtn = document.getElementById('custom-sg-next') as HTMLButtonElement | null;
  const stationsCloseBtn = document.getElementById('custom-stations-close') as HTMLButtonElement | null;
  const stationsGridEl = document.getElementById('custom-station-grid') as HTMLElement;
  const listEl = document.getElementById('custom-list') as HTMLElement;
  const upNextEl = document.getElementById('custom-upnext') as HTMLElement;
  const upNextScroll = document.getElementById('custom-upnext-scroll') as HTMLElement;
  const upNextBadge = document.getElementById('custom-upnext-badge') as HTMLElement;
  const clearQueueBtn = document.getElementById('custom-clear-queue') as HTMLButtonElement;
  const upNextToggleBtn = document.getElementById('custom-upnext-toggle') as HTMLButtonElement;
  const minToggleBtn = document.getElementById('custom-min-toggle') as HTMLButtonElement;
  const customizeBtn = document.getElementById('custom-customize-btn') as HTMLButtonElement;
  const customizePop = document.getElementById('custom-customize-pop') as HTMLElement;
  const pills = document.getElementById('custom-pills') as HTMLElement;
  const presetsWrap = document.getElementById('custom-presets-wrap') as HTMLElement | null;
  const breaksWrap = document.getElementById('custom-breaks-wrap') as HTMLElement | null;
  const breaksGroup = document.getElementById('custom-breaks') as HTMLElement | null;
  const djWrap = document.getElementById('custom-dj-wrap') as HTMLElement | null;
  const djBtn = document.getElementById('custom-dj-btn') as HTMLButtonElement | null;
  const djValueEl = document.getElementById('custom-dj-value') as HTMLElement | null;
  const djMenu = document.getElementById('custom-dj-menu') as HTMLElement | null;
  const sleepWrap = document.getElementById('custom-sleep-wrap') as HTMLElement | null;
  const sleepBtn = document.getElementById('custom-sleep-btn') as HTMLButtonElement | null;
  const sleepLabel = document.getElementById('custom-sleep-label') as HTMLElement | null;
  const sleepValueEl = document.getElementById('custom-sleep-value') as HTMLElement | null;
  const sleepMenu = document.getElementById('custom-sleep-menu') as HTMLElement | null;
  const mixTabNameEl = document.getElementById('custom-mix-tab-name') as HTMLElement | null;
  const shellEl = document.getElementById('custom-shell') as HTMLElement | null;
  const headerEl = document.getElementById('custom-header') as HTMLElement | null;
  const playerEl = document.getElementById('custom-player') as HTMLElement | null;
  const shareLabel = document.getElementById('custom-share-label') as HTMLElement | null;
  const mixFileInput = document.getElementById('custom-mix-file') as HTMLInputElement | null;
  const playBtn = document.getElementById('custom-play') as HTMLButtonElement;
  const shuffleBtn = document.getElementById('custom-shuffle') as HTMLButtonElement;
  const repeatBtn = document.getElementById('custom-repeat') as HTMLButtonElement | null;
  const titleEl = document.getElementById('custom-title') as HTMLElement;
  const artistEl = document.getElementById('custom-artist') as HTMLElement;
  const stationEl = document.getElementById('custom-station') as HTMLElement;
  const logoEl = document.getElementById('custom-logo') as HTMLImageElement;
  const heroLogoEl = document.getElementById('custom-hero-logo') as HTMLImageElement;
  const heroKickerEl = document.getElementById('custom-hero-kicker') as HTMLElement;
  const heroTitleEl = document.getElementById('custom-hero-title') as HTMLElement;
  const heroSubEl = document.getElementById('custom-hero-sub') as HTMLElement;
  const heroPlayBtn = document.getElementById('custom-hero-play') as HTMLButtonElement;
  const heroShuffleBtn = document.getElementById('custom-hero-shuffle') as HTMLButtonElement;
  const quickRowEl = document.getElementById('custom-quick-row') as HTMLElement;
  const tableHeadEl = document.getElementById('custom-table-head') as HTMLElement;
  const elapsedEl = document.getElementById('custom-elapsed') as HTMLElement;
  const totalEl = document.getElementById('custom-total') as HTMLElement;
  const timeEl = document.getElementById('custom-time') as HTMLElement;
  const heartBtn = document.getElementById('custom-heart') as HTMLButtonElement;
  const progress = document.getElementById('custom-progress') as HTMLElement;
  const countsEl = document.getElementById('custom-counts') as HTMLElement;
  const volWrap = document.getElementById('custom-vol-wrap') as HTMLElement | null;
  const volMuteBtn = document.getElementById('custom-vol-mute') as HTMLButtonElement | null;
  const volSlider = document.getElementById('custom-vol-slider') as HTMLElement | null;
  const volFill = document.getElementById('custom-vol-fill') as HTMLElement | null;
  const mobileQuery = window.matchMedia('(max-width: 860px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function catalogClips(): Map<string, readonly CueClip[]> {
    const map = new Map<string, readonly CueClip[]>();
    for (const [id, cat] of catalogs) map.set(id, cat.clips);
    return map;
  }

  function currentItem(): QueueItem | null {
    return activeOverride ?? queue[saved.index] ?? null;
  }

  function currentClip(): CueClip | null {
    const item = currentItem();
    if (!item) return null;
    return clipsOf.get(refKey(item.gameId, item.stationId))?.get(item.clipId) ?? null;
  }

  function includeGlued(inMixtape = saved.queue === 'mixtape'): boolean {
    return inMixtape || saved.breaks.dj;
  }

  function rangeFor(clip: CueClip, inMixtape = saved.queue === 'mixtape'): { start: number; end: number } {
    return clipPlayRange(clip, includeGlued(inMixtape));
  }

  function spanFor(clip: CueClip, inMixtape = saved.queue === 'mixtape'): number {
    return itemSpan(clip, includeGlued(inMixtape));
  }

  function catalogAliases(): Map<string, Readonly<Record<string, string>>> {
    const map = new Map<string, Readonly<Record<string, string>>>();
    for (const [id, cat] of catalogs) {
      if (cat.aliases) map.set(id, cat.aliases);
    }
    return map;
  }

  function stamp(): void {
    const clip = currentClip();
    if (clip) saved.file = rangeFor(clip).start + saved.offset;
  }

  function persist(): void {
    stamp();
    if (!sharedSession) writeStore(saved);
  }

  function persistUpNext(): void {
    if (!sharedSession) writeUpNextStore(upNext);
  }

  function refKey(gameId: string, stationId: string): string {
    return gameStationKey(gameId, stationId);
  }

  function songMap(gameId: string, stationId: string): Map<string, CueClip> {
    const songs = new Map<string, CueClip>();
    const stationClips = clipsOf.get(refKey(gameId, stationId));
    if (stationClips) for (const item of stationClips.values()) if (item.type === 'song') songs.set(item.id, item);
    return songs;
  }

  function gameName(game: string | undefined): string {
    return gameShortName(game) ?? host.gameShort();
  }

  function stationNameFor(gameId: string, stationId: string): string {
    const cat = catalogs.get(refKey(gameId, stationId));
    if (cat) return cat.name;
    return games.find((g) => g.id === gameId)?.stations.find((s) => s.id === stationId)?.name ?? stationId;
  }

  function present(clip: CueClip): PresentedWithHost {
    return presentClip(clip, songMap(clip.gameId, clip.stationId)) as PresentedWithHost;
  }

  function dedupeSegments(...parts: (string | undefined)[]): string {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const part of parts) {
      if (!part) continue;
      for (const seg of part.split(' · ')) {
        const trimmed = seg.trim();
        if (!trimmed) continue;
        const key = trimmed.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(trimmed);
      }
    }
    return out.join(' · ');
  }

  function clipSubtitle(clip: CueClip, view: PresentedWithHost): string {
    if (clip.type === 'song') return clip.artist || stationNameFor(clip.gameId, clip.stationId);
    const catName = stationNameFor(clip.gameId, clip.stationId);
    if (view.host && view.subtitle) {
      const prefix = `${catName} · `;
      const kind = view.subtitle.startsWith(prefix) ? view.subtitle.slice(prefix.length) : view.subtitle;
      const joined = dedupeSegments(view.host, kind);
      if (joined) return joined;
    }
    if (view.host) return dedupeSegments(view.host);
    if (view.subtitle) return dedupeSegments(view.subtitle);
    if (clip.artist && clip.artist !== view.title) return dedupeSegments(clip.artist);
    if (clip.type === 'dj-tied' || clip.type === 'dj-generic') return `${catName} · DJ`;
    if (clip.type === 'id') return `${catName} · Station ID`;
    if (clip.type === 'ad') return `${catName} · Commercial`;
    if (clip.type === 'promo') return `${catName} · Promo`;
    if (clip.type === 'skit') return `${catName} · Skit`;
    return catName;
  }

  function mixRefId(clip: CueClip): string {
    return clip.type === 'song' ? songSlug(clip.artist, clip.title) : clip.id;
  }

  function isClipHearted(clip: CueClip): boolean {
    const refId = mixRefId(clip);
    return saved.mixtape.some(
      (row) =>
        row.gameId === clip.gameId &&
        row.stationId === clip.stationId &&
        (row.clipId === refId || row.clipId === clip.id || resolveSongId(clip.gameId, clip.stationId, row.clipId) === clip.id),
    );
  }

  function resolveUpNextItems(): void {
    let changed = false;
    const next: QueueItem[] = [];
    for (const item of upNext) {
      if (!clipsOf.has(refKey(item.gameId, item.stationId))) {
        next.push(item);
        continue;
      }
      const resolvedId = resolveSongId(item.gameId, item.stationId, item.clipId);
      if (resolvedId !== item.clipId) changed = true;
      next.push({
        gameId: item.gameId,
        stationId: item.stationId,
        clipId: resolvedId,
        key: clipKey(item.gameId, item.stationId, resolvedId),
      });
    }
    if (changed) {
      upNext = next;
      upNextSig = '';
      persistUpNext();
    }
  }

  async function loadOne(game: string, id: string): Promise<Catalog> {
    const key = refKey(game, id);
    const hit = catalogs.get(key);
    if (hit) return hit;
    const pending = inflight.get(key);
    if (pending) return pending;
    const job = (async () => {
      const res = await fetch(`/custom/${game}/${id}.json`);
      if (!res.ok) throw new Error(`cue ${game}/${id}`);
      const data = (await res.json()) as Catalog;
      data.game = game;
      data.stationId = id;
      data.clips = data.clips.map((c) => ({ ...c, gameId: game, stationId: id }));
      catalogs.set(key, data);
      clipsOf.set(key, new Map(data.clips.map((c) => [c.id, c])));
      inflight.delete(key);
      resolveUpNextItems();
      return data;
    })();
    inflight.set(key, job);
    return job;
  }

  async function loadStations(rows: readonly { gameId: string; stationId: string }[]): Promise<void> {
    await Promise.allSettled(rows.map(async (row) => {
      if (row.gameId && isCustomStation(row.gameId, row.stationId)) await loadOne(row.gameId, row.stationId);
    }));
    resolveUpNextItems();
    migrateHearts();
  }

  function migrateHearts(): void {
    const songs = new Map<string, CueClip>();
    for (const clips of clipsOf.values()) {
      for (const clip of clips.values()) if (clip.type === 'song') songs.set(`${clip.gameId}/${clip.stationId}:${clip.id}`, clip);
    }
    const resolved = saved.mixtape.map((row) => ({
      gameId: row.gameId,
      stationId: row.stationId,
      clipId: resolveSongId(row.gameId, row.stationId, row.clipId),
    }));
    saved = setActiveMixtapeItems(saved, migrateMixtape(resolved, songs));
  }

  function stationLogo(gameId: string, stationId: string): string {
    return catalogs.get(refKey(gameId, stationId))?.artwork || `/logos/${gameId}/${stationId}.webp`;
  }

  function clipMap(): Map<string, CueClip> {
    const map = new Map<string, CueClip>();
    for (const clips of clipsOf.values()) {
      for (const [id, clip] of clips) map.set(clipKey(clip.gameId, clip.stationId, id), clip);
    }
    return map;
  }

  function rebuild(keepKey: string | null): void {
    if (saved.queue === 'mixtape') {
      const refs = saved.mixtape.map((row) => ({ gameId: row.gameId, stationId: row.stationId, clipId: resolveSongId(row.gameId, row.stationId, row.clipId) }));
      queue = buildMixtapeQueue(catalogClips(), refs, saved.order, saved.seed, catalogAliases());
    } else {
      const cat = catalogs.get(refKey(saved.gameId, saved.stationId));
      queue = cat ? buildStationQueue(cat.clips, saved.order, saved.breaks, saved.seed, saved.djAmount) : [];
    }
    if (!queue.length) {
      saved.index = 0;
      return;
    }
    if (keepKey) {
      const at = queue.findIndex((item) => item.key === keepKey);
      if (at >= 0) saved.index = at;
    }
    if (saved.index >= queue.length) saved.index = 0;
  }

  function backdropFor(gameId: string, stationId: string): void {
    const game = catalogs.get(refKey(gameId, stationId))?.game ?? gameId;
    const src = stationId ? stationBackdropSrc(game, stationId) : '';
    if (src === shownLogo) return;
    shownLogo = src;
    host.setStationLogo?.(src);
  }

  function dockModeSwitch(dock: boolean): void {
    const targetParent = dock && modeSlot ? modeSlot : hudEl;
    if (pill.parentElement === targetParent) return;
    const canAnimate = !reducedMotion.matches && pill.offsetParent !== null;
    const before = canAnimate ? pill.getBoundingClientRect() : null;
    if (targetParent === hudEl && cornerEl && cornerEl.parentElement === hudEl) {
      hudEl.insertBefore(pill, cornerEl);
    } else {
      targetParent.append(pill);
    }
    if (before) {
      const after = pill.getBoundingClientRect();
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        const endTx = getComputedStyle(pill).transform;
        const baseTx = endTx && endTx !== 'none' ? ` ${endTx}` : '';
        const targetTx = endTx && endTx !== 'none' ? endTx : 'translate3d(0, 0, 0)';
        pill.animate(
          [
            { transform: `translate3d(${dx}px, ${dy}px, 0)${baseTx}` },
            { transform: targetTx },
          ],
          { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
    }
  }

  function dockBgCycle(dock: boolean): void {
    if (!bgCycleEl) return;
    const targetParent = dock && bgSlot ? bgSlot : hudEl;
    if (bgCycleEl.parentElement === targetParent) return;
    host.closeBgMenu?.();
    const canAnimate = !reducedMotion.matches && bgCycleEl.offsetParent !== null;
    if (targetParent === hudEl) {
      const ref = bgMenuEl && bgMenuEl.parentElement === hudEl
        ? bgMenuEl
        : volEl && volEl.parentElement === hudEl
          ? volEl
          : null;
      if (ref) hudEl.insertBefore(bgCycleEl, ref);
      else hudEl.append(bgCycleEl);
    } else {
      targetParent.append(bgCycleEl);
    }
    if (canAnimate) {
      bgCycleEl.animate(
        [
          { opacity: 0, transform: 'scale(0.92)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
  }

  function clearLeaveRect(): void {
    stage.style.removeProperty('--leave-left');
    stage.style.removeProperty('--leave-top');
    stage.style.removeProperty('--leave-w');
    stage.style.removeProperty('--leave-h');
  }

  function setStageVisible(show: boolean): void {
    if (show) {
      leaveGen += 1;
      window.clearTimeout(leaveTimer);
      leaveTimer = 0;
      const wasHidden = stage.hidden || stage.classList.contains('custom-leaving');
      stage.classList.remove('custom-leaving', 'was-min');
      clearLeaveRect();
      stage.inert = false;
      stage.hidden = false;
      if (wasHidden && !reducedMotion.matches && shellEl) {
        shellEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 10px, 0) scale(0.988)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
      return;
    }
    if (stage.hidden) {
      stage.inert = true;
      stage.classList.remove('custom-leaving', 'was-min');
      clearLeaveRect();
      return;
    }
    if (reducedMotion.matches) {
      stage.classList.remove('custom-leaving', 'was-min');
      clearLeaveRect();
      stage.inert = true;
      stage.hidden = true;
      return;
    }
    if (stage.classList.contains('custom-leaving')) return;
    const wasMin = document.body.classList.contains('custom-minimized');
    const minRect = wasMin && playerEl ? playerEl.getBoundingClientRect() : null;
    const gen = ++leaveGen;
    stage.inert = true;
    if (wasMin && minRect && minRect.width > 0 && minRect.height > 0) {
      stage.style.setProperty('--leave-left', `${minRect.left}px`);
      stage.style.setProperty('--leave-top', `${minRect.top}px`);
      stage.style.setProperty('--leave-w', `${minRect.width}px`);
      stage.style.setProperty('--leave-h', `${minRect.height}px`);
    } else {
      clearLeaveRect();
    }
    stage.classList.toggle('was-min', wasMin);
    stage.classList.add('custom-leaving');
    const finishLeave = () => {
      if (gen !== leaveGen || active) return;
      window.clearTimeout(leaveTimer);
      leaveTimer = 0;
      stage.classList.remove('custom-leaving', 'was-min');
      clearLeaveRect();
      stage.hidden = true;
    };
    const animTarget = wasMin ? playerEl : shellEl;
    animTarget?.addEventListener(
      'transitionend',
      (e) => {
        if (e.target === animTarget && (e.propertyName === 'opacity' || e.propertyName === 'transform')) finishLeave();
      },
      { once: true },
    );
    leaveTimer = window.setTimeout(finishLeave, 260);
  }

  function applyMinimizeUi(): void {
    const isMin = active && minimized;
    const canMorph = active && prevMinUi !== isMin && !reducedMotion.matches && !stage.hidden && !!playerEl;
    const beforePlayer = canMorph ? playerEl!.getBoundingClientRect() : null;
    document.body.classList.toggle('custom-minimized', isMin);
    dockModeSwitch(active && !minimized);
    dockBgCycle(active && !minimized);
    minToggleBtn.innerHTML = minimized ? ICONS.chevronUp : ICONS.chevronDown;
    minToggleBtn.setAttribute('aria-label', minimized ? 'Expand player' : 'Minimize player');
    minToggleBtn.title = minimized ? 'Expand' : 'Minimize';
    if (beforePlayer && playerEl) {
      const afterPlayer = playerEl.getBoundingClientRect();
      const dx = (beforePlayer.left + beforePlayer.width / 2) - (afterPlayer.left + afterPlayer.width / 2);
      const dy = (beforePlayer.top + beforePlayer.height / 2) - (afterPlayer.top + afterPlayer.height / 2);
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        playerEl.animate(
          [
            { opacity: 0.88, transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.988)` },
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
      if (!isMin && shellEl) {
        shellEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 12px, 0) scale(0.988)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
      if (!isMin && headerEl) {
        headerEl.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 8px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
        workspace.animate(
          [
            { opacity: 0, transform: 'translate3d(0, 12px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
    }
    prevMinUi = isMin;
    if (minimized || !active) {
      setCustomizeOpen(false);
      setStationsOpen(false);
    }
    if (active && !minimized) {
      const clipNow = currentClip();
      backdropFor(clipNow?.gameId ?? saved.gameId, clipNow?.stationId ?? (pickerMode ? '' : saved.stationId));
    }
  }

  const popoverAnim = new WeakMap<HTMLElement, { gen: number; timer: number }>();

  function setPopoverVisible(el: HTMLElement | null, open: boolean, durationMs = 200): void {
    if (!el) return;
    const rec = popoverAnim.get(el) ?? { gen: 0, timer: 0 };
    rec.gen += 1;
    const gen = rec.gen;
    window.clearTimeout(rec.timer);
    rec.timer = 0;
    popoverAnim.set(el, rec);
    if (open) {
      el.classList.remove('is-closing');
      el.hidden = false;
      if (reducedMotion.matches) {
        el.classList.add('is-open');
        return;
      }
      el.classList.remove('is-open');
      requestAnimationFrame(() => {
        if (popoverAnim.get(el)?.gen !== gen) return;
        el.classList.add('is-open');
      });
      return;
    }
    el.classList.remove('is-open');
    if (reducedMotion.matches || el.hidden) {
      el.classList.remove('is-closing');
      el.hidden = true;
      return;
    }
    el.classList.add('is-closing');
    const finish = () => {
      el.removeEventListener('transitionend', onEnd);
      window.clearTimeout(rec.timer);
      rec.timer = 0;
      if (popoverAnim.get(el)?.gen !== gen) return;
      el.classList.remove('is-closing');
      el.hidden = true;
    };
    const onEnd = (e: TransitionEvent) => {
      if (e.target === el && e.propertyName === 'opacity') finish();
    };
    el.addEventListener('transitionend', onEnd);
    rec.timer = window.setTimeout(finish, durationMs + 30);
  }

  function setMenuOpen(which: 'dj' | 'sleep' | null, focusSelected = false): void {
    openMenu = which;
    const menus: { id: 'dj' | 'sleep'; btn: HTMLButtonElement | null; menu: HTMLElement | null }[] = [
      { id: 'dj', btn: djBtn, menu: djMenu },
      { id: 'sleep', btn: sleepBtn, menu: sleepMenu },
    ];
    for (const entry of menus) {
      const isOpen = which === entry.id;
      if (entry.btn) entry.btn.setAttribute('aria-expanded', String(isOpen));
      if (!entry.menu) continue;
      if (isOpen) {
        entry.menu.classList.remove('flip-up');
        setPopoverVisible(entry.menu, true, 160);
        if (entry.btn) {
          const btnBox = entry.btn.getBoundingClientRect();
          const menuH = entry.menu.scrollHeight || 190;
          if (btnBox.bottom + menuH + 14 > window.innerHeight) {
            entry.menu.classList.add('flip-up');
          }
          if (focusSelected) {
            const opt =
              entry.menu.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"]') ??
              entry.menu.querySelector<HTMLButtonElement>('[role="option"]');
            requestAnimationFrame(() => opt?.focus({ preventScroll: true }));
          }
        }
      } else {
        setPopoverVisible(entry.menu, false, 160);
      }
    }
  }

  function setCustomizeOpen(open: boolean): void {
    if (open) {
      host.closeBgMenu?.();
      setStationsOpen(false);
    } else setMenuOpen(null);
    customizeOpen = open;
    setPopoverVisible(customizePop, open, 190);
    customizeBtn.classList.toggle('on', open);
    customizeBtn.setAttribute('aria-expanded', String(open));
  }

  function syncStationGameScroll(): void {
    if (!sgPrevBtn || !sgNextBtn) return;
    const canScroll = stationsGamesEl.scrollWidth > stationsGamesEl.clientWidth + 2;
    sgPrevBtn.hidden = !canScroll;
    sgNextBtn.hidden = !canScroll;
    if (!canScroll) return;
    sgPrevBtn.disabled = stationsGamesEl.scrollLeft <= 2;
    sgNextBtn.disabled = stationsGamesEl.scrollLeft + stationsGamesEl.clientWidth >= stationsGamesEl.scrollWidth - 2;
  }

  function paintStationsDrawer(): void {
    const customGames = games.filter((g) => customStationIds(g.id).length > 0);
    if (!customGames.some((g) => g.id === stationsGameId)) {
      stationsGameId = customGames[0]?.id ?? 'vc';
    }
    stationsGamesEl.innerHTML = customGames
      .map((g) => {
        const on = g.id === stationsGameId;
        return `<button type="button" class="am-sg-btn${on ? ' on' : ''}" data-station-game="${esc(g.id)}" role="tab" aria-selected="${String(on)}">${esc(g.short)}</button>`;
      })
      .join('');
    const ids = customStationIds(stationsGameId);
    const gObj = games.find((g) => g.id === stationsGameId);
    stationsGridEl.innerHTML = ids
      .map((sid) => {
        const name = gObj?.stations.find((s) => s.id === sid)?.name ?? sid;
        const on = !pickerMode && saved.queue === 'station' && saved.gameId === stationsGameId && saved.stationId === sid;
        return `<button type="button" class="am-station-card${on ? ' on' : ''}" data-pick-station="${esc(`${stationsGameId}/${sid}`)}" aria-current="${on ? 'true' : 'false'}">
          <img src="${esc(`/logos/${stationsGameId}/${sid}.webp`)}" alt="" width="40" height="40" loading="lazy" decoding="async" />
          <span><b>${esc(name)}</b><small>${esc(gameName(stationsGameId))}</small></span>
        </button>`;
      })
      .join('');
    requestAnimationFrame(syncStationGameScroll);
  }

  function setStationsOpen(open: boolean, restoreFocus = true): void {
    if (open) {
      host.closeBgMenu?.();
      setCustomizeOpen(false);
      if (!stationsOpen) {
        stationsReturn = document.activeElement instanceof HTMLElement ? document.activeElement : stationsBtn;
      }
      const currentGame = host.gameId();
      stationsGameId = customStationIds(currentGame).length > 0
        ? currentGame
        : customStationIds(saved.gameId).length > 0
          ? saved.gameId
          : 'vc';
      paintStationsDrawer();
    }
    const wasOpen = stationsOpen;
    stationsOpen = open;
    setPopoverVisible(stationsPop, open, 200);
    stationsBtn.classList.toggle('on', open);
    stationsBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      requestAnimationFrame(() => {
        const activeGameBtn = stationsGamesEl.querySelector<HTMLElement>('.am-sg-btn.on');
        if (activeGameBtn && typeof activeGameBtn.scrollIntoView === 'function') {
          activeGameBtn.scrollIntoView({ block: 'nearest', inline: 'center' });
        }
        syncStationGameScroll();
        (activeGameBtn ?? stationsCloseBtn ?? stationsPop).focus({ preventScroll: true });
      });
    } else if (wasOpen && restoreFocus) {
      const target = stationsReturn && stationsReturn.isConnected ? stationsReturn : stationsBtn;
      stationsReturn = null;
      target.focus({ preventScroll: true });
    } else if (!open) {
      stationsReturn = null;
    }
  }

  function animateListSwap(): void {
    if (reducedMotion.matches) return;
    listEl.animate(
      [
        { opacity: 0.45, transform: 'translate3d(0, 6px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
  }

  function syncVolumeUi(): void {
    if (!volWrap || !volSlider || !volFill || !volMuteBtn) return;
    const enabled = host.volumeEnabled();
    volWrap.hidden = !enabled;
    if (!enabled) return;
    const muted = host.isMuted?.() ?? false;
    const lvl = muted ? 0 : host.level();
    volSlider.style.setProperty('--v', String(lvl / 100));
    volSlider.setAttribute('aria-valuenow', String(lvl));
    volSlider.setAttribute('aria-valuetext', `${lvl}%`);
    volFill.style.width = `${lvl}%`;
    volMuteBtn.innerHTML = muted || lvl === 0 ? ICONS.volMute : ICONS.volHigh;
    volMuteBtn.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  }

  const DJ_LABELS: Record<'none' | 'some' | 'a-lot', string> = { none: 'None', some: 'Some', 'a-lot': 'A lot' };
  const SLEEP_LABELS: Record<SleepMode, string> = {
    off: 'Off',
    '15': '15m',
    '30': '30m',
    '45': '45m',
    '60': '60m',
    'end-of-song': 'End of song',
  };

  function syncSleepUi(): void {
    if (!sleepWrap) return;
    const on = sleepMode !== 'off';
    sleepWrap.classList.toggle('on', on);
    if (sleepLabel) {
      if (sleepMode === 'off' || sleepMode === 'end-of-song') sleepLabel.textContent = 'Sleep';
      else sleepLabel.textContent = `Sleep · ${formatSleepRemaining(sleepEndsAt, Date.now())}`;
    }
    if (sleepValueEl) sleepValueEl.textContent = SLEEP_LABELS[sleepMode];
    sleepMenu?.querySelectorAll<HTMLButtonElement>('[data-sleep-opt]').forEach((opt) => {
      opt.setAttribute('aria-selected', String(opt.dataset.sleepOpt === sleepMode));
    });
  }

  function syncPills(): void {
    pills.querySelectorAll<HTMLButtonElement>('[data-set]').forEach((btn) => {
      const [name, value] = (btn.dataset.set ?? '').split(':');
      const on = (name === 'order' && saved.order === value) || (name === 'filter' && saved.filter === value);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    pills.querySelectorAll<HTMLButtonElement>('[data-break]').forEach((btn) => {
      const key = btn.dataset.break as keyof BreakFilters;
      const on = !!saved.breaks[key];
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    if (djValueEl) djValueEl.textContent = DJ_LABELS[saved.djAmount];
    djMenu?.querySelectorAll<HTMLButtonElement>('[data-dj-opt]').forEach((opt) => {
      opt.setAttribute('aria-selected', String(opt.dataset.djOpt === saved.djAmount));
    });
    shuffleBtn.classList.toggle('on', saved.order === 'shuffle');
    shuffleBtn.setAttribute('aria-pressed', String(saved.order === 'shuffle'));
    if (repeatBtn) {
      const r = saved.repeat;
      repeatBtn.innerHTML = r === 'one' ? ICONS.repeatOne : ICONS.repeatAll;
      repeatBtn.classList.toggle('on', r !== 'off');
      repeatBtn.classList.toggle('one', r === 'one');
      const rLabel = r === 'one' ? 'Repeat: One' : r === 'all' ? 'Repeat: All' : 'Repeat: Off';
      repeatBtn.setAttribute('aria-label', rLabel);
      repeatBtn.title = `${rLabel} (R)`;
    }
    syncSleepUi();
    syncVolumeUi();
    const activeMix = activeMixtape(saved);
    if (mixTabNameEl) mixTabNameEl.textContent = activeMix.name;
    const mixCount = document.getElementById('custom-mix-count');
    if (mixCount) mixCount.textContent = String(saved.mixtape.length);
    const upcoming = autoplayItems().length + upNext.length;
    const nextCount = document.getElementById('custom-next-count');
    if (nextCount) nextCount.textContent = upcoming ? String(upcoming) : '';
    upNextBadge.textContent = String(upNext.length);
    upNextBadge.hidden = upNext.length === 0;
    clearQueueBtn.disabled = upNext.length === 0;
    const isMob = mobileQuery.matches;
    const upOpen = isMob ? tab === 'next' && !minimized : upNextDesktopOpen && !pickerMode;
    upNextToggleBtn.classList.toggle('on', upOpen);
    upNextToggleBtn.setAttribute('aria-pressed', String(upOpen));
    workspace.classList.toggle('upnext-closed', !upNextDesktopOpen || pickerMode);
    upNextEl.hidden = !isMob && (!upNextDesktopOpen || pickerMode);
  }

  function paintHero(): void {
    const isMix = tab === 'mix';
    if (pickerMode) {
      heroLogoEl.src = `/games/${host.gameId()}.webp`;
      heroKickerEl.textContent = `${host.gameShort()} · Live-Only Station`;
      heroTitleEl.textContent = 'Choose a Custom Station';
      heroSubEl.textContent = 'Pick any music station below to open its full tracklist, DJ breaks, and queue.';
      heroPlayBtn.hidden = true;
      heroShuffleBtn.hidden = true;
      quickRowEl.hidden = true;
      tableHeadEl.hidden = true;
      return;
    }
    heroPlayBtn.hidden = false;
    heroShuffleBtn.hidden = false;
    if (isMix) {
      const activeMix = activeMixtape(saved);
      const firstMix = saved.mixtape[0];
      heroLogoEl.src = firstMix ? stationLogo(firstMix.gameId, firstMix.stationId) : stationLogo(saved.gameId, saved.stationId);
      heroKickerEl.textContent = saved.mixtapes.length > 1
        ? `Personal Playlist · ${saved.mixtapes.length} Mixtapes`
        : 'Personal Playlist';
      heroTitleEl.textContent = activeMix.name;
      heroSubEl.textContent = saved.mixtape.length
        ? `${saved.mixtape.length} clip${saved.mixtape.length === 1 ? '' : 's'} · songs, DJs & breaks across stations`
        : 'Heart songs, DJs, or clips from any station to build your cross-game mixtape.';
      heroPlayBtn.disabled = saved.mixtape.length === 0;
      heroShuffleBtn.disabled = saved.mixtape.length === 0;
      quickRowEl.hidden = true;
      tableHeadEl.hidden = true;
      return;
    }
    const cat = catalogs.get(refKey(saved.gameId, saved.stationId));
    heroLogoEl.src = stationLogo(saved.gameId, saved.stationId);
    const clips = cat?.clips ?? [];
    const songs = clips.filter((c) => c.type === 'song');
    const caps = cat ? cueCapabilities(clips) : { splitCues: false, dj: false, genericDj: false, ads: false, ids: false, promos: false };
    const hasNonSong = clips.some((c) => c.type !== 'song');
    const musicOnly = !!cat && !hasNonSong;
    const hasBreaks = caps.ads || caps.ids || caps.promos || clips.some((c) => c.type === 'skit' || c.type === 'news');
    if (musicOnly || (cat && quickFilter === 'dj' && !caps.dj) || (cat && quickFilter === 'breaks' && !hasBreaks)) {
      quickFilter = 'all';
    }
    const hostInfo = STATION_HOSTS[refKey(saved.gameId, saved.stationId)];
    const hosts = hostInfo?.hosts.length
      ? hostInfo.hosts.slice(0, 3)
      : [...new Set(
          clips
            .filter((c) => c.type === 'dj-tied' || c.type === 'dj-generic')
            .map((c) => present(c).host || (c.artist && c.artist !== cat?.name ? c.artist : ''))
            .filter(Boolean),
        )].slice(0, 3);
    const modeLabel = cat && !caps.splitCues && !caps.ids
      ? 'Full broadcast'
      : saved.filter === 'songs'
        ? 'Songs only'
        : saved.filter === 'songs-dj'
          ? 'Songs + DJ'
          : 'Full radio';
    heroKickerEl.textContent = hosts.length ? `${gameName(saved.gameId)} · Hosted by ${hosts.join(', ')}` : `${gameName(saved.gameId)} · Radio Station`;
    heroTitleEl.textContent = cat?.name ?? stationNameFor(saved.gameId, saved.stationId);
    heroSubEl.textContent = cat
      ? `${songs.length} songs · ${clips.length} clips · ${modeLabel}${hostInfo?.tagline ? ` · ${hostInfo.tagline}` : ''}`
      : 'Loading station tracklist…';
    heroPlayBtn.disabled = !cat;
    heroShuffleBtn.disabled = !cat;
    quickRowEl.hidden = !cat || musicOnly;
    tableHeadEl.hidden = tab === 'next';
    stage.querySelectorAll<HTMLButtonElement>('[data-quick]').forEach((btn) => {
      const q = btn.dataset.quick;
      if (cat && q === 'dj') btn.hidden = !caps.dj;
      else if (cat && q === 'breaks') btn.hidden = !hasBreaks;
      else btn.hidden = false;
      const on = btn.dataset.quick === quickFilter;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
  }

  let hudEnterTimer = 0;

  function showChrome(): void {
    const leavingExpanded = !active && document.body.classList.contains('custom-on') && !document.body.classList.contains('custom-minimized');
    // Bug #3: Live | Custom pill is ALWAYS visible, never hidden.
    pill.hidden = false;
    liveBtn.setAttribute('aria-pressed', String(!active));
    customBtn.setAttribute('aria-pressed', String(active));
    liveBtn.classList.toggle('on', !active);
    customBtn.classList.toggle('on', active);
    setStageVisible(active);
    document.body.classList.toggle('custom-on', active);
    applyMinimizeUi();
    if (leavingExpanded && !reducedMotion.matches) {
      window.clearTimeout(hudEnterTimer);
      hudEl.classList.add('hud-entering');
      hudEnterTimer = window.setTimeout(() => hudEl.classList.remove('hud-entering'), 240);
    }
    playBtn.innerHTML = paused ? ICONS.play : ICONS.pause;
    playBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause');

    const clip = currentClip();
    if (clip) {
      const cat = catalogs.get(refKey(clip.gameId, clip.stationId));
      const view = present(clip);
      const stationLine = cat ? `${cat.name} · ${gameName(clip.gameId)}` : gameName(clip.gameId);
      const sub = clipSubtitle(clip, view);
      const cleanSub = cat && sub.startsWith(`${cat.name} · `) ? sub.slice(cat.name.length + 3) : sub;
      titleEl.textContent = view.title;
      titleEl.title = includeGlued() && gluedTalkNote(clip) ? gluedTalkTooltip(clip) : view.tooltip;
      artistEl.textContent = dedupeSegments(cleanSub, stationLine);
      stationEl.textContent = stationLine;
      const logo = stationLogo(clip.gameId, clip.stationId);
      if (logoEl.getAttribute('src') !== logo) logoEl.src = logo;
      paintTime();
      const hearted = isClipHearted(clip);
      heartBtn.innerHTML = hearted ? ICONS.heartOn : ICONS.heart;
      heartBtn.classList.toggle('on', hearted);
      heartBtn.disabled = false;
    } else if (pickerMode) {
      titleEl.textContent = 'Pick a Custom Station';
      artistEl.textContent = `${host.gameShort()} · Live-only`;
      stationEl.textContent = '';
      logoEl.src = `/games/${host.gameId()}.webp`;
      elapsedEl.textContent = '0:00';
      totalEl.textContent = '0:00';
      progress.style.setProperty('--p', '0');
      heartBtn.innerHTML = ICONS.heart;
      heartBtn.classList.remove('on');
      heartBtn.disabled = true;
    } else {
      heartBtn.disabled = true;
    }
    if (active) {
      const sLogo = pickerMode ? `/games/${host.gameId()}.webp` : stationLogo(saved.gameId, saved.stationId);
      if (stationsLogo.getAttribute('src') !== sLogo) stationsLogo.src = sLogo;
      paintHero();
      paintList();
      paintUpNext();
      if (stationsOpen) paintStationsDrawer();
    } else {
      syncPills();
    }
  }

  function playItem(item: QueueItem, queueIndex: number | null, offset: number, fromOverride: boolean): void {
    const resolvedId = resolveSongId(item.gameId, item.stationId, item.clipId);
    const clip = clipsOf.get(refKey(item.gameId, item.stationId))?.get(resolvedId);
    if (!clip) return;
    const cat = catalogs.get(refKey(clip.gameId, clip.stationId));
    if (!cat) return;
    pickerMode = false;
    activeOverride = fromOverride ? { ...item, clipId: resolvedId, key: clipKey(item.gameId, item.stationId, resolvedId) } : null;
    if (queueIndex !== null && queue.length) {
      saved.index = (queueIndex + queue.length) % queue.length;
    }
    const range = rangeFor(clip);
    const span = Math.max(0, range.end - range.start);
    saved.offset = Math.max(0, Math.min(offset, Math.max(0, span - 0.05)));
    if (!fromOverride && saved.queue === 'station') {
      saved.gameId = clip.gameId;
      saved.stationId = clip.stationId;
    }
    paused = false;
    armedAt = performance.now();
    host.setPaused(false);
    // Drop any prefetch before the new open. A warm element on this same file
    // downloads the moov again and starves the playhead.
    disarmWarms();
    setLoading(true);
    host.tuneFile(host.ytFor(cat.game, cat.stationId) ?? '', range.start + saved.offset);
    host.setSongLabel(present(clip).title);
    host.hideNotice();
    backdropFor(clip.gameId, clip.stationId);
    warmNext();
    armEnd();
    persist();
    persistUpNext();
    showChrome();
    host.render();
    host.syncTransport();
    host.reportPosition?.(saved.offset, span);
  }

  function startItem(index: number, offset: number): void {
    if (!queue.length) return;
    const idx = (index + queue.length) % queue.length;
    const item = queue[idx];
    if (!item) return;
    playItem(item, idx, offset, false);
  }

  function warmElement(id: string): HTMLAudioElement | null {
    return document.getElementById(id) as HTMLAudioElement | null;
  }

  function disarmWarms(): void {
    window.clearTimeout(warmTimer);
    for (const id of ['custom-warm', 'custom-warm-prev']) {
      const el = warmElement(id);
      if (!el) continue;
      if (el.getAttribute('src')) {
        el.pause();
        el.removeAttribute('src');
        el.load();
      }
      delete el.dataset.url;
      el.preload = 'none';
    }
  }

  function setLoading(on: boolean): void {
    const el = document.getElementById('custom-loading');
    if (!el) return;
    el.hidden = !on;
    el.textContent = on ? 'Loading…' : '';
  }

  function syncLoading(immediate = false): void {
    window.clearTimeout(loadTimer);
    const a = document.getElementById('audio') as HTMLAudioElement | null;
    const waiting = active && !paused && !!a && (a.paused || a.seeking || a.readyState < HTMLMediaElement.HAVE_FUTURE_DATA);
    if (!waiting) {
      setLoading(false);
      return;
    }
    if (immediate) {
      setLoading(true);
      return;
    }
    loadTimer = window.setTimeout(() => setLoading(true), 180);
  }

  function armWarm(el: HTMLAudioElement | null, yt: string | null, startSec: number | null): void {
    if (!el) return;
    if (!yt || startSec === null || !Number.isFinite(startSec)) {
      if (el.getAttribute('src')) {
        el.pause();
        el.removeAttribute('src');
        el.load();
      }
      delete el.dataset.url;
      el.preload = 'none';
      return;
    }
    // The string is the listener's own file URL. This player never requests a hosted recording.
    if (!yt.includes('/')) {
      el.pause();
      el.removeAttribute('src');
      el.load();
      delete el.dataset.url;
      el.preload = 'none';
      return;
    }
    const url = `${yt}#t=${Math.max(0, Math.floor(startSec))}`;
    if (el.dataset.url === url) return;
    el.muted = true;
    el.dataset.url = url;
    el.preload = 'auto';
    el.src = url;
  }

  function warmNext(): void {
    // A burst of next/prev would otherwise open and abort a new prefetch on every tap.
    if (performance.now() - armedAt < 450) {
      window.clearTimeout(warmTimer);
      warmTimer = window.setTimeout(() => warmNext(), 450);
      return;
    }
    const playingClip = currentClip();
    const playingYt = playingClip ? host.ytFor(playingClip.gameId, playingClip.stationId) : null;
    const audio = document.getElementById('audio') as HTMLAudioElement | null;
    const playingReady = !!audio && !audio.paused && audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA && !audio.seeking;
    const nextDecision = consumePlaybackNext(queue, saved.index, upNext, saved.repeat, currentItem());
    const prevIndex = queue.length ? (saved.index - 1 + queue.length) % queue.length : -1;
    const prevItem = !activeOverride && prevIndex >= 0 ? queue[prevIndex] : null;
    const ytFor = (item: QueueItem | null | undefined): string | null => {
      if (!item) return null;
      return host.ytFor(item.gameId, item.stationId);
    };
    const startFor = (item: QueueItem | null | undefined): number | null => {
      if (!item) return null;
      const clip = clipsOf.get(refKey(item.gameId, item.stationId))?.get(resolveSongId(item.gameId, item.stationId, item.clipId));
      return clip ? rangeFor(clip).start : null;
    };
    const targets = warmTargets({
      playingYt,
      playingReady,
      nextYt: ytFor(nextDecision.item),
      prevYt: ytFor(prevItem),
    });
    armWarm(warmElement('custom-warm'), targets.next, targets.next ? startFor(nextDecision.item) : null);
    armWarm(warmElement('custom-warm-prev'), targets.prev, targets.prev ? startFor(prevItem) : null);
    if (!playingReady && active && !paused) {
      window.clearTimeout(warmTimer);
      warmTimer = window.setTimeout(() => warmNext(), 500);
    }
  }

  function cancelSleepFade(): void {
    window.clearInterval(sleepFadeTimer);
    sleepFadeTimer = 0;
    if (sleepRestoreLevel !== null) {
      host.setLevel(sleepRestoreLevel, false);
      sleepRestoreLevel = null;
    }
  }

  function clearSleepTimer(): void {
    sleepMode = 'off';
    sleepEndsAt = 0;
    window.clearInterval(sleepInterval);
    sleepInterval = 0;
    syncSleepUi();
  }

  function triggerSleep(): void {
    clearSleepTimer();
    if (!active || paused) return;
    if (!document.hidden && host.volumeEnabled()) {
      const restoreLevel = host.level();
      if (restoreLevel > 0) {
        cancelSleepFade();
        sleepRestoreLevel = restoreLevel;
        const steps = 15;
        let stepNum = 0;
        sleepFadeTimer = window.setInterval(() => {
          stepNum += 1;
          if (!active || paused) {
            cancelSleepFade();
            return;
          }
          if (stepNum >= steps) {
            window.clearInterval(sleepFadeTimer);
            sleepFadeTimer = 0;
            controller.pause();
            host.setLevel(restoreLevel, false);
            sleepRestoreLevel = null;
            return;
          }
          host.setLevel(Math.round(restoreLevel * (1 - stepNum / steps)), false);
        }, 100);
        return;
      }
    }
    controller.pause();
  }

  function checkSleepDeadline(trackEnded: boolean): boolean {
    if (!isSleepDue(sleepMode, sleepEndsAt, Date.now(), trackEnded)) return false;
    triggerSleep();
    return true;
  }

  function setSleepMode(mode: SleepMode): void {
    cancelSleepFade();
    window.clearInterval(sleepInterval);
    sleepInterval = 0;
    sleepMode = mode;
    sleepEndsAt = sleepDeadlineMs(mode, Date.now());
    if (mode !== 'off' && mode !== 'end-of-song') {
      sleepInterval = window.setInterval(() => {
        if (checkSleepDeadline(false)) return;
        syncSleepUi();
      }, 1000);
    }
    syncSleepUi();
  }

  let endTimer = 0;
  let warmTimer = 0;
  let loadTimer = 0;
  function armEnd(): void {
    window.clearTimeout(endTimer);
    const clip = currentClip();
    if (!active || paused || !clip) return;
    const ms = clipEndDelayMs(saved.offset, spanFor(clip), host.rate());
    const key = currentItem()?.key ?? '';
    endTimer = window.setTimeout(() => { void endDue(key); }, ms);
  }

  async function endDue(key: string): Promise<void> {
    if (!active || paused || currentItem()?.key !== key) return;
    const clip = currentClip();
    if (!clip) return;
    const file = await host.fileTime();
    if (!active || paused || currentItem()?.key !== key) return;
    if (checkSleepDeadline(false)) return;
    const live = currentClip();
    if (!live) return;
    const range = rangeFor(live);
    const want = range.start + saved.offset;
    // The clock can still be on the clip we just left. Advancing from that position skips the one we asked for.
    if (performance.now() - armedAt < 12000 && !fileTimeMatchesTarget(file, want)) {
      endTimer = window.setTimeout(() => { void endDue(key); }, 250);
      return;
    }
    const action = clipEndAction(file, range.start, range.end);
    if (action === 'advance') {
      advance();
      return;
    }
    if (action === 'rearm' && file !== null) {
      saved.offset = file - range.start;
      armEnd();
      return;
    }
    endTimer = window.setTimeout(() => { void endDue(key); }, 250);
  }

  function resolveSongId(gameId: string, stationId: string, clipId: string): string {
    const key = refKey(gameId, stationId);
    const clips = clipsOf.get(key);
    if (!clips) return clipId;
    if (clips.has(clipId)) return clipId;
    const cat = catalogs.get(key);
    const aliased = resolveClipIdAlias(cat?.clips ?? [...clips.values()], clipId, cat?.aliases);
    if (clips.has(aliased)) return aliased;
    for (const clip of clips.values()) {
      if (clip.type === 'song' && (clip.hash === clipId || songSlug(clip.artist, clip.title) === clipId)) return clip.id;
    }
    return clipId;
  }

  let tuneSeq = 0;
  async function playStation(game: string, id: string, resume: boolean): Promise<void> {
    const token = ++tuneSeq;
    cancelSleepFade();
    active = true;
    pickerMode = false;
    activeOverride = null;
    if (tab === 'mix') tab = 'list';
    saved.mode = 'custom';
    saved.queue = 'station';
    setLoading(true);
    disarmWarms();
    if (!catalogs.has(refKey(game, id))) {
      const yt = host.ytFor(game, id);
      const at = resume && saved.gameId === game && saved.stationId === id && saved.file > 0 ? saved.file : 0;
      if (yt) host.tuneFile(yt, at);
      await loadOne(game, id);
      if (token !== tuneSeq || !active || saved.queue !== 'station') return;
    }
    const same = resume && saved.gameId === game && saved.stationId === id;
    if (!same) {
      saved.index = 0;
      saved.offset = 0;
    }
    saved.gameId = game;
    saved.stationId = id;
    rebuild(same ? queue[saved.index]?.key ?? null : null);
    startItem(saved.index, same ? saved.offset : 0);
  }

  async function playMix(resume = false): Promise<void> {
    if (!saved.mixtape.length) return;
    const token = ++tuneSeq;
    cancelSleepFade();
    const first = saved.mixtape[0];
    const missing = saved.mixtape.some((row) => !catalogs.has(refKey(row.gameId, row.stationId)));
    const warmGame = resume ? saved.gameId : first.gameId;
    const warmStation = resume ? saved.stationId : first.stationId;
    const yt = host.ytFor(warmGame, warmStation) ?? host.ytFor(first.gameId, first.stationId);
    active = true;
    pickerMode = false;
    activeOverride = null;
    saved.mode = 'custom';
    saved.queue = 'mixtape';
    if (!resume) {
      saved.index = 0;
      saved.offset = 0;
    }
    if (missing && yt) host.tuneFile(yt, resume && saved.file > 0 ? saved.file : 0);
    if (missing) {
      await loadStations(saved.mixtape);
      if (token !== tuneSeq || !active || saved.queue !== 'mixtape') return;
    }
    rebuild(null);
    if (!queue.length) {
      showChrome();
      return;
    }
    startItem(saved.index, resume ? saved.offset : 0);
  }

  function finishQueuePaused(): void {
    const clip = currentClip();
    paused = true;
    window.clearTimeout(endTimer);
    if (clip) saved.offset = spanFor(clip);
    host.pauseFile();
    host.setPaused(true);
    persist();
    showChrome();
    host.render();
    host.syncTransport();
  }

  function advance(): void {
    if (!queue.length && !upNext.length && !activeOverride) return;
    if (checkSleepDeadline(true)) return;
    const decision = consumePlaybackNext(queue, saved.index, upNext, saved.repeat, currentItem());
    if (decision.source === 'repeat-one' && decision.item) {
      playItem(decision.item, activeOverride ? null : saved.index, 0, !!activeOverride);
      return;
    }
    if (decision.source === 'up-next' && decision.item) {
      upNext = decision.remainingUpNext;
      playItem(decision.item, null, 0, true);
      return;
    }
    if (decision.source === 'end') {
      finishQueuePaused();
      return;
    }
    if (saved.order === 'shuffle' && saved.index + 1 >= queue.length) {
      saved.seed = (saved.seed + 1) >>> 0;
      const key = queue[saved.index]?.key ?? null;
      rebuild(null);
      startItem(shuffleWrapIndex(queue, key, 1), 0);
      return;
    }
    startItem(decision.nextIndex, 0);
  }

  function step(delta: number): void {
    if (!queue.length && !upNext.length) return;
    cancelSleepFade();
    if (checkSleepDeadline(false)) return;
    if (delta > 0 && upNext.length > 0) {
      const nextQueued = upNext.shift()!;
      playItem(nextQueued, null, 0, true);
      return;
    }
    activeOverride = null;
    if (!queue.length) return;
    let index = saved.index + delta;
    if (saved.order === 'shuffle' && (index >= queue.length || index < 0)) {
      saved.seed = (saved.seed + 1) >>> 0;
      const key = queue[saved.index]?.key ?? null;
      rebuild(null);
      index = shuffleWrapIndex(queue, key, delta);
    }
    startItem(index, 0);
  }

  function paintTime(): void {
    const clip = currentClip();
    if (!clip) return;
    const span = spanFor(clip);
    const ratio = span > 0 ? Math.min(1, saved.offset / span) : 0;
    elapsedEl.textContent = clock(saved.offset);
    totalEl.textContent = clock(span);
    timeEl.textContent = `${clock(saved.offset)} / ${clock(span)}`;
    progress.style.setProperty('--p', String(ratio));
    progress.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    progress.setAttribute('aria-valuetext', timeEl.textContent);
  }

  function badgeFor(type: CueClip['type']): string {
    if (type === 'dj-tied' || type === 'dj-generic') return '<i class="dj">DJ</i>';
    if (type === 'ad') return '<i class="ad">AD</i>';
    if (type === 'id') return '<i class="id">ID</i>';
    if (type === 'promo') return '<i class="promo">PROMO</i>';
    if (type === 'skit') return '<i class="skit">SKIT</i>';
    return '';
  }

  function markFor(on: boolean, n: number): string {
    if (on) return '<span class="custom-eq" aria-hidden="true"><i></i><i></i><i></i></span>';
    return String(n);
  }

  function matchesQuick(clip: CueClip, q: QuickFilter): boolean {
    if (q === 'all') return true;
    if (q === 'songs') return clip.type === 'song';
    if (q === 'dj') return clip.type === 'dj-tied' || clip.type === 'dj-generic';
    return clip.type === 'ad' || clip.type === 'id' || clip.type === 'promo' || clip.type === 'skit' || clip.type === 'news' || clip.type === 'weather';
  }

  function clipRow(clip: CueClip, n: number, on: boolean): string {
    const hearted = isClipHearted(clip);
    const heartKey = clipKey(clip.gameId, clip.stationId, mixRefId(clip));
    const key = clipKey(clip.gameId, clip.stationId, clip.id);
    const view = present(clip);
    const gluedNote = includeGlued(false) ? gluedTalkNote(clip) : null;
    const tip = gluedNote ? gluedTalkTooltip(clip) : view.tooltip;
    const badge = clip.type === 'song' ? '' : (view.badge ? `<i class="${view.badge.toLowerCase()}">${view.badge}</i>` : badgeFor(clip.type));
    const sub = clipSubtitle(clip, view);
    const subHtml = gluedNote
      ? `${esc(sub)} · <span class="custom-glued-note" title="${esc(tip)}">${esc(gluedNote)}</span>`
      : esc(sub);
    return `<div class="custom-row item${on ? ' on' : ''}" data-jump="${esc(key)}" tabindex="0">
      <span class="custom-mark">${markFor(on, n)}</span>
      <span class="custom-row-text"><span class="custom-row-title"><b title="${esc(tip)}">${esc(view.title)}</b>${badge ? `<span class="custom-badges">${badge}</span>` : ''}</span><small>${subHtml}</small></span>
      <span class="custom-row-time">${clock(spanFor(clip, false))}</span>
      <div class="custom-row-acts">
        <button type="button" class="custom-heart${hearted ? ' on' : ''}" data-heart="${esc(heartKey)}" aria-label="${hearted ? 'Remove from mixtape' : 'Add to mixtape'}">${hearted ? ICONS.heartOn : ICONS.heart}</button>
        <button type="button" class="custom-enqueue" data-enqueue="${esc(key)}" aria-label="Add to Up Next" title="Add to Up Next">${ICONS.plus}</button>
      </div>
    </div>`;
  }

  function autoplayItems(): QueueItem[] {
    if (!queue.length) return [];
    const rows: QueueItem[] = [];
    if (saved.repeat === 'off') {
      for (let n = saved.index + 1; n < queue.length && rows.length < 40; n++) rows.push(queue[n]);
    } else {
      for (let n = 1; n < queue.length && rows.length < 40; n++) rows.push(queue[(saved.index + n) % queue.length]);
    }
    return rows;
  }

  function upNextItemHtml(item: QueueItem, idx: number, kind: 'queued' | 'auto'): string {
    const resolvedId = resolveSongId(item.gameId, item.stationId, item.clipId);
    const clip = clipsOf.get(refKey(item.gameId, item.stationId))?.get(resolvedId);
    if (!clip) return '';
    const view = present(clip);
    const gluedNote = includeGlued() ? gluedTalkNote(clip) : null;
    const tip = gluedNote ? gluedTalkTooltip(clip) : view.tooltip;
    const badge = clip.type === 'song' ? '' : (view.badge ? `<i class="${view.badge.toLowerCase()}">${view.badge}</i>` : badgeFor(clip.type));
    const sub = clipSubtitle(clip, view);
    const art = stationLogo(clip.gameId, clip.stationId);
    const hearted = isClipHearted(clip);
    const heartKey = clipKey(clip.gameId, clip.stationId, mixRefId(clip));
    if (kind === 'queued') {
      return `<div class="am-q-row am-q-queued" data-upnext-index="${idx}">
        <button type="button" class="custom-grip" data-drag-upnext="${idx}" aria-label="Drag to reorder" title="Drag to reorder">${ICONS.grip}</button>
        <img class="am-q-art" src="${esc(art)}" alt="" width="36" height="36" loading="lazy" />
        <button type="button" class="am-q-text" data-play-upnext="${idx}">
          <span class="custom-row-title"><b title="${esc(tip)}">${esc(view.title)}</b>${badge ? `<span class="custom-badges">${badge}</span>` : ''}</span>
          <small>${esc(dedupeSegments(sub, gluedNote ?? undefined, stationNameFor(clip.gameId, clip.stationId)))}</small>
        </button>
        <span class="am-q-time">${clock(spanFor(clip))}</span>
        <button type="button" class="custom-heart am-q-heart${hearted ? ' on' : ''}" data-heart="${esc(heartKey)}" aria-label="${hearted ? 'Remove from mixtape' : 'Add to mixtape'}">${hearted ? ICONS.heartOn : ICONS.heart}</button>
        <button type="button" class="custom-mini am-q-drop" data-drop-upnext="${idx}" aria-label="Remove from Up Next">×</button>
      </div>`;
    }
    return `<div class="am-q-row am-q-auto" data-auto-jump="${esc(item.key)}" tabindex="0">
      <img class="am-q-art" src="${esc(art)}" alt="" width="36" height="36" loading="lazy" />
      <span class="am-q-text">
        <span class="custom-row-title"><b title="${esc(tip)}">${esc(view.title)}</b>${badge ? `<span class="custom-badges">${badge}</span>` : ''}</span>
        <small>${esc(gluedNote ? `${sub} · ${gluedNote}` : sub)}</small>
      </span>
      <span class="am-q-time">${clock(spanFor(clip))}</span>
      <button type="button" class="custom-heart am-q-heart${hearted ? ' on' : ''}" data-heart="${esc(heartKey)}" aria-label="${hearted ? 'Remove from mixtape' : 'Add to mixtape'}">${hearted ? ICONS.heartOn : ICONS.heart}</button>
      <button type="button" class="custom-enqueue" data-enqueue="${esc(item.key)}" aria-label="Add to Up Next" title="Add to Up Next">${ICONS.plus}</button>
    </div>`;
  }

  function upNextSectionHtml(): string {
    const now = currentClip();
    const nowView = now ? present(now) : null;
    const nowHearted = now ? isClipHearted(now) : false;
    const nowHeartKey = now ? clipKey(now.gameId, now.stationId, mixRefId(now)) : '';
    const nowHtml = now && nowView
      ? `<div class="am-q-section">
          <div class="am-q-label">Playing Now</div>
          <div class="am-q-now">
            <img class="am-q-art" src="${esc(stationLogo(now.gameId, now.stationId))}" alt="" width="40" height="40" />
            <span class="am-q-text">
              <b>${esc(nowView.title)}</b>
              <small>${esc(clipSubtitle(now, nowView))}</small>
            </span>
            <button type="button" class="custom-heart am-q-heart${nowHearted ? ' on' : ''}" data-heart="${esc(nowHeartKey)}" aria-label="${nowHearted ? 'Remove from mixtape' : 'Add to mixtape'}">${nowHearted ? ICONS.heartOn : ICONS.heart}</button>
            <span class="custom-eq" aria-hidden="true"><i></i><i></i><i></i></span>
          </div>
        </div>`
      : '';
    const queuedHtml = `<div class="am-q-section">
      <div class="am-q-label">Up Next ${upNext.length ? `<span>${upNext.length}</span>` : ''}</div>
      <div class="am-q-dropzone" data-drag-zone="upnext">
        ${upNext.length
          ? upNext.map((item, i) => upNextItemHtml(item, i, 'queued')).join('')
          : '<p class="am-q-hint">Click + on any song, DJ line, or break to queue it next.</p>'}
      </div>
    </div>`;
    const auto = autoplayItems();
    const autoHtml = `<div class="am-q-section">
      <div class="am-q-label">${saved.queue === 'mixtape' ? 'Mixtape Next' : 'Autoplay Next'}</div>
      <div class="am-q-auto-list">
        ${auto.map((item, i) => upNextItemHtml(item, i, 'auto')).join('') || '<p class="am-q-hint">End of queue.</p>'}
      </div>
    </div>`;
    return nowHtml + queuedHtml + autoHtml;
  }

  function paintUpNext(): void {
    if (pickerMode) {
      upNextScroll.innerHTML = '';
      return;
    }
    const missing = upNext.filter((row) => !clipsOf.has(refKey(row.gameId, row.stationId)));
    if (missing.length && !mixFetch) {
      mixFetch = true;
      void loadStations(missing).finally(() => {
        mixFetch = false;
        upNextSig = '';
        paintUpNext();
      });
    }
    const curKey = currentItem()?.key ?? '';
    const upSig = `${curKey}|${upNext.map((x, i) => `${i}:${x.key}`).join(',')}|${saved.index}|${saved.queue}|${saved.repeat}|${queue.slice(saved.index + 1, saved.index + 12).map((x) => x.key).join(',')}`;
    if (upSig !== upNextSig) {
      upNextSig = upSig;
      const top = upNextScroll.scrollTop;
      upNextScroll.innerHTML = upNextSectionHtml();
      upNextScroll.scrollTop = top;
    }
  }

  function revealRow(row: HTMLElement): void {
    const pad = 12;
    const listBox = listEl.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    if (rowBox.top < listBox.top + pad) listEl.scrollTop -= listBox.top + pad - rowBox.top;
    else if (rowBox.bottom > listBox.bottom - pad) listEl.scrollTop += rowBox.bottom - (listBox.bottom - pad);
  }

  function stationPickerHtml(): string {
    const picks: { gameId: string; stationId: string; name: string; game: string }[] = [];
    const featured: [string, string][] = [
      ['vc', 'flash-fm'],
      ['vc', 'fever-105'],
      ['sa', 'k-dst'],
      ['sa', 'radio-los-santos'],
      ['v', 'non-stop-pop-fm'],
      ['v', 'los-santos-rock-radio'],
      ['iv', 'liberty-rock-radio'],
      ['gta3', 'head-radio'],
      ['online', 'kult-fm'],
      ['vi', 'flash-fm'],
    ];
    for (const [gid, sid] of featured) {
      if (!isCustomStation(gid, sid)) continue;
      picks.push({ gameId: gid, stationId: sid, name: stationNameFor(gid, sid), game: gameName(gid) });
    }
    return `<div class="am-picker">
      <p class="am-picker-note">Currently tuned to a Live-only station (${esc(host.gameShort())}). Pick a Custom station to browse tracklists, filter DJs/breaks, and build your queue:</p>
      <div class="am-picker-grid">
        ${picks.map((p) => `<button type="button" class="am-picker-card" data-pick-station="${esc(`${p.gameId}/${p.stationId}`)}">
          <img src="${esc(`/logos/${p.gameId}/${p.stationId}.webp`)}" alt="" width="48" height="48" />
          <span><b>${esc(p.name)}</b><small>${esc(p.game)}</small></span>
        </button>`).join('')}
      </div>
    </div>`;
  }

  function paintList(): void {
    stage.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      const on = btn.dataset.tab === tab;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-selected', String(on));
    });
    syncPills();

    if (pickerMode && tab === 'list') {
      listSig = 'picker';
      listEl.innerHTML = stationPickerHtml();
      countsEl.textContent = '';
      return;
    }

    const cat = catalogs.get(refKey(saved.gameId, saved.stationId));
    const songs = cat ? cat.clips.filter((c) => c.type === 'song').length : 0;
    const caps = cat ? cueCapabilities(cat.clips) : { splitCues: false, dj: false, genericDj: false, ads: false, ids: false, promos: false };
    const showBreaks = tab !== 'mix' && saved.filter === 'full' && (caps.splitCues || caps.ids);
    if (presetsWrap) presetsWrap.hidden = tab === 'mix' || !caps.splitCues;
    if (breaksWrap && breaksGroup) {
      breaksWrap.hidden = !showBreaks;
      const setBreakHidden = (name: keyof BreakFilters, show: boolean) => {
        const el = breaksGroup.querySelector<HTMLButtonElement>(`[data-break="${name}"]`);
        if (el) el.hidden = !show;
      };
      setBreakHidden('dj', caps.dj);
      setBreakHidden('ads', caps.ads);
      setBreakHidden('ids', caps.ids);
      setBreakHidden('promos', caps.promos);
    }
    if (djWrap) {
      const showDj = !(saved.order === 'shuffle' && saved.queue === 'station' && caps.genericDj && saved.breaks.dj);
      djWrap.hidden = showDj;
      if (showDj && openMenu === 'dj') setMenuOpen(null);
    }
    const note = document.getElementById('custom-filter-note');
    if (note) note.hidden = tab === 'mix' || caps.splitCues || caps.ids;

    const baseFiltered = cat ? cat.clips.filter((clip) => clipAllowed(clip, saved.breaks)) : [];
    const shownClips = quickFilter === 'all'
      ? baseFiltered
      : (cat ? cat.clips.filter((clip) => matchesQuick(clip, quickFilter)) : []);
    countsEl.textContent = cat
      ? shownClips.length === cat.clips.length
        ? `${cat.clips.length} clips · ${songs} songs`
        : `${shownClips.length}/${cat.clips.length} clips · ${songs} songs`
      : '';

    const current = currentItem()?.key ?? '';
    const cursor = tab === 'next' ? `${saved.index}|${upNext.map((x) => x.key).join(',')}` : '';
    const breaksSig = `${Number(saved.breaks.dj)}${Number(saved.breaks.ads)}${Number(saved.breaks.ids)}${Number(saved.breaks.promos)}`;
    const mixSig = `${saved.activeMixtapeId}|${saved.mixtapes.map((m) => `${m.id}:${m.name}:${m.items.length}`).join(',')}|${mixFormMode ?? ''}`;
    const sig = `${tab}|${quickFilter}|${saved.order}|${saved.filter}|${saved.djAmount}|${saved.repeat}|${breaksSig}|${saved.gameId}/${saved.stationId}|${cursor}|${queue.map((item) => item.key).join(',')}|${saved.mixtape.map((row) => `${row.gameId}/${row.stationId}:${row.clipId}`).join(',')}|${mixSig}|${mixNotice}`;
    if (sig !== listSig) {
      listSig = sig;
      const top = listEl.scrollTop;
      if (tab === 'mix') {
        const missing = saved.mixtape.filter((row) => !catalogs.has(refKey(row.gameId, row.stationId)));
        if (missing.length && !mixFetch) {
          mixFetch = true;
          void loadStations(missing).finally(() => {
            mixFetch = false;
            const still = missing.filter((row) => !catalogs.has(refKey(row.gameId, row.stationId)));
            if (still.length || tab !== 'mix') return;
            listSig = '';
            paintList();
          });
        }
        listEl.innerHTML = mixtapeHtml();
        if (mixFormMode === 'new' || mixFormMode === 'rename') {
          const input = document.getElementById('custom-mix-name-input') as HTMLInputElement | null;
          if (input) {
            requestAnimationFrame(() => {
              input.focus({ preventScroll: true });
              if (mixFormMode === 'rename') input.select();
            });
          }
        }
      } else if (tab === 'next') {
        listEl.innerHTML = upNextSectionHtml();
      } else if (!cat) {
        listEl.innerHTML = '<p class="custom-empty">Loading the tracklist…</p>';
      } else {
        listEl.innerHTML = shownClips.map((clip, n) => clipRow(clip, n + 1, clipKey(clip.gameId, clip.stationId, clip.id) === current)).join('')
          || '<p class="custom-empty">No clips match your filters.</p>';
      }
      listEl.scrollTop = top;
    }
    listEl.querySelectorAll('.custom-row').forEach((row) => {
      const on = (row as HTMLElement).dataset.jump === current;
      row.classList.toggle('on', on);
    });
    if (current !== paintedKey && tab === 'list') {
      paintedKey = current;
      const row = listEl.querySelector('.custom-row.on');
      if (row instanceof HTMLElement) revealRow(row);
    }
  }

  function mixtapeHtml(): string {
    const activeMix = activeMixtape(saved);
    const bar = `<div class="am-mixtape-bar" role="tablist" aria-label="Mixtapes">
      ${saved.mixtapes.map((m) => {
        const on = m.id === activeMix.id;
        return `<button type="button" class="am-mix-pill${on ? ' on' : ''}" data-switch-mix="${esc(m.id)}" role="tab" aria-selected="${String(on)}"><span>${esc(m.name)}</span><small>${m.items.length}</small></button>`;
      }).join('')}
      <button type="button" class="am-mix-new-btn" data-act="open-new-mix">+ New Mixtape</button>
    </div>`;
    let formHtml = '';
    if (mixFormMode === 'new') {
      formHtml = `<div class="am-mix-inline-form">
        <input type="text" id="custom-mix-name-input" class="am-mix-input" placeholder="Mixtape name…" maxlength="40" aria-label="New mixtape name" data-mix-form="new" />
        <button type="button" class="custom-text-btn am-mix-save" data-act="submit-new-mix">Create</button>
        <button type="button" class="custom-text-btn" data-act="cancel-mix-form">Cancel</button>
      </div>`;
    } else if (mixFormMode === 'rename') {
      formHtml = `<div class="am-mix-inline-form">
        <input type="text" id="custom-mix-name-input" class="am-mix-input" value="${esc(activeMix.name)}" placeholder="Mixtape name…" maxlength="40" aria-label="Rename mixtape" data-mix-form="rename" />
        <button type="button" class="custom-text-btn am-mix-save" data-act="submit-rename-mix">Save</button>
        <button type="button" class="custom-text-btn" data-act="cancel-mix-form">Cancel</button>
      </div>`;
    } else if (mixFormMode === 'delete') {
      formHtml = `<div class="am-mix-inline-form">
        <span class="am-mix-form-msg">Delete "${esc(activeMix.name)}"?</span>
        <button type="button" class="custom-text-btn am-mix-danger" data-act="confirm-delete-mix">Delete</button>
        <button type="button" class="custom-text-btn" data-act="cancel-mix-form">Cancel</button>
      </div>`;
    }
    const actions = `${bar}${formHtml}<div class="custom-mix-actions">
      <button type="button" class="custom-text-btn am-mix-play" data-act="play-mix"${saved.mixtape.length ? '' : ' disabled'}>▶ Play Mixtape</button>
      <button type="button" class="custom-text-btn" data-act="open-rename-mix">Rename</button>
      <button type="button" class="custom-text-btn" data-act="open-delete-mix"${saved.mixtapes.length <= 1 ? ' disabled' : ''}>Delete</button>
      <button type="button" class="custom-text-btn" data-act="export-mix"${saved.mixtape.length ? '' : ' disabled'}>Export</button>
      <button type="button" class="custom-text-btn" data-act="import-mix">Import</button>
    </div>${mixNotice ? `<p class="custom-mix-status">${esc(mixNotice)}</p>` : ''}`;
    if (!saved.mixtape.length) return `${actions}<p class="custom-empty">Heart songs, DJs, or clips from any station and they land here. Drag the ⋮⋮ handle to reorder.</p>`;
    return `${actions}<div class="am-mix-list" data-drag-zone="mix">` + saved.mixtape.map((row, i) => {
      const resolvedId = resolveSongId(row.gameId, row.stationId, row.clipId);
      const clip = clipsOf.get(refKey(row.gameId, row.stationId))?.get(resolvedId);
      const catFor = catalogs.get(refKey(row.gameId, row.stationId));
      const where = gameName(row.gameId);
      const view = clip ? present(clip) : null;
      const badge = clip && clip.type !== 'song'
        ? (view?.badge ? `<i class="${view.badge.toLowerCase()}">${view.badge}</i>` : badgeFor(clip.type))
        : '';
      const title = view?.title ?? clip?.title ?? row.clipId;
      const gluedNote = clip ? gluedTalkNote(clip) : null;
      const tip = clip && gluedNote ? gluedTalkTooltip(clip) : (view?.tooltip ?? title);
      const rawWho = clip
        ? (clip.type === 'song' ? clip.artist : clipSubtitle(clip, view!))
        : '';
      const sub = dedupeSegments(rawWho, gluedNote ?? undefined, catFor?.name ?? row.stationId, where);
      const art = stationLogo(row.gameId, row.stationId);
      const eqKey = clip ? clipKey(clip.gameId, clip.stationId, clip.id) : '';
      return `<div class="custom-row item mix" data-mix-index="${i}">
        <button type="button" class="custom-grip" data-drag-mix="${i}" aria-label="Drag to reorder" title="Drag to reorder">${ICONS.grip}</button>
        <button type="button" class="custom-row-text am-mix-btn" data-mix-jump="${i}">
          <span class="am-mix-meta">
            <img class="am-mix-art" src="${esc(art)}" alt="" width="34" height="34" loading="lazy" />
            <span class="am-mix-lines">
              <span class="custom-row-title"><b title="${esc(tip)}">${esc(title)}</b>${badge ? `<span class="custom-badges">${badge}</span>` : ''}</span>
              <small>${esc(sub)}</small>
            </span>
          </span>
        </button>
        <span class="custom-row-time">${clip ? clock(spanFor(clip, true)) : ''}</span>
        <div class="custom-row-acts">
          ${eqKey ? `<button type="button" class="custom-enqueue" data-enqueue="${esc(eqKey)}" aria-label="Add to Up Next" title="Add to Up Next">${ICONS.plus}</button>` : ''}
          <button type="button" class="custom-mini" data-drop="${i}" aria-label="Remove">×</button>
        </div>
      </div>`;
    }).join('') + '</div>';
  }

  function toggleHeart(key: string): void {
    const ref = parseClipRef(key);
    if (!ref) return;
    const clip = clipsOf.get(refKey(ref.gameId, ref.stationId))?.get(resolveSongId(ref.gameId, ref.stationId, ref.clipId));
    const canonicalId = clip ? mixRefId(clip) : ref.clipId;
    const at = saved.mixtape.findIndex(
      (row) =>
        row.gameId === ref.gameId &&
        row.stationId === ref.stationId &&
        (row.clipId === ref.clipId ||
          row.clipId === canonicalId ||
          (clip && (row.clipId === clip.id || resolveSongId(row.gameId, row.stationId, row.clipId) === clip.id))),
    );
    const nextItems = saved.mixtape.slice();
    if (at >= 0) nextItems.splice(at, 1);
    else nextItems.push({ gameId: ref.gameId, stationId: ref.stationId, clipId: canonicalId });
    saved = setActiveMixtapeItems(saved, nextItems);
    if (saved.queue === 'mixtape') rebuild(currentItem()?.key ?? null);
    persist();
    showChrome();
  }

  function enqueueByKey(key: string): void {
    const ref = parseClipRef(key);
    if (!ref) return;
    const item: QueueItem = { gameId: ref.gameId, stationId: ref.stationId, clipId: ref.clipId, key };
    upNext = enqueueUpNext(upNext, item);
    persistUpNext();
    warmNext();
    syncPills();
    paintUpNext();
    if (tab === 'next') paintList();
  }

  function applyBreaks(prevIncludeGlued = includeGlued(false)): void {
    const clip = currentClip();
    const prevRange = clip ? clipPlayRange(clip, prevIncludeGlued) : null;
    const fileTime = prevRange ? prevRange.start + saved.offset : 0;
    rebuild(null);
    persist();
    if (active && saved.queue === 'station' && !activeOverride) {
      const nextIncludeGlued = includeGlued(false);
      const at = indexAtFileTime(clipMap(), queue, fileTime, nextIncludeGlued);
      const next = queue[at];
      const nextClip = next ? clipsOf.get(refKey(next.gameId, next.stationId))?.get(next.clipId) : null;
      const nextRange = nextClip ? clipPlayRange(nextClip, nextIncludeGlued) : null;
      const offset = nextRange && fileTime >= nextRange.start && fileTime < nextRange.end ? fileTime - nextRange.start : 0;
      if (paused && nextClip && nextRange) {
        saved.index = at;
        saved.offset = offset;
        persist();
        showChrome();
        return;
      }
      startItem(at, offset);
    } else showChrome();
  }

  function applySetting(name: string, value: string): void {
    const key = queue[saved.index]?.key ?? null;
    if (name === 'order' && (value === 'in-order' || value === 'shuffle')) {
      saved.order = value;
      rebuild(key);
      persist();
      armEnd();
      showChrome();
      return;
    }
    if (name === 'filter' && (value === 'full' || value === 'songs-dj' || value === 'songs')) {
      const prevIncludeGlued = includeGlued(false);
      saved.filter = value;
      saved.breaks = value === 'songs'
        ? { dj: false, ads: false, ids: false, promos: false }
        : value === 'songs-dj'
          ? { dj: true, ads: false, ids: true, promos: false }
          : { dj: true, ads: true, ids: true, promos: true };
      applyBreaks(prevIncludeGlued);
      return;
    }
    if (name === 'background' && (value === 'art' || value === 'blurred' || value === 'station' || value === 'game' || value === 'plain')) {
      saved.background = value;
      const clipNow = currentClip();
      const src = clipNow ? stationBackdropSrc(clipNow.gameId, clipNow.stationId) : (pickerMode ? '' : stationBackdropSrc(saved.gameId, saved.stationId));
      host.setBgMode?.(value, !sharedSession, src);
      persist();
      showChrome();
    }
  }

  function copyText(text: string): void {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
      return;
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch {
      /* clipboard unavailable */
    }
  }

  function exportMixtape(): void {
    if (!saved.mixtape.length) return;
    const activeMix = activeMixtape(saved);
    const isDefault = activeMix.id === DEFAULT_MIXTAPE_ID && activeMix.name === DEFAULT_MIXTAPE_NAME;
    const slug = activeMix.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'mixtape';
    const filename = isDefault ? 'gta-radio-mixtape.json' : `gta-radio-${slug}.json`;
    const blob = new Blob([serializeMixtapeExport(saved.mixtape, activeMix.name)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importMixtapeFile(file: File): Promise<void> {
    try {
      const text = await file.text();
      const parsed = parseNamedMixtapeImport(text);
      if (!parsed) {
        mixNotice = 'Invalid mixtape JSON file.';
        paintList();
        return;
      }
      const imported = parsed.tracks;
      if (!imported.length) {
        mixNotice = 'No valid tracks found in file.';
        paintList();
        return;
      }
      await loadStations(imported);
      const songs = new Map<string, CueClip>();
      for (const clips of clipsOf.values()) {
        for (const clip of clips.values()) if (clip.type === 'song') songs.set(`${clip.gameId}/${clip.stationId}:${clip.id}`, clip);
      }
      const before = saved.mixtape.length;
      const merged = migrateMixtape([...saved.mixtape, ...imported], songs);
      saved = setActiveMixtapeItems(saved, merged);
      const added = saved.mixtape.length - before;
      mixNotice = added > 0 ? `Imported ${added} clip${added === 1 ? '' : 's'}.` : 'All clips already in Mixtape.';
      persist();
      if (saved.queue === 'mixtape') rebuild(queue[saved.index]?.key ?? null);
      showChrome();
    } catch {
      mixNotice = 'Could not read mixtape file.';
      paintList();
    }
  }

  function jumpTo(key: string): void {
    const ref = parseClipRef(key);
    if (!ref) return;
    const resolvedId = resolveSongId(ref.gameId, ref.stationId, ref.clipId);
    if (!clipsOf.get(refKey(ref.gameId, ref.stationId))?.has(resolvedId)) return;
    const resolvedKey = clipKey(ref.gameId, ref.stationId, resolvedId);
    if (saved.queue !== 'station' || saved.gameId !== ref.gameId || saved.stationId !== ref.stationId) {
      saved.queue = 'station';
      saved.gameId = ref.gameId;
      saved.stationId = ref.stationId;
      rebuild(null);
    }
    let at = queue.findIndex((item) => item.key === resolvedKey);
    if (at < 0) {
      const cat = catalogs.get(refKey(ref.gameId, ref.stationId));
      if (!cat) return;
      const pos = cat.clips.findIndex((c) => c.id === resolvedId);
      const insertAt = queue.findIndex((item) => cat.clips.findIndex((c) => c.id === item.clipId) > pos);
      at = insertAt < 0 ? queue.length : insertAt;
      queue.splice(at, 0, { gameId: ref.gameId, stationId: ref.stationId, clipId: resolvedId, key: resolvedKey });
    }
    startItem(at, 0);
  }

  function autoJump(key: string): void {
    const at = queue.findIndex((item) => item.key === key);
    if (at >= 0) {
      startItem(at, 0);
      return;
    }
    jumpTo(key);
  }

  // ---- Pointer Drag & Drop for Mixtape and Up Next ------------------------
  interface DragState {
    kind: 'mix' | 'upnext';
    pointerId: number;
    grip: HTMLElement;
    zone: HTMLElement;
    rows: HTMLElement[];
    mids: number[];
    rowH: number;
    fromIndex: number;
    toIndex: number;
    startY: number;
    moved: boolean;
  }
  let drag: DragState | null = null;

  function clearDragStyles(d: DragState): void {
    d.zone.classList.remove('drag-active');
    for (const r of d.rows) {
      r.classList.remove('dragging');
      r.style.transform = '';
    }
  }

  function finishDrag(commit: boolean): void {
    const d = drag;
    if (!d) return;
    drag = null;
    try {
      if (d.grip.hasPointerCapture(d.pointerId)) d.grip.releasePointerCapture(d.pointerId);
    } catch {
      /* ignore */
    }
    clearDragStyles(d);
    if (d.moved) suppressClickUntil = performance.now() + 80;
    if (!commit || d.toIndex === d.fromIndex) return;
    if (d.kind === 'mix') {
      saved = setActiveMixtapeItems(saved, moveItem(saved.mixtape, d.fromIndex, d.toIndex));
      persist();
      if (saved.queue === 'mixtape') rebuild(queue[saved.index]?.key ?? null);
      listSig = '';
      showChrome();
    } else {
      upNext = moveItem(upNext, d.fromIndex, d.toIndex);
      persistUpNext();
      warmNext();
      upNextSig = '';
      listSig = '';
      syncPills();
      paintUpNext();
      if (tab === 'next') paintList();
    }
  }

  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const grip = (event.target as HTMLElement).closest<HTMLElement>('[data-drag-mix], [data-drag-upnext]');
    if (!grip) return;
    const kind: 'mix' | 'upnext' = grip.dataset.dragMix !== undefined ? 'mix' : 'upnext';
    const fromIndex = Number(kind === 'mix' ? grip.dataset.dragMix : grip.dataset.dragUpnext);
    const zone = grip.closest<HTMLElement>('[data-drag-zone]');
    const row = grip.closest<HTMLElement>('.custom-row, .am-q-row');
    if (!zone || !row || !Number.isFinite(fromIndex)) return;
    const rows = [...zone.children].filter((el): el is HTMLElement => el.matches('.custom-row, .am-q-row'));
    if (rows.length < 2 || fromIndex < 0 || fromIndex >= rows.length) return;
    event.preventDefault();
    try {
      grip.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic event without active pointer */
    }
    const boxes = rows.map((el) => el.getBoundingClientRect());
    const mids = boxes.map((b) => b.top + b.height / 2);
    const rowH = boxes.length > 1 ? Math.abs(boxes[1].top - boxes[0].top) : boxes[0].height;
    zone.classList.add('drag-active');
    row.classList.add('dragging');
    drag = {
      kind,
      pointerId: event.pointerId,
      grip,
      zone,
      rows,
      mids,
      rowH,
      fromIndex,
      toIndex: fromIndex,
      startY: event.clientY,
      moved: false,
    };
  });

  window.addEventListener('pointermove', (event) => {
    const d = drag;
    if (!d || event.pointerId !== d.pointerId) return;
    const dy = event.clientY - d.startY;
    if (Math.abs(dy) > 4) d.moved = true;
    const draggedRow = d.rows[d.fromIndex];
    if (draggedRow) draggedRow.style.transform = `translate3d(0, ${dy}px, 0) scale(1.015)`;
    const liveMid = d.mids[d.fromIndex] + dy;
    let nextTo = d.fromIndex;
    for (let i = 0; i < d.mids.length; i++) {
      if (i < d.fromIndex && liveMid < d.mids[i]) {
        nextTo = Math.min(nextTo, i);
      } else if (i > d.fromIndex && liveMid > d.mids[i]) {
        nextTo = Math.max(nextTo, i);
      }
    }
    d.toIndex = nextTo;
    for (let i = 0; i < d.rows.length; i++) {
      if (i === d.fromIndex) continue;
      let shift = 0;
      if (d.fromIndex < nextTo && i > d.fromIndex && i <= nextTo) shift = -d.rowH;
      else if (d.fromIndex > nextTo && i >= nextTo && i < d.fromIndex) shift = d.rowH;
      d.rows[i].style.transform = shift ? `translate3d(0, ${shift}px, 0)` : '';
    }
  });

  window.addEventListener('pointerup', (event) => {
    if (drag && event.pointerId === drag.pointerId) finishDrag(true);
  });
  window.addEventListener('pointercancel', (event) => {
    if (drag && event.pointerId === drag.pointerId) finishDrag(false);
  });

  // ---- Mode Switch Buttons ------------------------------------------------

  liveBtn.addEventListener('click', () => {
    cancelSleepFade();
    clearSleepTimer();
    setCustomizeOpen(false);
    sharedSession = false;
    if (location.hash.startsWith('#custom=')) {
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    saved.mode = 'live';
    if (active) {
      active = false;
      paused = false;
      minimized = false;
      pickerMode = false;
      activeOverride = null;
      shownLogo = '';
      persist();
      showChrome();
      host.syncTransport();
      host.render();
      pill.dispatchEvent(new CustomEvent('custom-leave', { bubbles: true }));
      return;
    }
    persist();
    host.begin();
  });

  customBtn.addEventListener('click', () => {
    const game = host.gameId();
    const id = host.stationId();
    if (id && isCustomStation(game, id)) {
      if (active && !pickerMode) {
        if (minimized) {
          minimized = false;
          showChrome();
        }
        return;
      }
      pickerMode = false;
      minimized = false;
      const resume = saved.queue === 'station' && saved.gameId === game && saved.stationId === id;
      host.arm(id);
      void playStation(game, id, resume);
      return;
    }
    // Bug #3: Radio Off on a Custom-capable game -> auto-arm saved or first Custom station
    const customIds = customStationIds(game);
    if (!id && customIds.length > 0) {
      const pickId = saved.gameId === game && isCustomStation(game, saved.stationId)
        ? saved.stationId
        : customIds[0];
      pickerMode = false;
      minimized = false;
      const resume = saved.queue === 'station' && saved.gameId === game && saved.stationId === pickId;
      host.arm(pickId);
      void playStation(game, pickId, resume);
      return;
    }
    // Bug #3: Live-only game or station -> open Custom sheet showing Mixtape (if any) or station-picker prompt
    if (saved.mixtape.length > 0) {
      pickerMode = false;
      minimized = false;
      tab = 'mix';
      void playMix(false);
      return;
    }
    active = true;
    saved.mode = 'custom';
    pickerMode = true;
    minimized = false;
    tab = 'list';
    paused = true;
    host.pauseFile();
    host.setPaused(true);
    backdropFor(game, '');
    persist();
    showChrome();
    host.render();
    host.syncTransport();
  });

  // ---- Player & Stage Interactions ----------------------------------------

  document.getElementById('custom-prev')!.addEventListener('click', () => controller.prev());
  document.getElementById('custom-next')!.addEventListener('click', () => controller.next());
  playBtn.addEventListener('click', () => {
    if (paused) controller.resume();
    else controller.pause();
  });
  shuffleBtn.addEventListener('click', () => {
    applySetting('order', saved.order === 'shuffle' ? 'in-order' : 'shuffle');
  });
  repeatBtn?.addEventListener('click', () => {
    const next: RepeatMode = saved.repeat === 'all' ? 'one' : saved.repeat === 'one' ? 'off' : 'all';
    saved.repeat = next;
    persist();
    warmNext();
    showChrome();
  });
  const selectDjAmount = (v: string): void => {
    if (v !== 'none' && v !== 'some' && v !== 'a-lot') return;
    saved.djAmount = v;
    const prevKey = queue[saved.index]?.key ?? null;
    rebuild(prevKey);
    persist();
    if (active && saved.queue === 'station' && !activeOverride && queue.length && queue[saved.index]?.key !== prevKey) {
      startItem(saved.index, 0);
      return;
    }
    warmNext();
    armEnd();
    showChrome();
  };

  const selectSleepOption = (v: string): void => {
    const mode = v as SleepMode;
    if (mode === 'off' || mode === '15' || mode === '30' || mode === '45' || mode === '60' || mode === 'end-of-song') {
      setSleepMode(mode);
    }
  };

  djBtn?.addEventListener('click', () => setMenuOpen(openMenu === 'dj' ? null : 'dj'));
  sleepBtn?.addEventListener('click', () => setMenuOpen(openMenu === 'sleep' ? null : 'sleep'));

  djMenu?.addEventListener('click', (event) => {
    const opt = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-dj-opt]');
    if (!opt) return;
    const val = opt.dataset.djOpt ?? '';
    setMenuOpen(null);
    selectDjAmount(val);
    djBtn?.focus({ preventScroll: true });
  });

  sleepMenu?.addEventListener('click', (event) => {
    const opt = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-sleep-opt]');
    if (!opt) return;
    const val = opt.dataset.sleepOpt ?? '';
    setMenuOpen(null);
    selectSleepOption(val);
    sleepBtn?.focus({ preventScroll: true });
  });

  const handleMenuTriggerKey = (which: 'dj' | 'sleep', event: KeyboardEvent): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setMenuOpen(which, true);
    }
  };
  djBtn?.addEventListener('keydown', (e) => handleMenuTriggerKey('dj', e));
  sleepBtn?.addEventListener('keydown', (e) => handleMenuTriggerKey('sleep', e));

  const handleMenuListKey = (btn: HTMLButtonElement | null, menu: HTMLElement | null, event: KeyboardEvent): void => {
    if (!menu) return;
    const opts = [...menu.querySelectorAll<HTMLButtonElement>('[role="option"]')];
    if (!opts.length) return;
    const idx = opts.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      opts[(idx + 1) % opts.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      opts[(idx - 1 + opts.length) % opts.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      opts[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      opts[opts.length - 1]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setMenuOpen(null);
      btn?.focus({ preventScroll: true });
    } else if (event.key === 'Tab') {
      setMenuOpen(null);
    }
  };
  djMenu?.addEventListener('keydown', (e) => handleMenuListKey(djBtn, djMenu, e));
  sleepMenu?.addEventListener('keydown', (e) => handleMenuListKey(sleepBtn, sleepMenu, e));

  mixFileInput?.addEventListener('change', () => {
    const file = mixFileInput.files?.[0];
    mixFileInput.value = '';
    if (file) void importMixtapeFile(file);
  });

  // Station Picker horizontal game-tabs scrolling (wheel, drag, arrows) + resize sync
  sgPrevBtn?.addEventListener('click', () => {
    stationsGamesEl.scrollBy({ left: -220, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  });
  sgNextBtn?.addEventListener('click', () => {
    stationsGamesEl.scrollBy({ left: 220, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  });
  stationsGamesEl.addEventListener('scroll', syncStationGameScroll, { passive: true });
  stationsGamesEl.addEventListener(
    'wheel',
    (event) => {
      if (stationsGamesEl.scrollWidth <= stationsGamesEl.clientWidth) return;
      if (Math.abs(event.deltaY) >= Math.abs(event.deltaX) && event.deltaY !== 0) {
        event.preventDefault();
        const factor = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? stationsGamesEl.clientWidth : 1;
        stationsGamesEl.scrollLeft += event.deltaY * factor;
        syncStationGameScroll();
      }
    },
    { passive: false },
  );
  let sgDrag: { id: number; startX: number; scrollLeft: number; moved: boolean } | null = null;
  stationsGamesEl.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    sgDrag = { id: event.pointerId, startX: event.clientX, scrollLeft: stationsGamesEl.scrollLeft, moved: false };
  });
  window.addEventListener('pointermove', (event) => {
    if (!sgDrag || event.pointerId !== sgDrag.id) return;
    const dx = event.clientX - sgDrag.startX;
    if (Math.abs(dx) > 5) {
      sgDrag.moved = true;
      stationsGamesEl.classList.add('dragging');
      stationsGamesEl.scrollLeft = sgDrag.scrollLeft - dx;
      syncStationGameScroll();
    }
  });
  const endSgDrag = (event: PointerEvent) => {
    if (!sgDrag || event.pointerId !== sgDrag.id) return;
    if (sgDrag.moved) suppressClickUntil = performance.now() + 80;
    sgDrag = null;
    stationsGamesEl.classList.remove('dragging');
  };
  window.addEventListener('pointerup', endSgDrag);
  window.addEventListener('pointercancel', endSgDrag);
  window.addEventListener('resize', () => {
    if (stationsOpen) syncStationGameScroll();
  }, { passive: true });

  // Close Customize / Station Picker popovers & menus on outside click or Escape; trap Tab inside Station Picker
  document.addEventListener('pointerdown', (event) => {
    const t = event.target as HTMLElement;
    if (openMenu && !t.closest('.custom-menu-wrap')) setMenuOpen(null);
    if (customizeOpen && !t.closest('#custom-customize-pop, #custom-customize-btn')) setCustomizeOpen(false);
    if (stationsOpen && !t.closest('#custom-stations-pop, #custom-stations-btn')) setStationsOpen(false);
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (openMenu) {
        event.stopPropagation();
        const prevBtn = openMenu === 'dj' ? djBtn : sleepBtn;
        setMenuOpen(null);
        prevBtn?.focus({ preventScroll: true });
        return;
      }
      if (customizeOpen) {
        event.stopPropagation();
        setCustomizeOpen(false);
        customizeBtn.focus({ preventScroll: true });
      } else if (stationsOpen) {
        event.stopPropagation();
        setStationsOpen(false);
      }
      return;
    }
    if (event.key === 'Tab' && stationsOpen) {
      const items = [...stationsPop.querySelectorAll<HTMLElement>('button:not([hidden]):not(:disabled)')].filter(
        (el) => el.offsetParent !== null,
      );
      if (!items.length) return;
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = (i + (event.shiftKey ? -1 : 1) + items.length) % items.length;
      event.preventDefault();
      items[i < 0 ? 0 : next]?.focus();
    }
  });

  stage.addEventListener('keydown', (event) => {
    const t = event.target as HTMLElement;
    if (t.id === 'custom-mix-name-input') {
      if (event.key === 'Enter') {
        event.preventDefault();
        const mode = t.dataset.mixForm;
        const submitBtn = stage.querySelector<HTMLButtonElement>(
          mode === 'rename' ? '[data-act="submit-rename-mix"]' : '[data-act="submit-new-mix"]',
        );
        submitBtn?.click();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        mixFormMode = null;
        paintList();
      }
      return;
    }
    if (event.key === 'Enter' && t.matches('.custom-row.item[data-jump], .am-q-auto[data-auto-jump]')) {
      event.preventDefault();
      if (t.dataset.autoJump) autoJump(t.dataset.autoJump);
      else if (t.dataset.jump) jumpTo(t.dataset.jump);
    }
  });

  stage.addEventListener('click', (event) => {
    const rawTarget = event.target as HTMLElement;
    if (performance.now() < suppressClickUntil && rawTarget.closest('[data-drag-zone], #custom-stations-games')) return;
    const target = rawTarget.closest<HTMLElement>(
      '[data-tab],[data-quick],[data-set],[data-break],[data-act],[data-enqueue],[data-heart],[data-drop],[data-drop-upnext],[data-play-upnext],[data-mix-jump],[data-switch-mix],[data-pick-station],[data-station-game],[data-auto-jump],[data-jump]',
    );
    if (!target) return;

    if (target.dataset.tab === 'list' || target.dataset.tab === 'next' || target.dataset.tab === 'mix') {
      const changed = tab !== target.dataset.tab;
      tab = target.dataset.tab;
      if (tab !== 'mix') mixNotice = '';
      paintHero();
      paintList();
      if (changed) animateListSwap();
      return;
    }

    if (target.dataset.quick) {
      const q = target.dataset.quick as QuickFilter;
      if (q === 'all' || q === 'songs' || q === 'dj' || q === 'breaks') {
        const changed = quickFilter !== q;
        quickFilter = q;
        paintHero();
        paintList();
        if (changed) animateListSwap();
      }
      return;
    }

    if (target.dataset.break) {
      const key = target.dataset.break as keyof BreakFilters;
      if (key in saved.breaks) {
        const prevIncludeGlued = includeGlued(false);
        saved.breaks[key] = !saved.breaks[key];
        applyBreaks(prevIncludeGlued);
      }
      return;
    }

    if (target.dataset.set) {
      const [name, value] = target.dataset.set.split(':');
      if (name === 'order' && value === 'shuffle' && saved.order === 'shuffle') {
        saved.seed = (saved.seed + 1) >>> 0;
        rebuild(null);
        if (active) startItem(0, 0);
        return;
      }
      applySetting(name, value);
      return;
    }

    if (target.dataset.act === 'toggle-customize') {
      setCustomizeOpen(!customizeOpen);
      return;
    }

    if (target.dataset.act === 'toggle-stations') {
      setStationsOpen(!stationsOpen);
      return;
    }

    if (target.dataset.act === 'close-stations') {
      setStationsOpen(false);
      return;
    }

    if (target.dataset.stationGame) {
      stationsGameId = target.dataset.stationGame;
      paintStationsDrawer();
      return;
    }

    if (target.dataset.act === 'toggle-minimize') {
      minimized = !minimized;
      showChrome();
      return;
    }

    if (target.dataset.act === 'toggle-upnext') {
      if (mobileQuery.matches) {
        if (minimized) {
          minimized = false;
          tab = 'next';
        } else {
          tab = tab === 'next' ? 'list' : 'next';
        }
        showChrome();
      } else {
        if (minimized) minimized = false;
        else upNextDesktopOpen = !upNextDesktopOpen;
        showChrome();
      }
      return;
    }

    if (target.dataset.act === 'toggle-mute') {
      host.toggleMute?.();
      syncVolumeUi();
      return;
    }

    if (target.dataset.act === 'clear-upnext') {
      upNext = [];
      persistUpNext();
      warmNext();
      upNextSig = '';
      listSig = '';
      syncPills();
      paintUpNext();
      if (tab === 'next') paintList();
      return;
    }

    if (target.dataset.act === 'hero-play') {
      if (tab === 'mix') {
        if (saved.queue === 'mixtape' && !paused) controller.pause();
        else if (saved.queue === 'mixtape' && paused) controller.resume();
        else void playMix(false);
      } else {
        if (saved.queue === 'station' && !paused) controller.pause();
        else if (saved.queue === 'station' && paused) controller.resume();
        else void playStation(saved.gameId, saved.stationId, false);
      }
      return;
    }

    if (target.dataset.act === 'hero-shuffle') {
      saved.order = 'shuffle';
      saved.seed = (saved.seed + 1) >>> 0;
      if (tab === 'mix' && saved.mixtape.length) {
        void playMix(false);
      } else {
        saved.queue = 'station';
        rebuild(null);
        if (queue.length) startItem(0, 0);
        else showChrome();
      }
      return;
    }

    if (target.dataset.switchMix) {
      const id = target.dataset.switchMix;
      const changed = saved.activeMixtapeId !== id;
      saved = switchMixtape(saved, id);
      mixFormMode = null;
      mixNotice = '';
      persist();
      if (changed && saved.queue === 'mixtape') {
        if (saved.mixtape.length) void playMix(false);
        else {
          rebuild(null);
          showChrome();
        }
      } else {
        showChrome();
      }
      return;
    }

    if (target.dataset.act === 'open-new-mix') {
      mixFormMode = mixFormMode === 'new' ? null : 'new';
      paintList();
      return;
    }

    if (target.dataset.act === 'open-rename-mix') {
      mixFormMode = mixFormMode === 'rename' ? null : 'rename';
      paintList();
      return;
    }

    if (target.dataset.act === 'open-delete-mix') {
      if (saved.mixtapes.length <= 1) return;
      mixFormMode = mixFormMode === 'delete' ? null : 'delete';
      paintList();
      return;
    }

    if (target.dataset.act === 'cancel-mix-form') {
      mixFormMode = null;
      paintList();
      return;
    }

    if (target.dataset.act === 'submit-new-mix') {
      const input = document.getElementById('custom-mix-name-input') as HTMLInputElement | null;
      const name = input?.value.trim() || `Mixtape ${saved.mixtapes.length + 1}`;
      saved = createMixtape(saved, name, [], true);
      mixFormMode = null;
      mixNotice = '';
      persist();
      if (saved.queue === 'mixtape') rebuild(null);
      showChrome();
      return;
    }

    if (target.dataset.act === 'submit-rename-mix') {
      const input = document.getElementById('custom-mix-name-input') as HTMLInputElement | null;
      const name = input?.value.trim() ?? '';
      if (!name) return;
      saved = renameMixtape(saved, saved.activeMixtapeId, name);
      mixFormMode = null;
      mixNotice = '';
      persist();
      showChrome();
      return;
    }

    if (target.dataset.act === 'confirm-delete-mix') {
      if (saved.mixtapes.length <= 1) return;
      const wasMixQueue = saved.queue === 'mixtape';
      saved = deleteMixtape(saved, saved.activeMixtapeId);
      mixFormMode = null;
      mixNotice = '';
      persist();
      if (wasMixQueue) {
        if (saved.mixtape.length) void playMix(false);
        else {
          saved.queue = 'station';
          rebuild(null);
          showChrome();
        }
      } else {
        showChrome();
      }
      return;
    }

    if (target.dataset.act === 'share') {
      const url = buildCustomShareUrl({ ...saved, background: host.bgMode?.() ?? saved.background }, location.href);
      copyText(url);
      if (shareLabel) {
        window.clearTimeout(shareTimer);
        shareLabel.textContent = 'Copied!';
        shareTimer = window.setTimeout(() => {
          shareLabel.textContent = 'Share';
        }, 1800);
      }
      return;
    }

    if (target.dataset.act === 'play-mix') {
      void playMix(false);
      return;
    }

    if (target.dataset.act === 'export-mix') {
      exportMixtape();
      return;
    }

    if (target.dataset.act === 'import-mix') {
      mixFileInput?.click();
      return;
    }

    if (target.dataset.enqueue) {
      enqueueByKey(target.dataset.enqueue);
      target.classList.add('added');
      target.innerHTML = ICONS.check;
      window.setTimeout(() => {
        target.classList.remove('added');
        if (target.isConnected) target.innerHTML = ICONS.plus;
      }, 700);
      return;
    }

    if (target.dataset.heart) {
      toggleHeart(target.dataset.heart);
      return;
    }

    if (target.dataset.pickStation) {
      const [gid, sid] = target.dataset.pickStation.split('/');
      if (gid && sid && isCustomStation(gid, sid)) {
        setStationsOpen(false, false);
        pickerMode = false;
        minimized = false;
        tab = 'list';
        host.switchStation?.(gid, sid);
        void playStation(gid, sid, false);
        requestAnimationFrame(() => heroPlayBtn.focus({ preventScroll: true }));
      }
      return;
    }

    if (target.dataset.playUpnext !== undefined) {
      const idx = Number(target.dataset.playUpnext);
      const [item] = upNext.splice(idx, 1);
      if (item) playItem(item, null, 0, true);
      return;
    }

    if (target.dataset.dropUpnext !== undefined) {
      const idx = Number(target.dataset.dropUpnext);
      upNext.splice(idx, 1);
      persistUpNext();
      warmNext();
      upNextSig = '';
      listSig = '';
      syncPills();
      paintUpNext();
      if (tab === 'next') paintList();
      return;
    }

    if (target.dataset.mixJump !== undefined) {
      const song = saved.mixtape[Number(target.dataset.mixJump)];
      if (!song) return;
      void (async () => {
        if (saved.mixtape.some((row) => !catalogs.has(refKey(row.gameId, row.stationId)))) {
          const yt = host.ytFor(song.gameId, song.stationId);
          if (yt) host.tuneFile(yt, 0);
          await loadStations(saved.mixtape);
        }
        saved.mode = 'custom';
        saved.queue = 'mixtape';
        active = true;
        pickerMode = false;
        rebuild(null);
        const cueId = resolveSongId(song.gameId, song.stationId, song.clipId);
        const at = queue.findIndex((item) => {
          const clip = clipsOf.get(refKey(item.gameId, item.stationId))?.get(item.clipId);
          return !!clip && clip.gameId === song.gameId && clip.stationId === song.stationId && (clip.id === cueId || clip.glueTo === cueId);
        });
        startItem(at >= 0 ? at : 0, 0);
      })();
      return;
    }

    if (target.dataset.drop !== undefined) {
      const index = Number(target.dataset.drop);
      const removed = saved.mixtape[index];
      const keep = queue[saved.index]?.key ?? null;
      const playingClip = currentClip();
      const removedCue = removed ? resolveSongId(removed.gameId, removed.stationId, removed.clipId) : '';
      const wasCurrent = !activeOverride && !!removed && !!playingClip && playingClip.gameId === removed.gameId && playingClip.stationId === removed.stationId
        && (playingClip.id === removedCue || playingClip.glueTo === removedCue || playingClip.id === removed.clipId);
      const nextItems = saved.mixtape.slice();
      nextItems.splice(index, 1);
      saved = setActiveMixtapeItems(saved, nextItems);
      persist();
      if (saved.queue === 'mixtape') {
        rebuild(wasCurrent ? null : keep);
        if (!queue.length) {
          saved.queue = 'station';
          paused = true;
          window.clearTimeout(endTimer);
          host.pauseFile();
          host.setPaused(true);
          showChrome();
        } else if (wasCurrent || !queue.some((item) => item.key === keep)) startItem(Math.min(saved.index, queue.length - 1), 0);
        else showChrome();
      } else showChrome();
      return;
    }

    if (target.dataset.autoJump) {
      autoJump(target.dataset.autoJump);
      return;
    }

    if (target.dataset.jump) {
      jumpTo(target.dataset.jump);
    }
  });

  heartBtn.addEventListener('click', () => {
    const clip = currentClip();
    if (!clip) return;
    toggleHeart(clipKey(clip.gameId, clip.stationId, mixRefId(clip)));
  });

  // ---- Seek Scrubber ------------------------------------------------------
  const offsetFromPointer = (event: PointerEvent, clip: CueClip): number => {
    const rect = progress.getBoundingClientRect();
    if (!(rect.width > 0)) return saved.offset;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    return ratio * spanFor(clip);
  };
  const scrub = (event: PointerEvent) => {
    const clip = currentClip();
    if (!clip) return;
    saved.offset = offsetFromPointer(event, clip);
    paintTime();
  };
  const releaseScrubCapture = (pointerId: number) => {
    try {
      if (progress.hasPointerCapture?.(pointerId)) progress.releasePointerCapture(pointerId);
    } catch {
      /* capture already released */
    }
  };
  const commitScrub = (): void => {
    const clip = currentClip();
    if (!clip) return;
    const range = rangeFor(clip);
    const span = Math.max(0, range.end - range.start);
    armedAt = performance.now();
    host.seekFile(range.start + saved.offset);
    armEnd();
    paintTime();
    host.reportPosition?.(saved.offset, span);
    persist();
  };
  const cancelScrub = (event: PointerEvent): void => {
    if (scrubPointerId !== event.pointerId) return;
    scrubPointerId = null;
    releaseScrubCapture(event.pointerId);
    if (currentClip()) {
      saved.offset = scrubPreOffset;
      paintTime();
    }
  };
  progress.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const clip = currentClip();
    if (!clip) return;
    event.preventDefault();
    scrubPointerId = event.pointerId;
    scrubPreOffset = saved.offset;
    try {
      progress.setPointerCapture(event.pointerId);
    } catch {
      /* synthetic or unsupported pointer capture */
    }
    scrub(event);
  });
  window.addEventListener('pointermove', (event) => {
    if (scrubPointerId === event.pointerId) scrub(event);
  });
  const finishScrub = (event: PointerEvent) => {
    if (scrubPointerId !== event.pointerId) return;
    scrub(event);
    scrubPointerId = null;
    releaseScrubCapture(event.pointerId);
    commitScrub();
  };
  progress.addEventListener('pointerup', finishScrub);
  window.addEventListener('pointerup', finishScrub);
  progress.addEventListener('pointercancel', cancelScrub);
  window.addEventListener('pointercancel', cancelScrub);
  progress.addEventListener('lostpointercapture', cancelScrub);
  progress.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const clip = currentClip();
    if (!clip) return;
    const delta = event.key === 'ArrowRight' ? 5 : -5;
    saved.offset = Math.min(spanFor(clip), Math.max(0, saved.offset + delta));
    paintTime();
    commitScrub();
  });

  // ---- Inline Capsule Volume Slider ---------------------------------------
  if (volSlider) {
    const volFromPointer = (event: PointerEvent, commit: boolean) => {
      const rect = volSlider.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      host.setLevel(Math.round(ratio * 100), commit);
      syncVolumeUi();
    };
    volSlider.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      volSlider.setPointerCapture(event.pointerId);
      volFromPointer(event, false);
    });
    volSlider.addEventListener('pointermove', (event) => {
      if (volSlider.hasPointerCapture(event.pointerId)) volFromPointer(event, false);
    });
    volSlider.addEventListener('pointerup', (event) => {
      if (volSlider.hasPointerCapture(event.pointerId)) {
        volFromPointer(event, true);
        volSlider.releasePointerCapture(event.pointerId);
      }
    });
    volSlider.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      event.stopPropagation();
      host.setLevel(host.level() + (event.key === 'ArrowRight' ? 5 : -5), true);
      syncVolumeUi();
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      persist();
      persistUpNext();
      if (sleepRestoreLevel !== null) {
        cancelSleepFade();
        controller.pause();
      }
    }
  });

  const controller: CustomController = {
    isActive: () => active,
    handleTune: (stationId) => {
      showChrome();
      // Bug #1: Live-only station always exits Custom and lets Live play.
      if (!isCustomStation(host.gameId(), stationId)) {
        if (active) {
          cancelSleepFade();
          active = false;
          saved.mode = 'live';
          paused = false;
          minimized = false;
          pickerMode = false;
          activeOverride = null;
          window.clearTimeout(endTimer);
          shownLogo = '';
          persist();
          showChrome();
          host.syncTransport();
        }
        return false;
      }
      // Bug #1: Picking any station on the wheel or prev/next while in Live Mode MUST keep Live Mode.
      if (!active) return false;
      void playStation(
        host.gameId(),
        stationId,
        saved.queue === 'station' && saved.gameId === host.gameId() && saved.stationId === stationId,
      );
      return true;
    },
    leave: () => {
      cancelSleepFade();
      clearSleepTimer();
      setCustomizeOpen(false);
      if (!active && saved.mode === 'live') {
        showChrome();
        return;
      }
      saved.mode = 'live';
      active = false;
      paused = false;
      minimized = false;
      pickerMode = false;
      activeOverride = null;
      shownLogo = '';
      persist();
      showChrome();
      host.syncTransport();
    },
    next: () => step(1),
    prev: () => {
      const clip = currentClip();
      if (clip && saved.offset > 3) {
        playItem(currentItem()!, activeOverride ? null : saved.index, 0, !!activeOverride);
      } else step(-1);
    },
    pause: () => {
      cancelSleepFade();
      paused = true;
      window.clearTimeout(endTimer);
      host.pauseFile();
      host.setPaused(true);
      persist();
      showChrome();
      host.render();
      host.syncTransport();
    },
    resume: () => {
      if (pickerMode) return;
      const clip = currentClip();
      if (!clip) return;
      cancelSleepFade();
      const range = rangeFor(clip);
      const span = Math.max(0, range.end - range.start);
      if (saved.repeat === 'off' && !activeOverride && saved.index >= queue.length - 1 && saved.offset >= Math.max(0, span - 0.1)) {
        startItem(0, 0);
        return;
      }
      paused = false;
      host.setPaused(false);
      const cat = catalogs.get(refKey(clip.gameId, clip.stationId));
      if (cat) host.tuneFile(host.ytFor(cat.game, cat.stationId) ?? '', range.start + saved.offset);
      armEnd();
      showChrome();
      host.render();
      host.syncTransport();
      host.reportPosition?.(saved.offset, span);
    },
    seekBy: (deltaSeconds) => {
      const clip = currentClip();
      if (!clip || !deltaSeconds) return;
      const range = rangeFor(clip);
      const span = Math.max(0, range.end - range.start);
      saved.offset = Math.min(span, Math.max(0, saved.offset + deltaSeconds));
      armedAt = performance.now();
      host.seekFile(range.start + saved.offset);
      armEnd();
      paintTime();
      host.reportPosition(saved.offset, span);
      persist();
    },
    seekFileTime: (fileSeconds) => {
      const clip = currentClip();
      if (!clip) return;
      const range = rangeFor(clip);
      const span = Math.max(0, range.end - range.start);
      const offset = Math.min(span, Math.max(0, fileSeconds - range.start));
      saved.offset = offset;
      armedAt = performance.now();
      host.seekFile(range.start + offset);
      armEnd();
      showChrome();
      host.reportPosition?.(saved.offset, span);
    },
    onClock: (fileSeconds) => {
      const clip = currentClip();
      if (!active || paused || scrubPointerId !== null || !clip || performance.now() - armedAt < 600) return;
      if (checkSleepDeadline(false)) return;
      const range = rangeFor(clip);
      const span = Math.max(0, range.end - range.start);
      const want = range.start + saved.offset;
      if (performance.now() - armedAt < 12000 && !fileTimeMatchesTarget(fileSeconds, want)) return;
      const action = clipEndAction(fileSeconds, range.start, range.end);
      if (action === 'advance') {
        advance();
        return;
      }
      if (action !== 'rearm') return;
      saved.offset = fileSeconds - range.start;
      stamp();
      paintTime();
      host.reportPosition?.(saved.offset, span);
      armEnd();
    },
    onTrackEnded: () => advance(),
    sync: () => showChrome(),
    syncVolume: () => syncVolumeUi(),
    recover: () => {
      const clip = currentClip();
      const cat = clip ? catalogs.get(refKey(clip.gameId, clip.stationId)) : null;
      if (!clip || !cat || paused) return;
      host.tuneFile(host.ytFor(cat.game, cat.stationId) ?? '', rangeFor(clip).start + saved.offset);
    },
    stationArtwork: () => {
      const clip = currentClip();
      return clip ? stationLogo(clip.gameId, clip.stationId) : null;
    },
    mediaTitle: () => {
      const clip = currentClip();
      if (!clip) return null;
      const cat = catalogs.get(refKey(clip.gameId, clip.stationId));
      const art = stationLogo(clip.gameId, clip.stationId);
      const view = present(clip);
      return {
        title: view.title || 'GTA Radio',
        artist: clipSubtitle(clip, view) || cat?.name || 'GTA Radio',
        album: cat ? `${cat.name} · ${gameName(clip.gameId)}` : gameName(clip.gameId),
        artworkType: art.endsWith('.webp') ? 'image/webp' : art.endsWith('.png') ? 'image/png' : 'image/jpeg',
      };
    },
    onRate: () => armEnd(),
    applyShare: (share) => {
      sharedSession = true;
      saved.mode = 'custom';
      saved.gameId = share.g;
      saved.stationId = share.s;
      saved.order = share.o;
      saved.breaks = { ...share.breaks };
      saved.filter = share.f ?? presetForBreaks(share.breaks) ?? saved.filter;
      saved.djAmount = share.dj;
      saved.background = share.bg;
      host.setBgMode?.(share.bg, false);
      saved.repeat = share.r;
      saved.seed = share.seed >>> 0;
      if (share.mix?.length) {
        const mixName = share.mixName || DEFAULT_MIXTAPE_NAME;
        saved = {
          ...saved,
          mixtapes: [{ id: DEFAULT_MIXTAPE_ID, name: mixName, items: share.mix.map((row) => ({ ...row })) }],
          activeMixtapeId: DEFAULT_MIXTAPE_ID,
          mixtape: share.mix.map((row) => ({ ...row })),
        };
      }
      saved.queue = share.q === 'mixtape' && saved.mixtape.length ? 'mixtape' : 'station';
      saved.index = 0;
      saved.offset = 0;
      saved.file = 0;
      minimized = false;
      pickerMode = false;
      const armId = isCustomStation(saved.gameId, saved.stationId)
        ? saved.stationId
        : (saved.mixtape[0]?.stationId ?? saved.stationId);
      host.arm(armId);
      if (saved.queue === 'mixtape' && saved.mixtape.length > 0) void playMix(true);
      else void playStation(saved.gameId, saved.stationId, false);
    },
    isShared: () => sharedSession,
    closePopovers: () => {
      setCustomizeOpen(false);
      setStationsOpen(false);
    },
    openPickerForGame: (gameId) => {
      setCustomizeOpen(false);
      setStationsOpen(false);
      active = true;
      saved.mode = 'custom';
      pickerMode = true;
      tab = 'list';
      paused = true;
      host.pauseFile();
      host.setPaused(true);
      backdropFor(gameId, '');
      persist();
      showChrome();
      host.render();
      host.syncTransport();
    },
  };

  document.getElementById('custom-prev')!.innerHTML = ICONS.prev;
  document.getElementById('custom-next')!.innerHTML = ICONS.next;
  shuffleBtn.innerHTML = ICONS.shuffle;
  if (repeatBtn) repeatBtn.innerHTML = ICONS.repeatAll;
  playBtn.innerHTML = ICONS.pause;
  heartBtn.innerHTML = ICONS.heart;
  upNextToggleBtn.innerHTML = ICONS.upnext;
  minToggleBtn.innerHTML = ICONS.chevronDown;
  if (volMuteBtn) volMuteBtn.innerHTML = ICONS.volHigh;
  mobileQuery.addEventListener('change', () => {
    if (active) showChrome();
  });
  for (const evName of ['playing', 'waiting', 'stalled', 'seeking', 'seeked', 'canplay', 'loadeddata', 'loadstart', 'emptied', 'pause']) {
    document.addEventListener(evName, (ev) => {
      if ((ev.target as HTMLElement | null)?.id !== 'audio') return;
      syncLoading(false);
    }, true);
  }
  showChrome();
  return controller;
}

export { isCustomStation };
