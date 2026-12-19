import './style.css';
import { gameById, games, type Game, type GameId, type Station } from './data/stations';
import { mountBackground, showBackground, warmBackground } from './background';
import { initPlayer, tune, stop, pause, currentTime, seek, setMuted, setVolume, retry, isPlaying, source, whenVolumeIgnored } from './player';
import { AUDIO_BASE, stationFileUrl } from './audio-files';
import { stepStation } from './audio-math';
import { mountStaticCanvas, setStaticVolume, startStatic, stopStatic, unlockStatic } from './static';
import { loadTracklists, trackAt, tracksFor } from './tracks';
import { Wheel } from './wheel';
import { liveTime, skipTarget } from './skip';
import { SITE_NAME, pathFor, routeFromPath, type Route } from './seo/routes';
import type { CustomController } from './custom/mode';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// ---- state ---------------------------------------------------------------

interface Saved {
  game: GameId;
  stations: Partial<Record<GameId, string | null>>;
}

const STORE = 'gta-radio:v1';

function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? '') as Saved;
    if (games.some((g) => g.id === s.game)) return { game: s.game, stations: s.stations ?? {} };
  } catch {
    /* first visit */
  }
  return { game: 'vc', stations: {} };
}

const saved = load();
// /gta-5-radio-stations/ opens on GTA V, /gta-5-radio-stations/non-stop-pop-fm/ on that station.
const route = routeFromPath(location.pathname);
if (route.game) {
  saved.game = route.game;
  const g = gameById(route.game);
  if (route.station && g.stations.some((s) => s.id === route.station)) saved.stations[route.game] = route.station;
}
let game: Game = gameById(saved.game);
let station: Station | null = null;
let started = false;
let muted = false;
/** The volume slider's level, 0-100 (stays 100 where the browser ignores volume). */
let volumeLevel = 100;
/** Static follows the music: the same volume, silent when muted. */
const syncStaticVolume = (): void => setStaticVolume(muted ? 0 : volumeLevel);
/** Paused from the lock screen or notification. */
let paused = false;
/** Custom mode, loaded the first time Live | Custom is used. */
let custom: CustomController | null = null;

// Storage can be switched off or throw (some in-app browsers, blocked site data); the radio
// must still work, it just won't remember the last station.
const save = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(saved));
  } catch {
    /* not remembered this time */
  }
};

function readStore(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStore(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* not remembered this time */
  }
}

// ---- disclaimer ------------------------------------------------------------
// Shown on the first visit and again only when LEGAL_VERSION changes; the "legal" link by the
// credit reopens it with the credits and privacy note.

const LEGAL_VERSION = '1';
const LEGAL_STORE = 'gta-radio:legal';
const LEGAL_TEXT =
  'This is a free, non-commercial fan project, not affiliated with or endorsed by Rockstar Games or ' +
  'Take-Two Interactive. Grand Theft Auto and all related names, logos and artwork are trademarks of their ' +
  'owners. No audio is included with this player: it plays station recordings that whoever runs this copy ' +
  'supplies from games they own. All music, station recordings and artwork belong to their respective ' +
  'rights holders. Some station logos are fan-made.';

const legal = $('legal');
const legalOk = $<HTMLButtonElement>('legal-ok');
const legalMore = $('legal-more');
let legalReturn: HTMLElement | null = null;

$('legal-text').append(LEGAL_TEXT);

const legalIsOpen = (): boolean => !legal.hidden;

function openLegal(more: boolean): void {
  legalReturn = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  legalMore.hidden = !more;
  legal.hidden = false;
  legalOk.focus({ preventScroll: true });
}

/** After a click, focus is not put back on the link, so the next Space tunes in instead of reopening it. */
function closeLegal(byPointer = false): void {
  if (!legalIsOpen()) return;
  legal.hidden = true;
  writeStore(LEGAL_STORE, LEGAL_VERSION);
  if (byPointer) (document.activeElement as HTMLElement | null)?.blur();
  else legalReturn?.focus({ preventScroll: true });
  legalReturn = null;
}

legalOk.addEventListener('click', (e) => closeLegal(e.detail > 0));
// A tap on the dimmed page around the card closes it too (and does not tune in).
legal.addEventListener('click', (e) => {
  if (e.target === legal) closeLegal(true);
});
$('legal-link').addEventListener('click', () => openLegal(true));

