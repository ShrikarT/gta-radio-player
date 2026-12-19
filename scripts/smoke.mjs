// End-to-end smoke test of the built site (npm run build first). Serves dist/ with Vite's preview
// API under the production response headers from public/_headers (so CSP problems show up), and
// drives it with the locally installed Microsoft Edge through playwright-core, so no browser
// download. Screenshots go to .cache/smoke/.
//
//   npm run smoke
//     With no audio files in the build (no public/audio/): the UI works, and every station shows
//     the "Audio not found" notice instead of playing, without page errors or CSP violations.
//
//   node scripts/smoke.mjs --with-file gta-vc/flash-fm
//     With that one file present (public/audio/gta-vc/flash-fm.m4a, then npm run build): it loads
//     (HTTP 200/206), plays, and shows no notice; a station without a file still shows the notice.
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { mkdirSync, readFileSync } from 'node:fs';

const arg = process.argv.indexOf('--with-file');
const withFile = arg > 0 ? process.argv[arg + 1] : null;
if (arg > 0 && !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(withFile ?? '')) {
  console.error('Usage: node scripts/smoke.mjs [--with-file <game folder>/<station id>]');
  process.exit(1);
}

// The /* block of public/_headers: indented 'Name: value' lines under the path.
const block = readFileSync('public/_headers', 'utf8').split(/\n(?=\S)/).find((b) => b.startsWith('/*\n'));
const prodHeaders = Object.fromEntries(
  block
    .split('\n')
    .slice(1)
    .filter((l) => /^\s+\S/.test(l))
    .map((l) => {
      const i = l.indexOf(':');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

const server = await preview({ preview: { port: 4173, strictPort: false, host: 'localhost' }, logLevel: 'silent' });
const url = server.resolvedUrls.local[0].replace('127.0.0.1', 'localhost');
const out = '.cache/smoke';
mkdirSync(out, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await chromium.launch({
  channel: 'msedge',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
});

/** A page in its own context with the production headers, recording errors, CSP reports and audio requests. */
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, ...opts.context });
  await ctx.route(`${url}**`, async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, headers: { ...res.headers(), ...prodHeaders } });
  });
  if (opts.skipLegal) await ctx.addInitScript(() => localStorage.setItem('gta-radio:legal', '1'));
  await ctx.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => console.log(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`));
    // Keep the page's Media Session handlers so the test can press "next" like a lock screen.
    window.__media = {};
    const set = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = (action, handler) => {
      window.__media[action] = handler;
      set(action, handler);
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  const csp = [];
  const audio = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (/CSP violation|Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text());
  });
  page.on('response', (r) => {
    if (new URL(r.url()).pathname.startsWith('/audio/')) audio.push({ path: new URL(r.url()).pathname, status: r.status() });
  });
  return { ctx, page, errors, csp, audio };
}

const notice = (page) =>
  page.evaluate(() => {
    const n = document.getElementById('notice');
    return { shown: !n.hidden, kind: n.dataset.kind ?? '', text: document.getElementById('notice-text').textContent };
  });
const audioState = (page) =>
  page.evaluate(() => {
    const a = document.querySelector('#audio');
    return a && { src: a.currentSrc, paused: a.paused, t: a.currentTime, error: a.error?.code ?? null };
  });

try {
  if (withFile) {
    // ---- one real file ----
    const [folder, id] = withFile.split('/');
    const games = JSON.parse(readFileSync('src/data/stations.json', 'utf8')).games;
    const game = games.find((g) => g.folder === folder);
    const station = game?.stations.find((s) => s.id === id);
    if (!station) throw new Error(`${withFile} is not in stations.json`);
    // Station URL: /<game slug>-radio-stations/<station>/ (src/seo/routes.ts), read from the built
    // sitemap. Several games can have a station with this id: pick the page whose guide names this game.
    const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
    const candidates = [...sitemap.matchAll(/<loc>[^<]*?(\/[a-z0-9-]+-radio-stations\/[a-z0-9-]+\/)<\/loc>/g)].map((m) => m[1]).filter((p) => p.endsWith(`/${id}/`));
    const target = candidates.find((p) => readFileSync(`dist${p}index.html`, 'utf8').includes(`in ${game.title.replace(/&/g, '&amp;')} (`));
    if (!target) throw new Error(`no page for ${withFile} in dist/sitemap.xml`);
    const { page, errors, csp, audio } = await open({ skipLegal: true });
    await page.goto(new URL(target, url).href, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    await page.keyboard.press('Space');
    await page.waitForTimeout(4000);
    const a0 = await audioState(page);
    await page.waitForTimeout(1500);
    const a1 = await audioState(page);
    const expected = `/audio/${folder}/${id}.m4a`;
    const hits = audio.filter((r) => r.path === expected);
    check('tunes to the station from its URL', (await page.textContent('#now-station')) === station.name, `${target} -> ${await page.textContent('#now-station')}`);
    check('requests the file from stations.json', hits.length > 0 && hits.every((r) => r.status === 200 || r.status === 206), hits.map((r) => `${r.path} ${r.status}`).join(', '));
    check('the file plays', a1 && a1.src.includes(expected) && !a1.paused && a1.t - a0.t > 1 && a1.error === null, `${a0?.t.toFixed(1)} -> ${a1?.t.toFixed(1)}`);
    const n = await notice(page);
    check('no not-found notice', !n.shown, n.text);
    await page.screenshot({ path: `${out}/with-file.png` });
    // A station of the same game without a file: the notice, then back to the file.
    const i = game.stations.findIndex((s) => s.id === id);
    const other = game.stations[(i + 1) % game.stations.length];
    await page.evaluate(() => window.__media.nexttrack());
    await page.waitForTimeout(2500);
    const n2 = await notice(page);
    check('a station without a file shows the notice', n2.shown && n2.kind === 'missing' && n2.text.startsWith('Audio not found for '), n2.text);
    await page.evaluate(() => window.__media.previoustrack());
    await page.waitForTimeout(3000);
    const a2 = await audioState(page);
    const n3 = await notice(page);
    check('going back plays the file again', !n3.shown && a2 && !a2.paused && a2.src.includes(expected), `${other.id} -> ${id} t=${a2?.t.toFixed(1)}`);
    check('no CSP violations', csp.length === 0, csp.slice(0, 3).join(' | '));
    check('no page errors', errors.length === 0, errors.join(' | '));
  } else {
    // ---- desktop, no audio files ----
    const { page, errors, csp, audio } = await open();
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/0-disclaimer.png` });

    // First visit: the disclaimer shows, holds focus, and the key that closes it does not tune in.
    check('disclaimer shows on the first visit', (await page.isVisible('#legal [role=dialog][aria-modal=true]')) && (await page.evaluate(() => document.activeElement?.id)) === 'legal-ok');
    await page.keyboard.press('q');
    check('keys do not reach the radio behind the disclaimer', !(await page.isVisible('.wheel.open')));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    check('Enter closes the disclaimer without tuning in', !(await page.isVisible('#legal')) && (await page.textContent('#now-station')) === 'Press any key to tune in', await page.textContent('#now-station'));
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(2500);
    check('disclaimer stays closed on the next visit', !(await page.isVisible('#legal')));
    await page.click('#legal-link');
    await page.waitForTimeout(200);
    check('legal link reopens it with the credits', (await page.isVisible('#legal')) && (await page.isVisible('#legal-more')));
    await page.click('#legal-ok');
    await page.waitForTimeout(200);
    check('Got it closes it without tuning in', !(await page.isVisible('#legal')) && (await page.textContent('#now-station')) === 'Press any key to tune in');
    await page.screenshot({ path: `${out}/1-idle.png` });

    // Desktop layout: now playing on its own line, the badges centred below it, the hint bottom right.
    const lay = await page.evaluate(() => {
      const b = (s) => document.querySelector(s).getBoundingClientRect();
      const [now, games, hint] = [b('#now'), b('#games'), b('#hint')];
      return {
        nowAbove: now.bottom <= games.top,
        centred: Math.abs((games.left + games.right) / 2 - innerWidth / 2) < 2,
        hintRight: hint.left >= games.right && hint.top < games.bottom && hint.bottom > games.top,
        rows: new Set([...document.querySelectorAll('.badge')].map((e) => Math.round(e.getBoundingClientRect().top))).size,
      };
    });
    check('desktop: now playing above one centred badge row, hint beside it', lay.nowAbove && lay.centred && lay.hintRight && lay.rows === 1, JSON.stringify(lay));
    check('brand shows the logo', (await page.evaluate(() => document.querySelector('.brand img').naturalWidth)) > 0);
    check('fourteen game badges', (await page.locator('.badge').count()) === 14);
    check('one active badge', (await page.locator('.badge.on').count()) === 1);
    check('hint visible', await page.isVisible('#hint'), await page.textContent('#hint'));
    check('wheel hidden by default', !(await page.isVisible('.wheel-ring .slot')));

    // Tune in: the first visit plays Vice City's first station, whose file is not there.
    await page.keyboard.press('Space');
    await page.waitForTimeout(2500);
    const first = await page.textContent('#now-station');
    check('key press tunes in', first !== 'Press any key to tune in', first);
    const n1 = await notice(page);
    check('missing file shows the not-found notice', n1.shown && n1.kind === 'missing' && n1.text === `Audio not found for ${first}. See the README for where to put the files.`, n1.text);
    check('missing file was requested from /audio/', audio.length > 0, audio.map((r) => `${r.path} ${r.status}`).join(', '));
    await page.screenshot({ path: `${out}/2-missing.png` });

    // The wheel still works with no audio.
    await page.keyboard.down('q');
    await page.waitForTimeout(300);
    const slots = await page.locator('.wheel-ring .slot').count();
    check('holding Q opens wheel', await page.isVisible('.wheel.open'), `${slots} slots`);
    const ring = await page.locator('.wheel-ring').boundingBox();
    const cx = ring.x + ring.width / 2;
    const cy = ring.y + ring.height / 2;
    // Aim at roughly 3 o'clock.
    await page.mouse.move(cx + 10, cy);
    await page.mouse.move(cx + ring.width * 0.4, cy, { steps: 6 });
    await page.waitForTimeout(250);
    const picked = await page.textContent('#wheel-name');
    check('hover selects a station and shows its name', (await page.locator('.slot.on').count()) === 1 && !!picked, picked);
    await page.screenshot({ path: `${out}/3-wheel.png` });
    await page.keyboard.up('q');
    await page.waitForTimeout(120);
    check('static flashes on switch', await page.evaluate(() => document.getElementById('static').classList.contains('on')));
    await page.waitForTimeout(150);
    check('releasing Q closes wheel', !(await page.isVisible('.wheel.open')));
    check('releasing Q tunes the picked station', (await page.textContent('#now-station')) === picked, await page.textContent('#now-station'));
    await page.waitForTimeout(2500);
    const n2 = await notice(page);
    check('the next missing station gets its own notice', n2.shown && n2.kind === 'missing' && n2.text.includes(`for ${picked}.`), n2.text);

    // A quick tap of Q keeps the wheel open; a second tap closes it.
    await page.keyboard.down('q');
    await page.waitForTimeout(60);
    await page.keyboard.up('q');
    await page.waitForTimeout(200);
    check('tapping Q keeps the wheel open', await page.isVisible('.wheel.open'));
    await page.keyboard.down('q');
    await page.waitForTimeout(60);
    await page.keyboard.up('q');
    await page.waitForTimeout(250);
    check('tapping Q again closes it', !(await page.isVisible('.wheel.open')));

    // Volume slider: keyboard steps and clicks move it, and it is remembered.
    await page.focus('#volume');
    await page.keyboard.press('PageDown');
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(100);
    const vol = await page.evaluate(() => ({ aria: document.getElementById('volume').getAttribute('aria-valuenow'), saved: localStorage.getItem('gta-radio:volume') }));
    check('volume slider keys set the volume', vol.aria === '80' && vol.saved === '80', JSON.stringify(vol));
    await page.keyboard.press('End');
    await page.evaluate(() => document.activeElement.blur());

    // Lock screen / headphone buttons: next and previous station in wheel order.
    const tuned = await page.textContent('#now-station');
    await page.evaluate(() => window.__media.nexttrack());
    await page.waitForTimeout(300);
    const nextName = await page.textContent('#now-station');
    await page.evaluate(() => window.__media.previoustrack());
    await page.waitForTimeout(300);
    check('media session next/previous station', nextName !== tuned && (await page.textContent('#now-station')) === tuned, `${tuned} -> ${nextName} -> ${await page.textContent('#now-station')}`);
    check('media session shows the station', await page.evaluate(() => navigator.mediaSession.metadata?.album.startsWith(document.getElementById('now-station').textContent) && /^https?:/.test(navigator.mediaSession.metadata.artwork[0].src)));

    const shownGame = () => page.evaluate(() => [...document.querySelectorAll('.ls-show')].at(-1)?.dataset.game ?? null);
    const before = await shownGame();
    await page.locator('.badge').nth(11).click();
    await page.waitForTimeout(3600);
    const after = await shownGame();
    const art = await page.evaluate(() => {
      const img = [...document.querySelectorAll('.ls-show.in .ls.in .ls-art')].at(-1);
      if (!img) return null;
      const r = img.getBoundingClientRect();
      return { src: img.getAttribute('src'), loaded: img.complete && img.naturalWidth > 0, top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight };
    });
    check('switching game swaps background', before !== after && after === 'v', `${before} -> ${after}`);
    check('loading screen art is shown whole', !!art?.loaded && art.top >= -40 && art.bottom <= art.h + 40, JSON.stringify(art));
    check('switching game makes it active', (await page.locator('.badge.on').getAttribute('aria-label')) === 'Grand Theft Auto V');
    await page.keyboard.down('q');
    await page.waitForTimeout(250);
    check('wheel shows the selected game stations', (await page.locator('.wheel-ring .slot').count()) === 26);
    await page.screenshot({ path: `${out}/4-wheel-v.png` });
    await page.keyboard.up('q');
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/5-idle-v.png` });
    check('no page errors', errors.length === 0, errors.join(' | '));
    check('no CSP violations', csp.length === 0, csp.slice(0, 3).join(' | '));
    const bad = audio.filter((r) => !r.path.startsWith('/audio/gta-'));
    check('audio requests only go to /audio/<game folder>/', bad.length === 0, bad.map((r) => r.path).join(', '));

    const beforeCustom = audio.length;
    await page.click('#mode-custom');
    await page.waitForTimeout(2000);
    const customOn = await page.evaluate(() => ({
      stage: document.getElementById('custom-stage')?.hidden === false,
      on: document.body.classList.contains('custom-on'),
    }));
    check('custom mode opens on the listener’s own file', customOn.stage && customOn.on, JSON.stringify(customOn));
    const hosted = audio.filter((r) => /gtamusic|youtube/i.test(r.path));
    check('custom does not request hosted audio', hosted.length === 0, hosted.map((r) => r.path).join(', '));
    const customAudio = audio.slice(beforeCustom);
    check('custom audio stays under /audio/', customAudio.every((r) => r.path.startsWith('/audio/')), customAudio.map((r) => `${r.path} ${r.status}`).join(', '));

    // ---- mobile ----
    const { ctx, page: m, errors: mErrors } = await open({ skipLegal: true, context: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } });
    await m.goto(url, { waitUntil: 'load' });
    await m.waitForTimeout(1500);
    const ml = await m.evaluate(() => {
      const b = (s) => document.querySelector(s).getBoundingClientRect();
      const [now, games, hint] = [b('#now'), b('#games'), b('#hint')];
      const tops = [...document.querySelectorAll('.badge')].map((e) => Math.round(e.getBoundingClientRect().top));
      return { rows: new Set(tops).size, clear: now.bottom <= games.top && hint.bottom <= games.top, inside: games.bottom <= innerHeight && games.right <= innerWidth, badge: Math.round(b('.badge').width) };
    });
    check('phone: two rows of badges below now playing', ml.rows === 2 && ml.clear && ml.inside && ml.badge >= 40, JSON.stringify(ml));
    check('mobile hint says hold the screen', /hold the screen for radio/.test((await m.textContent('#hint')) ?? ''), await m.textContent('#hint'));
    await m.screenshot({ path: `${out}/6-mobile.png` });
    // A real touch: a short tap must not open the wheel, a long press anywhere must.
    const tc = await ctx.newCDPSession(m);
    const touchAt = (type, x, y) => tc.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await touchAt('touchStart', 195, 300);
    await m.waitForTimeout(120);
    await touchAt('touchEnd');
    await m.waitForTimeout(1500);
    check('short tap does not open wheel', !(await m.isVisible('.wheel.open')));
    const mn = await notice(m);
    check('phone: tap tunes in and shows the not-found notice', mn.shown && mn.kind === 'missing', mn.text);
    await m.screenshot({ path: `${out}/7-mobile-missing.png` });
    await touchAt('touchStart', 195, 300);
    await m.waitForTimeout(700);
    check('long press anywhere opens wheel on mobile', await m.isVisible('.wheel.open'));
    const mr = await m.locator('.wheel-ring').boundingBox();
    for (let i = 1; i <= 6; i++) await touchAt('touchMove', 195 + (mr.width * 0.4 * i) / 6, mr.y + mr.height / 2);
    await m.waitForTimeout(150);
    const aimed = await m.textContent('#wheel-name');
    await m.screenshot({ path: `${out}/8-mobile-wheel.png` });
    await touchAt('touchEnd');
    await m.waitForTimeout(500);
    check('drag and release tunes to the station', !(await m.isVisible('.wheel.open')) && (await m.textContent('#now-station')) === aimed, `${aimed} -> ${await m.textContent('#now-station')}`);

    // Holding and lifting without dragging leaves the wheel open; the lift must not pick the slot under the finger.
    const tunedBefore = await m.textContent('#now-station');
    await m.waitForTimeout(600);
    await touchAt('touchStart', 195, 300);
    await m.waitForTimeout(700);
    await touchAt('touchEnd');
    await m.waitForTimeout(450);
    check('long press and lift leaves wheel open', (await m.isVisible('.wheel.open')) && (await m.textContent('#now-station')) === tunedBefore, await m.textContent('#now-station'));
    await m.touchscreen.tap(20, 830);
    await m.waitForTimeout(300);
    const phoneArt = await m.evaluate(() => [...document.querySelectorAll('.ls-art')].at(-1)?.getAttribute('src') ?? '');
    check('phone shows the 1280 px artwork', /-m\.webp$/.test(phoneArt) || /gta3/.test(phoneArt), phoneArt);
    check('phone: no page errors', mErrors.length === 0, mErrors.join(' | '));

    // Storage that throws (blocked site data, some in-app browsers) must not stop the radio.
    const { ctx: sctx, page: s } = await open({ context: { viewport: { width: 1280, height: 720 } } });
    await sctx.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
    });
    await s.goto(url, { waitUntil: 'load' });
    await s.waitForTimeout(1200);
    await s.click('#legal-ok');
    check('disclaimer closes with storage blocked', !(await s.isVisible('#legal')));
    await s.keyboard.press('Space');
    await s.waitForTimeout(400);
    check('tunes in with storage blocked', (await s.textContent('#now-station')) !== 'Press any key to tune in', await s.textContent('#now-station'));
  }
} finally {
  await browser.close();
  await server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
