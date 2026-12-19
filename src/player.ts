/**
 * Audio plays from your own files (see README: where the files go) through plain <audio>
 * elements. That keeps playing with the screen off or locked on phones, and shows on the lock
 * screen through the Media Session API. The music is never routed through Web Audio: iOS can
 * suspend an AudioContext when the screen locks.
 *
 * Two elements take turns: a new station loads on the spare one while the old one keeps playing,
 * and they swap the moment the new one sounds. With the screen locked that means no silent gap and
 * the lock-screen player never disappears between stations.
 *
 * A station whose file will not load (missing, 403, not a playable file) reports onMissing, and
 * main.ts says so on screen. Every other station keeps working.
 */
import { catchUp } from './audio-math';

/** How long a station may take to start before we call it blocked by the browser. */
const BLOCKED_MS = 7000;
/**
 * Waiting this long with no data arriving means the connection is stuck: reload at the live moment.
 * Data still coming in (a slow connection fetching a long recording's 3 MB header) is not stuck.
 */
const STALL_MS = 10000;
/** A first load still going after this long (without the browser saying it stalled) is given up on. */
const LOAD_MS = 45000;

export interface PlayerEvents {
  onPlaying: () => void;
  /** The current station's file could not be loaded: it is missing, forbidden or not playable. */
  onMissing: (url: string) => void;
  /** Playback was asked for but never started: the browser wants a tap first. */
  onBlocked: () => void;
  /**
   * The audio fell behind the shared clock (it was paused by the system, the network dropped or
   * it stalled). Tune the current station again at its live moment.
   */
  onStale: () => void;
  /** The file reached its end. Custom mode advances; Live loops instead. */
  onEnded?: () => void;
}

interface Current {
  url: string;
  start: number;
  /** performance.now() when tune() was called, to catch up on the clock while the file loads. */
  at: number;
  /** Custom seeks this exact second and does not loop the recording. */
  exact: boolean;
}

/** The element of the current station (possibly still loading). */
let audio: HTMLAudioElement | null = null;
/** The previous station's element, kept playing until `audio` sounds. */
let outgoing: HTMLAudioElement | null = null;
const elements: HTMLAudioElement[] = [];
let events: PlayerEvents | null = null;
let current: Current | null = null;
/** The current station's file failed to load. */
let missing = false;
let volume = 100;
let muted = false;
let faded = false;
let metadata = false;
let playedSinceTune = false;
/** Paused on purpose (lock screen pause button): do not resume by ourselves. */
let userPaused = false;
/** The next tune must load the file again even if it is the same one (after a stall or network error). */
let forceReload = false;
let retries = 0;
let fadeTimer = 0;
let watchdog = 0;
let stallTimer = 0;
let retryTimer = 0;
/** The stall timer is armed. */
let stalling = false;
/** Files whose first load failed on the network: tried once more before calling them missing. */
const retried = new Set<string>();
/** The next tune loads on the current element instead of the spare (it was refused there). */
let inPlace = false;
/** The browser ignores the volume (iOS): set once a read-back disagrees. */
let volumeIgnored = false;
let onVolumeIgnored: (() => void) | null = null;

const setPlaybackState = (s: MediaSessionPlaybackState): void => {
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = s;
};

/** iOS ignores volume (it is read-only there); setting it must never throw. */
function setElementVolume(v: number, el: HTMLAudioElement | null = audio): void {
  if (!el) return;
  const want = Math.max(0, Math.min(1, v / 100));
  try {
    el.volume = want;
  } catch {
    /* read-only */
  }
  if (!volumeIgnored && Math.abs(el.volume - want) > 0.01) {
    volumeIgnored = true;
    onVolumeIgnored?.();
  }
}

/** Called once if the browser turns out to ignore the volume (main.ts then hides the slider). */
export function whenVolumeIgnored(cb: () => void): void {
  onVolumeIgnored = cb;
  if (volumeIgnored) cb();
}

/** The element the running fade is for. */
let fading: HTMLAudioElement | null = null;

/** Stop the fade where it is and go to full volume. */
function endFade(): void {
  window.clearInterval(fadeTimer);
  if (fading && fading === audio) setElementVolume(volume, fading);
  fading = null;
}