// Runs before every other key handler: while the dialog is open no key reaches the radio, so
// the key that closes it does not also tune in or open the wheel.
window.addEventListener(
  'keydown',
  (e) => {
    if (!legalIsOpen()) return;
    e.stopImmediatePropagation();
    const onLink = document.activeElement instanceof HTMLAnchorElement && legal.contains(document.activeElement);
    if (e.key === 'Escape' || ((e.key === 'Enter' || e.key === ' ') && !onLink)) {
      e.preventDefault();
      closeLegal();
    } else if (e.key === 'Tab') {
      // Keep focus in the dialog: its links, then the button.
      const items = [...legal.querySelectorAll<HTMLElement>('a[href], button')].filter((el) => el.offsetParent !== null);
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = (i + (e.shiftKey ? -1 : 1) + items.length) % items.length;
      e.preventDefault();
      items[i < 0 ? items.length - 1 : next]?.focus();
    }
  },
  true,
);
window.addEventListener('keyup', (e) => legalIsOpen() && e.stopImmediatePropagation(), true);

if (readStore(LEGAL_STORE) !== LEGAL_VERSION) openLegal(false);

// ---- station guide ----------------------------------------------------------
// The page's own text and links (station list, tracklist), written into the HTML at build time
// (src/seo/guide.ts) and opened with "stations". Links in it switch game or station in place, so
// the radio keeps playing; with JavaScript off they are plain links to the other pages.

const guide = $('guide');
const guideBody = $('guide-body');
/** The route the guide's content was written for. */
let guideRoute: Route = route;
let guideReturn: HTMLElement | null = null;
const guideIsOpen = (): boolean => !guide.hidden;
const sameRoute = (a: Route, b: Route): boolean => a.game === b.game && a.station === b.station;
const currentRoute = (): Route => (started && station ? { game: game.id, station: station.id } : { game: game.id });

/** Write the guide for another page into the open panel. */
async function showGuide(r: Route): Promise<void> {
  const { pageFor, guideHtml } = await import('./seo/guide');
  guideBody.innerHTML = guideHtml(pageFor(r), r);
  guideRoute = r;
  guide.querySelector<HTMLElement>('.guide-card')!.scrollTop = 0;
}

async function openGuide(): Promise<void> {
  guideReturn = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const want = currentRoute();
  // After switching game or station the built-in text is for another page: write this one's.
  if (!sameRoute(want, guideRoute) && !(sameRoute(guideRoute, route) && !route.game && !started && want.game === saved.game)) {
    const { pageFor, guideHtml } = await import('./seo/guide');
    guideBody.innerHTML = guideHtml(pageFor(want), want);
    guideRoute = want;
  }
  guide.hidden = false;
  guide.querySelector<HTMLElement>('.guide-card')!.scrollTop = 0;
  $('guide-close').focus({ preventScroll: true });
}

function closeGuide(): void {
  if (!guideIsOpen()) return;
  guide.hidden = true;
  guideReturn?.focus({ preventScroll: true });
  guideReturn = null;
}

$('guide-link').addEventListener('click', () => void openGuide());
$('guide-close').addEventListener('click', closeGuide);
guide.addEventListener('click', (e) => {
  if (e.target === guide) return closeGuide();
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-game], a[data-view]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  // Breadcrumb: show that page's list here, without changing what plays.
  if (a.dataset.view !== undefined) {
    void showGuide(a.dataset.view ? { game: a.dataset.view as GameId } : {});
    return;
  }
  closeGuide();
  const g = gameById(a.dataset.game as GameId);
  const s = a.dataset.station ? g.stations.find((x) => x.id === a.dataset.station) : undefined;
  if (s) saved.stations[g.id] = s.id;
  if (g.id !== game.id) selectGame(g);
  else if (s && started) tuneTo(s);
  else begin();
});

// While the guide is open keys belong to it (scrolling, links), not to the radio.
window.addEventListener(
  'keydown',
  (e) => {
    if (!guideIsOpen()) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      closeGuide();
    }
  },
  true,
);
window.addEventListener('keyup', (e) => guideIsOpen() && e.stopImmediatePropagation(), true);

/** Keep the address bar on the game (and station) playing, so it can be shared or reloaded. */
function syncUrl(): void {
  const path = pathFor(currentRoute());
  if (location.pathname !== path) history.replaceState(history.state, '', path + location.search);
}

/** The station a game resumes on: the last one picked there, else its first. */
function stationFor(g: Game): Station | null {
  const id = saved.stations[g.id];
  if (id === null) return null;
  return g.stations.find((s) => s.id === id) ?? g.stations[0];
}

// ---- now playing ---------------------------------------------------------

const now = $('now');
const nowStation = $('now-station');
const nowSong = $('now-song');
const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
document.documentElement.classList.toggle('touch', touch);

