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
  lcs: 'Liberty City',
  vcs: 'Vice City',
  iv: 'Liberty City',
  ctw: 'Liberty City',
  v: 'Los Santos and Blaine County',
  vi: 'Leonida and Vice City',
};

/** What a game's stations play here, where it is not simply the full station recording. */
const NOTE: Partial<Record<GameId, string>> = {
  iv: 'Includes the stations and songs added in Episodes from Liberty City.',
  v: 'Includes the stations added in GTA Online updates.',
  vi: 'Includes the two talk stations, WKTT and The Wipe, The Vault Radio, which is unlocked in The Vault nightclub, the unlockable mixtape The Sniper of La Perle, and the On Demand podcasts.',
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
  'iv/vladivostok-fm': 'It plays both the original 2008 playlist and the songs added in the 2018 update.',
};
/**
 * Search snippet limits, counted on the text people see (before HTML escaping). guide.test.ts
 * checks every page against them, and that no two pages share a title or description.
 */
export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 140;
export const DESCRIPTION_MAX = 160;
/** Ends every title, so the brand is the same short suffix everywhere. */
const BRAND = ' | gtamusic';
/** The first option that fits the description length range; the first one if none does (the tests catch it). */
const fit = (options: string[]): string => options.find((o) => o.length >= DESCRIPTION_MIN && o.length <= DESCRIPTION_MAX) ?? options[0];
/** The first title option that fits with the brand suffix; the last if none does (the tests catch it). */
const titled = (options: string[]): string => {
  const all = options.map((o) => o + BRAND);
  return all.find((t) => t.length <= TITLE_MAX) ?? all[all.length - 1];
};

/** Hand-written title and description for each game, search phrase first; {n} in a title is the station count. */
const GAME_COPY: Record<GameId, { title: string; description: (n: number) => string }> = {
  gta1: {
    title: 'GTA 1 Radio Stations: The 1997 Original, Live',
    description: (n) => `Listen to all ${n} radio stations from the original 1997 GTA, free in your browser: N-CT FM, Head Radio, Radio '76 FM and more, live like in the game.`,
  },
  london: {
    title: 'GTA London Radio Stations: 1969 & 1961, Live',
    description: (n) => `Listen to all ${n} GTA London 1969 and 1961 radio stations free in your browser: Bush Sounds, Radio Penelope, Westminster Wireless and more, live like in-game.`,
  },
  gta2: {
    title: 'GTA 2 Radio Stations: Listen to All {n} Live',
    description: (n) => `Listen to all ${n} GTA 2 radio stations free in your browser: Head Radio, KREZ, Funami FM, Lo-Fi FM and more, with their DJs and ads, live like in the game.`,
  },
  gta3: {
    title: 'GTA 3 Radio Stations (GTA III): Listen Live, Free',
    description: (n) => `Listen to all ${n} GTA 3 (GTA III) radio stations free in your browser: Head Radio, Game Radio, Flashback 95.6, Chatterbox FM and more, live like in the game.`,
  },
  vc: {
    title: 'GTA Vice City Radio Stations: Listen Live, Free',
    description: (n) => `Listen to all ${n} GTA Vice City radio stations free in your browser: Flash FM, V-Rock, Wildstyle, Fever 105, VCPR and more, with DJs and ads, live like in-game.`,
  },
  sa: {
    title: 'GTA San Andreas Radio Stations: All {n}, Live',
    description: (n) => `Listen to all ${n} GTA San Andreas radio stations free in your browser: Radio Los Santos, Bounce FM, K-DST, K-Rose, WCTR and more, live like in the game.`,
  },
  lcs: {
    title: 'GTA Liberty City Stories Radio Stations: Live',
    description: (n) => `Listen to all ${n} GTA Liberty City Stories radio stations free in your browser: Head Radio, Rise FM, The Liberty Jam, LCFR and more, live like in the game.`,
  },
  vcs: {
    title: 'GTA Vice City Stories Radio Stations: Listen Live',
    description: (n) => `Listen to all ${n} GTA Vice City Stories radio stations free in your browser: Flash FM, Paradise FM, VCFL, Fresh 105 FM and more, live like in the game.`,
  },
  iv: {
    title: 'GTA 4 Radio Stations (GTA IV + EFLC): Listen Live',
    description: (n) => `Listen to all ${n} GTA 4 radio stations, Episodes from Liberty City included: Vladivostok FM, The Vibe 98.8, Liberty Rock Radio and more, live like in the game.`,
  },
  ctw: {
    title: 'GTA Chinatown Wars Radio Stations: All {n}, Live',
    description: (n) => `Listen to all ${n} GTA Chinatown Wars radio stations free in your browser: Sinowav FM, Deadmau5, DFA, Truth & Soul and more, live like in the game.`,
  },
  v: {
    title: 'GTA 5 Radio Stations: Listen to GTA V Radio Live',
    description: (n) => `Listen to all ${n} GTA 5 radio stations, GTA Online's included, free in your browser: Non-Stop-Pop FM, Los Santos Rock Radio, The Lab and more, live like in-game.`,
  },
  vi: {
    title: 'GTA 6 Radio Stations (GTA VI): Listen Live, Free',
    description: (n) => `Listen to all ${n} GTA 6 radio stations and podcasts free in your browser: Flash FM, Honey FM, Back Country Radio, WKTT and more, with DJs, live like in-game.`,
  },
};

