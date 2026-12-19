import type { CueClip, CueType } from './queue';

export interface PresentedClip {
  title: string;
  badge: 'DJ' | 'AD' | 'ID' | 'PROMO' | 'SKIT' | null;
  tooltip: string;
  host?: string;
  subtitle?: string;
}

export interface StationHostInfo {
  station: string;
  primary: string;
  hosts: readonly string[];
  /** Co-hosts, guests, or ASR aliases matched in clip text -> canonical host name. */
  aliases?: readonly [RegExp, string][];
  tagline?: string;
}

const HOST_PATTERNS = {
  toni: /\btoni\b|\btony\b/i,
  teri: /\bteri\b|\bterry\b/i,
  lazlow: /\blazlow\b/i,
  fernando: /\bfernando\b|\bferrando\b|\bferendo\b|\bfellando\b/i,
  andee: /\bande[ey]\b/i,
  adam: /\badam\b/i,
  gilles: /\bgill?es\b|\bpeterson\b/i,
  codebreaker: /\bcodebreaker\b/i,
  michaelHunt: /\bmichael hunt\b|\bmike\b/i,
  andre: /\bandre\b/i,
} as const;

/**
 * Verified station host metadata keyed by `${gameId}/${stationId}`.
 * Sources: `src/seo/guide.ts` (`HOSTS` and `STATION_META`) and `data/labels/<game>/*.json`.
 */