let song = '';

function renderNow(): void {
  now.classList.toggle('playing', started && !!station && !muted && !paused);
  now.classList.toggle('idle', !started);
  if (!started) {
    nowStation.textContent = touch ? 'Tap to tune in' : 'Press any key to tune in';
    nowSong.textContent = '';
    return;
  }
  nowStation.textContent = station ? station.name : 'Radio Off';
  nowSong.textContent = station ? song : '';
  // Long song names are cut off with an ellipsis; the full text shows on hover.
  now.title = station && song ? `${station.name} · ${song}` : '';
  now.classList.toggle('has-song', !!(station && song));
  // Until the radio starts the tab keeps the page's own title (what search results show).
  if (started) document.title = station ? `${station.name} \u00b7 ${SITE_NAME}` : SITE_NAME;
}

function setSong(next: string): void {
  if (next === song) return;
  song = next;
  nowSong.classList.remove('swap');
  void nowSong.offsetWidth;
  nowSong.classList.add('swap');
  renderNow();
  updateMediaSession();
}

// ---- lock screen / notification (Media Session) ----------------------------

function updateMediaSession(): void {
  if (!('mediaSession' in navigator)) return;
  if (!station) {
    navigator.mediaSession.metadata = null;
    return;
  }
  const customArt = custom?.isActive() ? custom.stationArtwork() : null;
  const art = customArt ?? (station.logo === false ? `/games/${game.id}.png` : `/logos/${game.id}/${station.id}.png`);
  const customTitle = custom?.isActive() ? custom.mediaTitle() : null;
  // Songs are "Artist - Title" (some lists use an em dash).
  const m = /^(.+?) [-—] (.+)$/.exec(song);
  const title = customTitle?.title || (m ? m[2] : song || station.name);
  const artist = customTitle?.artist || (m ? m[1] : station.name);
  const type = customTitle?.artworkType || (art.endsWith('.webp') ? 'image/webp' : 'image/png');
  navigator.mediaSession.metadata = new MediaMetadata({
    title,
    artist,
    album: customTitle?.album || `${station.name} · ${game.title}`,
    // Some phones fetch artwork outside the page, so the URL must be absolute.
    artwork: [{ src: new URL(art, location.href).href, sizes: '512x512', type }],
  });
}

/** Previous or next station of the current game, in wheel order, skipping Radio Off. */
function stepStationBy(delta: number): void {
  const i = stepStation(game.stations.map((s) => s.id), station?.id ?? null, delta);
  if (i < 0) return;
  if (!started) {
    started = true;
    unlockStatic();
  }
  tuneTo(game.stations[i]);
}

if ('mediaSession' in navigator) {
  const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null): void => {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      /* this browser does not know the action */
    }
  };
  set('play', () => {
    if (!started) return begin();
    if (custom?.isActive()) {
      custom.resume();
      return;
    }
    paused = false;
    // Live radio: playing again picks up at the live moment, not where it was paused.
    if (station) playLive(station);
    renderNow();
  });
  set('pause', () => {
    if (custom?.isActive()) {
      custom.pause();
      return;
    }
    paused = true;
    pause();
    renderNow();
  });
  set('previoustrack', () => {
    if (custom?.isActive()) custom.prev();
    else stepStationBy(-1);
  });
  set('nexttrack', () => {
    if (custom?.isActive()) custom.next();
    else stepStationBy(1);
  });
  // Live radio has nothing to seek. Custom seeks inside the current clip.
  set('seekto', (details) => {
    if (custom?.isActive() && typeof details.seekTime === 'number') custom.seekFileTime(details.seekTime);
  });
  for (const a of ['seekbackward', 'seekforward'] as MediaSessionAction[]) set(a, null);
}

/** A station's key in tracklists.json and songs.json. */
const keyOf = (g: Game, s: Station): string => `${g.id}/${s.id}`;

window.setInterval(() => {
  if (custom?.isActive()) return;
  if (!station) return;
  const t = currentTime();
  if (t === null) return;
  setSong(trackAt(tracksFor(keyOf(game, station)), t)?.title ?? '');
}, 1000);

// Some recordings also play songs that were cut from the game; jump over those stretches.
// Custom keeps its own clock and must not be jumped by a Live skip range.
let skipping = 0;
window.setInterval(() => {
  if (custom?.isActive()) {
    if (paused) return;
    const t = currentTime();
    if (t !== null) custom.onClock(t);
    return;
  }
  const s = station;
  if (!s?.skip || Date.now() - skipping < 1500) return;
  const t = currentTime();
  if (t === null) return;
  const to = skipTarget(t, s.skip, s.duration);
  if (to === null) return;
  skipping = Date.now();
  seek(to);
}, 250);

