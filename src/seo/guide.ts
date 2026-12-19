/**
 * The text of each page: title, description, structured data, and the station guide people open
 * with the "stations" link. Used at build time (vite.config.ts writes it into every page's HTML,
 * so crawlers get it without running the app) and in the app (main.ts swaps the guide in when
 * someone switches game). Only facts from the site's own data: station names, games, release
 * years, and the checked tracklists in songs.json (GTA Wiki for GTA III to V, confirmed songs for
 * GTA VI, checked lists for GTA 1, London and 2).
 */
import { games, type Game, type GameId, type Station } from '../data/stations';
import songsData from '../data/songs.json';
import { GAME_SEO, SITE, SITE_NAME, gamePath, stationPath, type Route } from './routes';

interface SongInfo {
  talk?: boolean;
  /** An On Demand podcast (GTA VI): talk, but not a radio station. */
  podcast?: boolean;
  source?: 'wiki' | 'confirmed' | 'checked';
  songs: string[];
}
const SONGS = songsData as Record<string, SongInfo>;
const songsOf = (g: GameId, s: string): SongInfo => SONGS[`${g}/${s}`] ?? { songs: [] };

/** Where each game is set. */
const SETTING: Record<GameId, string> = {
  gta1: 'Liberty City, San Andreas and Vice City',
  london: 'London',
  gta2: 'Anywhere City',
  gta3: 'Liberty City',
  vc: 'Vice City',
  sa: 'the state of San Andreas',
  advance: 'Liberty City',
  lcs: 'Liberty City',
  vcs: 'Vice City',
  iv: 'Liberty City',
  ctw: 'Liberty City',
  v: 'Los Santos and Blaine County',
  online: 'Los Santos',
  vi: 'Leonida and Vice City',
};

/** What a game's stations play here, where it is not simply the full station recording. */
const NOTE: Partial<Record<GameId, string>> = {
  iv: 'Includes the stations and songs added in Episodes from Liberty City.',
  advance: 'Eight looping tracks. No DJs or station idents.',
  v: 'The GTA V stations. The GTA Online stations are also listed on their own.',
  online: 'Media Player and the stations added in GTA Online updates. Those music stations are also under GTA V.',
  vi: 'Includes Thrillbilly Mud Club Radio, the two talk stations WKTT and The Wipe, The Vault Radio, the mixtape The Sniper of La Perle, and the On Demand podcasts.',
  london: 'GTA London 1961 uses the same stations as GTA London 1969.',
};


/**
 * GTA VI hosts as Rockstar's in-game credits name them (real name, then on-air name), via
 * Output Lag's GTA 6 radio guide, which quotes the credits. Other games: none listed yet.
 */
