// The games and stations the player shows: names, order, durations, skipped stretches and logos.
// Where each station's audio file lives is in stations.json (the only source of file paths);
// src/data/stations.test.ts checks that both list the same games and stations.

export type GameId = 'gta1' | 'london' | 'gta2' | 'gta3' | 'vc' | 'sa' | 'advance' | 'lcs' | 'vcs' | 'iv' | 'ctw' | 'v' | 'online' | 'vi';

export interface Station {
  id: string;
  name: string;
  /** Length of the station recording in seconds, used to start mid-broadcast like the game. */
  duration: number;
  /**
   * Stretches of the recording, [start, end) in seconds, that play songs cut from the game.
   * They never play and the shared clock skips them (see src/skip.ts).
   */
  skip?: readonly (readonly [number, number])[];
  /** False when no official logo exists yet; the wheel shows the name instead. */
  logo?: false;
}

export interface Game {
  id: GameId;
  title: string;
  short: string;
  year: number;
  stations: Station[];
}

export const games: Game[] = [
  {
    id: 'gta1',
    title: 'Grand Theft Auto',
    short: 'GTA',
    year: 1997,
    // No official station logos exist (the stations are only named in the manual), so these are fan-made (public/logos/CREDITS.md).
    stations: [
      { id: 'n-ct-fm', name: 'N-CT FM', duration: 443 },
      { id: 'radio-76-fm', name: "Radio '76 FM", duration: 579 },
      { id: 'head-radio', name: 'Head Radio', duration: 572 },
      { id: 'the-fix-fm', name: 'The Fix FM', duration: 449 },
      { id: 'its-unleashed-fm', name: "It's Unleashed FM", duration: 659 },
      { id: 'the-fergus-buckner-show-fm', name: 'The Fergus Buckner Show FM', duration: 189 },
      { id: 'brooklyn-underground-fm', name: 'Brooklyn Underground FM', duration: 523 },
    ],
  },
  {
    id: 'london',
    title: 'Grand Theft Auto: London 1969 & 1961',
    short: 'GTA London',
    year: 1999,
    // London 1961 reuses London 1969's soundtrack, so both play these stations. None has an official logo, so these are fan-made (public/logos/CREDITS.md).
    stations: [
      { id: 'bush-sounds', name: 'Bush Sounds', duration: 281 },
      { id: 'heavy-heavy-monster-sound', name: 'Heavy Heavy Monster Sound', duration: 344 },
      { id: 'blow-upradio', name: 'Blow Upradio', duration: 114 },
      { id: 'kaleidoscope', name: 'Kaleidoscope', duration: 191 },
      { id: 'sound-of-soho', name: 'Sound of Soho', duration: 299 },
      { id: 'radio-penelope', name: 'Radio Penelope', duration: 419 },
      { id: 'radio-andorra', name: 'Radio Andorra', duration: 141 },
      { id: 'westminster-wireless', name: 'Westminster Wireless', duration: 437 },
      { id: 'radio-7', name: 'Radio 7', duration: 347 },
      { id: 'gta-pomp', name: 'GTA Pomp', duration: 180 },
      { id: 'gta-spy-theme', name: 'GTA Spy Theme', duration: 194 },
      { id: 'austin-allegro-chase', name: 'Austin Allegro Chase', duration: 166 },
    ],
  },
  {
    id: 'gta2',
    title: 'Grand Theft Auto 2',
    short: 'GTA 2',
    year: 1999,
    // KREZ and Lo-Fi FM have no official logo, and King 130.7's is a wall texture without transparency, so those three are fan-made (public/logos/CREDITS.md).
    stations: [
      { id: 'head-radio', name: 'Head Radio', duration: 1440 },
      { id: 'rockstar-radio', name: 'Rockstar Radio', duration: 720 },
      { id: 'krez', name: 'KREZ', duration: 720 },
      { id: 'lo-fi-fm', name: 'Lo-Fi FM', duration: 720 },
      { id: 'futuro-fm', name: 'Futuro FM', duration: 720 },
      { id: 'funami-fm', name: 'Funami FM', duration: 720 },
      { id: 'lithium-fm', name: 'Lithium FM', duration: 720 },
      { id: 'king-130-7', name: 'King 130.7', duration: 720 },
      { id: 'osmosis-fm', name: 'Osmosis FM', duration: 720 },
      { id: 'heavenly-radio', name: 'Heavenly Radio', duration: 720 },
      { id: 'kgbh', name: 'KGBH', duration: 720 },
    ],
  },
  {
    id: 'gta3',
    title: 'Grand Theft Auto III',
    short: 'GTA III',
    year: 2001,
    stations: [
      { id: 'head-radio', name: 'Head Radio', duration: 1407 },
      { id: 'double-clef-fm', name: 'Double Clef FM', duration: 1366 },
      { id: 'k-jah', name: 'K-Jah', duration: 1145 },
      { id: 'rise-fm', name: 'Rise FM', duration: 1569 },
      { id: 'lips-106', name: 'Lips 106', duration: 1315 },
      { id: 'game-fm', name: 'Game Radio', duration: 945 },
      { id: 'msx-fm', name: 'MSX FM', duration: 1501 },
      { id: 'flashback-95-6', name: 'Flashback 95.6', duration: 1127 },
      { id: 'chatterbox-fm', name: 'Chatterbox FM', duration: 3485 },
    ],
  },
  {
    id: 'vc',
    title: 'Grand Theft Auto: Vice City',
    short: 'Vice City',
    year: 2002,
    stations: [
      { id: 'wildstyle', name: 'Wildstyle', duration: 4108 },
      { id: 'flash-fm', name: 'Flash FM', duration: 4598, skip: [[3782, 4598]] },
      { id: 'k-chat', name: 'K-Chat', duration: 6236 },
      { id: 'fever-105', name: 'Fever 105', duration: 3794 },
      { id: 'v-rock', name: 'V-Rock', duration: 4137 },
      { id: 'vcpr', name: 'VCPR', duration: 6223 },
      { id: 'radio-espantoso', name: 'Radio Espantoso', duration: 3699 },
      { id: 'emotion-98-3', name: 'Emotion 98.3', duration: 3547 },
      { id: 'wave-103', name: 'Wave 103', duration: 3673 },
    ],
  },
  {
    id: 'sa',
    title: 'Grand Theft Auto: San Andreas',
    short: 'San Andreas',
    year: 2004,
    stations: [
      { id: 'playback-fm', name: 'Playback FM', duration: 2867 },
      { id: 'k-rose', name: 'K-Rose', duration: 2939 },
      { id: 'k-dst', name: 'K-DST', duration: 4139 },
      { id: 'bounce-fm', name: 'Bounce FM', duration: 4082 },
      { id: 'sf-ur', name: 'SF-UR', duration: 4085 },
      { id: 'radio-los-santos', name: 'Radio Los Santos', duration: 3821 },
      { id: 'radio-x', name: 'Radio X', duration: 3469 },
      { id: 'csr-103-9', name: 'CSR 103.9', duration: 2871 },
      { id: 'k-jah-west', name: 'K-Jah West', duration: 3654 },
      { id: 'master-sounds-98-3', name: 'Master Sounds 98.3', duration: 3954 },
      { id: 'wctr', name: 'WCTR', duration: 7534 },
    ],
  },
  {
    id: 'advance',
    title: 'Grand Theft Auto Advance',
    short: 'GTA Advance',
    year: 2004,
    // Looping tracks with no FM DJs. Logos are fan-made (public/logos/CREDITS.md).
    stations: [
      { id: 'jacking-in-hilltown', name: 'Jacking In Hilltown', duration: 73 },
      { id: 'led', name: 'L.E.D.', duration: 127 },
      { id: 'yellow-butter', name: 'Yellow Butter', duration: 108 },
      { id: 'flymutha', name: 'Flymutha', duration: 86 },
      { id: 'southpark', name: 'Southpark', duration: 113 },
      { id: 'how-its-done', name: "How It's Done", duration: 114 },
      { id: 'computer-lust', name: 'Computer Lust', duration: 108 },
      { id: 'this-life', name: 'This Life', duration: 51 },
    ],
  },
  {
    id: 'lcs',
    title: 'Grand Theft Auto: Liberty City Stories',
    short: 'Liberty City Stories',
    year: 2005,
    stations: [
      { id: 'head-radio', name: 'Head Radio', duration: 1597 },
      { id: 'double-clef-fm', name: 'Double Clef FM', duration: 1593 },
      { id: 'k-jah', name: 'K-Jah', duration: 2091 },
      { id: 'rise-fm', name: 'Rise FM', duration: 2541 },
      { id: 'lips-106', name: 'Lips 106', duration: 1679 },
      { id: 'radio-del-mundo', name: 'Radio Del Mundo', duration: 2017 },
      { id: 'msx-98', name: 'MSX 98', duration: 2329 },
      { id: 'flashback-fm', name: 'Flashback FM', duration: 1738 },
      { id: 'the-liberty-jam', name: 'The Liberty Jam', duration: 2856 },
      { id: 'lcfr', name: 'LCFR', duration: 3015 },
    ],
  },
  {
    id: 'vcs',
    title: 'Grand Theft Auto: Vice City Stories',
    short: 'Vice City Stories',
    year: 2006,
    stations: [
      { id: 'flash-fm', name: 'Flash FM', duration: 3890 },
      { id: 'v-rock', name: 'V-Rock', duration: 3580 },
      { id: 'paradise-fm', name: 'Paradise FM', duration: 2477 },
      { id: 'vcfl', name: 'VCFL', duration: 2086 },
      { id: 'radio-espantoso', name: 'Radio Espantoso', duration: 1832 },
      { id: 'emotion-98-3', name: 'Emotion 98.3', duration: 4147 },
      { id: 'wave-103', name: 'Wave 103', duration: 3600 },
      { id: 'fresh-105-fm', name: 'Fresh 105 FM', duration: 1784 },
      { id: 'vcpr', name: 'VCPR', duration: 3899 },
    ],
  },
  {
    id: 'iv',
    title: 'Grand Theft Auto IV',
    short: 'GTA IV',
    year: 2008,
    stations: [
      { id: 'the-vibe-98-8', name: 'The Vibe 98.8', duration: 5557, skip: [[3815, 5557]] },
      { id: 'liberty-rock-radio', name: 'Liberty Rock Radio 97.8', duration: 17294, skip: [[10464, 14872], [14985, 17294]] },
      { id: 'radio-broker', name: 'Radio Broker', duration: 7839 },
      { id: 'the-journey', name: 'The Journey', duration: 1772 },
      { id: 'massive-b', name: 'Massive B Soundsystem 96.9', duration: 1959 },
      { id: 'k109-the-studio', name: 'K109 The Studio', duration: 10812, skip: [[7265, 10812]] },
      { id: 'wktt', name: 'WKTT Radio', duration: 5122 },
      { id: 'liberty-city-hardcore', name: 'Liberty City Hardcore', duration: 4105 },
      { id: 'the-beat-102-7', name: 'The Beat 102.7', duration: 8419, skip: [[5682, 8419]] },
      { id: 'jazz-nation-radio', name: 'Jazz Nation Radio 108.5', duration: 2360, skip: [[2170, 2360]] },
      { id: 'electro-choc', name: 'Electro-Choc', duration: 4811, skip: [[4386, 4811]] },
      { id: 'san-juan-sounds', name: 'San Juan Sounds', duration: 3942, skip: [[3792, 3942]] },
      { id: 'the-classics-104-1', name: 'The Classics 104.1', duration: 2723, skip: [[1884, 2723]] },
      { id: 'if99', name: 'IF99 International Funk', duration: 3412 },
      { id: 'tuff-gong-radio', name: 'Tuff Gong Radio', duration: 2828, skip: [[2374, 2828]] },
      { id: 'fusion-fm', name: 'Fusion FM', duration: 2709 },
      { id: 'vladivostok-fm', name: 'Vladivostok FM', duration: 8659 },
      { id: 'plr', name: 'Public Liberty Radio', duration: 3043 },
      { id: 'integrity-2-0', name: 'Integrity 2.0', duration: 3290 },
      { id: 'vice-city-fm', name: 'Vice City FM', duration: 8655, skip: [[6618, 8655]] },
      { id: 'ramjam-fm', name: 'RamJam FM', duration: 2914, skip: [[2488, 2914]] },
      { id: 'self-actualization-fm', name: 'Self-Actualization FM', duration: 4966, skip: [[1983, 4966]] },
    ],
  },
  {
    id: 'ctw',
    title: 'Grand Theft Auto: Chinatown Wars',
    short: 'Chinatown Wars',
    year: 2009,
    stations: [
      { id: 'sinowav-fm', name: 'Sinowav FM', duration: 785 },
      { id: 'dfa', name: 'DFA', duration: 918 },
      { id: 'turntables-on-the-hudson', name: 'Turntables on the Hudson', duration: 960 },
      { id: 'tortoise', name: 'Tortoise', duration: 1034 },
      { id: 'anvil', name: 'Anvil', duration: 1097 },
      { id: 'truth-and-soul', name: 'Truth & Soul', duration: 1072 },
      { id: 'dj-khalil', name: 'DJ Khalil', duration: 956 },
      { id: 'prairie-cartel', name: 'Prairie Cartel', duration: 954 },
      { id: 'deadmau5', name: 'Deadmau5', duration: 634 },
      { id: 'ticklah', name: 'Ticklah', duration: 878 },
      { id: 'alchemist', name: 'Alchemist', duration: 578 },
    ],
  },
  {
    id: 'v',
    title: 'Grand Theft Auto V',
    short: 'GTA V',
    year: 2013,
    stations: [
      { id: 'los-santos-rock-radio', name: 'Los Santos Rock Radio', duration: 16960, skip: [[8690, 16960]] },
      { id: 'non-stop-pop-fm', name: 'Non-Stop-Pop FM', duration: 13879, skip: [[9865, 13879]] },
      { id: 'radio-los-santos', name: 'Radio Los Santos', duration: 21385, skip: [[13777, 21385]] },
      { id: 'channel-x', name: 'Channel X', duration: 5510, skip: [[2741, 5510]] },
      { id: 'wctr', name: 'West Coast Talk Radio', duration: 5816 },
      { id: 'rebel-radio', name: 'Rebel Radio', duration: 4959, skip: [[3099, 4959]] },
      { id: 'soulwax-fm', name: 'Soulwax FM', duration: 3260, skip: [[368, 536], [710, 1130], [1951, 2033], [3175, 3260]] },
      { id: 'east-los-fm', name: 'East Los FM', duration: 2703, skip: [[2553, 2703]] },
      { id: 'west-coast-classics', name: 'West Coast Classics', duration: 15513, skip: [[11181, 15513]] },
      { id: 'blaine-county-radio', name: 'Blaine County Radio', duration: 4892 },
      { id: 'blue-ark', name: 'Blue Ark', duration: 8134, skip: [[4865, 8134]] },
      { id: 'worldwide-fm', name: 'Worldwide FM', duration: 18463, skip: [[15780, 18463]] },
      { id: 'flylo-fm', name: 'FlyLo FM', duration: 7770, skip: [[7184, 7770]] },
      { id: 'the-lowdown-91-1', name: 'The Lowdown 91.1', duration: 8540, skip: [[4311, 8540]] },
      { id: 'radio-mirror-park', name: 'Radio Mirror Park', duration: 12774, skip: [[9310, 12774]] },
      { id: 'space-103-2', name: 'Space 103.2', duration: 11299, skip: [[5527, 11299]] },
      { id: 'vinewood-boulevard-radio', name: 'Vinewood Boulevard Radio', duration: 5537 },
      { id: 'the-lab', name: 'The Lab', duration: 3457 },
      { id: 'blonded-los-santos', name: 'blonded Los Santos 97.8 FM', duration: 6140 },
      { id: 'los-santos-underground-radio', name: 'Los Santos Underground Radio', duration: 16735 },
      { id: 'ifruit-radio', name: 'iFruit Radio', duration: 5202 },
      { id: 'still-slipping', name: 'Still Slipping Los Santos', duration: 4365 },
      { id: 'kult-fm', name: 'Kult FM 99.1', duration: 8412, skip: [[8200, 8412]] },
      { id: 'music-locker', name: 'The Music Locker', duration: 27246, skip: [[24984, 27246]] },
      { id: 'motomami', name: 'MOTOMAMI Los Santos', duration: 11760, skip: [[6906, 11760]] },
    ],
  },
  {
    id: 'online',
    title: 'Grand Theft Auto Online',
    short: 'GTA Online',
    year: 2013,
    // Media Player plus the stations added in GTA Online. The GTA V list keeps them too, so those URLs stay put.
    stations: [
      { id: 'media-player', name: 'Media Player', duration: 24959 },
      { id: 'the-lab', name: 'The Lab', duration: 3457 },
      { id: 'blonded-los-santos', name: 'blonded Los Santos 97.8 FM', duration: 6140 },
      { id: 'los-santos-underground-radio', name: 'Los Santos Underground Radio', duration: 16735 },
      { id: 'ifruit-radio', name: 'iFruit Radio', duration: 5202 },
      { id: 'still-slipping', name: 'Still Slipping Los Santos', duration: 4365 },
      { id: 'kult-fm', name: 'Kult FM 99.1', duration: 8412, skip: [[8200, 8412]] },
      { id: 'music-locker', name: 'The Music Locker', duration: 27246, skip: [[24984, 27246]] },
      { id: 'motomami', name: 'MOTOMAMI Los Santos', duration: 11760, skip: [[6906, 11760]] },
    ],
  },
  {
    id: 'vi',
    title: 'Grand Theft Auto VI',
    short: 'GTA VI',
    year: 2026,
    // Full station recordings from several channels, picked per station (README: GTA VI).
    stations: [
      { id: 'flash-fm', name: 'Flash FM', duration: 19645 },
      { id: 'cocoteo-fm', name: 'Cocoteo FM', duration: 6205 },
      { id: 'dirty-south-classics', name: 'Dirty South Classics', duration: 10075 },
      { id: 'back-country-radio', name: 'Back Country Radio', duration: 4984 },
      { id: 'afrobank-fm', name: 'AfroBank FM', duration: 8402 },
      { id: 'the-chamber-106-6', name: 'The Chamber 106.6', duration: 6641 },
      { id: 'vice-city-fm', name: 'Vice City FM', duration: 22136 },
      { id: 'v-rock', name: 'V-Rock', duration: 19235 },
      { id: 'emotion-98-3', name: 'Emotion 98.3', duration: 10126 },
      { id: 'vcrr', name: 'VCRR', duration: 16107 },
      { id: 'honey-fm', name: 'Honey FM', duration: 19777 },
      { id: 'stockyard-fm', name: 'Stockyard FM', duration: 9492 },
      { id: 'worldwide-fm', name: 'Worldwide FM', duration: 7232 },
      { id: 'circoloco-records-radio', name: 'CircoLoco Records Radio', duration: 6478 },
      { id: 'kaleidoscope-fm', name: 'Kaleidoscope FM', duration: 5265 },
      { id: 'radio-la-ola', name: 'Radio La Ola', duration: 7852 },
      { id: 'radio-on-u', name: 'Radio On-U', duration: 3005 },
      { id: 'gloriana-blues-radio', name: 'Gloriana Blues Radio', duration: 4834 },
      { id: 'leonida-jazz-radio', name: 'Leonida Jazz Radio', duration: 10784 },
      { id: 'symphony-fm', name: 'Symphony FM', duration: 8230 },
      { id: 'the-vault-radio', name: 'The Vault Radio', duration: 5015 },
      { id: 'thrillbilly-mud-club-radio', name: 'Thrillbilly Mud Club Radio', duration: 5021 },
      { id: 'wktt', name: 'WKTT', duration: 6306 },
      { id: 'the-wipe', name: 'The Wipe', duration: 12019 },
      // The hidden Haitian mixtape, then the five On Demand podcasts (every episode, back to back).
      { id: 'the-sniper-of-la-perle', name: 'The Sniper of La Perle', duration: 2387 },
      { id: 'drunk-kings', name: 'Drunk Kings', duration: 2414 },
      { id: 'final-act', name: 'Final Act', duration: 3063 },
      { id: 'fuck-marry-murder', name: 'Fuck, Marry, Murder', duration: 3947 },
      { id: 'the-safe-trap', name: 'The Safe Trap', duration: 2116 },
      { id: 'vice-city-true-stories', name: 'Vice City True Stories', duration: 1465 },
    ],
  },
];

export const gameById = (id: GameId): Game => games.find((g) => g.id === id) ?? games[0];