// ---- tuning --------------------------------------------------------------

/** Play a station from its shared live moment. */
function playLive(s: Station): void {
  const url = stationFileUrl(game.id, s.id);
  if (!url) {
    stop();
    showMissing(s);
    return;
  }
  tune(url, liveTime(s.duration, s.skip, Date.now()));
}

function tuneTo(next: Station | null, withStatic = true): void {
  station = next;
  saved.stations[game.id] = next ? next.id : null;
  saved.game = game.id;
  save();
  song = '';
  paused = false;
  hideNotice();
  // No static in the background: nobody sees the switch, and on iOS starting Web Audio while the
  // screen is locked can take the audio session away from the station that is about to play.
  if (withStatic && !document.hidden) startStatic();
  if (next) {
    const took = custom?.handleTune(next.id) ?? false;
    if (!took) playLive(next);
  } else {
    custom?.leave();
    stop();
    window.setTimeout(() => stopStatic(), 260);
  }
  syncUrl();
  renderNow();
  updateMediaSession();
}

function begin(): void {
  if (started) return;
  started = true;
  void loadTracklists();
  unlockStatic();
  tuneTo(stationFor(game));
}

// ---- blocked playback ------------------------------------------------------
// Links opened from X, Instagram and similar apps load in the app's own browser, and several
// of those refuse to start audio without a tap. When that happens, point people to a real browser.