export const HOSTS: Record<string, string> = {
  'vi/afrobank-fm': 'Burna Boy as Burna and Jay Donaldson as Palmsy',
  'vi/back-country-radio': 'Morgan Wallen as MW and Lana Del Rey as Delta Dawne',
  'vi/circoloco-records-radio': 'Seth Troxler as DJ Seth and Antonio Carbonaro as DJ Antonio',
  'vi/cocoteo-fm': 'Bad Bunny as El Martillo and RaiNao as La Gata',
  'vi/dirty-south-classics': 'Trina and Trick Daddy',
  'vi/emotion-98-3': 'Doug Stanhope as Doug Van Dyke',
  'vi/flash-fm': 'Robyn and Alex Consani',
  'vi/gloriana-blues-radio': 'Buddy Guy as DJ Buddy and Keith Richards as DJ Keith',
  'vi/honey-fm': 'Chilli and T-Boz',
  'vi/kaleidoscope-fm': 'Jeremy Irons as DJ Dicky',
  'vi/leonida-jazz-radio': 'Randy Brecker as DJ Randy and Stanley Clarke as DJ Stanley',
  'vi/radio-la-ola': 'Emilio and Gloria Estefan',
  'vi/radio-on-u': 'Adrian Sherwood',
  'vi/stockyard-fm': 'The Dare as Harrison and PinkPantheress as Victoria',
  'vi/symphony-fm': 'Yuja Wang as Yuja',
  'vi/the-chamber-106-6': 'Kerry King as DJ Kerry and Tom Araya as DJ Tom',
  'vi/v-rock': 'Lindsey Buckingham as The Buck and Michael McDonald as Skipper McD',
  'vi/vcrr': 'JT as DJ JT and DJ Stevie J as DJ Stevie',
  'vi/vice-city-fm': '"Weird Al" Yankovic as DJ Al and Brigitte Nielsen as Madame Brigitte',
  'vi/worldwide-fm': 'Gilles Peterson',
  'vi/the-vault-radio': 'DJ Pretzel',
  'vi/wktt': 'The Richard Bastion Show (Jason Sudeikis as Richard Bastion) and Hit the Bricks (Stavros Emmanuel Halkias as Dominic "The Brick" Brizzolato)',
  'vi/the-wipe': 'Ask Dr. Nita (Anitta as Dr. Nita), El Otro Lado (John Leguizamo as Enrique "El Enigma" Romero) and She Got Assets (Janelle James as Tish)',
  // The Sniper of La Perle and the On Demand podcasts: Rockstar's credits (rockstargames.com/VI/credits).
  'vi/the-sniper-of-la-perle': 'Kodak Black, presented by Michaël Brun',
  'vi/drunk-kings': 'DJ EFN, DJ Stevie J, Wax and N.O.R.E. as themselves',
  'vi/final-act': 'Renée Felice Smith as Reagan Carter',
  'vi/fuck-marry-murder': 'Chloe Fineman as Amber and Sarah Sherman as Sienna',
  'vi/the-safe-trap': 'Freddie Gibbs as Freddie and The Alchemist, with Shaundrea Tijera DeWitt as Reena and Poondaga as Donny DuLo',
  'vi/vice-city-true-stories': 'Billy Corben as the narrator and Bradley Walker as the interviewer',
};
/** The hosts credited for a station, keyed by game and station, so a same-named station in another game gets none. */
export const hostsOf = (g: GameId, s: string): string | undefined => HOSTS[`${g}/${s}`];
/** One extra line for a station whose recording needs explaining, keyed by game and station. */
const NOTES: Record<string, string> = {
  'iv/vladivostok-fm': 'Includes the 2018 songs, including Pjanoo.',
};
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const gameOf = (id: GameId): Game => games.find((g) => g.id === id)!;
const label = (g: GameId): string => GAME_SEO[g].label;
const allOf = (_g: Game): boolean => true;
const list = (names: string[], max: number): string => (names.length > max ? `${names.slice(0, max).join(', ')} and more` : names.join(', '));
const cut = (s: string, n: number): string => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n - 1))}…`);
const kind = (g: Game, s: Station): string => {
  const info = songsOf(g.id, s.id);
  if (info.talk) return info.podcast ? 'podcast' : 'talk station';
  return info.songs.length ? `${info.songs.length} songs` : 'music station';
};

export interface Page {
  path: string;
  title: string;
  description: string;
  /** Heading of the guide; the page's h1. */
  h1: string;
  guide: string;
  jsonLd: object[];
}

const breadcrumbs = (items: [string, string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}` })),
});

const otherGames = (current?: GameId): string =>
  `<h2>Radio stations by game</h2><ul class="guide-games">${[...games]
    .reverse()
    .map((g) => (g.id === current ? `<li><strong>${esc(label(g.id))}</strong></li>` : `<li><a href="${gamePath(g.id)}" data-game="${g.id}">${esc(label(g.id))} radio stations</a> <span>${g.year}</span></li>`))
    .join('')}</ul>`;

const HOW =
  '<h2>How it works</h2><p>Pick a game, then hold <kbd>Q</kbd> on a keyboard (or hold the screen on a phone) to open the radio wheel and pick a station, like in GTA V. ' +
  'Every listener hears the same moment of each station, like real radio, and it keeps playing with the screen locked. It is free, with no sign-up.</p>';

