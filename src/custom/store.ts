import { gameIdForSchema2, parseClipRef } from './cues';
import { isStableSongId, stableSongKey } from './playback';
import {
  breaksForFilter,
  clipKey,
  FULL_BREAKS,
  presetForBreaks,
  type BackgroundMode,
  type BreakFilters,
  type ContentFilter,
  type CueClip,
  type DjAmount,
  type OrderMode,
  type QueueItem,
  type RepeatMode,
} from './queue';

export const CUSTOM_STORE = 'gta-radio:custom';
export const CUSTOM_UPNEXT_STORE = 'gta-radio:custom:upnext';
export const CUSTOM_SCHEMA = 4;
export const DEFAULT_MIXTAPE_ID = 'default';
export const DEFAULT_MIXTAPE_NAME = 'My Mixtape';

export interface SavedSongRef {
  gameId: string;
  stationId: string;
  clipId: string;
}

export type SavedClipRef = SavedSongRef;

export interface MixtapeList {
  id: string;
  name: string;
  items: SavedSongRef[];
}

export interface ExportedMixtape {
  version: 1;
  name?: string;
  tracks: SavedSongRef[];
}

export interface CustomSaved {
  schema: number;
  mode: 'live' | 'custom';
  gameId: string;
  stationId: string;
  order: OrderMode;
  filter: ContentFilter;
  breaks: BreakFilters;
  djAmount: DjAmount;
  repeat: RepeatMode;
  background: BackgroundMode;
  queue: 'station' | 'mixtape';
  index: number;
  offset: number;
  /** Absolute seconds into the station file, so a resume can start before cues load. */
  file: number;
  seed: number;
  /** Active mixtape items (kept synced with activeMixtape(state).items). */
  mixtape: SavedSongRef[];
  /** Named user mixtapes (always at least 1). */
  mixtapes: MixtapeList[];
  /** Currently selected mixtape id in `mixtapes`. */
  activeMixtapeId: string;
}

export type CustomSavedState = CustomSaved;

function cloneRefs(items: readonly SavedSongRef[]): SavedSongRef[] {
  return items.map((row) => ({ gameId: row.gameId, stationId: row.stationId, clipId: row.clipId }));
}

function defaultMixtapeList(items: readonly SavedSongRef[] = []): MixtapeList {
  return { id: DEFAULT_MIXTAPE_ID, name: DEFAULT_MIXTAPE_NAME, items: cloneRefs(items) };
}

export const DEFAULT_SAVED: CustomSaved = {
  schema: CUSTOM_SCHEMA,
  mode: 'live',
  gameId: 'vc',
  stationId: 'wildstyle',
  order: 'in-order',
  filter: 'full',
  breaks: { ...FULL_BREAKS },
  djAmount: 'a-lot',
  repeat: 'all',
  background: 'art',
  queue: 'station',
  index: 0,
  offset: 0,
  file: 0,
  seed: 1,
  mixtape: [],
  mixtapes: [defaultMixtapeList()],
  activeMixtapeId: DEFAULT_MIXTAPE_ID,
};

function isOrder(v: unknown): v is OrderMode {
  return v === 'in-order' || v === 'shuffle';
}
function isFilter(v: unknown): v is ContentFilter {
  return v === 'full' || v === 'songs-dj' || v === 'songs';
}
function isBg(v: unknown): v is BackgroundMode {
  return v === 'art' || v === 'blurred' || v === 'station' || v === 'game' || v === 'plain';
}
function isDjAmount(v: unknown): v is DjAmount {
  return v === 'none' || v === 'some' || v === 'a-lot';
}
function isRepeat(v: unknown): v is RepeatMode {
  return v === 'off' || v === 'one' || v === 'all';
}

export function parseBreaks(raw: unknown, fallbackFilter: ContentFilter): BreakFilters {
  const base = breaksForFilter(fallbackFilter);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<Record<keyof BreakFilters, unknown>>;
  return {
    dj: typeof obj.dj === 'boolean' ? obj.dj : base.dj,
    ads: typeof obj.ads === 'boolean' ? obj.ads : base.ads,
    ids: typeof obj.ids === 'boolean' ? obj.ids : base.ids,
    promos: typeof obj.promos === 'boolean' ? obj.promos : base.promos,
  };
}

function freshDefaultSaved(): CustomSaved {
  return {
    ...DEFAULT_SAVED,
    breaks: { ...FULL_BREAKS },
    mixtape: [],
    mixtapes: [defaultMixtapeList()],
    activeMixtapeId: DEFAULT_MIXTAPE_ID,
  };
}