const ua = navigator.userAgent;
const android = /Android/i.test(ua);
const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const inApp =
  /Twitter|FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|LinkedInApp|musical_ly|TikTok|BytedanceWebview/i.test(ua) ||
  (android && /; wv\)/.test(ua)) ||
  (ios && !/Safari\//.test(ua));

const notice = $('notice');
const noticeText = $('notice-text');
const noticeOpen = $<HTMLAnchorElement>('notice-open');

function hideNotice(): void {
  notice.hidden = true;
  delete notice.dataset.kind;
  notice.removeAttribute('title');
}

/** The station's file is not where stations.json says (or will not play): say so, keep the radio usable. */
function showMissing(s: Station): void {
  stopStatic();
  noticeText.textContent = `Audio not found for ${s.name}. See the README for where to put the files.`;
  noticeOpen.hidden = true;
  notice.dataset.kind = 'missing';
  const url = stationFileUrl(game.id, s.id);
  if (url) notice.title = url;
  notice.hidden = false;
}

function showBlocked(): void {
  stopStatic();
  notice.dataset.kind = 'blocked';
  // Only the origin and path: a crafted ?query or #fragment must not end up inside the intent URI.
  const page = location.origin + location.pathname;
  const here = page.replace(/^https?:\/\//, '');
  if (inApp && android) {
    noticeText.textContent = "This app's browser won't play the radio. Its ⋮ menu › Open in browser works too.";
    noticeOpen.textContent = 'Open in browser';
    // A bare intent with no package: Android hands the page to the default browser. X refuses
    // intents that name Chrome ("No apps can perform this action").
    noticeOpen.href = `intent:${page}#Intent;end`;
    noticeOpen.hidden = false;
  } else if (inApp && ios) {
    noticeText.textContent = "This app's browser won't play the radio. Open it in Safari.";
    noticeOpen.textContent = 'Open in Safari';
    noticeOpen.href = `x-safari-https://${here}`;
    noticeOpen.hidden = false;
  } else {
    noticeText.textContent = 'Tap anywhere to start the radio.';
    noticeOpen.hidden = true;
    window.addEventListener('pointerdown', () => void retry(), { once: true, capture: true });
  }
  notice.hidden = false;
}

initPlayer(
  {
    onPlaying: () => {
      stopStatic();
      hideNotice();
    },
    onEnded: () => {
      if (custom?.isActive()) custom.onTrackEnded();
    },
    onMissing: () => {
      if (station) showMissing(station);
    },
    onBlocked: showBlocked,
    // Fell behind (paused by the system, network drop, stall): back to the live moment.
    // Custom seeks the same clip again instead of jumping to the shared clock.
    onStale: () => {
      if (custom?.isActive()) custom.recover();
      else if (station && !paused) playLive(station);
    },
  },
  AUDIO_BASE,
);

// /?debug shows what the browser reports, for diagnosing in-app browsers on a phone.
if (new URLSearchParams(location.search).has('debug')) {
  const box = document.createElement('pre');
  box.style.cssText =
    'position:fixed;left:8px;right:8px;top:8px;z-index:99;margin:0;padding:8px;border-radius:8px;background:rgba(0,0,0,.8);color:#9f9;font:11px/1.4 monospace;white-space:pre-wrap;pointer-events:none';
  document.body.append(box);
  window.setInterval(() => {
    const t = currentTime();
    box.textContent = `ua: ${ua}\ninApp: ${inApp} android: ${android} ios: ${ios}\nstarted: ${started} station: ${station?.id ?? '-'}\nplaying: ${isPlaying()} time: ${typeof t === 'number' ? t.toFixed(1) : '-'} source: ${source() ?? '-'}\nnotice: ${notice.hidden ? 'hidden' : 'shown'}`;
  }, 500);
}

// ---- background + game switcher -----------------------------------------

mountBackground($('bg'));
mountStaticCanvas($<HTMLCanvasElement>('static'));
showBackground(game.id);

const switcher = $('games');
const badges = games.map((g) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'badge';
  b.title = g.title;
  b.setAttribute('aria-label', g.title);
  const img = document.createElement('img');
  img.src = `/games/${g.id}.webp`;
  img.alt = '';
  img.draggable = false;
  img.addEventListener('error', () => {
    img.remove();
    b.classList.add('text');
    b.textContent = g.short;
  });
  b.append(img);
  b.addEventListener('click', () => selectGame(g));
  b.addEventListener('pointerenter', () => warmBackground(g.id));
  b.addEventListener('focus', () => warmBackground(g.id));
  switcher.append(b);
  return b;
});

function paintBadges(): void {
  badges.forEach((b, i) => {
    const on = games[i].id === game.id;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

function selectGame(g: Game): void {
  if (g.id === game.id) {
    begin();
    return;
  }
  game = g;
  saved.game = g.id;
  save();
  syncUrl();
  paintBadges();
  showBackground(g.id);
  prepareWheelSoon();
  if (started) tuneTo(stationFor(g));
  else begin();
}

/**
 * Build the wheel for the current game when the page is idle: its slots and logos are not
 * needed until it opens (open() builds right away if it gets there first). Keeps a game switch
 * to one short task and keeps logo downloads out of the way of the first artwork.
 */
function prepareWheelSoon(): void {
  const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300));
  idle(() => wheel.prepare(game), { timeout: 1500 });
}

paintBadges();

// ---- radio wheel ---------------------------------------------------------

const wheel = new Wheel({
  root: $('wheel'),
  ring: $('wheel-ring'),
  name: $('wheel-name'),
  sub: $('wheel-sub'),
  subFor: (slot) => {
    if (slot.stationId === null) return '';
    if (station && slot.stationId === station.id && song) return song;
    // Song-list stations are marked quietly, so nobody expects host talk and ads.
    return game.short;
  },
  onPick: (id) => {
    const next = id === null ? null : (game.stations.find((s) => s.id === id) ?? null);
    if (!started) {
      started = true;
      unlockStatic();
      tuneTo(next);
      return;
    }
    if (next?.id === station?.id) return;
    tuneTo(next);
  },
});

const isQ = (e: KeyboardEvent) => e.code === 'KeyQ' || e.key.toLowerCase() === 'q';
let sticky = false;
/** A Q press shorter than this is a tap: the wheel stays open until Q, Enter, Esc or a click. */
const TAP_MS = 260;
let qDownAt = 0;

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (isQ(e)) {
    e.preventDefault();
    unlockStatic();
    if (e.repeat) return;
    if (wheel.isOpen && sticky) {
      // Second tap: tune to whatever is selected and close, like Enter.
      wheel.close(true);
      return;
    }
    if (!wheel.isOpen) {
      sticky = false;
      qDownAt = performance.now();
      wheel.open(game, started ? (station?.id ?? null) : (stationFor(game)?.id ?? null));
    }
    return;
  }
  if (wheel.isOpen) {
    if (e.key === 'Escape') wheel.close(false);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') wheel.step(1);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') wheel.step(-1);
    if (e.key === 'Enter' && sticky) wheel.close(true);
    return;
  }
  if (e.key.toLowerCase() === 'm' && started) {
    muted = !muted;
    void setMuted(muted);
    syncStaticVolume();
    renderNow();
    return;
  }
  // 1-9 and 0 pick the first ten games; [ and ] step through all of them.
  const n = e.key === '0' ? 10 : Number(e.key);
  if (n >= 1 && n <= games.length && /^[0-9]$/.test(e.key)) {
    selectGame(games[n - 1]);
    return;
  }
  if (e.key === '[' || e.key === ']') {
    const i = games.findIndex((g) => g.id === game.id);
    selectGame(games[(i + (e.key === ']' ? 1 : -1) + games.length) % games.length]);
    return;
  }
  const target = e.target as HTMLElement | null;
  const typing = !!target?.closest?.('input, textarea, select, [contenteditable="true"]');
  if (custom?.isActive() && started && !typing) {
    const key = e.key;
    const onProgress = !!target?.closest?.('#custom-progress');
    const onVolume = !!target?.closest?.('#volume, #custom-vol-slider');
    const onButton = !!target?.closest?.('button, a[href], [role="button"], [role="tab"], [role="option"], [role="listbox"]');
    if (key === ' ' || e.code === 'Space') {
      if (onButton) return;
      e.preventDefault();
      if (paused) custom.resume();
      else custom.pause();
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (onProgress || onVolume) return;
      e.preventDefault();
      if (e.shiftKey) custom.seekBy(key === 'ArrowRight' ? 5 : -5);
      else if (key === 'ArrowRight') custom.next();
      else custom.prev();
      return;
    }
    if ((key === 'ArrowUp' || key === 'ArrowDown') && !onVolume && volumeEnabled) {
      e.preventDefault();
      setAppVolume(volumeLevel + (key === 'ArrowUp' ? 5 : -5), true);
      return;
    }
    if (key === 'p' || key === 'P') { custom.prev(); return; }
    if (key === 'n' || key === 'N') { custom.next(); return; }
    if (key === 'l' || key === 'L') {
      document.getElementById('custom-heart')?.click();
      return;
    }
    if (key === 's' || key === 'S') { document.getElementById('custom-shuffle')?.click(); return; }
    if (key === 'r' || key === 'R') { document.getElementById('custom-repeat')?.click(); return; }
  }
  if (!started && e.key !== 'Tab' && e.key !== 'Shift') begin();
});