function fadeIn(): void {
  window.clearInterval(fadeTimer);
  const el = audio;
  if (!el) return;
  // In the background (screen locked, another app) the browser runs timers once a second or
  // less, so a 40 ms fade would leave the new station silent for seconds or minutes. Go straight
  // to full volume there.
  if (document.hidden) {
    fading = null;
    setElementVolume(volume, el);
    return;
  }
  fading = el;
  let v = 0;
  setElementVolume(0, el);
  fadeTimer = window.setInterval(() => {
    // Only ever fade the element it started on: after a switch the new one gets its own fade.
    if (el !== audio) {
      window.clearInterval(fadeTimer);
      fading = null;
      return;
    }
    v = Math.min(volume, v + volume / 8);
    setElementVolume(v, el);
    if (v >= volume) endFade();
  }, 40);
}

function clearTimers(): void {
  window.clearTimeout(watchdog);
  window.clearTimeout(stallTimer);
  window.clearTimeout(retryTimer);
  stalling = false;
}

/** Ask main.ts for the live moment again, loading the file afresh. */
function reload(): void {
  if (!current || missing || userPaused) return;
  forceReload = true;
  events?.onStale();
}

export function initPlayer(ev: PlayerEvents, audioBase: string): void {
  events = ev;

  // Audio on another host (VITE_AUDIO_BASE_URL): open the connection while the page loads.
  try {
    const origin = new URL(audioBase, location.href).origin;
    if (origin !== location.origin) {
      const link = document.createElement('link');
      link.rel = 'preconnect';
      link.href = origin;
      document.head.append(link);
    }
  } catch {
    /* not a URL: the file requests will fail and say so */
  }

  for (let i = 0; i < 2; i++) {
    const el = document.createElement('audio');
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    el.className = 'player-audio';
    document.body.append(el);
    elements.push(el);
    listen(el, ev);
  }
  audio = elements[0];
  audio.id = 'audio';

  window.addEventListener('online', () => {
    const a = audio;
    if (a && current && !missing && (a.paused || a.error)) reload();
  });

  // The system paused us while the page was away (a call, another app's audio, a long lock on
  // some phones): coming back resumes at the live moment, like a real radio.
  document.addEventListener('visibilitychange', () => {
    // Going to the background mid-fade: timers crawl there, so finish it now.
    if (document.hidden) endFade();
    const a = audio;
    if (!a || document.visibilityState !== 'visible' || !current || missing || userPaused) return;
    if (a.paused || a.error) reload();
  });
}

/** Stop an element and drop its file. */
function release(el: HTMLAudioElement): void {
  el.pause();
  el.removeAttribute('src');
  delete el.dataset.url;
  el.load();
  el.muted = muted;
}

/** The current element is the one tests and the debug box read: keep the id on it. */
function setCurrentElement(el: HTMLAudioElement): void {
  for (const e of elements) if (e !== el && e.id === 'audio') e.removeAttribute('id');
  el.id = 'audio';
  audio = el;
}

/** The new station is sounding (or has failed): the old one can go. */
function finishHandoff(): void {
  if (!outgoing) return;
  const o = outgoing;
  outgoing = null;
  release(o);
}

