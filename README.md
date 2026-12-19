# GTA Radio
Live Website Link - https://gtamusic.fun/

A browser player for the radio stations of every Grand Theft Auto game, from GTA 1 to GTA VI. Pick a
game, hold `Q` (or hold the screen on a phone) to open the radio wheel, and tune in. Each station plays
from a shared "live" clock, so it starts mid-broadcast like in the game, over the game's loading
screens.

Fan project, not affiliated with Rockstar Games or Take-Two. No audio is included. Use files from games you own.

This repository is the player only. It plays station recordings that you put in `public/audio/` (or on
your own server, see [Self-hosting the audio](#self-hosting-the-audio)). A station without a file
shows "Audio not found for <station>. See the README for where to put the files." and the rest of the
player keeps working.

## Features

- Stations from GTA (GTA 1), GTA London 1969 & 1961, GTA 2, GTA III, Vice City, San Andreas,
  GTA Advance, Liberty City Stories, Vice City Stories, GTA IV (with EFLC stations), Chinatown Wars,
  GTA V, GTA Online and GTA VI (including Thrillbilly Mud Club Radio).
- The GTA Online music stations are listed twice: under GTA V (`audio/gta-v/`) and on their own dial
  (`audio/gta-online/`). Media Player is only under GTA Online. A copy you already have for GTA V
  needs a second file in `gta-online/` if you want that dial too.
- Live is the shared clock. Custom is optional: it seeks the same file you provide, with favorites,
  skip, shuffle, pause and a seek bar. It does not download hosted audio, and it is not game-style
  radio (that mix is still only a plan).
- Shared "live" clock: a station starts at the same point for everyone, skipping songs that were cut
  from the game.
- "Now playing" song names from timestamped tracklists.
- Plays with the phone screen off or locked. The lock screen shows the station and song, and its
  previous/next buttons change station.
- Radio static on station switches, generated with Web Audio.
- One page per game and per station (`/gta-5-radio-stations/non-stop-pop-fm/`) with its own title,
  description and tracklist, plus a sitemap.

## Controls

| Input | Action |
| --- | --- |
| Hold `Q`, aim, release | Pick a station |
| Click the `hold Q` hint | Open the wheel, then click a station |
| Touch: hold the screen, drag, let go | Pick a station (let go without dragging to tap one instead) |
| `1`-`9` and `0` (the first ten games), `[` / `]` (previous / next game) or click a badge | Switch game |
| `M` | Mute |
| Volume slider (right edge): drag, click, scroll, or arrow keys when focused | Volume (remembered; hidden on iOS, where pages cannot set it) |
| `Esc` (wheel open) | Close without changing |

## Setup

You need [Node.js](https://nodejs.org) 22 or newer (`.node-version` says which one the project uses).

```sh
git clone <this repository's URL>
cd gta-radio-player
npm install
npm run dev
```

`npm run dev` starts the Vite dev server and prints the local URL (usually `http://localhost:5173`).
Without any audio files every station shows the "Audio not found" notice; that is expected.

Production build:

```sh
npm run build     # type-checks, then writes the site to dist/
npm run preview   # serves dist/ locally
```

`dist/` is a static site: upload it to any static host. Everything in `public/` is copied into it,
including `public/audio/` if it exists, so a build with audio files is as large as the files. Many
static hosts cap the size of a single file; if yours does, serve the audio from somewhere else with
`VITE_AUDIO_BASE_URL` (below).

## Where to put the audio files

Put the audio folder in `public/`, so the files end up in `public/audio/<game folder>/<station id>.m4a`.
Make sure `public/audio/` directly contains the game folders
(`gta-1/`, `gta-vc/`, ...), not another `audio/` folder inside it.

The path of every file comes from `src/data/stations.json`, and nowhere else: each station has a
`file` such as `audio/gta-vc/flash-fm.m4a`. The player requests the audio base (default `/audio/`)
plus that path without its leading `audio/`, so with the default settings that station loads from
`/audio/gta-vc/flash-fm.m4a`, which Vite serves from `public/audio/gta-vc/flash-fm.m4a`.

The files are AAC in `.m4a`. To use another format, change the `file` paths in `stations.json` (for
example to `.mp3`); no code change is needed. Any format the browser's `<audio>` element plays works.
Each file should be the full station recording and match the station's `duration` (seconds) in
`stations.json`, because the live clock is computed from that number. Vladivostok FM expects the
8659 second recording that includes Pjanoo. An older 9880 second file makes that station's clock wrong.
Custom uses the same files and seeks to a cue inside them. Talk stations and GTA Online's Media
Player stay on Live only. GTA Advance has Live only: eight looping tracks, no cue list.

`npm run audio-tree` prints the expected tree from `stations.json`. All files are optional: a missing
one only affects its own station. `public/audio/` and audio files are in `.gitignore`, so they are
never committed.

<details>
<summary>Full folder tree (output of <code>npm run audio-tree</code>)</summary>

```text
public/audio/
├── gta-1/
│   ├── brooklyn-underground-fm.m4a
│   ├── head-radio.m4a
│   ├── its-unleashed-fm.m4a
│   ├── n-ct-fm.m4a
│   ├── radio-76-fm.m4a
│   ├── the-fergus-buckner-show-fm.m4a
│   └── the-fix-fm.m4a
├── gta-2/
│   ├── funami-fm.m4a
│   ├── futuro-fm.m4a
│   ├── head-radio.m4a
│   ├── heavenly-radio.m4a
│   ├── kgbh.m4a
│   ├── king-130-7.m4a
│   ├── krez.m4a
│   ├── lithium-fm.m4a
│   ├── lo-fi-fm.m4a
│   ├── osmosis-fm.m4a
│   └── rockstar-radio.m4a
├── gta-3/
│   ├── chatterbox-fm.m4a
│   ├── double-clef-fm.m4a
│   ├── flashback-95-6.m4a
│   ├── game-fm.m4a
│   ├── head-radio.m4a
│   ├── k-jah.m4a
│   ├── lips-106.m4a
│   ├── msx-fm.m4a
│   └── rise-fm.m4a
├── gta-advance/
│   ├── computer-lust.m4a
│   ├── flymutha.m4a
│   ├── how-its-done.m4a
│   ├── jacking-in-hilltown.m4a
│   ├── led.m4a
│   ├── southpark.m4a
│   ├── this-life.m4a
│   └── yellow-butter.m4a
├── gta-ctw/
│   ├── alchemist.m4a
│   ├── anvil.m4a
│   ├── deadmau5.m4a
│   ├── dfa.m4a
│   ├── dj-khalil.m4a
│   ├── prairie-cartel.m4a
│   ├── sinowav-fm.m4a
│   ├── ticklah.m4a
│   ├── tortoise.m4a
│   ├── truth-and-soul.m4a
│   └── turntables-on-the-hudson.m4a
├── gta-iv/
│   ├── electro-choc.m4a
│   ├── fusion-fm.m4a
│   ├── if99.m4a
│   ├── integrity-2-0.m4a
│   ├── jazz-nation-radio.m4a
│   ├── k109-the-studio.m4a
│   ├── liberty-city-hardcore.m4a
│   ├── liberty-rock-radio.m4a
│   ├── massive-b.m4a
│   ├── plr.m4a
│   ├── radio-broker.m4a
│   ├── ramjam-fm.m4a
│   ├── san-juan-sounds.m4a
│   ├── self-actualization-fm.m4a
│   ├── the-beat-102-7.m4a
│   ├── the-classics-104-1.m4a
│   ├── the-journey.m4a
│   ├── the-vibe-98-8.m4a
│   ├── tuff-gong-radio.m4a
│   ├── vice-city-fm.m4a
│   ├── vladivostok-fm.m4a
│   └── wktt.m4a
├── gta-lcs/
│   ├── double-clef-fm.m4a
│   ├── flashback-fm.m4a
│   ├── head-radio.m4a
│   ├── k-jah.m4a
│   ├── lcfr.m4a
│   ├── lips-106.m4a
│   ├── msx-98.m4a
│   ├── radio-del-mundo.m4a
│   ├── rise-fm.m4a
│   └── the-liberty-jam.m4a
├── gta-london/
│   ├── austin-allegro-chase.m4a
│   ├── blow-upradio.m4a
│   ├── bush-sounds.m4a
│   ├── gta-pomp.m4a
│   ├── gta-spy-theme.m4a
│   ├── heavy-heavy-monster-sound.m4a
│   ├── kaleidoscope.m4a
│   ├── radio-7.m4a
│   ├── radio-andorra.m4a
│   ├── radio-penelope.m4a
│   ├── sound-of-soho.m4a
│   └── westminster-wireless.m4a
├── gta-online/
│   ├── blonded-los-santos.m4a
│   ├── ifruit-radio.m4a
│   ├── kult-fm.m4a
│   ├── los-santos-underground-radio.m4a
│   ├── media-player.m4a
│   ├── motomami.m4a
│   ├── music-locker.m4a
│   ├── still-slipping.m4a
│   └── the-lab.m4a
├── gta-sa/
│   ├── bounce-fm.m4a
│   ├── csr-103-9.m4a
│   ├── k-dst.m4a
│   ├── k-jah-west.m4a
│   ├── k-rose.m4a
│   ├── master-sounds-98-3.m4a
│   ├── playback-fm.m4a
│   ├── radio-los-santos.m4a
│   ├── radio-x.m4a
│   ├── sf-ur.m4a
│   └── wctr.m4a
├── gta-v/
│   ├── blaine-county-radio.m4a
│   ├── blonded-los-santos.m4a
│   ├── blue-ark.m4a
│   ├── channel-x.m4a
│   ├── east-los-fm.m4a
│   ├── flylo-fm.m4a
│   ├── ifruit-radio.m4a
│   ├── kult-fm.m4a
│   ├── los-santos-rock-radio.m4a
│   ├── los-santos-underground-radio.m4a
│   ├── motomami.m4a
│   ├── music-locker.m4a
│   ├── non-stop-pop-fm.m4a
│   ├── radio-los-santos.m4a
│   ├── radio-mirror-park.m4a
│   ├── rebel-radio.m4a
│   ├── soulwax-fm.m4a
│   ├── space-103-2.m4a
│   ├── still-slipping.m4a
│   ├── the-lab.m4a
│   ├── the-lowdown-91-1.m4a
│   ├── vinewood-boulevard-radio.m4a
│   ├── wctr.m4a
│   ├── west-coast-classics.m4a
│   └── worldwide-fm.m4a
├── gta-vc/
│   ├── emotion-98-3.m4a
│   ├── fever-105.m4a
│   ├── flash-fm.m4a
│   ├── k-chat.m4a
│   ├── radio-espantoso.m4a
│   ├── v-rock.m4a
│   ├── vcpr.m4a
│   ├── wave-103.m4a
│   └── wildstyle.m4a
├── gta-vcs/
│   ├── emotion-98-3.m4a
│   ├── flash-fm.m4a
│   ├── fresh-105-fm.m4a
│   ├── paradise-fm.m4a
│   ├── radio-espantoso.m4a
│   ├── v-rock.m4a
│   ├── vcfl.m4a
│   ├── vcpr.m4a
│   └── wave-103.m4a
└── gta-vi/
    ├── afrobank-fm.m4a
    ├── back-country-radio.m4a
    ├── circoloco-records-radio.m4a
    ├── cocoteo-fm.m4a
    ├── dirty-south-classics.m4a
    ├── drunk-kings.m4a
    ├── emotion-98-3.m4a
    ├── final-act.m4a
    ├── flash-fm.m4a
    ├── fuck-marry-murder.m4a
    ├── gloriana-blues-radio.m4a
    ├── honey-fm.m4a
    ├── kaleidoscope-fm.m4a
    ├── leonida-jazz-radio.m4a
    ├── radio-la-ola.m4a
    ├── radio-on-u.m4a
    ├── stockyard-fm.m4a
    ├── symphony-fm.m4a
    ├── the-chamber-106-6.m4a
    ├── the-safe-trap.m4a
    ├── the-sniper-of-la-perle.m4a
    ├── the-vault-radio.m4a
    ├── the-wipe.m4a
    ├── thrillbilly-mud-club-radio.m4a
    ├── v-rock.m4a
    ├── vcrr.m4a
    ├── vice-city-fm.m4a
    ├── vice-city-true-stories.m4a
    ├── wktt.m4a
    └── worldwide-fm.m4a

14 folders, 183 files
```

</details>

## Self-hosting the audio

To load the files from another web server or a CDN instead of `public/audio/`, set
`VITE_AUDIO_BASE_URL` when you build (or run the dev server), for example in `.env.local`
(see `.env.example`):

```sh
VITE_AUDIO_BASE_URL=https://cdn.example.com/gta-radio/
```

- The URL of a station is the base plus its `file` path without the leading `audio/`:
  `https://cdn.example.com/gta-radio/gta-vc/flash-fm.m4a`. Upload the same folder tree there.
- A trailing slash is optional: `https://cdn.example.com/gta-radio` and
  `https://cdn.example.com/gta-radio/` give the same URLs (extra slashes are collapsed too). The base
  can also be a path on the same site, such as `/media/`.
- The value is built into the JavaScript at build time. Change it, then rebuild.
- The server should support HTTP range requests (most static hosts and CDNs do), so the player can
  start in the middle of a long file.
- CORS is not needed: the player uses a plain `<audio>` element without `crossorigin`, and never
  reads the audio data from script.
- A Content Security Policy on the host that serves the player must allow the audio origin in
  `media-src`. The included `public/_headers` (read by Cloudflare Pages and Netlify) allows only
  `'self'`; change it to, for example,
  `media-src 'self' https://cdn.example.com`. The policy also has `upgrade-insecure-requests`, so
  serve the audio over HTTPS.

## How live timing works

Every listener joins a station at the same "live" second, computed from the current time. There is no
server: the clock is the listener's own `Date.now()`. The code is in `src/skip.ts`.

- `liveTime(duration, skip, nowMs)`: each station has a `duration` in seconds. Some recordings also
  play songs that were cut from the game; those stretches are listed as `skip` ranges,
  `[start, end)` in seconds. `liveTime` removes the skipped stretches, takes the current time modulo the
  playable length, then maps that back to a position in the recording. For example, a 600 second
  recording with `skip: [[100, 200]]` loops every 500 seconds, and second 100 of the loop is second 200
  of the file.
- `skipTarget(time, skip, duration)`: while a station plays, the player checks the position a few
  times a second and jumps over a skipped stretch when playback reaches one. A stretch that runs to
  the end jumps back to the start, where the station loops.
- While a file loads, the clock keeps running: once the file's length is known, the player starts at
  the requested second plus the loading time (`catchUp` in `src/audio-math.ts`).

After a network drop, a stall or a system pause, the player tunes the station again at the live second.

## Project structure

```text
src/
  main.ts               app: game and station switching, HUD, lock screen, notices, legal notice
  player.ts             <audio> playback of the station files, missing-file detection
  custom/               Custom mode: seeks your own station file (loaded when you open Custom)
  audio-files.ts        station file URLs from stations.json and VITE_AUDIO_BASE_URL
  audio-math.ts         URL building, clock catch-up, station stepping
  skip.ts               shared live clock, skip ranges
  tracks.ts             "now playing" lookups
  wheel.ts, wheel-math.ts   the radio wheel
  background.ts         loading screen slideshow
  static.ts             station-switch static (Web Audio)
  data/
    stations.json       every game and station with its audio file path, duration and skip ranges
    stations.ts         games and stations for the app: names, years, durations, skip ranges, logos
    tracklists.json     timestamped songs per station, for "now playing"
    songs.json          the tracklist shown on each station's page
    loadscreens.json    loading screen list per game
  seo/                  per-page titles, descriptions, structured data and station guides
public/                 logos, game badges, loading screens, fonts, icons, _headers
scripts/                checks, audio-tree and image tools (Node)
vite.config.ts          writes one HTML file per game and station, sitemap.xml and 404.html
```

`stations.json` and `stations.ts` list the same games and stations; `src/data/stations.test.ts`
checks that ids, names, durations and skip ranges match.

## Tests and checks

```sh
npx tsc --noEmit
npm test            # unit tests (Vitest)
npm run build
npm run smoke       # end-to-end check of dist/ in headless Microsoft Edge
npm run seo-check   # checks the built pages' titles, descriptions, canonical URLs and links
```

`npm run smoke` uses the locally installed Microsoft Edge through `playwright-core` (no browser
download) and the response headers from `public/_headers`. Run it on a build without
`public/audio/`: it checks the UI and that a missing file shows the "Audio not found" notice. With
one file in place (for example `public/audio/gta-vc/flash-fm.m4a`, then `npm run build`),
`node scripts/smoke.mjs --with-file gta-vc/flash-fm` checks that the file loads and plays.

Other scripts under `scripts/` rebuild committed images and data (logos, loading screens, icons) and
are not needed to run the player. `scripts/encode-link.mjs <url>` prints a link as base64 for sharing;
it writes nothing to disk.

## Roadmap

See [ROADMAP.md](ROADMAP.md) for what's planned and what's been requested.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The code is under the MIT license (see [LICENSE](LICENSE)). The MIT license covers the code only. It
does not cover the audio, the game and station names, the logos or the artwork, which belong to their
respective owners. Grand Theft Auto and all related names, logos and artwork are trademarks of their
owners. Some station logos are fan-made; see `public/logos/CREDITS.md`.