window.addEventListener('keyup', (e) => {
  if (!isQ(e) || !wheel.isOpen || sticky) return;
  if (performance.now() - qDownAt < TAP_MS) sticky = true;
  else wheel.close(true);
});

// Leaving the tab while holding Q would otherwise strand the wheel open.
window.addEventListener('blur', () => {
  window.setTimeout(() => {
    // Focus is still on the page (e.g. it moved within it): treat the press as a tap and leave the wheel usable.
    if (document.hasFocus()) {
      if (wheel.isOpen && !sticky) sticky = true;
      return;
    }
    if (wheel.isOpen && !sticky) wheel.close(false);
  }, 0);
});

// Mouse: press and hold the "hold Q for radio" hint, drag to a station, release.
// A quick click leaves the wheel open so a station can be clicked instead.
function openWheel(): void {
  unlockStatic();
  sticky = false;
  wheel.open(game, started ? (station?.id ?? null) : (stationFor(game)?.id ?? null));
}

const hint = $('hint');
let hintDownAt = 0;
hint.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  e.preventDefault();
  hintDownAt = performance.now();
  hint.setPointerCapture(e.pointerId);
  openWheel();
});
hint.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'mouse' || !wheel.isOpen) return;
  if (performance.now() - hintDownAt < 280) sticky = true;
  else wheel.close(true);
});

// Touch: hold anywhere on the page and the wheel pops up under the finger. Drag to a station
// and let go to tune in; letting go without dragging leaves it open to tap a station.
const LONG_PRESS_MS = 450;
const SLOP = 10;
let press: { id: number; x: number; y: number; timer: number; opened: boolean; moved: boolean } | null = null;
/** Clicks before this time are the tail of the long press that opened the wheel. */
let ignoreClickUntil = 0;

function endPress(): void {
  if (press) window.clearTimeout(press.timer);
  press = null;
}

if (touch) {
  hint.innerHTML = '<span>hold the screen for radio</span>';
  // Long presses would otherwise select text or open the browser's image menu.
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    if (press) {
      // A second finger cancels the press. If the press already opened the wheel, leave it open
      // for tapping (like letting go without dragging), or nothing could close it again.
      if (press.opened && wheel.isOpen) {
        sticky = true;
        ignoreClickUntil = performance.now() + 250;
      }
      return endPress();
    }
    if (wheel.isOpen || legalIsOpen() || guideIsOpen()) return;
    const t = e.target as HTMLElement;
    if (t.closest('#games, #wheel, #volume, a, button')) return;
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: 0, opened: false, moved: false };
    p.timer = window.setTimeout(() => {
      p.opened = true;
      navigator.vibrate?.(8);
      openWheel();
    }, LONG_PRESS_MS);
    press = p;
  });

  window.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const far = Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP;
    if (!press.opened) {
      if (far) endPress();
      return;
    }
    if (far) press.moved = true;
    wheel.aim(e.clientX, e.clientY);
  }, { passive: true });

  const release = (e: PointerEvent, commit: boolean): void => {
    if (!press || e.pointerId !== press.id) return;
    const { opened, moved } = press;
    endPress();
    if (!opened || !wheel.isOpen) return;
    if (commit && moved) wheel.close(true);
    else if (commit) {
      sticky = true;
      ignoreClickUntil = performance.now() + 250;
    } else wheel.close(false);
  };
  window.addEventListener('pointerup', (e) => release(e, true));
  window.addEventListener('pointercancel', (e) => release(e, false));
}