function dedupRefs(rows: readonly SavedSongRef[]): SavedSongRef[] {
  const seen = new Set<string>();
  const out: SavedSongRef[] = [];
  for (const row of rows) {
    if (!row.gameId || !row.stationId || !row.clipId) continue;
    const key = `${row.gameId}/${row.stationId}:${row.clipId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ gameId: row.gameId, stationId: row.stationId, clipId: row.clipId });
  }
  return out;
}

function uniqueMixtapeId(name: string, existing: ReadonlySet<string>): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'mixtape';
  const base = slug === DEFAULT_MIXTAPE_ID ? 'mixtape' : slug;
  if (!existing.has(base)) return base;
  let n = 2;
  while (existing.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function normalizeMixtapes(rawMixtapes: unknown, fallbackItems: readonly SavedSongRef[]): MixtapeList[] {
  if (!Array.isArray(rawMixtapes)) return [defaultMixtapeList(dedupRefs(fallbackItems))];
  const usedIds = new Set<string>();
  const out: MixtapeList[] = [];
  for (const entry of rawMixtapes) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as { id?: unknown; name?: unknown; items?: unknown };
    const rawId = typeof obj.id === 'string' ? obj.id.trim() : '';
    const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
    let id = rawId && !usedIds.has(rawId) ? rawId : '';
    if (!id) {
      id = !usedIds.has(DEFAULT_MIXTAPE_ID) && out.length === 0
        ? DEFAULT_MIXTAPE_ID
        : uniqueMixtapeId(rawName || `mixtape-${out.length + 1}`, usedIds);
    }
    usedIds.add(id);
    const name = rawName || (id === DEFAULT_MIXTAPE_ID ? DEFAULT_MIXTAPE_NAME : `Mixtape ${out.length + 1}`);
    const items = Array.isArray(obj.items) ? dedupRefs(obj.items.flatMap((row) => migrateRow(row))) : [];
    out.push({ id, name, items });
  }
  if (!out.length) return [defaultMixtapeList(dedupRefs(fallbackItems))];
  return out;
}

export function activeMixtape(saved: CustomSaved): MixtapeList {
  const list = Array.isArray(saved.mixtapes) ? saved.mixtapes : [];
  return (
    list.find((m) => m.id === saved.activeMixtapeId) ??
    list[0] ??
    defaultMixtapeList(saved.mixtape ?? [])
  );
}

export function createMixtape(
  saved: CustomSaved,
  name: string,
  items: readonly SavedSongRef[] = [],
  switchTo = true,
): CustomSaved {
  const baseMixtapes = normalizeMixtapes(saved.mixtapes, saved.mixtape);
  const existingIds = new Set(baseMixtapes.map((m) => m.id));
  const cleanName = name.trim() || `Mixtape ${baseMixtapes.length + 1}`;
  const id = uniqueMixtapeId(cleanName, existingIds);
  const created: MixtapeList = { id, name: cleanName, items: dedupRefs(items) };
  const mixtapes = [...baseMixtapes, created];
  const nextActiveId = switchTo
    ? id
    : mixtapes.some((m) => m.id === saved.activeMixtapeId)
      ? saved.activeMixtapeId
      : mixtapes[0].id;
  const active = mixtapes.find((m) => m.id === nextActiveId) ?? mixtapes[0];
  return {
    ...saved,
    mixtapes,
    activeMixtapeId: active.id,
    mixtape: cloneRefs(active.items),
    ...(switchTo && saved.queue === 'mixtape' ? { index: 0, offset: 0 } : {}),
  };
}

export function renameMixtape(saved: CustomSaved, id: string, name: string): CustomSaved {
  const cleanName = name.trim();
  if (!cleanName) return saved;
  const baseMixtapes = normalizeMixtapes(saved.mixtapes, saved.mixtape);
  if (!baseMixtapes.some((m) => m.id === id)) return saved;
  const mixtapes = baseMixtapes.map((m) => (m.id === id ? { ...m, name: cleanName, items: cloneRefs(m.items) } : m));
  const active = mixtapes.find((m) => m.id === saved.activeMixtapeId) ?? mixtapes[0];
  return {
    ...saved,
    mixtapes,
    activeMixtapeId: active.id,
    mixtape: cloneRefs(active.items),
  };
}

export function deleteMixtape(saved: CustomSaved, id: string): CustomSaved {
  const baseMixtapes = normalizeMixtapes(saved.mixtapes, saved.mixtape);
  if (baseMixtapes.length <= 1) return saved;
  const idx = baseMixtapes.findIndex((m) => m.id === id);
  if (idx < 0) return saved;
  const mixtapes = baseMixtapes.filter((m) => m.id !== id);
  const deletingActive = saved.activeMixtapeId === id;
  const nextActive = deletingActive
    ? mixtapes[Math.min(idx, mixtapes.length - 1)]
    : mixtapes.find((m) => m.id === saved.activeMixtapeId) ?? mixtapes[0];
  return {
    ...saved,
    mixtapes,
    activeMixtapeId: nextActive.id,
    mixtape: cloneRefs(nextActive.items),
    ...(deletingActive && saved.queue === 'mixtape' ? { index: 0, offset: 0 } : {}),
  };
}

export function switchMixtape(saved: CustomSaved, id: string): CustomSaved {
  const baseMixtapes = normalizeMixtapes(saved.mixtapes, saved.mixtape);
  const target = baseMixtapes.find((m) => m.id === id);
  if (!target) return saved;
  const changed = saved.activeMixtapeId !== target.id;
  return {
    ...saved,
    mixtapes: baseMixtapes,
    activeMixtapeId: target.id,
    mixtape: cloneRefs(target.items),
    ...(changed && saved.queue === 'mixtape' ? { index: 0, offset: 0 } : {}),
  };
}

export function setActiveMixtapeItems(saved: CustomSaved, items: readonly SavedSongRef[]): CustomSaved {
  const cleanItems = dedupRefs(items);
  const baseMixtapes = normalizeMixtapes(saved.mixtapes, saved.mixtape);
  const activeId = baseMixtapes.some((m) => m.id === saved.activeMixtapeId) ? saved.activeMixtapeId : baseMixtapes[0].id;
  const mixtapes = baseMixtapes.map((m) => (m.id === activeId ? { ...m, items: cloneRefs(cleanItems) } : m));
  return {
    ...saved,
    mixtapes,
    activeMixtapeId: activeId,
    mixtape: cleanItems,
  };
}

export function parseSaved(raw: string | null): CustomSaved {
  if (!raw) return freshDefaultSaved();
  try {
    const data = JSON.parse(raw) as Partial<CustomSaved> & { schema?: unknown };
    const legacyMixtape = Array.isArray(data.mixtape)
      ? dedupRefs(data.mixtape.flatMap((row) => migrateRow(row)))
      : [];
    const mixtapes = normalizeMixtapes(data.mixtapes, legacyMixtape);
    const activeMixtapeId = typeof data.activeMixtapeId === 'string' && mixtapes.some((m) => m.id === data.activeMixtapeId)
      ? data.activeMixtapeId
      : mixtapes[0].id;
    const active = mixtapes.find((m) => m.id === activeMixtapeId) ?? mixtapes[0];
    const mixtape = cloneRefs(active.items);
    const stationId = typeof data.stationId === 'string' && data.stationId ? data.stationId : DEFAULT_SAVED.stationId;
    const gameId = typeof data.gameId === 'string' && data.gameId
      ? data.gameId
      : gameIdForSchema2(stationId) ?? DEFAULT_SAVED.gameId;
    const rawFilter = isFilter(data.filter) ? data.filter : 'full';
    const hasBreaks = typeof data.breaks === 'object' && data.breaks !== null;
    const breaks = hasBreaks ? parseBreaks(data.breaks, rawFilter) : breaksForFilter(rawFilter);
    const filter = presetForBreaks(breaks) ?? rawFilter;
    return {
      schema: CUSTOM_SCHEMA,
      mode: data.mode === 'custom' ? 'custom' : 'live',
      gameId,
      stationId,
      order: isOrder(data.order) ? data.order : 'in-order',
      filter,
      breaks,
      djAmount: isDjAmount(data.djAmount) ? data.djAmount : 'a-lot',
      repeat: isRepeat(data.repeat) ? data.repeat : 'all',
      background: isBg(data.background) ? data.background : 'art',
      queue: data.queue === 'mixtape' ? 'mixtape' : 'station',
      index: Number.isFinite(data.index) && (data.index as number) >= 0 ? Math.floor(data.index as number) : 0,
      offset: Number.isFinite(data.offset) && (data.offset as number) >= 0 ? data.offset as number : 0,
      file: Number.isFinite(data.file) && (data.file as number) >= 0 ? data.file as number : 0,
      seed: Number.isFinite(data.seed) ? (data.seed as number) >>> 0 : 1,
      mixtape,
      mixtapes,
      activeMixtapeId,
    };
  } catch {
    return freshDefaultSaved();
  }
}

export function serializeSaved(state: CustomSaved): string {
  const mixtapes = normalizeMixtapes(state.mixtapes, state.mixtape);
  const activeId = mixtapes.some((m) => m.id === state.activeMixtapeId) ? state.activeMixtapeId : mixtapes[0].id;
  const activeItems = dedupRefs(state.mixtape);
  const syncedMixtapes = mixtapes.map((m) => (m.id === activeId ? { ...m, items: cloneRefs(activeItems) } : m));
  return JSON.stringify({
    ...state,
    schema: CUSTOM_SCHEMA,
    mixtape: activeItems,
    mixtapes: syncedMixtapes,
    activeMixtapeId: activeId,
  });
}

export function serializeMixtapeExport(tracks: readonly SavedSongRef[], name?: string): string {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const payload: ExportedMixtape = {
    version: 1,
    ...(cleanName ? { name: cleanName } : {}),
    tracks: cloneRefs(tracks),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseNamedMixtapeImport(raw: string): { name?: string; tracks: SavedSongRef[] } | null {
  try {
    const parsed = JSON.parse(raw) as { version?: unknown; name?: unknown; tracks?: unknown } | unknown[];
    if (!parsed || typeof parsed !== 'object') return null;
    if (Array.isArray(parsed)) return { tracks: dedupRefs(parsed.flatMap((row) => migrateRow(row))) };
    if (parsed.version !== undefined && parsed.version !== 1) return null;
    if (!Array.isArray(parsed.tracks)) return null;
    const cleanName = typeof parsed.name === 'string' ? parsed.name.trim() : '';
    return {
      ...(cleanName ? { name: cleanName } : {}),
      tracks: dedupRefs(parsed.tracks.flatMap((row) => migrateRow(row))),
    };
  } catch {
    return null;
  }
}

export function parseMixtapeImport(raw: string): SavedSongRef[] | null {
  return parseNamedMixtapeImport(raw)?.tracks ?? null;
}

function migrateRow(row: unknown): SavedSongRef[] {
  if (typeof row === 'string') {
    const full = parseClipRef(row);
    if (full) return [full];
    const colon = row.indexOf(':');
    if (colon > 0) {
      const stationId = row.slice(0, colon);
      const clipId = row.slice(colon + 1);
      const gameId = gameIdForSchema2(stationId);
      if (gameId && clipId) return [{ gameId, stationId, clipId }];
    }
    return [];
  }
  if (!row || typeof row !== 'object') return [];
  const item = row as { gameId?: unknown; stationId?: unknown; clipId?: unknown; g?: unknown; s?: unknown; c?: unknown };
  const stationId = typeof item.stationId === 'string' ? item.stationId : typeof item.s === 'string' ? item.s : '';
  const clipId = typeof item.clipId === 'string' ? item.clipId : typeof item.c === 'string' ? item.c : '';
  if (!stationId || !clipId) return [];
  const rawGame = typeof item.gameId === 'string' && item.gameId
    ? item.gameId
    : typeof item.g === 'string' && item.g
      ? item.g
      : gameIdForSchema2(stationId);
  if (!rawGame) return [];
  return [{ gameId: rawGame, stationId, clipId }];
}

/** Map a saved positional clip id onto the stable song id once the catalog is loaded, while keeping non-song clips intact. */
export function migrateMixtape(rows: readonly SavedSongRef[], songs: ReadonlyMap<string, CueClip>): SavedSongRef[] {
  const seen = new Set<string>();
  const out: SavedSongRef[] = [];
  for (const row of rows) {
    if (!row.gameId || !row.stationId || !row.clipId) continue;
    let clipId = row.clipId;
    if (!isStableSongId(`${row.stationId}:${clipId}`) && !clipId.includes(':')) {
      const song = songs.get(`${row.gameId}/${row.stationId}:${clipId}`);
      if (song?.type === 'song') clipId = stableSongKey(row.stationId, song.artist, song.title).split(':').slice(1).join(':');
    }
    const key = `${row.gameId}/${row.stationId}:${clipId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ gameId: row.gameId, stationId: row.stationId, clipId });
  }
  return out;
}

export function parseUpNext(raw: string | null): QueueItem[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const out: QueueItem[] = [];
    for (const row of data) {
      if (!row || typeof row !== 'object') continue;
      const item = row as { gameId?: unknown; stationId?: unknown; clipId?: unknown };
      const gameId = typeof item.gameId === 'string' ? item.gameId : '';
      const stationId = typeof item.stationId === 'string' ? item.stationId : '';
      const clipId = typeof item.clipId === 'string' ? item.clipId : '';
      if (!gameId || !stationId || !clipId) continue;
      out.push({ gameId, stationId, clipId, key: clipKey(gameId, stationId, clipId) });
    }
    return out;
  } catch {
    return [];
  }
}

export function serializeUpNext(items: readonly QueueItem[]): string {
  return JSON.stringify(items.map((item) => ({
    gameId: item.gameId,
    stationId: item.stationId,
    clipId: item.clipId,
  })));
}
