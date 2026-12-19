import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CUSTOM_STATIONS } from './queue';
import { prepareLabeledClips, presentClip, STATION_HOSTS, type LabelClip } from './present';
import type { CueClip } from './queue';

const ROOT = join(import.meta.dirname, '..', '..');
const BARE_TITLES = new Set(['DJ', 'DJ intro', 'DJ outro', 'Station ID', 'Ad', 'Promo', 'News', 'Skit', 'Clip']);

function loadLabelClips(rel: string): LabelClip[] {
  const doc = JSON.parse(readFileSync(join(ROOT, 'data', 'labels', rel), 'utf8')) as { clips: LabelClip[] };
  return doc.clips;
}

function makeCue(overrides: Partial<CueClip>): CueClip {
  return {
    id: 'c1',
    gameId: 'v',
    stationId: 'test',
    type: 'ad',
    start: 0,
    end: 15,
    title: 'Ad',
    artist: '',
    hash: 'h1',
    text: '',
    ...overrides,
  };
}

describe('presentClip', () => {
  it('formats standard cue types, hosts, and glued DJ intros/outros without bare titles', () => {
    const song = makeCue({ id: 's1', type: 'song', title: 'Gin and Juice', artist: 'Snoop Dogg' });
    const songs = new Map([['s1', song]]);

    expect(presentClip(song, songs)).toEqual({ title: 'Gin and Juice', badge: null, tooltip: 'Gin and Juice' });

    expect(presentClip(makeCue({ gameId: 'sa', stationId: 'k-dst', type: 'id', text: 'This is K-DST.' }))).toEqual({
      title: 'K-DST — The Dust — Classic Rock',
      badge: 'ID',
      tooltip: 'This is K-DST.',
      host: 'Tommy "The Nightmare" Smith',
      subtitle: 'K-DST · Station ID',
    });

    expect(presentClip(makeCue({ gameId: 'vc', stationId: 'v-rock', type: 'skit', text: 'Yo man, this is Snow Dog.' }))).toEqual({
      title: 'Skit · Caller Snow Dog',
      badge: 'SKIT',
      tooltip: 'Yo man, this is Snow Dog.',
      host: 'Lazlow',
      subtitle: 'V-Rock · Skit',
    });

    expect(presentClip(makeCue({ gameId: 'vi', stationId: 'v-rock', type: 'news', text: 'Weazel News. Police Captain calls out Mayor.' }))).toEqual({
      title: 'Weazel News · Police Captain calls out Mayor',
      badge: 'PROMO',
      tooltip: 'Weazel News. Police Captain calls out Mayor.',
      subtitle: 'Weazel News',
    });

    expect(presentClip(makeCue({ gameId: 'iv', stationId: 'tuff-gong-radio', type: 'news', text: 'Clouds moving out. Trip Michaels, Weasel Weather.' }))).toEqual({
      title: 'Weazel Weather · Trip Michaels',
      badge: 'PROMO',
      tooltip: 'Clouds moving out. Trip Michaels, Weasel Weather.',
      subtitle: 'Weazel Weather',
    });

    const flashSong = makeCue({ id: 's2', gameId: 'vc', stationId: 'flash-fm', type: 'song', title: 'Dance Hall Days', artist: 'Wang Chung' });
    const vrockSong = makeCue({ id: 's3', gameId: 'vc', stationId: 'v-rock', type: 'song', title: '2 Minutes to Midnight', artist: 'Iron Maiden' });
    const allSongs = new Map([
      ['s2', flashSong],
      ['s3', vrockSong],
    ]);

    expect(presentClip(makeCue({ gameId: 'vc', stationId: 'flash-fm', type: 'dj-tied', glueTo: 's2', glueRole: 'intro', text: 'Up next!' }), allSongs)).toEqual({
      title: 'Toni intro · Dance Hall Days',
      badge: 'DJ',
      tooltip: 'Up next!',
      host: 'Toni',
      subtitle: 'Flash FM · DJ Intro',
    });

    expect(presentClip(makeCue({ gameId: 'vc', stationId: 'v-rock', type: 'dj-tied', glueTo: 's3', glueRole: 'outro', text: 'That was Maiden.' }), allSongs)).toEqual({
      title: 'Lazlow outro · 2 Minutes to Midnight',
      badge: 'DJ',
      tooltip: 'That was Maiden.',
      host: 'Lazlow',
      subtitle: 'V-Rock · DJ Outro',
    });
  });

  it('extracts clean DJ topic hooks and strips ASR timestamp noise and fillers', () => {
    const noisy = presentClip(
      makeCue({
        gameId: 'vc',
        stationId: 'flash-fm',
        type: 'dj-generic',
        text: '00000002 uh, yeah, well, We are playing the biggest hits tonight in Vice City.',
      }),
    );
    expect(noisy.title).toBe('Toni · We are playing the biggest hits tonight');
    expect(noisy.host).toBe('Toni');
    expect(noisy.subtitle).toBe('Flash FM · DJ Banter');
    expect(noisy.subtitle).not.toContain(noisy.host!);
    expect(noisy.title).not.toContain('00000002');

    const emptyDj = presentClip(makeCue({ gameId: 'v', stationId: 'non-stop-pop-fm', type: 'dj-generic', text: 'Yeah.' }));
    expect(emptyDj.title).toBe('Cara Delevingne · Non-Stop-Pop FM Banter');
    expect(emptyDj.host).toBe('Cara Delevingne');
    expect(emptyDj.subtitle).toBe('Non-Stop-Pop FM · DJ Banter');
    expect(emptyDj.subtitle).not.toContain(emptyDj.host!);

    const viFlash = presentClip(makeCue({ gameId: 'vi', stationId: 'flash-fm', type: 'dj-generic', text: 'Welcome back to Flash FM!' }));
    expect(viFlash.host).toBe('Robyn & Alex Consani');
    expect(viFlash.subtitle).toBe('Flash FM · DJ Banter');
    expect(viFlash.subtitle).not.toContain('Robyn');

    const wildstyle = presentClip(makeCue({ gameId: 'vc', stationId: 'wildstyle', type: 'dj-generic', text: 'Keep rocking!' }));
    expect(wildstyle.host).toBe('Mr. Magic');
    expect(wildstyle.subtitle).toBe('Wildstyle · DJ Banter');
    expect(wildstyle.subtitle).not.toContain('Mr. Magic');
  });

  it('detects specific hosts on multi-DJ stations from clip text and falls back cleanly', () => {
    expect(
      presentClip(makeCue({ gameId: 'iv', stationId: 'the-beat-102-7', type: 'dj-generic', text: 'This is an invasion by DJ Green Lantern right now.' })).host,
    ).toBe('DJ Green Lantern');
    expect(
      presentClip(makeCue({ gameId: 'iv', stationId: 'the-beat-102-7', type: 'dj-generic', text: 'Tuned into the kingpin Funkmaster Flex in Liberty City.' })).host,
    ).toBe('Funkmaster Flex');
    expect(
      presentClip(makeCue({ gameId: 'iv', stationId: 'the-beat-102-7', type: 'dj-generic', text: 'Statik Selektah in the mix tonight.' })).host,
    ).toBe('Statik Selektah');
    expect(
      presentClip(makeCue({ gameId: 'v', stationId: 'kult-fm', type: 'dj-generic', text: 'David Cross here talking about awful cinema.' })).host,
    ).toBe('David Cross');
    expect(
      presentClip(makeCue({ gameId: 'v', stationId: 'kult-fm', type: 'dj-generic', text: 'Julian Casablancas spinning garage rock classics.' })).host,
    ).toBe('Julian Casablancas');
    expect(
      presentClip(makeCue({ gameId: 'v', stationId: 'blonded-los-santos', type: 'dj-generic', text: 'Vegyn back in the studio with a new cut.' })).host,
    ).toBe('Vegyn');
    expect(
      presentClip(makeCue({ gameId: 'vi', stationId: 'afrobank-fm', type: 'dj-generic', text: 'This is Palmsy live from Vice City.' })).host,
    ).toBe('Palmsy');
  });

  it('recognizes major GTA brands across III/VC/SA/LCS/VCS/IV/V/VI for ads and promos', () => {
    const cases: [string, string][] = [
      ['Shop at Zip for casual fashion.', 'Zip'],
      ['Victim — if it looks good, wear it.', 'Victim'],
      ['Luxury suits from Didion.', 'Didion'],
      ['Cheap threads at Binco.', 'Binco'],
      ['Suburban streetwear on sale now.', 'Suburban'],
      ['Run faster with ProLaps.', 'ProLaps'],
      ['Upgrade to a Whiz wireless plan.', 'Whiz'],
      ['Stay connected on Tinkle.', 'Tinkle'],
      ['Hot coffee at Bean Machine.', 'Bean Machine'],
      ['Trade stocks on BAWSAQ today.', 'BAWSAQ'],
      ['Find your dream home with Dynasti 8.', 'Dynasty 8'],
      ['Search anything on Eyefind.', 'Eyefind'],
      ['Fine menswear at Ponsonbys.', 'Ponsonbys'],
      ['Fuel up with EgoChaser protein bars.', 'EgoChaser'],
      ['Reach new heights with Meteorite.', 'Meteorite'],
      ["Scratch? Pull into Pay 'N' Spray.", "Pay 'N' Spray"],
      ['Love Fist live on tour!', 'Love Fist'],
      ['Buy at Amunation.net today!', 'Ammu-Nation'],
      ['Live free with Flesa, only 28.75% APR.', 'Fleeca'],
      ['Sponsored by my Batsu Cars of America.', 'Maibatsu'],
      ['El Tamuca Roboto from the makers of Domestobot.', 'Domestobot'],
      ['Live from Weasel News.', 'Weazel News'],
      ["Enjoy a Rusty Brown's ring donut.", "Rusty Brown's Ring Donuts"],
      ['Just the five of us. Friday nights on VBS.', 'Just the Five of Us (VBS)'],
      ['Hello, Challenger Travel, can I help you?', 'Challenger Travel'],
    ];

    for (const [text, brand] of cases) {
      expect(presentClip(makeCue({ type: 'ad', text })).title).toBe(`Ad · ${brand}`);
      expect(presentClip(makeCue({ type: 'promo', text })).title).toBe(`Promo · ${brand}`);
    }
  });

  it('prefers Musty Pines over incidental tinkle wording and falls back cleanly without bare labels', () => {
    expect(
      presentClip(makeCue({ type: 'ad', text: 'Oh grandpa, I made tinkles again! Send them to Musty Pines.' })).title,
    ).toBe('Ad · Musty Pines');
    expect(presentClip(makeCue({ gameId: 'vc', stationId: 'flash-fm', type: 'ad', title: 'Commercial break', text: '' })).title).toBe(
      'Ad · Flash FM Commercial Break',
    );
    expect(presentClip(makeCue({ gameId: 'vc', stationId: 'flash-fm', type: 'promo', title: 'Station Promo', text: 'Keep listening.' })).title).toBe(
      'Promo · Flash FM Station Promo',
    );
  });

  it('cleans verified ASR garbles and trims dangling tail words without breaking full phrases', () => {
    expect(
      presentClip(makeCue({ gameId: 'vi', stationId: 'circoloco-records-radio', type: 'id', text: 'Record radio on silco local records radio. Bye City Home for Underground Dance.' })).title,
    ).toBe('CircoLoco Records Radio — Vice City Home for Underground Dance');
    expect(
      presentClip(makeCue({ gameId: 'vi', stationId: 'afrobank-fm', type: 'id', text: 'Unadvised city radio stations give you music. Afrobanket fan? Gives you assets?' })).title,
    ).toBe('AfroBank FM — Gives you assets');
    expect(
      presentClip(makeCue({ gameId: 'iv', stationId: 'vice-city-fm', type: 'id', text: 'Vice City of... Vice City FM!' })).title,
    ).toBe('Vice City FM — 80s Classics');
    expect(
      presentClip(makeCue({ gameId: 'v', stationId: 'west-coast-classics', type: 'skit', text: "Let's go back in the days when music was dope." })).title,
    ).toBe("Skit · Let's go back in the days");
    expect(
      presentClip(makeCue({ gameId: 'gta1', stationId: 'n-ct-fm', type: 'dj-generic', text: 'Please stand by.' })).title,
    ).toBe('N-CT FM · Please stand by');
  });

  it('uses the name the Head Radio intro actually says', () => {
    const shown = presentClip(makeCue({
      gameId: 'gta1',
      stationId: 'head-radio',
      type: 'id',
      title: 'Head Radio — Eddie Sim',
      text: 'The Network Show with Eddie Simmons.',
    }));
    expect(shown.host).toBe('Eddie Simmons');
    expect(`${shown.title} ${shown.host}`).not.toContain('Simpson');
  });

  it('covers every custom station in STATION_HOSTS', () => {
    for (const [gameId, stationIds] of Object.entries(CUSTOM_STATIONS)) {
      for (const stationId of stationIds) {
        expect(STATION_HOSTS[`${gameId}/${stationId}`], `${gameId}/${stationId}`).toBeDefined();
      }
    }
  });
});