prepareWheelSoon();

// ---- volume ----------------------------------------------------------------
// iOS ignores audio.volume (the hardware buttons own it), so the slider only shows where
// setting the volume actually sticks. Every browser on iOS and iPadOS is WebKit, and some
// versions read back the value they were given while still ignoring it, so iOS is ruled out by
// name as well; elsewhere a read-back that disagrees while playing hides the slider too.

const VOLUME_STORE = 'gta-radio:volume';
/** True once a volume slider is on screen. Custom hides its own slider when this is false. */
let volumeEnabled = false;
/** Sets the page volume. The slider replaces this when the browser actually applies volume. */
let setAppVolume = (v: number, persist: boolean): void => {
  volumeLevel = Math.max(0, Math.min(100, Math.round(v)));
  if (persist) writeStore(VOLUME_STORE, String(volumeLevel));
};
const volumeWorks =
  !ios &&
  (() => {
    try {
      const a = new Audio();
      a.volume = 0.5;
      return Math.abs(a.volume - 0.5) < 0.01;
    } catch {
      return false;
    }
  })();

if (volumeWorks) {
  volumeEnabled = true;
  const slider = $('volume');
  const track = slider.querySelector<HTMLElement>('.volume-track')!;
  const stored = Number(readStore(VOLUME_STORE) ?? 100);
  let level = Number.isFinite(stored) ? Math.max(0, Math.min(100, Math.round(stored))) : 100;

  const apply = (v: number, persist: boolean): void => {
    level = Math.max(0, Math.min(100, Math.round(v)));
    volumeLevel = level;
    slider.style.setProperty('--v', String(level / 100));
    slider.setAttribute('aria-valuenow', String(level));
    slider.setAttribute('aria-valuetext', `${level}%`);
    slider.classList.toggle('zero', level === 0);
    setVolume(level);
    syncStaticVolume();
    if (persist) writeStore(VOLUME_STORE, String(level));
  };
  setAppVolume = apply;
  apply(level, false);
  slider.hidden = false;
  // The browser said yes but ignores it once playing: no slider that does nothing.
  whenVolumeIgnored(() => {
    volumeEnabled = false;
    slider.hidden = true;
    volumeLevel = 100;
    syncStaticVolume();
  });

  const fromPointer = (e: PointerEvent): void => {
    const r = track.getBoundingClientRect();
    apply(((r.bottom - e.clientY) / r.height) * 100, false);
  };
  slider.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    slider.setPointerCapture(e.pointerId);
    slider.classList.add('drag');
    fromPointer(e);
  });
  slider.addEventListener('pointermove', (e) => {
    if (slider.hasPointerCapture(e.pointerId)) fromPointer(e);
  });
  const end = (e: PointerEvent): void => {
    if (!slider.classList.contains('drag')) return;
    slider.classList.remove('drag');
    if (slider.hasPointerCapture(e.pointerId)) slider.releasePointerCapture(e.pointerId);
    writeStore(VOLUME_STORE, String(level));
  };
  slider.addEventListener('pointerup', end);
  slider.addEventListener('pointercancel', end);
  slider.addEventListener('wheel', (e) => {
    e.preventDefault();
    apply(level - Math.sign(e.deltaY) * 5, true);
  }, { passive: false });

  const steps: Record<string, number> = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 10, PageDown: -10 };
  slider.addEventListener('keydown', (e) => {
    if (wheel.isOpen) return;
    let v: number | null = null;
    if (e.key in steps) v = level + steps[e.key];
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = 100;
    if (v === null) return;
    e.preventDefault();
    e.stopPropagation();
    apply(v, true);
  });
}