/** Events of one element; only the current station's element acts on them. */
function listen(a: HTMLAudioElement, ev: PlayerEvents): void {
  const mine = (): boolean => a === audio;

  a.addEventListener('loadedmetadata', () => {
    if (!mine()) return;
    metadata = true;
    if (!current) return;
    // Live starts at the requested second plus however long the file took to arrive.
    // Custom stays on the exact second: the clip must not slide forward while the header loads.
    const target = current.exact ? current.start : catchUp(current.start, performance.now() - current.at, a.duration, true);
    if (Math.abs(a.currentTime - target) > 1) a.currentTime = target;
  });

  a.addEventListener('playing', () => {
    if (!mine() || !current) return;
    finishHandoff();
    clearTimers();
    playedSinceTune = true;
    retries = 0;
    // Fade in when a station starts, not after every rebuffer.
    if (!faded) {
      faded = true;
      fadeIn();
    }
    setPlaybackState('playing');
    ev.onPlaying();
  });

  // Waiting for data: reload only when the connection is really stuck. After the header, 'progress'
  // says bytes are still arriving. Before it, Chrome sends no 'progress' at all while the header of
  // a long recording (about 3 MB) downloads, only 'stalled' when bytes stop, so a slow connection
  // must not be cut off at STALL_MS: reloading throws the download away and starts it again, and
  // the station never starts.
  let lastProgress = 0;
  let waitingSince = 0;
  let starved = false;
  const armStall = (): void => {
    window.clearTimeout(stallTimer);
    stalling = true;
    stallTimer = window.setTimeout(() => {
      stalling = false;
      if (!mine() || !current || a.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) return;
      const now = performance.now();
      const stuck =
        a.readyState >= HTMLMediaElement.HAVE_METADATA
          ? now - lastProgress >= STALL_MS - 100
          : starved || now - waitingSince >= LOAD_MS;
      if (stuck) reload();
      else armStall();
    }, STALL_MS);
  };
  a.addEventListener('waiting', () => {
    if (!mine() || !current) return;
    if (!stalling) {
      waitingSince = performance.now();
      lastProgress = waitingSince;
      starved = false;
    }
    armStall();
  });
  a.addEventListener('progress', () => {
    lastProgress = performance.now();
    starved = false;
  });
  a.addEventListener('stalled', () => {
    starved = true;
  });
  a.addEventListener('loadstart', () => {
    starved = false;
  });

  a.addEventListener('pause', () => {
    // The old station stopping during a handoff is not the radio pausing.
    if (mine() && current) setPlaybackState('paused');
  });

  a.addEventListener('ended', () => {
    // Backup loop if the browser fires `ended` despite audio.loop = true (e.g., #t= quirks).
    if (!mine() || !current || userPaused) return;
    if (current.exact) {
      ev.onEnded?.();
      return;
    }
    a.currentTime = 0;
    play();
  });

  a.addEventListener('error', () => {
    if (!mine() || !current || !a.getAttribute('src')) return;
    const code = a.error?.code;
    // Never got as far as the file's header: it is missing, forbidden or not playable.
    // Offline is different: the file may be fine, so wait for the network to come back.
    if (!metadata && (code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED || navigator.onLine)) {
      // A network error on the first request (a connection dropped during a quick switch) gets one
      // more try before the file is called missing.
      if (code !== MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED && !retried.has(current.url)) {
        retried.add(current.url);
        window.clearTimeout(retryTimer);
        retryTimer = window.setTimeout(reload, 1500);
        return;
      }
      missing = true;
      clearTimers();
      finishHandoff();
      setPlaybackState('none');
      ev.onMissing(current.url);
      return;
    }
    // The connection dropped mid-play: try again at the live moment, backing off up to 30 s.
    window.clearTimeout(retryTimer);
    retryTimer = window.setTimeout(reload, Math.min(30000, 2000 * 2 ** retries++));
  });
}

/**
 * Play the file at `url` from `startSeconds`. Live loops and catches up to the shared clock.
 * Custom (`exact`) seeks that second, does not loop, and stops the previous file immediately.
 * Synchronous up to play(), so it counts as the user's tap.
 */
export function tune(url: string, startSeconds: number, exact = false): void {
  if (!audio || !events || !url) return;
  clearTimers();
  userPaused = false;
  playedSinceTune = false;
  const wasPlaying = !!current && !missing;
  missing = false;
  current = { url, start: startSeconds, at: performance.now(), exact };
  let a = audio;
  const haveMetadata = a.readyState >= HTMLMediaElement.HAVE_METADATA;
  const sameUrl = !forceReload && a.dataset.url === url && !a.error && !!a.getAttribute('src');
  const same = sameUrl && haveMetadata;
  forceReload = false;
  const keepElement = inPlace;
  inPlace = false;
  if (exact) {
    // A Custom skip must not leave the previous song playing, and must not reopen a file
    // whose header is already downloading.
    if (outgoing) {
      release(outgoing);
      outgoing = null;
    }
    if (!sameUrl) {
      for (const el of elements) if (el !== a && el.getAttribute('src')) release(el);
    }
  } else if (!same && wasPlaying && !keepElement && !a.paused && a.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
    // Another station is sounding: load the new one on the spare element and let the old one play on
    // until the new one starts (finishHandoff). A second switch while one is still loading loads the
    // newer station on that same spare element.
    if (outgoing) release(outgoing);
    outgoing = a;
    const spare = elements.find((el) => el !== a);
    if (spare) {
      setCurrentElement(spare);
      a = spare;
    }
    // In the foreground the static covers the switch, so the old station goes quiet at once.
    if (!document.hidden) outgoing.muted = true;
  }
  a.loop = !exact;
  // Same file, header still in flight: keep that download. loadedmetadata applies current.start.
  if (exact && sameUrl && !haveMetadata) {
    setPlaybackState('playing');
    play();
    watch();
    return;
  }
  if (same) {
    const target = exact ? startSeconds : catchUp(startSeconds, 0, a.duration, true);
    // The next clip in this same file is already under the playhead: do not seek.
    if (exact && Math.abs(a.currentTime - target) <= 0.3) {
      setPlaybackState(a.paused ? 'paused' : 'playing');
      if (a.paused) play();
      watch();
      return;
    }
    if (a.paused) {
      faded = false;
      setElementVolume(document.hidden ? volume : 0);
    }
    a.currentTime = target;
  } else {
    metadata = false;
    faded = false;
    setElementVolume(document.hidden ? volume : 0);
    a.dataset.url = url;
    // The fragment starts the download at the requested second instead of the beginning of the file.
    a.src = `${url}#t=${Math.max(0, Math.floor(startSeconds))}`;
  }
  // Keep the lock screen / notification showing this as playing while the new file loads, so the
  // system doesn't drop the session between stations.
  setPlaybackState('playing');
  play();
  watch();
}