function home(): Page {
  const n = games.reduce((a, g) => a + g.stations.length, 0);
  const title = 'GTA Radio Stations: Listen Online Free, GTA 1 to GTA 6';
  const description = `Listen to ${n} GTA radio stations online, free, from GTA 1 to GTA 6: GTA 5, GTA 4, San Andreas, Vice City and more. Full recordings, live like in the game.`;
  const h1 = 'GTA Radio Stations';
  const guide =
    `<p>Listen to the radio stations of every Grand Theft Auto game online, free: ${n} stations from ${games.length} games, from the original GTA (${games[0].year}) to GTA 6. ` +
    'Each station plays as a full recording, with its DJs, ads and songs, over the game’s loading screens.</p>' +
    otherGames() +
    HOW +
    '<h2>Questions</h2>' +
    '<h3>Is it free?</h3><p>Yes. There are no accounts, ads or downloads.</p>' +
    '<h3>Does it keep playing with the screen off?</h3><p>Yes, on Android and iPhone. The lock screen shows the station and song, and its next and previous buttons change station.</p>' +
    '<h3>Are these the real stations from the games?</h3><p>Yes. Each station is the game’s own broadcast. Song lists follow the official tracklists; songs that were cut from the games are left out.</p>';
  return {
    path: '/',
    title,
    description,
    h1,
    guide,
    jsonLd: [
      { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: SITE_NAME, alternateName: ['GTA Radio Stations', 'GTA Radio Online'], inLanguage: 'en' },
      {
        '@type': 'WebApplication',
        name: SITE_NAME,
        url: `${SITE}/`,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        description,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        author: { '@type': 'Person', name: 'Shrikar', url: 'https://x.com/0xshrikar' },
      },
      {
        '@type': 'ItemList',
        name: 'GTA radio stations by game',
        itemListElement: [...games].reverse().map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: `${label(g.id)} radio stations`, url: `${SITE}${gamePath(g.id)}` })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          ['Is it free?', 'Yes. There are no accounts, ads or downloads.'],
          ['Does it keep playing with the screen off?', 'Yes, on Android and iPhone. The lock screen shows the station and song, and its next and previous buttons change station.'],
          ['Are these the real stations from the games?', 'Yes. Each station is the game’s own broadcast. Song lists follow the official tracklists; songs that were cut from the games are left out.'],
        ].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ],
  };
}

function gamePage(g: Game): Page {
  const L = label(g.id);
  const n = g.stations.length;
  const names = g.stations.map((s) => s.name);
  const also = GAME_SEO[g.id].also ? ` (${GAME_SEO[g.id].also})` : '';
  let title = `${L} Radio Stations: Listen to ${allOf(g) ? 'All ' : ''}${n} Online Free`;
  if (title.length > 60) title = `${L} Radio Stations: Listen to ${allOf(g) ? 'All ' : ''}${n} Free`;
  // As many station names as fit in 160 characters, never cut mid-name.
  const describe = (k: number): string =>
    `Listen to ${allOf(g) ? 'all ' : ''}${n} ${L}${also} radio stations online, free: ${list(names, k)}. Full recordings, live like in the game.`;
  let k = Math.min(6, n);
  while (k > 2 && describe(k).length > 160) k--;
  const description = describe(k);
  const h1 = `${L} Radio Stations`;
  const guide =
    `<p>${esc(g.title)} (${g.year}) is set in ${SETTING[g.id]}. ${allOf(g) ? `All ${n}` : n} of its radio stations play here${allOf(g) ? ' as full recordings, with their DJs, ads and songs' : ''}. ${NOTE[g.id] ?? ''}</p>` +
    `<h2>${esc(L)} station list</h2><ul class="guide-stations">${g.stations
      .map((s) => `<li><a href="${stationPath(g.id, s.id)}" data-game="${g.id}" data-station="${s.id}">${esc(s.name)}</a> <span>${kind(g, s)}</span></li>`)
      .join('')}</ul>` +
    HOW +
    otherGames(g.id);
  return {
    path: gamePath(g.id),
    title,
    description,
    h1,
    guide,
    jsonLd: [
      { '@type': 'CollectionPage', name: h1, url: `${SITE}${gamePath(g.id)}`, description, isPartOf: { '@id': `${SITE}/#website` }, about: { '@type': 'VideoGame', name: g.title, datePublished: String(g.year) } },
      breadcrumbs([[SITE_NAME, '/'], [h1, gamePath(g.id)]]),
      {
        '@type': 'ItemList',
        name: `${L} radio stations`,
        numberOfItems: n,
        itemListElement: g.stations.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, url: `${SITE}${stationPath(g.id, s.id)}` })),
      },
    ],
  };
}