export const STATION_HOSTS: Record<string, StationHostInfo> = {
  // ---- GTA 1 (1997) ----
  'gta1/n-ct-fm': { station: 'N-CT FM', primary: '', hosts: [], tagline: 'Hip-Hop & Funk' },
  'gta1/radio-76-fm': { station: "Radio '76 FM", primary: '', hosts: [], tagline: 'Funk & Grooves' },
  'gta1/head-radio': {
    station: 'Head Radio',
    primary: '',
    hosts: [],
    aliases: [[/\beddie sim/i, 'Eddie Simmons']],
    tagline: 'The Network Show',
  },
  'gta1/the-fix-fm': { station: 'The Fix FM', primary: '', hosts: [], tagline: 'Techno & Electronic' },
  'gta1/its-unleashed-fm': { station: "It's Unleashed FM", primary: '', hosts: [], tagline: 'Rock & Punk' },
  'gta1/brooklyn-underground-fm': { station: 'Brooklyn Underground FM', primary: '', hosts: [], tagline: 'Underground Electronic' },

  // ---- GTA London (1999) ----
  'london/bush-sounds': { station: 'Bush Sounds', primary: '', hosts: [], tagline: '1960s Reggae' },
  'london/heavy-heavy-monster-sound': { station: 'Heavy Heavy Monster Sound', primary: '', hosts: [], tagline: "London's Finest Reggae & Ska" },
  'london/kaleidoscope': { station: 'Kaleidoscope', primary: '', hosts: [], tagline: 'Psychedelic Library' },
  'london/sound-of-soho': { station: 'Sound of Soho', primary: '', hosts: [], tagline: 'Jazz & Lounge' },
  'london/radio-penelope': { station: 'Radio Penelope', primary: '', hosts: [], tagline: 'Easy Listening' },
  'london/radio-andorra': { station: 'Radio Andorra', primary: '', hosts: [], tagline: 'Top Pop' },
  'london/westminster-wireless': { station: 'Westminster Wireless', primary: '', hosts: [], tagline: '1164 Medium Wave' },
  'london/radio-7': { station: 'Radio 7', primary: '', hosts: [], tagline: 'Soundtrack & Funk' },

  // ---- GTA 2 (1999) ----
  'gta2/head-radio': {
    station: 'Head Radio',
    primary: '',
    hosts: [],
    aliases: [
      [/\bfanny joe\b|\bphanny joe\b/i, 'Phanny Joe Styles'],
      [/\bjohnny riccar/i, 'Johnny Riccaro'],
      [/\bjill task(?:er|a)\b/i, 'Jill Tasker'],
    ],
    tagline: 'Anywhere City Pop & Rock',
  },
  'gta2/rockstar-radio': {
    station: 'Rockstar Radio',
    primary: '',
    hosts: [],
    aliases: [[/\bjill task(?:er|a)\b/i, 'Jill Tasker']],
    tagline: 'Pop & Dance',
  },
  'gta2/krez': {
    station: 'KREZ',
    primary: '',
    hosts: [],
    aliases: [[/\bjill task(?:er|a)\b/i, 'Jill Tasker']],
    tagline: 'Hip-Hop & Electronic',
  },
  'gta2/lo-fi-fm': {
    station: 'Lo-Fi FM',
    primary: '',
    hosts: [],
    aliases: [[/\bjill task(?:er|a)\b/i, 'Jill Tasker']],
    tagline: 'Rock & Swing',
  },
  'gta2/futuro-fm': { station: 'Futuro FM', primary: '', hosts: [], tagline: 'Electronic' },
  'gta2/funami-fm': { station: 'Funami FM', primary: '', hosts: [], tagline: 'Techno & Drum and Bass' },
  'gta2/lithium-fm': { station: 'Lithium FM', primary: '', hosts: [], tagline: 'Dance & Synth' },
  'gta2/king-130-7': { station: 'King 130.7', primary: '', hosts: [], tagline: 'Dance & Rock' },
  'gta2/osmosis-fm': { station: 'Osmosis FM', primary: '', hosts: [], tagline: 'Reaching the Parts You Did Not Know You Had' },
  'gta2/heavenly-radio': { station: 'Heavenly Radio', primary: '', hosts: [], tagline: '24/7 Gospel & Dance' },
  'gta2/kgbh': {
    station: 'KGBH',
    primary: '',
    hosts: [],
    aliases: [[/\bjill task(?:er|a)\b|\btasker\b/i, 'Jill Tasker']],
    tagline: 'Rock & Medium Wave',
  },

  // ---- GTA III (2001) ----
  'gta3/head-radio': {
    station: 'Head Radio',
    primary: 'Michael Hunt',
    hosts: ['Michael Hunt'],
    aliases: [[HOST_PATTERNS.michaelHunt, 'Michael Hunt']],
    tagline: 'Love Media Pop & Rock',
  },
  'gta3/double-clef-fm': {
    station: 'Double Clef FM',
    primary: 'Morgan Merryweather',
    hosts: ['Morgan Merryweather'],
    aliases: [[/\bmorgan\b|\bmerryweather\b|\bnarroweather\b|\bmaestro\b/i, 'Morgan Merryweather']],
    tagline: 'Classical Masterpieces',
  },
  'gta3/k-jah': {
    station: 'K-Jah',
    primary: 'Horace Walsh',
    hosts: ['Horace Walsh'],
    aliases: [[/\bhorace\b|\bwalsh\b|\bpacifier\b|\bpeace ?maker\b|\bparis wash\b/i, 'Horace Walsh']],
    tagline: '103.1 FM Dub & Reggae',
  },
  'gta3/rise-fm': {
    station: 'Rise FM',
    primary: 'Andre the Accelerator',
    hosts: ['Andre the Accelerator'],
    aliases: [[HOST_PATTERNS.andre, 'Andre the Accelerator']],
    tagline: 'Trance & Dance',
  },
  'gta3/lips-106': {
    station: 'Lips 106',
    primary: 'Andee',
    hosts: ['Andee'],
    aliases: [[HOST_PATTERNS.andee, 'Andee']],
    tagline: '106.1 FM Pop Hits',
  },
  'gta3/game-fm': {
    station: 'Game Radio',
    primary: 'Stretch Armstrong & Lord Sear',
    hosts: ['Stretch Armstrong', 'Lord Sear'],
    aliases: [
      [/\bstretch\b/i, 'Stretch Armstrong'],
      [/\blord sear\b|\bsear\b/i, 'Lord Sear'],
    ],
    tagline: 'Liberty City Hip-Hop',
  },
  'gta3/msx-fm': {
    station: 'MSX FM',
    primary: 'MC Codebreaker',
    hosts: ['MC Codebreaker'],
    aliases: [[HOST_PATTERNS.codebreaker, 'MC Codebreaker']],
    tagline: '101.1 FM Drum & Bass',
  },
  'gta3/flashback-95-6': {
    station: 'Flashback 95.6',
    primary: 'Toni',
    hosts: ['Toni'],
    aliases: [[HOST_PATTERNS.toni, 'Toni']],
    tagline: '80s Pop Classics',
  },

  // ---- GTA Vice City (2002) ----
  'vc/wildstyle': {
    station: 'Wildstyle',
    primary: 'Mr. Magic',
    hosts: ['Mr. Magic'],
    aliases: [[/\bmr\.?\s*magic\b/i, 'Mr. Magic']],
    tagline: 'Old-School Hip-Hop & Electro',
  },
  'vc/flash-fm': {
    station: 'Flash FM',
    primary: 'Toni',
    hosts: ['Toni'],
    aliases: [[HOST_PATTERNS.toni, 'Toni']],
    tagline: 'Music for the Me Generation',
  },
  'vc/fever-105': {
    station: 'Fever 105',
    primary: 'Oliver Biscuit',
    hosts: ['Oliver Biscuit'],
    aliases: [[/\boliver\b|\bbiscuit\b|\bbiz kid\b|\blady ?killer\b/i, 'Oliver Biscuit']],
    tagline: "Vice City's Soul & Disco",
  },
  'vc/v-rock': {
    station: 'V-Rock',
    primary: 'Lazlow',
    hosts: ['Lazlow'],
    aliases: [[HOST_PATTERNS.lazlow, 'Lazlow']],
    tagline: 'Home of the Vulture',
  },
  'vc/radio-espantoso': {
    station: 'Radio Espantoso',
    primary: 'Pepe',
    hosts: ['Pepe'],
    aliases: [[/\bpepe\b/i, 'Pepe']],
    tagline: 'Latin Jazz & Salsa',
  },
  'vc/emotion-98-3': {
    station: 'Emotion 98.3',
    primary: 'Fernando Martinez',
    hosts: ['Fernando Martinez'],
    aliases: [[HOST_PATTERNS.fernando, 'Fernando Martinez']],
    tagline: 'Power Ballads & Romance',
  },
  'vc/wave-103': {
    station: 'Wave 103',
    primary: 'Adam First',
    hosts: ['Adam First'],
    aliases: [[HOST_PATTERNS.adam, 'Adam First']],
    tagline: 'Synth-Pop & New Wave',
  },

  // ---- GTA San Andreas (2004) ----
  'sa/playback-fm': {
    station: 'Playback FM',
    primary: 'Forth Right MC',
    hosts: ['Forth Right MC'],
    aliases: [[/\bfou?rth right\b/i, 'Forth Right MC']],
    tagline: 'Classic East Coast Hip-Hop',
  },
  'sa/k-rose': {
    station: 'K-Rose',
    primary: 'Mary-Beth Maybell',
    hosts: ['Mary-Beth Maybell'],
    aliases: [[/\bmary-?beth\b|\bmaybell\b/i, 'Mary-Beth Maybell']],
    tagline: 'Country Classics',
  },
  'sa/k-dst': {
    station: 'K-DST',
    primary: 'Tommy "The Nightmare" Smith',
    hosts: ['Tommy "The Nightmare" Smith'],
    aliases: [[/\btommy\b|\bnightmare\b/i, 'Tommy "The Nightmare" Smith']],
    tagline: 'The Dust — Classic Rock',
  },
  'sa/bounce-fm': {
    station: 'Bounce FM',
    primary: 'The Funktipus',
    hosts: ['The Funktipus'],
    aliases: [[/\bfunktipus\b/i, 'The Funktipus']],
    tagline: 'The Party Never Stops',
  },
  'sa/sf-ur': {
    station: 'SF-UR',
    primary: 'Hans Oberlander',
    hosts: ['Hans Oberlander'],
    aliases: [[/\bhans\b|\boberlander\b/i, 'Hans Oberlander']],
    tagline: 'San Fierro Underground House',
  },
  'sa/radio-los-santos': {
    station: 'Radio Los Santos',
    primary: 'Julio G',
    hosts: ['Julio G'],
    aliases: [
      [/\bjulio\b/i, 'Julio G'],
      [/\bmad+ dog+\b/i, 'Madd Dogg'],
    ],
    tagline: 'West Coast Hip-Hop',
  },
  'sa/radio-x': {
    station: 'Radio X',
    primary: 'Sage',
    hosts: ['Sage'],
    aliases: [[/\bsage\b/i, 'Sage']],
    tagline: 'Alternative Rock',
  },
  'sa/csr-103-9': {
    station: 'CSR 103.9',
    primary: 'Phillip Michaels',
    hosts: ['Phillip Michaels'],
    aliases: [[/\bphillip\b|\bmichaels\b/i, 'Phillip Michaels']],
    tagline: 'Contemporary Soul Radio',
  },
  'sa/k-jah-west': {
    station: 'K-Jah West',
    primary: 'Marshall Peters & Johnny Lawton',
    hosts: ['Marshall Peters', 'Johnny Lawton'],
    aliases: [
      [/\bmarshall\b/i, 'Marshall Peters'],
      [/\bjohnny\b|\blawton\b/i, 'Johnny Lawton'],
    ],
    tagline: 'Dub & Reggae',
  },
  'sa/master-sounds-98-3': {
    station: 'Master Sounds 98.3',
    primary: 'Johnny "The Love Giant" Parkinson',
    hosts: ['Johnny "The Love Giant" Parkinson'],
    aliases: [[/\bjohnny\b|\blove giant\b|\bparkinson\b/i, 'Johnny "The Love Giant" Parkinson']],
    tagline: 'Home of Rare Grooves',
  },

  // ---- GTA Liberty City Stories (2005) ----
  'lcs/head-radio': {
    station: 'Head Radio',
    primary: 'Michael Hunt',
    hosts: ['Michael Hunt'],
    aliases: [[HOST_PATTERNS.michaelHunt, 'Michael Hunt']],
    tagline: 'Rock & Pop',
  },
  'lcs/double-clef-fm': {
    station: 'Double Clef FM',
    primary: 'Sergio Boccino',
    hosts: ['Sergio Boccino'],
    aliases: [[/\bsergio\b|\bboccino\b|\bbotino\b/i, 'Sergio Boccino']],
    tagline: 'Classical & Opera',
  },
  'lcs/k-jah': {
    station: 'K-Jah',
    primary: 'Natalie Walsh Davis',
    hosts: ['Natalie Walsh Davis'],
    aliases: [[/\bnatalie\b|\bwalsh\b/i, 'Natalie Walsh Davis']],
    tagline: '103.1 FM Reggae & Dub',
  },
  'lcs/rise-fm': {
    station: 'Rise FM',
    primary: 'Boy Sanchez',
    hosts: ['Boy Sanchez', 'Andre the Accelerator'],
    aliases: [
      [/\bboy sanchez\b|\bsanchez\b/i, 'Boy Sanchez'],
      [HOST_PATTERNS.andre, 'Andre the Accelerator'],
    ],
    tagline: 'House & Dance',
  },
  'lcs/lips-106': {
    station: 'Lips 106',
    primary: 'Cliff Lane & Andee',
    hosts: ['Cliff Lane', 'Andee'],
    aliases: [
      [/\bcliff\b/i, 'Cliff Lane'],
      [HOST_PATTERNS.andee, 'Andee'],
    ],
    tagline: '106.1 FM Top 40 Pop',
  },
  'lcs/radio-del-mundo': {
    station: 'Radio Del Mundo',
    primary: 'Panjit Gavaskar',
    hosts: ['Panjit Gavaskar'],
    aliases: [[/\bpanjit\b|\bgavaskar\b/i, 'Panjit Gavaskar']],
    tagline: 'World Music',
  },
  'lcs/msx-98': {
    station: 'MSX 98',
    primary: 'MC Codebreaker',
    hosts: ['MC Codebreaker'],
    aliases: [[HOST_PATTERNS.codebreaker, 'MC Codebreaker']],
    tagline: '98.1 FM Drum & Bass',
  },
  'lcs/flashback-fm': {
    station: 'Flashback FM',
    primary: 'Reni Wassulmaier',
    hosts: ['Reni Wassulmaier'],
    aliases: [[/\bren[ie]\b|\bwassulmaier\b|\bvasud/i, 'Reni Wassulmaier']],
    tagline: '95.6 FM Italo Disco',
  },
  'lcs/the-liberty-jam': {
    station: 'The Liberty Jam',
    primary: 'DJ Clue',
    hosts: ['DJ Clue'],
    aliases: [[/\bdj clue\b|\bclue\b/i, 'DJ Clue']],
    tagline: '101.3 FM Hip-Hop',
  },

  // ---- GTA Vice City Stories (2006) ----
  'vcs/flash-fm': {
    station: 'Flash FM',
    primary: 'Toni & Teri',
    hosts: ['Toni', 'Teri'],
    aliases: [
      [HOST_PATTERNS.toni, 'Toni'],
      [HOST_PATTERNS.teri, 'Teri'],
    ],
    tagline: '80s Pop & Rock',
  },
  'vcs/v-rock': {
    station: 'V-Rock',
    primary: 'Couzin Ed & Lazlow',
    hosts: ['Couzin Ed', 'Lazlow'],
    aliases: [
      [/\bcouzin ed\b|\bcuz an ed\b|\bcoz\w* ed\b/i, 'Couzin Ed'],
      [HOST_PATTERNS.lazlow, 'Lazlow'],
    ],
    tagline: 'Home of the Vulture',
  },
  'vcs/paradise-fm': {
    station: 'Paradise FM',
    primary: '',
    hosts: [],
    tagline: 'The Sun Never Sets on Paradise',
  },
  'vcs/vcfl': {
    station: 'VCFL',
    primary: 'Tina Jane',
    hosts: ['Tina Jane'],
    aliases: [[/\btina\b|\bjane\b/i, 'Tina Jane']],
    tagline: 'Vice City for Lovers',
  },
  'vcs/radio-espantoso': {
    station: 'Radio Espantoso',
    primary: 'Hector Hernandez',
    hosts: ['Hector Hernandez'],
    aliases: [[/\bhector\b|\bhernandez\b/i, 'Hector Hernandez']],
    tagline: 'Latin Jazz & Mambo',
  },
  'vcs/emotion-98-3': {
    station: 'Emotion 98.3',
    primary: 'Lionel Makepeace',
    hosts: ['Lionel Makepeace'],
    aliases: [
      [/\blionel\b|\bmakepeace\b|\bmakepiece\b/i, 'Lionel Makepeace'],
      [HOST_PATTERNS.fernando, 'Fernando Martinez'],
    ],
    tagline: 'Soft Rock & Ballads',
  },
  'vcs/wave-103': {
    station: 'Wave 103',
    primary: 'Adam First & Trish Camden',
    hosts: ['Adam First', 'Trish Camden'],
    aliases: [
      [HOST_PATTERNS.adam, 'Adam First'],
      [/\btrish\b|\bcamden\b/i, 'Trish Camden'],
    ],
    tagline: '103.1 FM New Wave',
  },
  'vcs/fresh-105-fm': {
    station: 'Fresh 105 FM',
    primary: 'Luke Campbell',
    hosts: ['Luke Campbell'],
    aliases: [[/\bluke\b|\bcampbell\b/i, 'Luke Campbell']],
    tagline: '105.1 FM Hip-Hop & Electro',
  },

  // ---- GTA IV & EFLC (2008) ----
  'iv/the-vibe-98-8': {
    station: 'The Vibe 98.8',
    primary: 'Vaughn Harper',
    hosts: ['Vaughn Harper'],
    aliases: [[/\bvaughn\b|\bharper\b/i, 'Vaughn Harper']],
    tagline: '98.8 FM R&B & Soul',
  },
  'iv/liberty-rock-radio': {
    station: 'Liberty Rock Radio 97.8',
    primary: 'Iggy Pop',
    hosts: ['Iggy Pop'],
    aliases: [[/\biggy\b/i, 'Iggy Pop']],
    tagline: '97.8 FM Classic Rock',
  },
  'iv/radio-broker': {
    station: 'Radio Broker',
    primary: 'Juliette Lewis',
    hosts: ['Juliette Lewis'],
    aliases: [[/\bjuliette\b|\blewis\b/i, 'Juliette Lewis']],
    tagline: 'Alternative & Indie Rock',
  },
  'iv/the-journey': {
    station: 'The Journey',
    primary: 'The Journey',
    hosts: [],
    tagline: 'Ambient & Electronic',
  },
  'iv/massive-b': {
    station: 'Massive B Soundsystem 96.9',
    primary: 'Bobby Konders',
    hosts: ['Bobby Konders'],
    aliases: [[/\bbobby\b|\bkonders\b/i, 'Bobby Konders']],
    tagline: '96.9 FM Dancehall & Reggae',
  },
  'iv/k109-the-studio': {
    station: 'K109 The Studio',
    primary: 'Karl Lagerfeld',
    hosts: ['Karl Lagerfeld'],
    aliases: [[/\bkarl\b|\blagerfeld\b/i, 'Karl Lagerfeld']],
    tagline: 'Disco & Dance',
  },
  'iv/liberty-city-hardcore': {
    station: 'Liberty City Hardcore',
    primary: 'Jimmy Gestapo & Max Cavalera',
    hosts: ['Jimmy Gestapo', 'Max Cavalera'],
    aliases: [
      [/\bjimmy\b|\bgestapo\b/i, 'Jimmy Gestapo'],
      [/\bmax\b|\bcavalera\b/i, 'Max Cavalera'],
    ],
    tagline: 'Anti-Establishment Radio',
  },
  'iv/the-beat-102-7': {
    station: 'The Beat 102.7',
    primary: 'DJ Mister Cee',
    hosts: ['DJ Mister Cee', 'DJ Green Lantern', 'Funkmaster Flex', 'Statik Selektah'],
    aliases: [
      [/\bmister cee\b|\bmr\.?\s*[cz]\b|\bfinish(?:er)?\b/i, 'DJ Mister Cee'],
      [/\bgreen lantern\b|\bgreenland\b/i, 'DJ Green Lantern'],
      [/\bfunkmaster\b|\bfull master flex\b|\bflex\b/i, 'Funkmaster Flex'],
      [/\bstatik\b|\bstatic select\b|\bain't selected\b/i, 'Statik Selektah'],
    ],
    tagline: '102.7 FM Home of Hip-Hop',
  },
  'iv/jazz-nation-radio': {
    station: 'Jazz Nation Radio 108.5',
    primary: 'Roy Haynes',
    hosts: ['Roy Haynes'],
    aliases: [[/\broy\b|\bhaynes\b/i, 'Roy Haynes']],
    tagline: '108.5 FM Jazz',
  },
  'iv/electro-choc': {
    station: 'Electro-Choc',
    primary: 'François K & Crookers',
    hosts: ['François K', 'Crookers'],
    aliases: [
      [/\bfran[cç]ois\b/i, 'François K'],
      [/\bcrookers\b/i, 'Crookers'],
    ],
    tagline: '100.7 FM Electronic',
  },
  'iv/san-juan-sounds': {
    station: 'San Juan Sounds',
    primary: 'Daddy Yankee & Henry Santos',
    hosts: ['Daddy Yankee', 'Henry Santos'],
    aliases: [
      [/\bdaddy yankee\b/i, 'Daddy Yankee'],
      [/\bhenry\b/i, 'Henry Santos'],
    ],
    tagline: 'Reggaeton & Latin',
  },
  'iv/the-classics-104-1': {
    station: 'The Classics 104.1',
    primary: 'DJ Premier',
    hosts: ['DJ Premier'],
    aliases: [[/\bpremier\b|\bpremo\b/i, 'DJ Premier']],
    tagline: '104.1 FM Golden Age Hip-Hop',
  },
  'iv/if99': {
    station: 'IF99 International Funk',
    primary: 'Femi Kuti',
    hosts: ['Femi Kuti'],
    aliases: [[/\bfemi\b|\bkuti\b/i, 'Femi Kuti']],
    tagline: 'Afrobeat & Funk',
  },
  'iv/tuff-gong-radio': {
    station: 'Tuff Gong Radio',
    primary: 'Carl Bradshaw',
    hosts: ['Carl Bradshaw'],
    aliases: [[/\bcarl\b|\bbradshaw\b/i, 'Carl Bradshaw']],
    tagline: 'Roots Reggae & Dub',
  },
  'iv/fusion-fm': {
    station: 'Fusion FM',
    primary: 'Roy Ayers',
    hosts: ['Roy Ayers'],
    aliases: [[/\broy\b|\bayers\b/i, 'Roy Ayers']],
    tagline: 'Jazz-Funk & Soul',
  },
  'iv/vladivostok-fm': {
    station: 'Vladivostok FM',
    primary: 'Ruslana & DJ Paul',
    hosts: ['Ruslana', 'DJ Paul'],
    aliases: [
      [/\bruslana\b/i, 'Ruslana'],
      [/\bdj paul\b|\bpaul\b/i, 'DJ Paul'],
    ],
    tagline: 'Eastern European Pop & Dance',
  },
  'iv/vice-city-fm': {
    station: 'Vice City FM',
    primary: 'Fernando Martinez',
    hosts: ['Fernando Martinez'],
    aliases: [[HOST_PATTERNS.fernando, 'Fernando Martinez']],
    tagline: '80s Classics',
  },
  'iv/ramjam-fm': {
    station: 'RamJam FM',
    primary: 'David Rodigan',
    hosts: ['David Rodigan'],
    aliases: [[/\bdavid\b|\brodigan\b/i, 'David Rodigan']],
    tagline: 'Reggae & Dancehall',
  },
  'iv/self-actualization-fm': {
    station: 'Self-Actualization FM',
    primary: 'Audrey',
    hosts: ['Audrey'],
    aliases: [[/\baudrey\b/i, 'Audrey']],
    tagline: 'Ambient & New Age',
  },

  // ---- GTA Chinatown Wars (2009) ----
  'ctw/sinowav-fm': { station: 'Sinowav FM', primary: '', hosts: [], tagline: 'Chinese Instrumental' },
  'ctw/dfa': { station: 'DFA', primary: '', hosts: [], tagline: 'DFA Records' },
  'ctw/turntables-on-the-hudson': { station: 'Turntables on the Hudson', primary: '', hosts: [], tagline: 'World & Electronic' },
  'ctw/tortoise': { station: 'Tortoise', primary: '', hosts: [], tagline: 'Post-Rock Instrumental' },
  'ctw/anvil': { station: 'Anvil', primary: '', hosts: [], tagline: 'Heavy Metal' },
  'ctw/truth-and-soul': { station: 'Truth & Soul', primary: '', hosts: [], tagline: 'Soul & Funk' },
  'ctw/dj-khalil': { station: 'DJ Khalil', primary: '', hosts: [], tagline: 'Instrumental Hip-Hop' },
  'ctw/prairie-cartel': { station: 'Prairie Cartel', primary: '', hosts: [], tagline: 'Electronic Rock' },
  'ctw/deadmau5': { station: 'Deadmau5', primary: '', hosts: [], tagline: 'Electronic Mix' },
  'ctw/ticklah': { station: 'Ticklah', primary: '', hosts: [], tagline: 'Dub & Reggae' },
  'ctw/alchemist': { station: 'Alchemist', primary: '', hosts: [], tagline: 'Instrumental Beats' },

  // ---- GTA V & GTA Online (2013) ----
  'v/los-santos-rock-radio': {
    station: 'Los Santos Rock Radio',
    primary: 'Kenny Loggins',
    hosts: ['Kenny Loggins'],
    aliases: [[/\bkenny\b|\bloggins\b|\blogance\b/i, 'Kenny Loggins']],
    tagline: '102.3 FM Classic Rock',
  },
  'v/non-stop-pop-fm': {
    station: 'Non-Stop-Pop FM',
    primary: 'Cara Delevingne',
    hosts: ['Cara Delevingne'],
    aliases: [[/\bcara\b|\bdelevingne\b/i, 'Cara Delevingne']],
    tagline: '100.7 FM Pop Hits',
  },
  'v/radio-los-santos': {
    station: 'Radio Los Santos',
    primary: 'Big Boy',
    hosts: ['Big Boy'],
    aliases: [[/\bbig boy\b/i, 'Big Boy']],
    tagline: '106.1 FM Contemporary Hip-Hop',
  },
  'v/channel-x': {
    station: 'Channel X',
    primary: 'Keith Morris',
    hosts: ['Keith Morris'],
    aliases: [[/\bkeith\b|\bmorris\b/i, 'Keith Morris']],
    tagline: '99.1 FM Punk & Hardcore',
  },
  'v/rebel-radio': {
    station: 'Rebel Radio',
    primary: 'Jesco White',
    hosts: ['Jesco White'],
    aliases: [[/\bjesco\b|\bwhite\b/i, 'Jesco White']],
    tagline: '101.9 FM Outlaw Country',
  },
  'v/soulwax-fm': {
    station: 'Soulwax FM',
    primary: 'Soulwax',
    hosts: ['Soulwax'],
    aliases: [[/\bsoulwax\b/i, 'Soulwax']],
    tagline: 'Electro & House Mix',
  },
  'v/east-los-fm': {
    station: 'East Los FM',
    primary: 'Don Cheto & Camilo Lara',
    hosts: ['Don Cheto', 'Camilo Lara'],
    aliases: [
      [/\bdon cheto\b|\bcheto\b/i, 'Don Cheto'],
      [/\bcamilo\b|\blara\b/i, 'Camilo Lara'],
    ],
    tagline: '106.2 FM Mexican Electronic & Rock',
  },
  'v/west-coast-classics': {
    station: 'West Coast Classics',
    primary: 'DJ Pooh',
    hosts: ['DJ Pooh'],
    aliases: [
      [/\bdj poo[hp]?\b|\bpoo\b/i, 'DJ Pooh'],
      [/\bsnoop\b/i, 'Snoop Dogg'],
      [/\bdr\.?\s*dre\b/i, 'Dr. Dre'],
    ],
    tagline: '95.6 FM OG Hip-Hop',
  },
  'v/blue-ark': {
    station: 'Blue Ark',
    primary: 'Lee "Scratch" Perry',
    hosts: ['Lee "Scratch" Perry'],
    aliases: [[/\blee\b|\bscratch\b|\bperry\b/i, 'Lee "Scratch" Perry']],
    tagline: 'Reggae & Dub',
  },
  'v/worldwide-fm': {
    station: 'Worldwide FM',
    primary: 'Gilles Peterson',
    hosts: ['Gilles Peterson'],
    aliases: [[HOST_PATTERNS.gilles, 'Gilles Peterson']],
    tagline: 'Global Beats & Jazz',
  },
  'v/flylo-fm': {
    station: 'FlyLo FM',
    primary: 'Flying Lotus',
    hosts: ['Flying Lotus', 'Tierra Whack'],
    aliases: [
      [/\bflying lotus\b|\bflylo\b/i, 'Flying Lotus'],
      [/\btierra\b|\bwhack\b/i, 'Tierra Whack'],
    ],
    tagline: 'Experimental Beats & Hip-Hop',
  },
  'v/the-lowdown-91-1': {
    station: 'The Lowdown 91.1',
    primary: 'Pam Grier',
    hosts: ['Pam Grier'],
    aliases: [[/\bpam\b|\bgrier\b|\bgreer\b/i, 'Pam Grier']],
    tagline: '91.1 FM Classic Soul',
  },
  'v/radio-mirror-park': {
    station: 'Radio Mirror Park',
    primary: 'George Lewis Jr.',
    hosts: ['George Lewis Jr.'],
    aliases: [[/\bgeorge\b|\btwin shadow\b/i, 'George Lewis Jr.']],
    tagline: '88.9 FM Indie & Synth-Pop',
  },
  'v/space-103-2': {
    station: 'Space 103.2',
    primary: 'Bootsy Collins',
    hosts: ['Bootsy Collins'],
    aliases: [[/\bbootsy\b|\bcollins\b/i, 'Bootsy Collins']],
    tagline: '103.2 FM Funk',
  },
  'v/vinewood-boulevard-radio': {
    station: 'Vinewood Boulevard Radio',
    primary: 'Nate Williams & Stephen Pope',
    hosts: ['Nate Williams', 'Stephen Pope'],
    aliases: [
      [/\bnate\b/i, 'Nate Williams'],
      [/\bstephen\b|\bpope\b/i, 'Stephen Pope'],
    ],
    tagline: 'Psychedelic & Garage Rock',
  },
  'v/the-lab': {
    station: 'The Lab',
    primary: 'Oh No & The Alchemist',
    hosts: ['Oh No', 'The Alchemist'],
    aliases: [
      [/\boh no\b|\bdr\.?\s*n(?:o|ell)\b|\bprofessor no\b|\bdoctor now\b/i, 'Oh No'],
      [/\balchemist\b|\bchemical b(?:ro|ar)\b/i, 'The Alchemist'],
      [/\baloe\b/i, 'Aloe Blacc'],
    ],
    tagline: '94.5 FM Welcome to Los Santos',
  },
  'v/blonded-los-santos': {
    station: 'blonded Los Santos 97.8 FM',
    primary: 'Frank Ocean & Vegyn',
    hosts: ['Frank Ocean', 'Vegyn', 'Roof Access', 'Fed'],
    aliases: [
      [/\bfrank ocean\b|\bfrank\b/i, 'Frank Ocean'],
      [/\bvegyn\b|\bvirgin\b/i, 'Vegyn'],
      [/\broof access\b/i, 'Roof Access'],
      [/\bfeds?\b/i, 'Fed'],
    ],
    tagline: '97.8 FM Los Santos & the World',
  },
  'v/los-santos-underground-radio': {
    station: 'Los Santos Underground Radio',
    primary: 'Donna Frank',
    hosts: ['Donna Frank', 'Solomun', 'Tale Of Us', 'Dixon', 'The Black Madonna'],
    aliases: [
      [/\bdonna\b/i, 'Donna Frank'],
      [/\bsolomun\b/i, 'Solomun'],
      [/\btale of us\b/i, 'Tale Of Us'],
      [/\bdixon\b/i, 'Dixon'],
      [/\bblack madonna\b/i, 'The Black Madonna'],
    ],
    tagline: 'After Hours Underground House',
  },
  'v/ifruit-radio': {
    station: 'iFruit Radio',
    primary: 'Danny Brown & Skepta',
    hosts: ['Danny Brown', 'Skepta'],
    aliases: [
      [/\bdanny\b|\bbrown\b/i, 'Danny Brown'],
      [/\bskepta\b/i, 'Skepta'],
    ],
    tagline: 'Los Santos & London Together',
  },
  'v/still-slipping': {
    station: 'Still Slipping Los Santos',
    primary: 'Joy Orbison',
    hosts: ['Joy Orbison'],
    aliases: [[/\bjoy orbison\b|\borbison\b/i, 'Joy Orbison']],
    tagline: '103.7 FM UK & Los Santos Electronic',
  },
  'v/kult-fm': {
    station: 'Kult FM 99.1',
    primary: 'Julian Casablancas',
    hosts: ['Julian Casablancas', 'David Cross', 'Zachary', 'Mac DeMarco', 'Tony Mac'],
    aliases: [
      [/\bjulian\b|\bcasablancas\b/i, 'Julian Casablancas'],
      [/\bdavid cross\b|\bcross\b/i, 'David Cross'],
      [/\bzachary\b|\bzach\b/i, 'Zachary'],
      [/\bmac demarco\b|\bdemarco\b/i, 'Mac DeMarco'],
      [/\btony mac\b/i, 'Tony Mac'],
    ],
    tagline: '99.1 FM Alternative & Rock',
  },
  'v/music-locker': {
    station: 'The Music Locker',
    primary: 'The Music Locker',
    hosts: [],
    aliases: [
      [/\bkeinemusik\b|\bkyna music\b/i, 'Keinemusik'],
      [/\bmoodymann\b/i, 'Moodymann'],
      [/\bpalms trax\b/i, 'Palms Trax'],
    ],
    tagline: 'Underground House & Techno',
  },
  'v/motomami': {
    station: 'MOTOMAMI Los Santos',
    primary: 'ROSALÍA & Arca',
    hosts: ['ROSALÍA', 'Arca'],
    aliases: [
      [/\brosal[ií]a\b/i, 'ROSALÍA'],
      [/\barca\b/i, 'Arca'],
    ],
    tagline: 'Latin Pop, Reggaeton & Electronic',
  },
  'online/media-player': {
    station: 'Media Player',
    primary: '',
    hosts: [],
    tagline: 'Collectible Media Stick Mixes',
  },

  // ---- GTA VI (2026) ----
  'vi/afrobank-fm': {
    station: 'AfroBank FM',
    primary: 'Burna & Palmsy',
    hosts: ['Burna', 'Palmsy'],
    aliases: [
      [/\bburna\b/i, 'Burna'],
      [/\bpalmsy\b/i, 'Palmsy'],
    ],
    tagline: '89.0 FM African Music',
  },
  'vi/back-country-radio': {
    station: 'Back Country Radio',
    primary: 'MW & Delta Dawne',
    hosts: ['MW', 'Delta Dawne'],
    aliases: [
      [/\bm\.?w\.?\b|\bmorgan\b/i, 'MW'],
      [/\bdelta\b|\bdawne?\b/i, 'Delta Dawne'],
    ],
    tagline: 'Country & Americana',
  },
  'vi/circoloco-records-radio': {
    station: 'CircoLoco Records Radio',
    primary: 'DJ Seth & DJ Antonio',
    hosts: ['DJ Seth', 'DJ Antonio'],
    aliases: [
      [/\bseth\b/i, 'DJ Seth'],
      [/\bantonio\b/i, 'DJ Antonio'],
    ],
    tagline: "Vice City's Home for Underground Dance",
  },
  'vi/cocoteo-fm': {
    station: 'Cocoteo FM',
    primary: 'El Martillo & La Gata',
    hosts: ['El Martillo', 'La Gata'],
    aliases: [
      [/\bmartillo\b|\bbad bunny\b/i, 'El Martillo'],
      [/\bgata\b|\brainao\b/i, 'La Gata'],
    ],
    tagline: 'Latin & Urbano',
  },
  'vi/dirty-south-classics': {
    station: 'Dirty South Classics',
    primary: 'Trina & Trick Daddy',
    hosts: ['Trina', 'Trick Daddy'],
    aliases: [
      [/\btrina\b|\btrainer\b/i, 'Trina'],
      [/\btrick\b/i, 'Trick Daddy'],
    ],
    tagline: "The 305 People's Station",
  },
  'vi/emotion-98-3': {
    station: 'Emotion 98.3',
    primary: 'Doug Van Dyke',
    hosts: ['Doug Van Dyke'],
    aliases: [[/\bdoug\b|\bvan dyke\b/i, 'Doug Van Dyke']],
    tagline: 'Your Emotional Support',
  },
  'vi/flash-fm': {
    station: 'Flash FM',
    primary: 'Robyn & Alex Consani',
    hosts: ['Robyn', 'Alex Consani'],
    aliases: [
      [/\brob[yi]n\b/i, 'Robyn'],
      [/\balex\b|\bconsani\b/i, 'Alex Consani'],
    ],
    tagline: 'Non-Stop Pop Hits',
  },
  'vi/gloriana-blues-radio': {
    station: 'Gloriana Blues Radio',
    primary: 'DJ Buddy & DJ Keith',
    hosts: ['DJ Buddy', 'DJ Keith'],
    aliases: [
      [/\bbuddy\b/i, 'DJ Buddy'],
      [/\bkeith\b/i, 'DJ Keith'],
    ],
    tagline: 'Blues & Roots',
  },
  'vi/honey-fm': {
    station: 'Honey FM',
    primary: 'Chilli & T-Boz',
    hosts: ['Chilli', 'T-Boz'],
    aliases: [
      [/\bchilli\b/i, 'Chilli'],
      [/\bt-?boz\b/i, 'T-Boz'],
    ],
    tagline: "90.0 FM Leonida's #1 for R&B",
  },
  'vi/kaleidoscope-fm': {
    station: 'Kaleidoscope FM',
    primary: 'DJ Dicky',
    hosts: ['DJ Dicky'],
    aliases: [[/\bdicky\b|\bjeremy\b/i, 'DJ Dicky']],
    tagline: '103.1 FM Eclectic',
  },
  'vi/leonida-jazz-radio': {
    station: 'Leonida Jazz Radio',
    primary: 'DJ Randy & DJ Stanley',
    hosts: ['DJ Randy', 'DJ Stanley'],
    aliases: [
      [/\brandy\b/i, 'DJ Randy'],
      [/\bstanley\b/i, 'DJ Stanley'],
    ],
    tagline: '100.5 FM Jazz',
  },
  'vi/radio-la-ola': {
    station: 'Radio La Ola',
    primary: 'Emilio Estefan & Gloria Estefan',
    hosts: ['Emilio Estefan', 'Gloria Estefan'],
    aliases: [
      [/\bemilio\b/i, 'Emilio Estefan'],
      [/\bgloria\b/i, 'Gloria Estefan'],
    ],
    tagline: '106.5 FM Latin & Caribbean',
  },
  'vi/radio-on-u': {
    station: 'Radio On-U',
    primary: 'Adrian Sherwood',
    hosts: ['Adrian Sherwood'],
    aliases: [[/\badrian\b|\bsherwood\b/i, 'Adrian Sherwood']],
    tagline: '95.5 FM Dub & Reggae',
  },
  'vi/stockyard-fm': {
    station: 'Stockyard FM',
    primary: 'Harrison & Victoria',
    hosts: ['Harrison', 'Victoria'],
    aliases: [
      [/\bharrison\b/i, 'Harrison'],
      [/\bvictoria\b/i, 'Victoria'],
    ],
    tagline: 'Club Hits & Bad Decisions',
  },
  'vi/symphony-fm': {
    station: 'Symphony FM',
    primary: 'Yuja',
    hosts: ['Yuja'],
    aliases: [[/\byuja\b|\beuge\b/i, 'Yuja']],
    tagline: '96.0 FM Classical',
  },
  'vi/the-chamber-106-6': {
    station: 'The Chamber 106.6',
    primary: 'DJ Kerry & DJ Tom',
    hosts: ['DJ Kerry', 'DJ Tom'],
    aliases: [
      [/\bkerry\b|\bcarrie\b|\bcarey\b/i, 'DJ Kerry'],
      [/\btom\b/i, 'DJ Tom'],
    ],
    tagline: '106.6 FM Heavy Metal',
  },
  'vi/v-rock': {
    station: 'V-Rock',
    primary: 'The Buck & Skipper McD',
    hosts: ['The Buck', 'Skipper McD'],
    aliases: [
      [/\b(?:the )?buck\b/i, 'The Buck'],
      [/\bskipper\b/i, 'Skipper McD'],
    ],
    tagline: 'Circling the Carcass of Rock',
  },
  'vi/vcrr': {
    station: 'VCRR',
    primary: 'DJ JT & DJ Stevie',
    hosts: ['DJ JT', 'DJ Stevie'],
    aliases: [
      [/\bjt\b/i, 'DJ JT'],
      [/\bstevie\b/i, 'DJ Stevie'],
    ],
    tagline: 'Vice City Rap Radio',
  },
  'vi/vice-city-fm': {
    station: 'Vice City FM',
    primary: 'DJ Al & Madame Brigitte',
    hosts: ['DJ Al', 'Madame Brigitte'],
    aliases: [
      [/\bdj\s*(?:al|out)\b|\bd-?j-?o\b|\bdjl\b/i, 'DJ Al'],
      [/\bbrigitte\b|\bbrigee\b|\bambrigit\b/i, 'Madame Brigitte'],
    ],
    tagline: '102.2 FM All Things 80s',
  },
  'vi/worldwide-fm': {
    station: 'Worldwide FM',
    primary: 'Gilles Peterson',
    hosts: ['Gilles Peterson'],
    aliases: [[HOST_PATTERNS.gilles, 'Gilles Peterson']],
    tagline: '90.1 FM Jazz, Soul & World',
  },
  'vi/the-vault-radio': {
    station: 'The Vault Radio',
    primary: 'DJ Pretzel',
    hosts: ['DJ Pretzel'],
    aliases: [[/\bpretzel\b/i, 'DJ Pretzel']],
    tagline: 'Downtown Vice City Electronic',
  },
  'vi/thrillbilly-mud-club-radio': {
    station: 'Thrillbilly Mud Club Radio',
    primary: '',
    hosts: [],
    tagline: 'Kelly County Pirate Radio',
  },
  'vi/the-sniper-of-la-perle': {
    station: 'The Sniper of La Perle',
    primary: 'Kodak Black & Michaël Brun',
    hosts: ['Kodak Black', 'Michaël Brun'],
    aliases: [
      [/\bkodak\b/i, 'Kodak Black'],
      [/\bmicha[eë]l\b|\bbrun\b|\bbronz\b/i, 'Michaël Brun'],
    ],
    tagline: 'Haitian & Caribbean Mixtape',
  },
};

for (const id of [
  'the-lab',
  'blonded-los-santos',
  'los-santos-underground-radio',
  'ifruit-radio',
  'still-slipping',
  'kult-fm',
  'music-locker',
  'motomami',
]) {
  STATION_HOSTS[`online/${id}`] = STATION_HOSTS[`v/${id}`];
}

const BRANDS: readonly [RegExp, string][] = [
  // Multi-word and specific products first so generic terms never shadow them
  [/giggle cream/i, 'Giggle Cream'],
  [/rusty brown/i, "Rusty Brown's Ring Donuts"],
  [/\bamm?u-?n[ia]?tion\b|\bamination\.net\b/i, 'Ammu-Nation'],
  [/flash fantasy/i, 'Flash Fantasy Giveaway'],
  [/knife after dark/i, 'Knife After Dark'],
  [/just the five of us|the five of us|\bchester ?fields?\b/i, 'Just the Five of Us (VBS)'],
  [/\byupp(?:ie|y) and the alien\b|space traveler with a passion for justice/i, 'Yuppie and the Alien (VBC)'],
  [/vice city arts center|vise city arts center|definition of modern dance/i, 'Vice City Arts Center'],
  [/sprunk/i, 'Sprunk'],
  [/bleeter/i, 'Bleeter'],
  [/lifeinvader/i, 'Lifeinvader'],
  [/pi[sß]{1,2}wasser/i, 'Pißwasser'],
  [/e-?cola/i, 'eCola'],
  [/cluckin/i, "Cluckin' Bell"],
  [/\b(?:v-?rock\s+)?(?:prize|price)\s+patrol\b|\bv ?-?rock windows? sticker\b/i, 'V-Rock Prize Patrol'],
  [/\bleonid[ae]gov.*shark|\bshark safety\b|\bamerican ra[fpt]+le membership\b/i, 'Leonida Shark Safety PSA'],
  [/\bhot ?box\b.*\bdelivery\b/i, 'Hotbox Delivery'],
  [/\bburger shot breakfast\b/i, 'Burger Shot Breakfast'],
  [/\bimprobable burger\b/i, 'Burger Shot Improbable Burger'],
  [/\bethically sourced beef\b|we don'?t kill any of the good cows/i, 'Burger Shot (Ethically Sourced Beef)'],
  [/burger shot/i, 'Burger Shot'],
  [/\byet another victim of dr\.?\s*ricardo\b/i, 'Dr. Suarez BBL'],
  [/\bdr\.?\s*ricardo\b/i, 'Dr. Ricardo vs Dr. Suarez BBL'],
  [/\bdr\.?\s*suarez\b/i, 'Dr. Suarez BBL'],
  [/farewell ranch/i, 'Farewell Ranch'],
  [/\bmusty pines\b/i, 'Musty Pines'],
  [/\bshady acres\b/i, 'Shady Acres'],
  [/\bcomplete the look\b/i, 'Complete the Look'],
  [/\bsynth (?:&|and) son\b/i, 'Synth & Son Keyboards'],
  [/\bsaliva(?:x|cs)\b/i, 'Salivex'],
  [/\bsissy sprit[sz]\b/i, 'Sissy Spritz'],
  [/\bb\.?\s*j\.?'?s fit football\b/i, "B.J.'s Fit Football"],
  [/\bb\.?j\.?'?s (?:used|eunze) autos\b|\bb\.?j\.? smith\b/i, "B.J.'s Used Autos"],
  [/\b(?:d[eo]mestobot|el (?:chamuco|tamuca) roboto)\b/i, 'Domestobot'],
  [/\bexploder[,:]? evacuator/i, 'Exploder: Evacuator Part 2'],
  [/\bjeremy robar[bd]?\b|\bjeremy robob\b|robard/i, 'Robard Import/Export'],
  [/\bthor'?s subliminal/i, "Thor's Subliminal Tapes"],
  [/\bpastor richards\b|space ready nuclear bunker|50 -story tall likeness/i, 'Pastor Richards Salvation Statue'],
  [/\bnew beginnings\b|\bfernando martinez\b|\bferendo martinez\b/i, "Fernando's New Beginnings"],
  [/\bchallenger travel\b/i, 'Challenger Travel'],
  [/\bfeinberg (?:&|and) benwick\b/i, 'Feinberg & Benwick Realty'],
  [/\bleonid[ae]gov\b|\b(?:sifolas|syphilis)\b|sti prevention/i, 'Leonida STI Prevention PSA'],
  [/\bdeluxe express\b/i, 'Deluxe Express Dry Cleaning'],
  [/\bmarlin motors\b/i, 'Marlin Motors'],
  [/\bpast ?master\b/i, 'PastMaster'],
  [/\bpets overnight\b/i, 'Pets Overnight'],
  [/\bliberty city survivor\b/i, 'Liberty City Survivor'],
  [/\bmedieval millennium fair\b/i, 'Medieval Millennium Fair'],
  [/\beris(?: running shoes)?\b/i, 'Eris Running Shoes'],
  [/\bold horsey\b/i, 'Old Horsey Bathtub Gin'],
  [/\bpilgrim'?s pantry\b/i, "Pilgrim's Pantry"],
  [/\bpogo(?: the monkey)?\b/i, 'Pogo the Monkey'],
  [/\bexecutive intruder\b/i, 'Executive Intruder'],
  [/\bbuy american coalition\b/i, 'Buy American Coalition'],
  [/\bboomer zoom\b|\bmobility scooter\b/i, 'Boomer Zoom Mobility Scooter'],
  [/\bexpress car wash\b/i, 'Express Car Wash'],
  [/\bleonida'?s? laundry\b.*\bwildlands zoo\b|\bwildlands zoo\b.*\b1-999-animals\b/i, 'Leonida Laundry & Wildlands Zoo'],
  [/\bleonida'?s? laundry\b/i, 'Leonida Laundry Service'],
  [/\bwildlands zoo\b/i, 'Wildlands Zoo'],
  [/\bi?shwindelmeister\b/i, 'Shwindelmeister'],
  [/\b(?:delio|leo) (?:&|and) furex\b/i, 'Delio & Furex Law Firm'],
  [/\bzip\b/i, 'Zip'],
  [/\bvictim\b/i, 'Victim'],
  [/\bdidion\b/i, 'Didion'],
  [/\bdidier sachs\b/i, 'Didier Sachs'],
  [/\bbinco\b/i, 'Binco'],
  [/\bsuburban\b|\bsub urban\b/i, 'Suburban'],
  [/\bpro-?laps\b/i, 'ProLaps'],
  [/\bwhiz\b/i, 'Whiz'],
  [/\btinkle\b/i, 'Tinkle'],
  [/\bbean machine\b/i, 'Bean Machine'],
  [/\bbaws[ao]q\b/i, 'BAWSAQ'],
  [/\bdynast[yi] 8\b/i, 'Dynasty 8'],
  [/\beyefind\b/i, 'Eyefind'],
  [/\bponsonby'?s?\b/i, 'Ponsonbys'],
  [/\bego ?chaser\b/i, 'EgoChaser'],
  [/\bmeteorite\b/i, 'Meteorite'],
  [/\bpay '?n'? spray\b/i, "Pay 'N' Spray"],
  [/\blove ?fist\b/i, 'Love Fist'],
  [/\b(?:ma[iy] ?batsu|my batsu)\b/i, 'Maibatsu'],
  [/\bflee?ca\b|\bflesa\b/i, 'Fleeca'],
  [/\bmaze bank\b/i, 'Maze Bank'],
  [/\blombank\b/i, 'Lombank'],
  [/\bifruit\b/i, 'iFruit'],
  [/\bbadger\b/i, 'Badger'],
  [/\bredwood\b/i, 'Redwood'],
  [/\bdegenatron\b/i, 'Degenatron'],
  [/\bgruppe sechs\b/i, 'Gruppe Sechs'],
  [/\bjunk energy\b/i, 'Junk Energy'],
  [/\bup-?n-?atom\b/i, 'Up-n-Atom'],
  [/\btaco bomb\b/i, 'Taco Bomb'],
  [/\blos santos customs\b/i, 'Los Santos Customs'],
  [/\bbenny'?s\b/i, "Benny's"],
  [/\bmors mutual\b/i, 'Mors Mutual'],
  [/\bwarstock\b/i, 'Warstock'],
  [/\bshark card\b/i, 'Shark Card'],
  [/\bepsilon program\b/i, 'Epsilon Program'],
  [/\bvanilla unicorn\b/i, 'Vanilla Unicorn'],
  [/\bjack howitzer\b/i, 'Jack Howitzer'],
  [/\bequinox\b.*\b(?:zaibatsu|cybatsu|pharmaceutical)|\bequinox,? softening\b/i, 'Equinox (Zaibatsu Pharmaceuticals)'],
  [/\bhush\b.*\b(?:zaibatsu|zibatsu|zabatsu)|\bhush,? when you don'?t need to rush\b/i, 'Hush (Zaibatsu)'],
  [/\bzai-?batsu\b|\bchai[\s-]*?batsu\b/i, 'Zaibatsu'],
  [/\bpitstick\b/i, 'Pitstick'],
  [/\blogger\b/i, 'Logger'],
  [/\bboomer zoom\b|\bmobility scooter\b/i, 'Boomer Zoom Mobility Scooter'],
  [/\bdrip (?:vape|is the vape)\b|grip your drip/i, 'Drip Vape'],
  [/\bberserker mondays?\b/i, 'Berserker Mondays Tampons'],
  [/\bmonday'?s?\b.*\btampons?\b|\bribbed 100% cotton/i, 'Mondays Tampons'],
  [/\bconservatives against camil+a|\bcamilla? alliance\b/i, 'Conservatives Against Camila'],
  [/\bcamila fuentes\b.*\b(?:re-?election|senador|senatora|senator|sahara arena|sue[nñ]o)\b/i, 'Camila Fuentes for Senate'],
  [/\bmost toxic man in the world\b|\bel hombre m[aá]s t[oó]xico\b|\bcazafortunas\b/i, 'Cazafortunas / Most Toxic Man'],
  [/\bturtle toilet paper\b/i, 'Turtle Toilet Paper'],
  [/\b(?:b|c)lock books\b|\bblack books\b.*\bcoffee table|\bcoffee table book/i, 'Block Books'],
  [/\bmarshland\b.*\b(?:park|gator)\b/i, 'Marshland Park'],
  [/\bhunter parker\b/i, 'Hunter Parker Attorney at Law'],
  [/\bshark bowl\b/i, 'Shark Bowl'],
  [/\bbubble bomb\b|\bbubble ball, bubble bomb\b|\bbubble bum, bubble gum\b/i, 'Bubble Bomb Bubble Gum'],
  [/\btropical tan studio\b/i, 'Tropical Tan Studio'],
  [/\bzenith gym\b/i, 'Zenith Gym'],
  [/\bwhose? dick'?s whose?\b|\bwho'?s dicks? hoo?s|\bdingons in a lineup\b/i, "Whose Dick's Whose?"],
  [/\bsharpie the shark\b|\bleonidasafety\.org\b/i, 'Sharpie the Shark (Water Safety PSA)'],
  [/\bleonide?a ?pest control\b/i, 'Leonida Pest Control'],
  [/\bdoctor we'?ll see you now\b|\bdoctor will see you now\b/i, 'The Doctor Will See You Now'],
  [/\bvice city true stories\b/i, 'Vice City True Stories'],
  [/\btyrone show\b/i, 'The Tyrone Show'],
  [/\bzombi(?:e|c)s\b.*\bheadache/i, 'Zombics'],
  [/\bcelerica\b|\blerica\b/i, 'Celerica Wellness'],
  [/\bred dr(?:ain|agon)\b|\bfancy logger\b/i, 'Red Dragon Beer'],
  [/\bajax gym\b/i, 'Ajax Gym'],
  [/\bride me\b/i, 'Ride Me'],
  [/\buncle jack'?s\b/i, "Uncle Jack's Liquor Store"],
  [/\bpatriot beer\b|\bdrink in every moment\b/i, 'Patriot Beer'],
  [/\brain[- ]cloud water\b/i, 'Rain Cloud Water'],
  [/\bscooter bros\b/i, 'Scooter Bros.'],
  [/\btime jacker'?s? rewind\b/i, 'Time Jackers Rewind (Joy System)'],
  [/\b(?:a)?bohemia\b/i, 'Bohemia Bar & Kitchen'],
  [/\bbo[nm]bon\b.*\btanning oil\b/i, 'Bonbon 0 SPF Tanning Oil'],
  [/\bbrownie points\b/i, 'Brownie Points'],
  [/\bsandy\b.*\bsahara\b/i, 'Sandy (Sahara Digital Assistant)'],
  [/\bticket surgeon\b/i, 'Ticket Surgeon'],
  [/\b1-999-loser\b|\bnine, nine, nine, loser\b|\bgambling craft\b/i, '1-999-LOSER Gambling Help Line'],
  [/\bshrimp (?:and|&) save\b/i, 'Shrimp & Save'],
  [/\bbrian (?:and|&) bradley\b|\b1-9-9-9, brad law\b|\bbrine bradley\b/i, 'Brian & Bradley Attorneys'],
  [/\bmarvel'?s\b.*\b(?:balls of meat|made fresh)\b/i, "Marvel's Meatballs"],
  [/\balbany (?:cavalcade|calvacade)\b/i, 'Albany Cavalcade III'],
  [/\beager beaver\b/i, 'Eager Beaver Grocery'],
  [/\bstreet trash 3d\b/i, 'Street Trash 3D: Zombifier'],
  [/\bice g[ey]m\b/i, 'Ice Gem Jewelry'],
  [/\bpeg?as[si]i residences\b/i, 'Pegassi Residences'],
  [/\baztec gold\b/i, 'Aztec Gold Cola'],
  [/\btaco bombs?\b/i, 'Taco Bomb'],
  [/\bmanuel'?s pharmacy\b/i, "Manuel's Pharmacy"],
  [/\blow ballers\b/i, 'Low Ballers Customs'],
  [/\b(?:1-?999|199)[- ]?revenge\b/i, '1-999-REVENGE'],
  [/\bhome slice pizza\b/i, 'Home Slice Pizza'],
  [/\bsafe trap\b/i, 'The Safe Trap Podcast'],
  [/\bbaracoa party\b/i, 'Baracoa Party'],
  [/\b(?:bigga|big) up+on\b|\bjamaican fruit\b/i, 'Bigga Uppon Drink'],
  [/\bjack of hearts\b/i, 'Jack of Hearts'],
  [/\bpay-?day loan store\b/i, 'Payday Loan Store'],
  [/\bfortuna life\b/i, 'Fortuna Life Insurance'],
  [/\bsenile\b|\bscenial isle\b/i, 'Senile Isle'],
  [/\bwonder whale\b/i, 'Wonder Whale Artist Village'],
  [/\bwhirl ?wind\b|\bworld (?:wind|ben) insurance\b/i, 'Whirlwind Insurance'],
  [/\bgrip(?:pin| and)? shooting range\b|\bwe're in shooting range\b/i, 'Grippin Shooting Range'],
  [/\bkitty roaster\b|\bkenny b\.?r\b|\bfeminine aridity\b/i, 'Kenny Rooster Tour (Feminine Aridity)'],
  [/\bdelight'?s cabaret\b/i, "Delight's Cabaret"],
  [/\bfleming\b/i, 'Fleming Sauce'],
  [/\bthe johnsons\b/i, 'The Johnsons'],
  [/\brag+a rum\b|\b(?:rag|bigger rag) around\b/i, 'Bigga Ragga Rum'],
  [/\blos boyos deli\b|\bboyos, boyos\b/i, 'Los Boyos Deli'],
  [/\bperras gemelas\b|\bmegamundo\b.*\bopuestas\b/i, 'Almas Opuestas: Perras Gemelas'],
  [/\bhyper ink\b/i, 'Hyper Ink Tattoo'],
  [/\bhit the bricks\b|\bdominic .* brizz?ol[oa]t+o\b/i, 'Hit the Bricks (WKTT)'],
  [/\bserendipity\b/i, 'Serendipity Dating'],
  [/\bleonid[ai] ?lottery\b/i, 'Leonida Lottery'],
  [/\bprairie sandwich\b|\bchasey'?s\b/i, "Chasey's Prairie Sandwich"],
  [/\bbuckney family investment/i, 'Buckney Family Investments'],
  [/\bmetal fan contest\b/i, "Vice City's Biggest Metal Fan Contest"],
  [/\b(?:v-?rock|vulture|virak) prize patrol\b/i, 'V-Rock Prize Patrol'],
  [/\bderek the do-?do\b/i, 'Ammu-Nation (Derek the Dodo)'],
  [/\bpush up(?: the)? movie\b|\bsee,? push up\b/i, 'Push Up: The Movie'],
  [/\bfast forward\b/i, 'Fast Forward In-Vehicle Audio'],
  [/\bcamel (?:genes?|jeans?|camphigines?)\b/i, 'Camel Jeans'],
  [/\bhelp(?:ing)? (?:rid|lead) the city of cars\b|\bjoin the (?:cause|cars)\b.*\bkrishna\b/i, 'Krishna Movement PSA'],
  [/\bgrandmaster\b.*\bcompetition\b/i, 'Heavenly Radio Competition'],
  [/\bking gator\b/i, 'King Gator Adventure Golf'],
  [/\bpoco lips\b/i, 'POCO Lips'],
  [/\bvapamine\b/i, 'Vapamine'],
  [/\bdr\.?\s*ricardo\b.*\bbbl/i, 'Dr. Ricardo vs Dr. Suarez BBL'],
  [/\bleonida'?s? laundry\b/i, 'Leonida Laundry & Wildlands Zoo'],
  [/\bbravado goes\b|\bbravado by some\b|\bbravado bison\b/i, 'Bravado Bison'],
  [/\bjoy system\b|\bunite\b.*\bgames\b/i, 'Unite Joy System'],
  [/\b(?:i?sch?windelmeister)\b/i, 'Schwindelmeister'],
  [/\bcri[bp]\s*crash\b/i, 'Crib Crash'],
  [/\bkill (?:intelligence|telligence)\b/i, 'Kill Intelligence'],
  [/\bfrontier adventure golf\b/i, 'Frontier Adventure Golf'],
  [/\brichardson\s+hun(?:t|ting)\b/i, 'Richardson Hunting Supplies'],
  [/\bblindfolded love\b|\bblind family dating\b|\betapis connection\b/i, 'Blindfolded Love / The Blind Family Dating Show'],
  [/\bunite.*joy system|\bjoy system vibrator\b/i, 'Unite Joy System Vibrator'],
  [/\b(?:zesta[- ]?ci[- ]?tea|zestaci|zesta,? see|disaster zest)\b/i, 'ZestaciTea'],
  [/\bglobal energy workers\b/i, 'Global Energy Workers Union'],
  [/\b(?:gellhorn|go horn|get one) race(?:way|track)\b/i, 'Port Gellhorn Racetrack'],
  [/\bharper'?s?\s*crematorium\b/i, 'Harper Crematorium'],
  [/\bwhere does it hurt\b/i, 'Where Does It Hurt?'],
  [/\bthe last selfie\b|\bgenesis harlan\b/i, 'The Last Selfie Musical'],
  [/\bfamine[oa]?l\b/i, 'Famineol'],
  [/\bdrift air\b/i, 'Drift Air'],
  [/\bend zone sports\b|\bkeep your eye on the ball\b/i, 'End Zone Sports'],
  [/\bpuppy mill pet\b/i, 'Puppy Mill Pet Store'],
  [/\bstick(?:y| it!)\s*ri(?:b|mp)\b/i, 'Sticky Rib BBQ'],
  [/\bwhere does it hurt\b|\bh[ao]rper crematorium\b/i, 'Where Does It Hurt? & Harper Crematorium'],
  [/\bangst[\s-]*(?:to|a|o)[\s-]*pan\b/i, 'Angst-O-Pan'],
  [/\bam(?:m)?unation\b/i, 'Ammu-Nation'],
  [/\bviva\s*section\b.*\bkart/i, 'Vivisection Lab Rat Kart Racing'],
  [/\bpast\s*master\b/i, 'Pastmaster Patriot Edition'],
  [/\bcitizens united\b/i, 'Citizens United PSA'],
  [/\bbuy american coalition\b/i, 'Buy American Coalition'],
  [/\bblind family dating\b/i, 'The Blind Family Dating Show'],
  [/\b24\/7\b/, '24/7'],
  [/\bwea[sz]el\b/i, 'Weazel News'],
  [/pizza/i, 'Pizza'],
  [/law firm|lawyer/i, 'Law Firm'],
];

const ASR_REPLACEMENTS: readonly [RegExp, string][] = [
  [/\b0\d{4,}\b/g, ' '],
  [/\b\d{5,}\b/g, ' '],
  [/\s+-\s+/g, '-'],
  [/([A-Za-z0-9])\s+-([A-Za-z0-9])/g, '$1-$2'],
  [/(\d)\s+\.(\d)/g, '$1.$2'],
  [/\s+\.\s+/g, '.'],
  [/\s+'\s*(s|t|re|ve|ll|m|d)\b/gi, "'$1"],
  [/\by\s+'all\b/gi, "y'all"],
  [/\bSlash\s*FM\b/gi, 'Flash FM'],
  [/\bFlash(?:a\s*Fam|afam| Up Fam| Effect)\b/gi, 'Flash FM'],
  [/\bSlashback(?:\s*if\s*hoom)?\b/gi, 'Flashback FM'],
  [/\bBeaver\s*105\b|\bSeeker\s*105\b|\bSee\s*for\s*105\b/gi, 'Fever 105'],
  [/\b(?:Fellando|Ferendo)\s+Martinez\b/gi, 'Fernando Martinez'],
  [/\bDJ\s*Poo[hp]?\b/gi, 'DJ Pooh'],
  [/\bMerk\s+prostate\b/gi, ''],
  [/\bvirgin\s+fed\b/gi, 'Vegyn and Fed'],
  [/\bDr\.?\s*Nell\b|\bdoctor\s+now\b/gi, 'Oh No'],
  [/\bchemical\s+bar\b/gi, 'The Alchemist'],
  [/\bCircle\s+Local\s+Records\s+Radio\b|\bSilco\s*Loc(?:o|al)\s+Records\s+Radio\b|\bcuculoco\b/gi, 'CircoLoco Records Radio'],
  [/\bAfro[\s-]+bank\s*(?:FM|et\s*fan)\b/gi, 'AfroBank FM'],
  [/\b(?:Thirty\s*South|37)\s*Classics\b|\bdirty-?soft\s*classic\b|\b30\s*South\s*Class(?:ics)?\b|\bReady\s*South\s*Class\s*6\b|\bdirty\s*south\s*class(?:ics)?\b|\bdirty\s*self\s*classics?\b/gi, 'Dirty South Classics'],
  [/\b5\s*city\s*rep\s*radio\b|\bmy\s*CD[- ]RAP\s*Radio\b/gi, 'VCRR'],
  [/\b(?:vise|bye)\s*city\b/gi, 'Vice City'],
  [/\bUnadvised\s+city\b/gi, 'on Vice City'],
  [/\bby\s*city\b/gi, 'Vice City'],
  [/\b(?:Advice|Rice|By\s*a)\s+City\s*FM\b|\bVite\s+City\s+Radio\b|\bVice\s+CD\s*FM\b/gi, 'Vice City FM'],
  [/\bFlash\s+of\s+(?:Femme|Famis|them)\b|\bFresh\s+of\s+Amps\b|\bflash\s+a\s+fan\b/gi, 'Flash FM'],
  [/\bLeonidas?,?\s*Jazz\s*Radio\b|\bLeonardo\s+Jaz+\s*Radio\b/gi, 'Leonida Jazz Radio'],
  [/\bDJ\s*out\s+and\s+Madam(?:e)?\s+Brigitte\b/gi, 'DJ Al and Madame Brigitte'],
  [/\bMatt\s+Ambrigit\b/gi, 'Madame Brigitte'],
  [/\btrick\s+and\s+trainer\b/gi, 'Trick and Trina'],
  [/\bMorgan\s+Narroweather\b/gi, 'Morgan Merryweather'],
  [/\bLogance\b/gi, 'Loggins'],
  [/\bTurn up the Five\b/gi, 'Turn up the Vibe'],
  [/\bThe Five!\s*98\s*\.\s*8/gi, 'The Vibe! 98.8'],
  [/\bGlory\s+on\s+a\s+Blues\s+Radio\b/gi, 'Gloriana Blues Radio'],
  [/\bWorld\s+Wide\s+FM\b/gi, 'Worldwide FM'],
  [/\blea\s*nida\b|\bleonidea\b/gi, 'Leonida'],
  [/\bSentos\s*Rock\s*Radio\b/gi, 'Los Santos Rock Radio'],
  [/\bRadio\s+Lost\s+Sign\s+off\b|\bRayo\s+Los\s+Epos\b/gi, 'Radio Los Santos'],
  [/\bdouble[- ]clap\s*FM\b|\bDouble\s+Clif\s*FM\b/gi, 'Double Clef FM'],
  [/\bK[- ]?(?:Jaw|Jog)\b/gi, 'K-Jah'],
  [/\bNOD\s*STOP\s*POP\b|\bnot\s*stop\.?\s*Pop\b/gi, 'Non-Stop-Pop'],
  [/\bGiles\s+Peterson\b/gi, 'Gilles Peterson'],
  [/\bDJ\s*Carrie\b|\bDJ\s*Carey\b/gi, 'DJ Kerry'],
  [/\bD[- ]J[- ]O\b|\bDJL\b/gi, 'DJ Al'],
  [/\bMadame\s+Brigee\b/gi, 'Madame Brigitte'],
  [/\bWeasel\s+News\b/gi, 'Weazel News'],
  [/\bWeasel\s+Weather\b/gi, 'Weazel Weather'],
  [/\bfull\s+master\s+flex\b/gi, 'Funkmaster Flex'],
  [/\bDJ\s*Greenland\b/gi, 'DJ Green Lantern'],
  [/\bMr\.?\s*Z\b/gi, 'Mister Cee'],
  [/\bstatic\s+select\b/gi, 'Statik Selektah'],
  [/\bpulp hits\b/i, 'pop hits'],
  [/\bbest in puff\b/i, 'best in pop'],
  [/\bBilly Eilish, you too to Drake\b/i, 'Billie Eilish, U2 to Drake'],
  [/\bSike\b/gi, 'Psych'],
  [/\bViscity FM\b/gi, 'Vice City FM'],
  [/\bthirty[- ]?seven classics\b/gi, 'Dirty South Classics'],
  [/\bfoolful highway\b/gi, '404 highway'],
  [/\bOn emotions\b/g, 'On Emotion'],
  [/\bthanks for watching[.!]*$/gi, ''],
];

const SENTENCE_SPLIT_RE = /(?<!\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|Prof|Rev|B\.J))(?<!\d)[.!?]+(?!\d)/i;

const FILLER_CLAUSE_RE =
  /^(?:uh+|um+|yeah+|hey+|oh+|hi|hello|yo+|well|so|anyway|okay|alright|right|bye|good|thank you|thanks|welcome back|stay tuned|don't go anywhere|keep it locked|keep listening|we'll be right back|let's get back to (?:the )?music|let's get back into it|enough news|let's go|yes it is|no it isn't|what is that|what it is|by the way|who is that|you know what it is|how are you|what's up|intro|outro|ident|commercial break|news|dj-generic|clip|ad|promo|skit|station id)\b[\s.,!?-]*$/i;

const LEADING_FILLER_RE =
  /^(?:uh+|um+|yeah|well|so|hey|yo|oh|okay|ok|alright|look|listen|meanwhile|anyway|actually|you know|i mean|man|dude|folks|ladies and gentlemen|everybody|people)[,\s]+/i;

const DANGLING_TAIL_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'as',
  'and', 'but', 'or', 'so', 'if', 'is', 'are', 'was', 'were', 'be', 'been',
  'that', 'this', 'these', 'those', 'my', 'your', 'our', 'their', 'his', 'her', 'its',
  'when', 'where', 'which', 'who', 'until', 'before', 'after', 'since',
  'great', 'every', 'short',
]);

const SHORT_DANGLING_TAIL_WORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'for', 'with', 'from', 'and', 'or', 'but', 'is', 'are', 'was', 'were',
  'when', 'where', 'which', 'who', 'great', 'every', 'short',
]);

function cleanTranscript(raw: string): string {
  let out = raw;
  for (const [re, rep] of ASR_REPLACEMENTS) out = out.replace(re, rep);
  return out.replace(/\s+/g, ' ').trim();
}

function stationInfoFor(clip: Pick<CueClip, 'gameId' | 'stationId'>): StationHostInfo | undefined {
  return STATION_HOSTS[`${clip.gameId}/${clip.stationId}`];
}

function detectHost(clip: CueClip, info: StationHostInfo | undefined): string {
  if (!info) return '';
  const hay = `${clip.text ?? ''} ${clip.title ?? ''}`.trim();
  if (hay && info.aliases?.length) {
    const matched: string[] = [];
    for (const [re, name] of info.aliases) {
      if (re.test(hay) && !matched.includes(name)) matched.push(name);
    }
    if (matched.length === 1) return matched[0];
    if (matched.length === 2) return `${matched[0]} & ${matched[1]}`;
    if (matched.length > 2) return info.primary;
  }
  return info.primary;
}

function inferStationFromText(cleaned: string): string {
  const m = /\b(?:this is|you're (?:listening to|on))\s+([A-Z][\w'.-]*(?:\s+[A-Z0-9][\w'.-]*){0,3})/.exec(cleaned);
  return m ? m[1].trim() : '';
}

function trimClauseToHook(clause: string, maxWords = 7): string | null {
  let s = clause.trim().replace(/^[,;:\-–—]+|[,;:\-–—.!?…]+$/g, '').trim();
  for (let i = 0; i < 3; i++) {
    const next = s.replace(LEADING_FILLER_RE, '').trim();
    if (next === s) break;
    s = next;
  }
  if (!s || FILLER_CLAUSE_RE.test(s)) return null;
  const words = s.split(/\s+/).filter(Boolean);
  if (words.length < 3) return null;
  const sliced = words.slice(0, maxWords);
  while (sliced.length >= 1) {
    const tail = sliced[sliced.length - 1].toLowerCase().replace(/[^a-z']/g, '');
    const shouldPop = sliced.length > 3 ? DANGLING_TAIL_WORDS.has(tail) : SHORT_DANGLING_TAIL_WORDS.has(tail);
    if (!shouldPop) break;
    sliced.pop();
  }
  if (sliced.length < 3) return null;
  const joined = sliced.join(' ').replace(/[,;:\-–—]+$/g, '').trim();
  return joined ? joined.charAt(0).toUpperCase() + joined.slice(1) : null;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractTopicHook(rawText: string, host: string, stationName: string): string | null {
  let cleaned = cleanTranscript(rawText);
  if (!cleaned || FILLER_CLAUSE_RE.test(cleaned)) return null;
  if (stationName) {
    cleaned = cleaned
      .replace(new RegExp(`^(?:this is|welcome back to|you're listening to|you are listening to)\\s+${escapeRegExp(stationName)}[.,!\\s]*`, 'i'), '')
      .trim();
  }
  if (host) {
    cleaned = cleaned
      .replace(new RegExp(`^(?:this is|i'm|it's)\\s+${escapeRegExp(host)}(?:\\s+here)?[.,!\\s]*`, 'i'), '')
      .trim();
  }
  const sentences = cleaned
    .split(SENTENCE_SPLIT_RE)
    .map((part) => part.trim())
    .filter(Boolean);
  const candidates: string[] = [];
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    if (words.length > 10 && sentence.includes(',')) {
      candidates.push(...sentence.split(/,+/).map((p) => p.trim()).filter(Boolean));
    } else {
      candidates.push(sentence);
    }
  }
  const hooks: string[] = [];
  for (const candidate of candidates) {
    const hook = trimClauseToHook(candidate);
    if (hook) hooks.push(hook);
  }
  if (!hooks.length) return null;
  // Prefer complete uppercase-started sentences with real substance over tiny fragments.
  const substantive = candidates.findIndex((c) => /^[A-Z0-9"']/.test(c) && (trimClauseToHook(c)?.length ?? 0) >= 16);
  if (substantive >= 0) return trimClauseToHook(candidates[substantive]);
  const firstUpper = candidates.findIndex((c) => /^[A-Z0-9"']/.test(c) && trimClauseToHook(c) !== null);
  if (firstUpper >= 0) return trimClauseToHook(candidates[firstUpper]);
  return hooks.find((h) => h.length >= 16) ?? hooks[0];
}

function extractIdTagline(rawText: string, stationName: string): string | null {
  const cleaned = cleanTranscript(rawText);
  if (!cleaned || FILLER_CLAUSE_RE.test(cleaned)) return null;
  const clauses = cleaned.split(SENTENCE_SPLIT_RE).map((s) => s.trim()).filter(Boolean);
  const stationLower = stationName.toLowerCase();
  const shortStation = stationLower.replace(/\s+\d+(?:\.\d+)?\s*(?:fm|am)?$/i, '').replace(/\s+(?:los santos|vice city|liberty city)$/i, '').trim();
  const stationCompact = stationLower.replace(/[^a-z0-9]/g, '');
  const shortCompact = shortStation.replace(/[^a-z0-9]/g, '');
  for (const clause of clauses) {
    let stripped = clause.replace(LEADING_FILLER_RE, '').trim();
    if (stationName) {
      stripped = stripped
        .replace(new RegExp(`^(?:this is|welcome back to|you're listening to|you are listening to|only on)\\s+(?:the\\s+)?${escapeRegExp(stationName)}[,:\\s-]*`, 'i'), '')
        .replace(new RegExp(`^${escapeRegExp(stationName)}[,:\\s—-]+`, 'i'), '')
        .trim();
      if (shortStation && shortStation !== stationLower) {
        stripped = stripped
          .replace(new RegExp(`^(?:this is|welcome back to|you're listening to|you are listening to|only on)\\s+(?:the\\s+)?${escapeRegExp(shortStation)}[,:\\s-]*`, 'i'), '')
          .replace(new RegExp(`^${escapeRegExp(shortStation)}[,:\\s—-]+`, 'i'), '')
          .trim();
      }
    }
    if (!stripped) continue;
    const strippedLower = stripped.toLowerCase();
    const strippedCompact = strippedLower.replace(/[^a-z0-9]/g, '');
    if (
      stationLower &&
      (strippedLower === stationLower ||
        strippedLower === shortStation ||
        strippedLower.includes(stationLower) ||
        (stationCompact.length >= 4 && strippedCompact.includes(stationCompact)) ||
        (shortCompact.length >= 4 && strippedCompact.includes(shortCompact)))
    ) {
      continue;
    }
    if (/^(?:i'm|this is)\s+.{0,40}\bco-?host\b/i.test(stripped)) continue;
    // Skip clearly truncated lowercase fragments when a full tagline isn't formed.
    if (/^[a-z]/.test(stripped) && clauses.length > 1) continue;
    const hook = trimClauseToHook(stripped, 7);
    if (hook && hook.length >= 12) return hook;
  }
  return null;
}

function brandFrom(text: string): string | null {
  for (const [re, name] of BRANDS) if (re.test(text)) return name;
  return null;
}

function songNamed(clip: CueClip, songs: ReadonlyMap<string, CueClip>): string | null {
  if (!clip.glueTo) return null;
  return songs.get(clip.glueTo)?.title ?? null;
}

function presentDjBanter(clip: CueClip, host: string, stationName: string, tooltip: string): PresentedClip {
  const hook = extractTopicHook(clip.text || '', host, stationName);
  const speaker = host || stationName;
  const title = hook
    ? speaker ? `${speaker} · ${hook}` : hook
    : host
      ? `${host} · ${stationName ? `${stationName} Banter` : 'On Air'}`
      : stationName
        ? `${stationName} · On Air`
        : 'DJ Banter';
  const subtitle = stationName ? `${stationName} · DJ Banter` : 'DJ Banter';
  return {
    title,
    badge: 'DJ',
    tooltip,
    ...(host ? { host } : {}),
    subtitle,
  };
}

function isExplicitCuratedTitle(raw: string | undefined, prefixes: readonly string[]): string | null {
  const title = (raw || '').trim();
  if (!title) return null;
  if (/commercial break|station promo|radio commercial/i.test(title)) return null;
  for (const prefix of prefixes) {
    if (title.startsWith(prefix) && title.length > prefix.length) return title;
  }
  return null;
}

/** Human-readable title, host, and subtitle for a cue. Raw speech-to-text stays in `tooltip` only. */
export function presentClip(clip: CueClip, songs: ReadonlyMap<string, CueClip> = new Map()): PresentedClip {
  const tooltip = clip.text || clip.title || '';
  if (clip.type === 'song') return { title: clip.title || 'Song', badge: null, tooltip };

  const info = stationInfoFor(clip);
  const cleanedText = cleanTranscript(clip.text || '');
  const stationName = info?.station || inferStationFromText(cleanedText);
  const host = detectHost(clip, info);

  if (clip.type === 'id') {
    const curatedId = stationName ? isExplicitCuratedTitle(clip.title, [`${stationName} — `]) : null;
    const tagline = curatedId ? '' : extractIdTagline(clip.text || '', stationName) || info?.tagline || '';
    const title = curatedId
      ? curatedId
      : stationName
        ? tagline
          ? `${stationName} — ${tagline}`
          : host
            ? `${stationName} — ${host}`
            : `${stationName} — Station ID`
        : tagline || (host ? `${host} — Station ID` : 'Radio Station ID');
    return {
      title,
      badge: 'ID',
      tooltip,
      ...(host ? { host } : {}),
      subtitle: stationName ? `${stationName} · Station ID` : 'Station ID',
    };
  }

  if (clip.type === 'dj-tied') {
    const named = songNamed(clip, songs);
    if (named) {
      const role = clip.glueRole === 'outro' ? 'outro' : 'intro';
      const speaker = host || stationName;
      const prefix = speaker ? `${speaker} ${role} · ` : `DJ ${role} · `;
      const curatedTied = isExplicitCuratedTitle(clip.title, [prefix]);
      const title = curatedTied || `${prefix}${named}`;
      return {
        title,
        badge: 'DJ',
        tooltip,
        ...(host ? { host } : {}),
        subtitle: stationName ? `${stationName} · DJ ${role === 'outro' ? 'Outro' : 'Intro'}` : `DJ ${role === 'outro' ? 'Outro' : 'Intro'}`,
      };
    }
    return presentDjBanter(clip, host, stationName, tooltip);
  }

  if (clip.type === 'dj-generic') {
    const djPrefixes = [
      ...new Set([host, info?.primary, ...(info?.hosts ?? []), stationName].filter(Boolean)),
    ].map((speaker) => `${speaker} · `);
    const curatedDj = djPrefixes.length ? isExplicitCuratedTitle(clip.title, djPrefixes) : null;
    if (curatedDj) {
      return {
        title: curatedDj,
        badge: 'DJ',
        tooltip,
        ...(host ? { host } : {}),
        subtitle: stationName ? `${stationName} · DJ Banter` : 'DJ Banter',
      };
    }
    return presentDjBanter(clip, host, stationName, tooltip);
  }

  if (clip.type === 'ad' || clip.type === 'promo') {
    const isAd = clip.type === 'ad';
    const prefix = isAd ? 'Ad' : 'Promo';
    const curated = isExplicitCuratedTitle(clip.title, [`${prefix} · `]);
    if (curated) {
      return {
        title: curated,
        badge: isAd ? 'AD' : 'PROMO',
        tooltip,
        ...(!isAd && host ? { host } : {}),
        subtitle: stationName ? `${stationName} · ${isAd ? 'Commercial' : 'Promo'}` : isAd ? 'Commercial' : 'Promo',
      };
    }
    const searchable = `${cleanTranscript(clip.title || '')} ${cleanedText} ${cleanTranscript(tooltip)}`;
    const brand = brandFrom(searchable);
    const genericBreakFiller =
      isAd &&
      !brand &&
      (/^commercial break$/i.test((clip.title || '').trim()) || /^r\d+-song$/i.test(clip.id));
    const hook = brand || genericBreakFiller ? null : extractTopicHook(clip.text || '', host, stationName);
    const fallback = stationName
      ? `${stationName} ${isAd ? 'Commercial Break' : 'Station Promo'}`
      : isAd ? 'Radio Commercial' : 'Station Promo';
    const title = `${prefix} · ${brand || hook || fallback}`;
    return {
      title,
      badge: isAd ? 'AD' : 'PROMO',
      tooltip,
      ...(!isAd && host ? { host } : {}),
      subtitle: stationName ? `${stationName} · ${isAd ? 'Commercial' : 'Promo'}` : isAd ? 'Commercial' : 'Promo',
    };
  }

  if (clip.type === 'skit') {
    const curatedSkit = isExplicitCuratedTitle(clip.title, ['Skit · ']);
    let label = '';
    if (curatedSkit) label = curatedSkit.slice('Skit · '.length);
    else if (/mitch baker/i.test(cleanedText)) label = 'Big Mitch Baker Call-In';
    else if (/snow dog/i.test(cleanedText)) label = 'Caller Snow Dog';
    else if (/creature of the night/i.test(cleanedText)) label = `${stationName || 'Flash FM'} Bumper`;
    else label = extractTopicHook(clip.text || '', host, stationName) || (stationName ? `${stationName} Skit` : 'Radio Skit');
    return {
      title: `Skit · ${label}`,
      badge: 'SKIT',
      tooltip,
      ...(host ? { host } : {}),
      subtitle: stationName ? `${stationName} · Skit` : 'Skit',
    };
  }

  if ((clip.type as CueType) === 'news') {
    const curatedNews = isExplicitCuratedTitle(clip.title, ['Weazel News · ', 'Weazel Weather · ']);
    const isWeather = curatedNews
      ? curatedNews.startsWith('Weazel Weather · ')
      : /\bweazel weather\b/i.test(cleanedText);
    const stripped = cleanedText
      .replace(/^(?:this is\s+)?weazel\s+(?:news|weather)[.!\s]*/i, '')
      .replace(/^(?:enough news,\s*let's hear the (?:pop|pulp) hits|let's get back into it)[.!\s]*/i, '')
      .trim();
    const hook = curatedNews ? '' : extractTopicHook(stripped, '', stationName);
    const title = curatedNews
      ? curatedNews
      : isWeather
        ? /\btrip michaels\b/i.test(cleanedText)
          ? 'Weazel Weather · Trip Michaels'
          : `Weazel Weather · ${hook || (stationName ? `${stationName} Forecast` : 'Local Forecast')}`
        : `Weazel News · ${hook || (stationName ? `${stationName} Report` : 'Broadcast Update')}`;
    return {
      title,
      badge: 'PROMO',
      tooltip,
      subtitle: isWeather ? 'Weazel Weather' : 'Weazel News',
    };
  }

  return {
    title: clip.title || (stationName ? `${stationName} Clip` : 'Radio Clip'),
    badge: null,
    tooltip,
    ...(host ? { host } : {}),
    ...(stationName ? { subtitle: stationName } : {}),
  };
}

/**
 * Station-scoped folds. `prev` / `next` absorb the fragment into that neighbor.
 * A clip id absorbs this fragment into that clip (the split Flash jingle).
 */
const FOLDS: Record<string, Record<string, 'prev' | 'next' | string>> = {
  'fever-105': { 'r9-t0': 'prev', 'r10-t0': 'prev', 'r13-t0': 'prev' },
  'flash-fm': { 'r3-t0': 'prev', 'r7-t0': 'r8-h0', 'r16-h0': 'prev' },
  'v-rock': { 'r10-t0': 'next' },
  'wave-103': { 'r7-t0': 'next', 'r11-t1': 'prev', 'r15-t0': 'prev' },
  'wildstyle': { 'r5-t0': 'prev' },
};

export interface LabelClip {
  id: string;
  type: CueType;
  start: number;
  end: number;
  title: string;
  artist: string;
  hash: string;
  text?: string;
  glueTo?: string;
  glueRole?: 'intro' | 'outro';
}

/**
 * Rebuild one labeled station: apply Vice City fragment folds, drop sub-5s
 * non-song blips on other games, and replace raw speech-to-text titles with
 * specific presented titles and host/station artists.
 */
export function prepareLabeledClips(gameId: string, stationId: string, clips: readonly LabelClip[]): CueClip[] {
  const folds = gameId === 'vc' ? (FOLDS[stationId] ?? {}) : {};
  let rows: LabelClip[] = clips.map((clip) => ({
    ...clip,
    type: gameId === 'vc' && stationId === 'flash-fm' && clip.id === 'r1-t0' ? 'promo' : clip.type,
    text: clip.text || '',
  }));
  for (const [id, dest] of Object.entries(folds)) {
    if (dest === 'prev' || dest === 'next') continue;
    const from = rows.findIndex((clip) => clip.id === id);
    const to = rows.findIndex((clip) => clip.id === dest);
    if (from < 0 || to < 0) continue;
    const piece = rows[from];
    const host = rows[to];
    host.start = Math.min(host.start, piece.start);
    host.end = Math.max(host.end, piece.end);
    host.text = [piece.text, host.text].filter(Boolean).join(' ').trim();
    if (piece.type === 'id' || host.type === 'id') host.type = 'id';
    rows.splice(from, 1);
  }
  const kept: LabelClip[] = [];
  for (let i = 0; i < rows.length; i++) {
    const clip = rows[i];
    const dest = folds[clip.id];
    if (dest === 'prev' && kept.length) {
      kept[kept.length - 1].end = Math.max(kept[kept.length - 1].end, clip.end);
      continue;
    }
    if (dest === 'next' && rows[i + 1]) {
      rows[i + 1].start = Math.min(rows[i + 1].start, clip.start);
      continue;
    }
    kept.push(clip);
  }
  rows = kept;
  if (gameId !== 'vc') {
    const cleaned: LabelClip[] = [];
    for (let i = 0; i < rows.length; i++) {
      const clip = rows[i];
      if (clip.type !== 'song' && clip.end - clip.start < 5) {
        const prev = cleaned[cleaned.length - 1];
        if (prev && Math.abs(clip.start - prev.end) < 0.05) {
          prev.end = Math.max(prev.end, clip.end);
        } else if (i + 1 < rows.length && Math.abs(rows[i + 1].start - clip.end) < 0.05) {
          rows[i + 1].start = Math.min(rows[i + 1].start, clip.start);
        }
        continue;
      }
      cleaned.push(clip);
    }
    rows = cleaned;
  }
  const stationName = STATION_HOSTS[`${gameId}/${stationId}`]?.station ?? '';
  const songs = new Map(rows.filter((clip) => clip.type === 'song').map((clip) => [clip.id, toCue(gameId, stationId, clip)]));
  return rows.map((clip) => {
    const cue = toCue(gameId, stationId, clip);
    if (clip.type === 'song') return cue;
    const view = presentClip(cue, songs);
    return {
      ...cue,
      title: view.title,
      artist: view.host || view.subtitle || stationName,
      text: view.tooltip,
    };
  });
}

/** Vice City keeps the named folds. Other games use the same titles with no folds. */
export function prepareVcClips(stationId: string, clips: readonly LabelClip[]): CueClip[] {
  return prepareLabeledClips('vc', stationId, clips);
}

function toCue(gameId: string, stationId: string, clip: LabelClip): CueClip {
  const cue: CueClip = {
    id: clip.id,
    gameId,
    stationId,
    type: clip.type,
    start: clip.start,
    end: clip.end,
    title: clip.title,
    artist: clip.artist,
    hash: clip.hash,
    text: clip.text || '',
  };
  if (clip.glueTo) {
    cue.glueTo = clip.glueTo;
    cue.glueRole = clip.glueRole ?? 'intro';
  }
  return cue;
}

/** Fold a short fragment into the previous clip and drop it. */
export function mergeShortClips(clips: CueClip[], maxSeconds: number, ids: ReadonlySet<string>): CueClip[] {
  const out: CueClip[] = [];
  for (const clip of clips) {
    const span = clip.end - clip.start;
    const prev = out[out.length - 1];
    if (ids.has(clip.id) && span < maxSeconds && prev && prev.stationId === clip.stationId) {
      prev.end = Math.max(prev.end, clip.end);
      continue;
    }
    out.push({ ...clip });
  }
  return out;
}
