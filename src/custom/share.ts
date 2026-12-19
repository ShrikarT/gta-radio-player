import { gameIdForSchema2 } from './cues';
import {
  breaksForFilter,
  isCustomStation,
  presetForBreaks,
  type BackgroundMode,
  type BreakFilters,
  type ContentFilter,
  type DjAmount,
  type OrderMode,
  type RepeatMode,
} from './queue';
import { parseBreaks, activeMixtape, DEFAULT_MIXTAPE_NAME, type CustomSaved, type SavedSongRef } from './store';

export interface CustomShare {
  g: string;
  s: string;
  q: 'station' | 'mixtape';
  o: OrderMode;
  f?: ContentFilter;
  breaks: BreakFilters;
  dj: DjAmount;
  bg: BackgroundMode;
  r: RepeatMode;
  seed: number;
  mix?: SavedSongRef[];
  mixName?: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): Uint8Array | null {
  try {
    const pad = encoded.length % 4 === 0 ? '' : '='.repeat(4 - (encoded.length % 4));
    const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

export function encodeCustomShare(state: CustomSaved): string {
  const preset = presetForBreaks(state.breaks);
  const active = activeMixtape(state);
  const mixItems = state.mixtape.length > 0 ? state.mixtape : active.items;
  const payload: CustomShare = {
    g: state.gameId,
    s: state.stationId,
    q: state.queue,
    o: state.order,
    ...(preset ? { f: preset } : {}),
    breaks: { ...state.breaks },
    dj: state.djAmount,
    bg: state.background,
    r: state.repeat,
    seed: state.seed >>> 0,
  };
  if (state.queue === 'mixtape' || mixItems.length > 0) {
    payload.mix = mixItems.map((row) => ({
      gameId: row.gameId,
      stationId: row.stationId,
      clipId: row.clipId,
    }));
    if (active.name && active.name !== DEFAULT_MIXTAPE_NAME) {
      payload.mixName = active.name;
    }
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return toBase64Url(bytes);
}

export function buildCustomShareUrl(state: CustomSaved, baseHref: string): string {
  const clean = baseHref.split('#')[0];
  return `${clean}#custom=${encodeCustomShare(state)}`;
}

function normalizeMixRow(raw: unknown): SavedSongRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as { gameId?: unknown; stationId?: unknown; clipId?: unknown; g?: unknown; s?: unknown; c?: unknown };
  const stationId = typeof item.stationId === 'string' ? item.stationId : typeof item.s === 'string' ? item.s : '';
  const clipId = typeof item.clipId === 'string' ? item.clipId : typeof item.c === 'string' ? item.c : '';
  if (!stationId || !clipId) return null;
  const gameId = typeof item.gameId === 'string' && item.gameId
    ? item.gameId
    : typeof item.g === 'string' && item.g
      ? item.g
      : gameIdForSchema2(stationId);
  if (!gameId || !isCustomStation(gameId, stationId)) return null;
  return { gameId, stationId, clipId };
}

export function parseCustomShare(hashOrUrl: string | null | undefined): CustomShare | null {
  if (!hashOrUrl) return null;
  const idx = hashOrUrl.indexOf('#custom=');
  let token = '';
  if (idx >= 0) token = hashOrUrl.slice(idx + '#custom='.length);
  else if (hashOrUrl.startsWith('custom=')) token = hashOrUrl.slice('custom='.length);
  else return null;
  token = token.split('&')[0].trim();
  if (!token) return null;
  const bytes = fromBase64Url(token);
  if (!bytes) return null;
  try {
    const raw = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return null;
    const g = typeof raw.g === 'string' ? raw.g : '';
    const s = typeof raw.s === 'string' ? raw.s : '';
    const q = raw.q === 'mixtape' ? 'mixtape' : 'station';
    const rawMix = Array.isArray(raw.mix)
      ? raw.mix.map((row) => normalizeMixRow(row)).filter((row): row is SavedSongRef => row !== null)
      : undefined;
    const seen = new Set<string>();
    const mix = rawMix?.filter((row) => {
      const k = `${row.gameId}/${row.stationId}:${row.clipId}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const stationValid = !!g && !!s && isCustomStation(g, s);
    if (!stationValid && !(q === 'mixtape' && mix && mix.length > 0)) return null;
    const fallbackG = stationValid ? g : mix![0].gameId;
    const fallbackS = stationValid ? s : mix![0].stationId;
    const o: OrderMode = raw.o === 'shuffle' ? 'shuffle' : 'in-order';
    const rawFilter: ContentFilter = raw.f === 'songs-dj' || raw.f === 'songs' ? raw.f : 'full';
    const breaks = raw.breaks && typeof raw.breaks === 'object'
      ? parseBreaks(raw.breaks, rawFilter)
      : breaksForFilter(rawFilter);
    const dj: DjAmount = raw.dj === 'none' || raw.dj === 'some' || raw.dj === 'a-lot' ? raw.dj : 'a-lot';
    const bg: BackgroundMode = raw.bg === 'art' || raw.bg === 'blurred' || raw.bg === 'station' || raw.bg === 'game' || raw.bg === 'plain' ? raw.bg : 'art';
    const r: RepeatMode = raw.r === 'off' || raw.r === 'one' || raw.r === 'all' ? raw.r : 'all';
    const seed = typeof raw.seed === 'number' && Number.isFinite(raw.seed) ? raw.seed >>> 0 : 1;
    const f = presetForBreaks(breaks) ?? undefined;
    const mixName = typeof raw.mixName === 'string' ? raw.mixName.trim() : '';
    return {
      g: fallbackG,
      s: fallbackS,
      q: q === 'mixtape' && mix && mix.length > 0 ? 'mixtape' : 'station',
      o,
      ...(f ? { f } : {}),
      breaks,
      dj,
      bg,
      r,
      seed,
      ...(mix && mix.length > 0 ? { mix } : {}),
      ...(mix && mix.length > 0 && mixName ? { mixName } : {}),
    };
  } catch {
    return null;
  }
}