function stationPage(g: Game, s: Station): Page {
  const L = label(g.id);
  const info = songsOf(g.id, s.id);
  const songs = info.songs;
  const split = (x: string): [string, string] => {
    const i = x.indexOf(' \u2014 ');
    return i < 0 ? ['', x] : [x.slice(0, i), x.slice(i + 3)];
  };
  const titles = info.podcast
    ? [`${s.name} (${L}): Listen to the Podcast Online`, `${s.name} (${L}) Podcast`]
    : info.talk
    ? [`${s.name} (${L}): Listen to the Talk Station Online`, `${s.name} (${L}): Talk Radio, Listen Online`, `${s.name} (${L}) Talk Radio`]
    : [`${s.name} (${L}): Listen Live${songs.length ? ' + Tracklist' : ' Online Free'}`, `${s.name} (${L}): Listen Live`, `${s.name} (${L})`];
  const title = titles.find((t) => t.length <= 60) ?? titles[titles.length - 1];
  const what = info.podcast ? 'its episodes, back to back, live like in the game' : info.talk ? 'the full talk station, with its shows and ads, live like in the game' : 'the full station recording, live like in the game';
  const description = cut(`Listen to ${s.name} from ${L} online, free: ${what}.${songs.length ? ` Tracklist: ${songs.slice(0, 4).map((x) => split(x).join(' – ').replace(/^ – /, '')).join(', ')}…` : ''}`, 160);
  const source =
    info.source === 'wiki'
      ? 'Official tracklist, as listed on GTA Wiki. Songs cut from the game are not included.'
      : info.source === 'confirmed'
        ? 'The songs confirmed for this station so far; the full list may be longer.'
        : 'Songs heard on the station recording.';
  const hosts = hostsOf(g.id, s.id);
  const siblings = g.stations.filter((x) => x.id !== s.id);
  const guide =
    `<p>${esc(s.name)} is ${info.podcast ? 'a podcast' : info.talk ? 'a talk radio station' : 'a radio station'} in ${esc(g.title)} (${g.year}).${hosts ? ` ${info.podcast ? 'Cast' : info.talk ? 'Shows' : 'Hosted by'}: ${esc(hosts)}.` : ''}${NOTES[`${g.id}/${s.id}`] ? ` ${esc(NOTES[`${g.id}/${s.id}`])}` : ''}</p>` +
    (songs.length
      ? `<h2>${esc(s.name)} tracklist</h2><p class="guide-source">${source}</p><ol class="guide-songs">${songs
          .map((x) => {
            const [artist, track] = split(x);
            return `<li>${artist ? `<span>${esc(artist)}</span> – ` : ''}${esc(track)}</li>`;
          })
          .join('')}</ol>`
      : '') +
    `<h2>More ${esc(L)} radio stations</h2><ul class="guide-stations">${siblings
      .map((x) => `<li><a href="${stationPath(g.id, x.id)}" data-game="${g.id}" data-station="${x.id}">${esc(x.name)}</a></li>`)
      .join('')}</ul>`;
  const ld: object[] = [
    { '@type': 'WebPage', name: `${s.name} (${L})`, url: `${SITE}${stationPath(g.id, s.id)}`, description, isPartOf: { '@id': `${SITE}/#website` } },
    breadcrumbs([[SITE_NAME, '/'], [`${L} Radio Stations`, gamePath(g.id)], [s.name, stationPath(g.id, s.id)]]),
  ];
  if (songs.length)
    ld.push({
      '@type': 'MusicPlaylist',
      name: `${s.name} tracklist (${L})`,
      numTracks: songs.length,
      track: songs.map((x) => {
        const [artist, track] = split(x);
        return { '@type': 'MusicRecording', name: track, ...(artist ? { byArtist: { '@type': 'MusicGroup', name: artist } } : {}) };
      }),
    });
  return { path: stationPath(g.id, s.id), title, description, h1: s.name, guide, jsonLd: ld };
}

/** The page for a route (home for {} or anything unknown). */
export function pageFor(r: Route): Page {
  const g = r.game && games.find((x) => x.id === r.game);
  if (!g) return home();
  const s = r.station ? g.stations.find((x) => x.id === r.station) : undefined;
  return s ? stationPage(g, s) : gamePage(g);
}

/** Every URL of the site. */
export function allPages(): Page[] {
  return [home(), ...games.flatMap((g) => [gamePage(g), ...g.stations.map((s) => stationPage(g, s))])];
}

/** The guide's inner HTML: breadcrumb trail, h1, then the page's text. */
export function guideHtml(p: Page, r: Route): string {
  const trail: string[] = [];
  if (r.game) {
    // Breadcrumb links show that page's list in the panel (main.ts); without JavaScript they are plain links.
    trail.push(`<a href="/" data-view="">${SITE_NAME}</a>`);
    if (r.station) trail.push(`<a href="${gamePath(r.game)}" data-view="${r.game}">${esc(label(r.game))}</a>`);
  }
  return `${trail.length ? `<nav class="guide-trail" aria-label="Breadcrumb">${trail.join(' › ')}</nav>` : ''}<h1 id="guide-title">${esc(p.h1)}</h1>${p.guide}`;
}

export { gameOf };