/**
 * Hand-written copy for the station pages with the most search traffic, keyed by game and
 * station. Artists and hosts named here are in the page's tracklist or HOSTS.
 */
const STATION_COPY: Record<string, { title: string; description: string }> = {
  'vi/honey-fm': {
    title: 'Honey FM (GTA 6): R&B Tracklist + Listen Live',
    description: 'Listen to Honey FM, the GTA 6 R&B station hosted by Chilli and T-Boz, live like in the game. All 52 songs listed, including TLC, Usher and Mariah Carey. Free.',
  },
  'vi/flash-fm': {
    title: 'Flash FM (GTA 6): Listen Live + 80-Song Tracklist',
    description: 'Listen to Flash FM, the GTA 6 pop station hosted by Robyn and Alex Consani, live like in the game. 80 songs, including Charli XCX, Chappell Roan and Dua Lipa.',
  },
  'vi/back-country-radio': {
    title: 'GTA 6 Country Radio: Back Country Radio, Live',
    description: 'Back Country Radio is the GTA 6 country station, hosted by Morgan Wallen and Lana Del Rey. Listen live like in the game: Waylon Jennings, Loretta Lynn and more.',
  },
  'vi/wktt': {
    title: 'WKTT (GTA 6): Talk Radio with Richard Bastion',
    description: 'Listen to WKTT, the GTA 6 talk station: The Richard Bastion Show with Jason Sudeikis and Hit the Bricks, plus the ads, live like in the game. Free, no sign-up.',
  },
  'vi/the-wipe': {
    title: 'The Wipe (GTA 6): Talk Radio with Dr. Nita, Live',
    description: 'Listen to The Wipe, the GTA 6 talk station: Ask Dr. Nita with Anitta, El Otro Lado with John Leguizamo and She Got Assets, live like in the game. Free.',
  },
  'vi/the-sniper-of-la-perle': {
    title: 'The Sniper of La Perle: GTA 6 Mixtape, Live',
    description: 'Listen to The Sniper of La Perle, the unlockable GTA 6 mixtape with Kodak Black, presented by Michaël Brun. 22 songs, including Wyclef Jean, Carimi and Djakout.',
  },
  'sa/bounce-fm': {
    title: 'Bounce FM (GTA San Andreas): Tracklist + Live',
    description: 'Listen to Bounce FM, the funk station from GTA San Andreas, live like in the game. All 17 songs listed, including Zapp, Cameo, The Gap Band and Rick James.',
  },
  'gta3/game-fm': {
    title: 'Game Radio (GTA 3): Hip-Hop Tracklist + Live',
    description: 'Listen to Game Radio, the hip-hop station from GTA 3 (2001), live like in the game. Its 7 songs include Royce Da 5\'9", Black Rob and Agallah & Sean Price.',
  },
  'gta2/funami-fm': {
    title: 'Funami FM (GTA 2): Listen Live + Tracklist',
    description: 'Listen to Funami FM from GTA 2 (1999) free in your browser, live like in the game. All 4 songs listed: Toys Are Real, IDO, 4 How Much 4 and Tsunami. No sign-up.',
  },
  'ctw/truth-and-soul': {
    title: 'Truth & Soul (GTA Chinatown Wars): Listen Live',
    description: 'Listen to Truth & Soul from GTA Chinatown Wars, live like in the game: free, no sign-up. 10 songs, including El Michels Affair and Lee Fields & The Expression.',
  },
};

/** "Burna Boy as Burna and Jay Donaldson as Palmsy" -> "Burna Boy and Jay Donaldson". */
const realNames = (hosts: string): string => hosts.replace(/ as [^,]*?(?= and |, |$)/g, '');
/**
 * Song artists in tracklist order without featured artists, each once: an artist that contains
 * one already listed (or is contained by it) counts as the same, and censored names are left out.
 */
const artistsOf = (songs: string[]): string[] => {
  const out: string[] = [];
  for (const x of songs) {
    const a = x.includes(' \u2014 ') ? x.slice(0, x.indexOf(' \u2014 ')).split(/ (?:feat\.|ft\.|featuring|with) /i)[0] : '';
    if (a && !a.includes('*') && !out.some((o) => o.includes(a) || a.includes(o))) out.push(a);
  }
  return out;
};
const and = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const gameOf = (id: GameId): Game => games.find((g) => g.id === id)!;
const label = (g: GameId): string => GAME_SEO[g].label;
const allOf = (_g: Game): boolean => true;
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
  const title = titled(['GTA Radio Stations: Listen Live, GTA 1 to GTA 6']);
  const description = `Listen to ${n} GTA radio stations free in your browser, from GTA 1 to GTA 6. Tune in mid-song like in the game, with the real DJs and ads. No sign-up.`;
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
  const title = titled([GAME_COPY[g.id].title.replace('{n}', String(n))]);
  const description = GAME_COPY[g.id].description(n);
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