describe('prepareLabeledClips', () => {
  it('folds leading short non-song fragments forward only when contiguous', () => {
    const contiguous: LabelClip[] = [
      { id: 'r0-id', type: 'id', start: 0, end: 3, title: 'Intro', artist: '', hash: 'h0' },
      { id: 'r1-id', type: 'id', start: 3, end: 14, title: 'Station ID', artist: '', hash: 'h1' },
    ];
    const out = prepareLabeledClips('gta3', 'test', contiguous);
    expect(out).toHaveLength(1);
    expect(out[0].start).toBe(0);
    expect(out[0].end).toBe(14);

    const gapped: LabelClip[] = [
      { id: 'r0-id', type: 'id', start: 0, end: 3, title: 'Intro', artist: '', hash: 'h0' },
      { id: 'r1-id', type: 'id', start: 10, end: 20, title: 'After skip', artist: '', hash: 'h1' },
    ];
    const outGapped = prepareLabeledClips('gta3', 'test', gapped);
    expect(outGapped).toHaveLength(1);
    expect(outGapped[0].start).toBe(10);
  });

  it('keeps fixed station intros, commercials, news, hosts, and folded lyric regions clean in real label files', () => {
    if (!existsSync(join(ROOT, 'data', 'labels', 'sa', 'k-dst.json'))) return;
    const kdst = prepareLabeledClips('sa', 'k-dst', loadLabelClips('sa/k-dst.json'));
    expect(kdst[0].type).toBe('id');
    expect(kdst[0].title).toBe('K-DST — The Dust — Classic Rock');
    expect(kdst[0].artist).toBe('Tommy "The Nightmare" Smith');

    const blonded = prepareLabeledClips('v', 'blonded-los-santos', loadLabelClips('v/blonded-los-santos.json'));
    expect(blonded[0].type).toBe('id');
    expect(blonded.every((c) => !BARE_TITLES.has(c.title))).toBe(true);

    const flashback = prepareLabeledClips('gta3', 'flashback-95-6', loadLabelClips('gta3/flashback-95-6.json'));
    expect(flashback[0].type).toBe('id');
    expect(flashback[0].start).toBe(0);
    expect(flashback.filter((c) => c.type === 'ad').map((c) => c.title)).toEqual([
      'Ad · Liberty City Survivor',
      'Ad · Medieval Millennium Fair',
      'Ad · Eris Running Shoes',
      'Ad · Pets Overnight',
    ]);

    const delMundo = prepareLabeledClips('lcs', 'radio-del-mundo', loadLabelClips('lcs/radio-del-mundo.json'));
    expect(delMundo[0].type).toBe('id');
    expect(delMundo.filter((c) => c.type === 'ad').map((c) => c.title)).toEqual([
      'Ad · PastMaster',
      'Ad · Old Horsey Bathtub Gin',
      "Ad · Pilgrim's Pantry",
    ]);

    const rls = prepareLabeledClips('v', 'radio-los-santos', loadLabelClips('v/radio-los-santos.json'));
    const bugatti = rls.find((c) => c.id === 'r3-song');
    expect(bugatti?.start).toBe(401);
    expect(rls.find((c) => c.id === 'r3-h0')).toBeUndefined();

    const flashVi = loadLabelClips('vi/flash-fm.json');
    expect(flashVi.some((c) => c.type === 'song' && (c.title === 'Commercial break' || c.title === 'News'))).toBe(false);

    const deadmau5 = loadLabelClips('ctw/deadmau5.json');
    expect(deadmau5.every((c) => c.type === 'song')).toBe(true);
  });

  it('ships zero bare generic titles, non-empty artists, and valid structural/label metadata across public/custom', () => {
    const customRoot = join(ROOT, 'public', 'custom');
    for (const gameDir of readdirSync(customRoot, { withFileTypes: true })) {
      if (!gameDir.isDirectory()) continue;
      for (const file of readdirSync(join(customRoot, gameDir.name))) {
        if (!file.endsWith('.json')) continue;
        const stationId = file.slice(0, -5);
        const doc = JSON.parse(readFileSync(join(customRoot, gameDir.name, file), 'utf8')) as {
          clips: CueClip[];
        };
        const ids = new Set<string>();
        const songIds = new Set(doc.clips.filter((c) => c.type === 'song').map((c) => c.id));
        for (const clip of doc.clips) {
          expect(ids.has(clip.id), `${gameDir.name}/${file} dup id ${clip.id}`).toBe(false);
          ids.add(clip.id);
          expect(clip.end, `${gameDir.name}/${file} ${clip.id}`).toBeGreaterThan(clip.start);
          if (clip.glueTo) {
            expect(songIds.has(clip.glueTo), `${gameDir.name}/${file} ${clip.id} glueTo ${clip.glueTo}`).toBe(true);
          }
          if (clip.type === 'song') continue;
          expect(BARE_TITLES.has(clip.title), `${gameDir.name}/${file} ${clip.id}: ${clip.title}`).toBe(false);
          expect(clip.artist.length, `${gameDir.name}/${file} ${clip.id} artist`).toBeGreaterThan(0);
          const presented = presentClip({ ...clip, gameId: gameDir.name, stationId });
          const stationName = STATION_HOSTS[`${gameDir.name}/${stationId}`]?.station ?? '';
          if (presented.host && presented.subtitle && presented.host !== stationName) {
            expect(
              presented.subtitle.startsWith(`${presented.host} · `),
              `${gameDir.name}/${file} ${clip.id} host-prefixed subtitle: ${presented.subtitle}`,
            ).toBe(false);
          }
        }
      }
    }
  });
});