function play(): void {
  const a = audio;
  const url = current?.url;
  if (!a || !url) return;
  a.play().catch((e: unknown) => {
    if (current?.url !== url || a !== audio || missing) return;
    if ((e as DOMException)?.name !== 'NotAllowedError') return; // a newer src, a broken file: handled elsewhere
    // Some browsers (iOS with the screen locked) only let the element that was already playing
    // start: switch on that one instead.
    if (outgoing) {
      const o = outgoing;
      outgoing = null;
      release(a);
      setCurrentElement(o);
      o.muted = muted;
      forceReload = true;
      // Load the station on that element itself: handing over to the spare again would be refused
      // again, round and round.
      inPlace = true;
      events?.onStale();
      return;
    }
    // Autoplay policy: needs a tap.
    events?.onBlocked();
  });
}

// Some in-app browsers never settle the play() request at all. If nothing has played after a
// few seconds and the element is still paused, treat it like a refusal.
function watch(): void {
  window.clearTimeout(watchdog);
  const url = current?.url;
  watchdog = window.setTimeout(() => {
    const a = audio;
    if (!a || !current || current.url !== url || missing || playedSinceTune || userPaused) return;
    if (a.paused && !a.error) events?.onBlocked();
  }, BLOCKED_MS);
}

/** Ask the player to start again, e.g. after a tap, at the live moment. */
export function retry(): void {
  if (!current || missing) return;
  userPaused = false;
  events?.onStale();
}

/** Pause on purpose (lock screen pause). Playing again goes back to the live moment. */
export function pause(): void {
  if (!current) return;
  userPaused = true;
  clearTimers();
  if (outgoing) release(outgoing);
  outgoing = null;
  audio?.pause();
  setPlaybackState('paused');
}

export function stop(): void {
  current = null;
  missing = false;
  clearTimers();
  window.clearInterval(fadeTimer);
  if (outgoing) release(outgoing);
  outgoing = null;
  audio?.pause();
  setPlaybackState('none');
}

export function setMuted(m: boolean): void {
  muted = m;
  for (const el of elements) if (el !== outgoing || document.hidden) el.muted = m;
}

export function currentTime(): number | null {
  if (!current || missing || !audio) return null;
  // Before the header arrives the element reports 0, not the live second it is about to start at:
  // reading that would show (and send to the lock screen) whatever song opens the recording.
  if (audio.readyState < HTMLMediaElement.HAVE_METADATA) return null;
  return audio.currentTime;
}

/** Jump within the current recording, e.g. over a stretch that must not play. */
export function seek(seconds: number): void {
  if (current && !missing && audio) audio.currentTime = seconds;
}

export function isPlaying(): boolean {
  if (!current || missing) return false;
  return !!audio && !audio.paused && audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA;
}

/** What the current station is doing, for the debug box and tests. */
export const source = (): 'file' | 'missing' | null => (current ? (missing ? 'missing' : 'file') : null);

export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(100, v));
  if (faded) setElementVolume(volume);
}