/** "Artist — Song" as [artist, song]; no artist when the entry is a bare title. */
const split = (x: string): [string, string] => {
  const i = x.indexOf(' \u2014 ');
  return i < 0 ? ['', x] : [x.slice(0, i), x.slice(i + 3)];
};

/** A station's description from its own data: game, year, kind, hosts and tracklist. */
function stationDescription(g: Game, s: Station, info: SongInfo, hosts: string | undefined): string {
  const L = label(g.id);
  if (info.podcast) {
    const cast = hosts ? ` Cast: ${realNames(hosts).replace(/\.$/, '')}.` : '';
    return fit([
      `Listen to ${s.name}, an On Demand podcast from ${L}, free in your browser.${cast} Episodes play back to back, live like in the game.`,
      `Listen to ${s.name}, an On Demand podcast from ${L}.${cast} Episodes play back to back, live like in the game.`,
      `Listen to ${s.name}, an On Demand podcast from ${L}, free in your browser.${cast} Live like in the game.`,
      `Listen to ${s.name}, an On Demand podcast from ${L}, free in your browser: every episode back to back, live like in the game. No sign-up.`,
    ]);
  }
  if (info.talk)
    return fit([
      `Listen to ${s.name}, a talk radio station from ${L} (${g.year}), free in your browser. Its shows and ads play live, like in the game: you tune in mid-show.`,
      `Listen to ${s.name}, a talk radio station from ${L} (${g.year}), free in your browser, with its shows and ads, live like in the game. No sign-up.`,
      `Listen to ${s.name}, a ${L} (${g.year}) talk station, free in your browser, with its shows and ads, live like in the game.`,
      `Listen to ${s.name}, a ${L} talk station, free in your browser: its shows and ads, live like in the game.`,
    ]);
  const songs = info.songs;
  const artists = artistsOf(songs);
  const host = hosts ? ` Hosted by ${realNames(hosts)}.` : '';
  const tracklist = (k: number): string => {
    if (!songs.length) return '';
    if (songs.length === 1) return k > 1 ? ` Song: ${songs[0].replace(' \u2014 ', ' – ')}.` : ` Song: ${split(songs[0])[1]}.`;
    if (k === 0) return ` Full tracklist of ${songs.length} songs.`;
    if (artists.length <= k) return ` ${songs.length} songs by ${and(artists)}.`;
    return ` ${songs.length} songs by ${artists.slice(0, k).join(', ')} and more.`;
  };
  const leads = [
    `Listen to ${s.name} from ${L}, live like in the game.`,
    `Listen to ${s.name} from ${L} free in your browser, live like in the game.`,
    `Listen to ${s.name} from ${L} free in your browser, live like in the game: you tune in mid-song.`,
    `Listen to ${s.name}, a ${L} (${g.year}) radio station, free in your browser, live like in the game: you tune in mid-song.`,
  ];
  const options: string[] = [];
  for (const k of [3, 2, 1, 0])
    for (const lead of leads) for (const tail of ['', ' No sign-up.', ' Free, no sign-up.']) options.push(`${lead}${host}${tracklist(k)}${tail}`);
  return fit(options);
}

function stationPage(g: Game, s: Station): Page {
  const L = label(g.id);
  const info = songsOf(g.id, s.id);
  const songs = info.songs;
  const hosts = hostsOf(g.id, s.id);
  const copy = STATION_COPY[`${g.id}/${s.id}`];
  const talkWord = /radio/i.test(s.name) ? 'Talk Station' : 'Talk Radio';
  const title = copy
    ? titled([copy.title])
    : titled(
        info.podcast
          ? [`${s.name} (${L} Podcast): Listen Online`, `${s.name} (${L} Podcast)`]
          : info.talk
            ? [`${s.name} (${L}): ${talkWord}, Listen Live`, `${s.name} (${L}) ${talkWord}`, `${s.name} (${L})`]
            : [`${s.name} (${L}): Listen Live + Tracklist`, `${s.name} (${L}): Listen Live`, `${s.name} (${L}) Live`, `${s.name} (${L})`],
      );
  const description = copy ? copy.description : stationDescription(g, s, info, hosts);
  const source =
    info.source === 'wiki'
      ? 'Official tracklist, as listed on GTA Wiki. Songs cut from the game are not included.'
      : info.source === 'confirmed'
        ? 'The songs confirmed for this station so far; the full list may be longer.'
        : 'Songs heard on the station recording.';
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