$('wheel').addEventListener('click', (e) => {
  if (!sticky || !wheel.isOpen) return;
  // The click that some browsers send when the opening long press lifts is not a pick.
  if (performance.now() < ignoreClickUntil) return;
  const i = wheel.slotAt(e.target) ?? wheel.slotNear(e.clientX, e.clientY);
  if (i !== null) wheel.pick(i);
  else if (!wheel.contains(e.clientX, e.clientY)) wheel.close(false);
});

document.addEventListener('pointerdown', (e) => {
  const t = e.target as HTMLElement;
  // The tap that closes the disclaimer (or opens it again) does not also tune in.
  if (!started && !legalIsOpen() && !guideIsOpen() && !t.closest('#hint, #games, #wheel, #volume, #legal-link, #guide-link, #guide, #mode-switch, #custom-stage')) begin();
});

renderNow();

/** Select a station for Custom without starting the Live recording. */
function armStation(id: string): void {
  const next = game.stations.find((s) => s.id === id) ?? null;
  if (next) {
    station = next;
    saved.stations[game.id] = next.id;
    saved.game = game.id;
    if (!custom?.isShared()) save();
  }
  if (!started) {
    started = true;
    void loadTracklists();
    unlockStatic();
  }
  syncUrl();
  renderNow();
}

/** Switch game and station for Custom without starting Live audio. */
function switchStation(targetGameId: string, targetStationId: string): void {
  const g = games.find((x) => x.id === targetGameId);
  if (!g) return;
  const next = g.stations.find((s) => s.id === targetStationId) ?? null;
  if (!next) return;
  game = g;
  station = next;
  saved.game = g.id;
  saved.stations[g.id] = next.id;
  if (!custom?.isShared()) save();
  if (!started) {
    started = true;
    void loadTracklists();
    unlockStatic();
  }
  paintBadges();
  showBackground(g.id);
  syncUrl();
  renderNow();
}

function buildCustomHost() {
  return {
    stationId: () => station?.id ?? saved.stations[game.id] ?? null,
    gameId: () => game.id,
    setSongLabel: setSong,
    setPaused: (value: boolean) => {
      paused = value;
    },
    render: renderNow,
    hideNotice,
    tuneFile: (url: string, seconds: number) => {
      if (url) tune(url, seconds, true);
    },
    seekFile: (seconds: number) => seek(seconds),
    pauseFile: pause,
    fileTime: () => Promise.resolve(currentTime()),
    setBackdrop: () => {},
    clearBackdrop: () => {},
    setBgMode: () => {},
    syncTransport: updateMediaSession,
    arm: armStation,
    switchStation,
    begin: () => begin(),
    gameShort: () => game.short,
    setLevel: (level: number, persist: boolean) => setAppVolume(level, persist),
    level: () => volumeLevel,
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      void setMuted(muted);
      syncStaticVolume();
      renderNow();
    },
    volumeEnabled: () => volumeEnabled,
    ytFor: (gameId: string, stationId: string) => stationFileUrl(gameId, stationId),
    rate: () => 1,
    reportPosition: (offset: number, span: number) => {
      if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
      try {
        navigator.mediaSession.setPositionState({
          duration: Math.max(0.01, span),
          playbackRate: 1,
          position: Math.min(Math.max(0, offset), Math.max(0, span)),
        });
      } catch {
        /* some browsers reject a position past a stale duration */
      }
    },
  };
}

let customLoad: Promise<CustomController> | null = null;

function ensureCustom(): Promise<CustomController> {
  if (custom) return Promise.resolve(custom);
  if (!customLoad) {
    customLoad = import('./custom/mode').then((mod) => {
      const ctrl = mod.mountCustom(buildCustomHost());
      custom = ctrl;
      ctrl.sync();
      return ctrl;
    });
  }
  return customLoad;
}

const modeLiveBtn = document.getElementById('mode-live');
const modeCustomBtn = document.getElementById('mode-custom');
let openingCustom = false;
const warmCustom = (): void => {
  if (!customLoad) void ensureCustom();
};
modeCustomBtn?.addEventListener('pointerenter', warmCustom, { once: true });
modeCustomBtn?.addEventListener('focus', warmCustom, { once: true });
modeCustomBtn?.addEventListener('click', () => {
  if (custom || openingCustom) return;
  openingCustom = true;
  void ensureCustom().then(() => {
    openingCustom = false;
    modeCustomBtn?.click();
  });
});
modeLiveBtn?.addEventListener('click', () => {
  if (!custom) begin();
});

document.getElementById('mode-switch')?.addEventListener('custom-leave', () => {
  if (!started) {
    begin();
    return;
  }
  if (station) playLive(station);
  else {
    stop();
    stopStatic();
  }
  renderNow();
  updateMediaSession();
});
