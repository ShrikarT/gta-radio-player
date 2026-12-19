import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cueCapabilities, stationSplitsCues } from './cues';
import { clipEndAction, clipEndDelayMs, indexAtFileTime } from './playback';
import {
  buildMixtapeQueue,
  clipPlayRange,
  gluedTalkNote,
  gluedTalkTooltip,
  includesGluedTalk,
  itemSpan,
  resolveClipIdAlias,
  type CueClip,
  type QueueItem,
} from './queue';
import { glueRoleFromSpeech, stitchBroadcastClips } from './stitch';

const ROOT = join(import.meta.dirname, '..', '..');

function clip(partial: Partial<CueClip> & Pick<CueClip, 'id' | 'type' | 'start' | 'end'>): CueClip {
  return {
    gameId: 'vc',
    stationId: 'flash-fm',
    title: partial.title ?? partial.id,
    artist: partial.artist ?? 'Toni',
    hash: `h-${partial.id}`,
    text: partial.text ?? '',
    ...partial,
  };
}

describe('stitchBroadcastClips rules & invariants', () => {
  it('glues dj-tied and <12s contiguous DJ/ID/stinger fragments without altering song boundaries', () => {
    const input: CueClip[] = [
      clip({ id: 'r0-id', type: 'id', start: 0, end: 8, title: 'Flash FM — Station ID', text: 'You are on Flash FM.' }),
      clip({ id: 'r1-in', type: 'dj-tied', start: 8, end: 19, title: 'Toni intro · Out of Touch', glueTo: 'r1-song', glueRole: 'intro', text: 'Up next, Hall & Oates.' }),
      clip({ id: 'r1-song', type: 'song', start: 19, end: 219, title: 'Out of Touch', artist: 'Hall & Oates' }),
      clip({ id: 'r1-out', type: 'dj-tied', start: 219, end: 230, title: 'Toni outro · Out of Touch', glueTo: 'r1-song', glueRole: 'outro', text: 'That was Out of Touch.' }),
      clip({ id: 'r1-st', type: 'stinger', start: 230, end: 235, title: 'Flash FM — Bumper', text: 'Flash!' }),
      clip({ id: 'r2-song', type: 'song', start: 235, end: 420, title: 'Four Little Diamonds', artist: 'ELO' }),
    ];

    const { clips, aliases } = stitchBroadcastClips('vc', 'flash-fm', input);

    // Only the two songs remain; r0-id (8s) + r1-in glued to r1-song, r1-out glued to r1-song, r1-st (5s) glued to r2-song (intro preferred)
    expect(clips.map((c) => c.id)).toEqual(['r1-song', 'r2-song']);
    expect(clips[0]).toMatchObject({
      id: 'r1-song',
      start: 19,
      end: 219,
      introStart: 0,
      outroEnd: 230,
    });
    expect(clips[0].glued?.map((g) => `${g.id}:${g.role}`)).toEqual([
      'r0-id:intro',
      'r1-in:intro',
      'r1-out:outro',
    ]);
    expect(clips[1]).toMatchObject({
      id: 'r2-song',
      start: 235,
      end: 420,
      introStart: 230,
    });
    expect(clips[1].outroEnd).toBeUndefined();

    // Backward-compat aliases point all glued IDs to their host songs
    expect(aliases).toEqual({
      'r0-id': 'r1-song',
      'r1-in': 'r1-song',
      'r1-out': 'r1-song',
      'r1-st': 'r2-song',
    });
  });

  it('merges adjacent standalone dj-generic, id, stinger (gap <= 1.5s) and never merges across ad/promo/news/skit', () => {
    const input: CueClip[] = [
      clip({ id: 's1', type: 'song', start: 0, end: 180, title: 'Song One', artist: 'Artist A' }),
      clip({ id: 'd1', type: 'dj-generic', start: 180, end: 187, title: 'Toni · Traffic Joke', text: 'Traffic on Ocean Beach is crazy.' }),
      clip({ id: 'i1', type: 'id', start: 187.5, end: 195, title: 'Flash FM — Me Generation', text: 'Music for the Me Generation.' }),
      clip({ id: 'ad1', type: 'ad', start: 195, end: 225, title: 'Ad · Maibatsu', text: 'Buy a Monstrosity.' }),
      clip({ id: 'i2', type: 'id', start: 225, end: 233, title: 'Flash FM — Pure Hits', text: 'Pure 80s hits.' }),
      clip({ id: 'i3', type: 'id', start: 233, end: 241, title: 'Flash FM — Non-Stop', text: 'Flash FM nonstop.' }),
      clip({ id: 'pr1', type: 'promo', start: 241, end: 270, title: 'Promo · Fantasy', text: 'Win tickets.' }),
      clip({ id: 'nw1', type: 'news', start: 270, end: 295, title: 'Weazel News · Storm', text: 'Hurricane coming.' }),
      clip({ id: 'sk1', type: 'skit', start: 295, end: 315, title: 'Skit · Caller', text: 'Caller on line 1.' }),
      clip({ id: 'd2', type: 'dj-generic', start: 315, end: 320, title: 'Toni · Intro Lead', text: 'Here comes the next cut.' }),
      clip({ id: 'd3', type: 'stinger', start: 320, end: 324, title: 'Flash FM — Stinger', text: 'Flash!' }),
      clip({ id: 's2', type: 'song', start: 324, end: 500, title: 'Song Two', artist: 'Artist B' }),
    ];

    const { clips, aliases } = stitchBroadcastClips('vc', 'flash-fm', input);

    // d1 + i1 = 15s dj-generic; ad1 separate; i2 + i3 = 16s id; pr1, nw1, sk1 separate; d2 + d3 = 9s (<12s) -> glued as intro onto s2!
    expect(clips.map((c) => `${c.id}:${c.type}`)).toEqual([
      's1:song',
      'd1:dj-generic',
      'ad1:ad',
      'i2:id',
      'pr1:promo',
      'nw1:news',
      'sk1:skit',
      's2:song',
    ]);

    const djBreak = clips[1];
    expect(djBreak.start).toBe(180);
    expect(djBreak.end).toBe(195);
    expect(djBreak.title).toBe('Toni · Traffic Joke · Me Generation');
    expect(djBreak.text).toContain('Traffic on Ocean Beach');
    expect(djBreak.text).toContain('Me Generation');

    const idBreak = clips[3];
    expect(idBreak.type).toBe('id');
    expect(idBreak.start).toBe(225);
    expect(idBreak.end).toBe(241);

    const s2 = clips[7];
    expect(s2.introStart).toBe(315);
    expect(s2.start).toBe(324);

    // Transitive aliases: d2 and d3 both point directly to s2
    expect(aliases).toEqual({
      i1: 'd1',
      i3: 'i2',
      d2: 's2',
      d3: 's2',
    });
  });

  it('glues a back-announce onto the song it names, not the song that follows', () => {
    expect(glueRoleFromSpeech(
      "out of his ordinary. This was, hold on, we're going home.",
      { title: "Hold On, We're Going Home", artist: 'Drake' },
      { title: 'Girls', artist: 'TSHA' },
    )).toBe('outro');
    expect(glueRoleFromSpeech(
      'the literal mother of mothers, Madonna. Excuse me, are you loving? Flash FM!',
      { title: "Give Me All Your Luvin'", artist: 'Madonna' },
      { title: 'So Hot', artist: 'Prospa' },
    )).toBe('outro');
    expect(glueRoleFromSpeech(
      "Smokestack Lightnin'.",
      { title: "Smokestack Lightnin'", artist: "Howlin' Wolf" },
      { title: "Boogie Chillen'", artist: 'John Lee Hooker' },
    )).toBe('outro');
    expect(glueRoleFromSpeech('Up next, Girls.', { title: 'Hold On' }, { title: 'Girls' })).toBe('intro');
    // Names both songs: keep the labelled role (intro of the next song) until the audio is split.
    expect(glueRoleFromSpeech(
      'That was Hold On. Up next, Girls.',
      { title: 'Hold On', artist: 'Drake' },
      { title: 'Girls', artist: 'TSHA' },
    )).toBe('both');
    // Host drops the trailing e in Browne. The line also names Swindle, so it is both.
    expect(glueRoleFromSpeech(
      'Music from Swindle. But right now, this is Tom Brown.',
      { title: 'Forest Funk', artist: 'Swindle' },
      { title: 'Throw Down', artist: 'Tom Browne' },
    )).toBe('both');

    const holdOn: CueClip[] = [
      clip({ id: 'r14-song', type: 'song', start: 2700, end: 2851.766, title: "Hold On, We're Going Home", artist: 'Drake' }),
      clip({ id: 'r14-t0', type: 'dj-generic', start: 2851.766, end: 2859, title: 'DJ', text: "out of his ordinary. This was, hold on, we're going home." }),
      clip({ id: 'r15-song', type: 'song', start: 2859, end: 3000, title: 'Girls', artist: 'TSHA' }),
    ];
    const glued = stitchBroadcastClips('vi', 'flash-fm', holdOn);
    expect(glued.clips.find((c) => c.id === 'r15-song')?.introStart).toBeUndefined();
    expect(glued.clips.find((c) => c.id === 'r14-song')?.outroEnd).toBe(2859);
    expect(glued.aliases['r14-t0']).toBe('r14-song');

    const tiedWrong: CueClip[] = [
      clip({ id: 'r1-song', type: 'song', start: 100, end: 250.012, title: 'Like a Pimp', artist: 'David Banner' }),
      clip({
        id: 'r1-t0', type: 'dj-tied', start: 250.012, end: 259.1, title: 'DJ',
        glueTo: 'r2-song', glueRole: 'intro',
        text: "That was crazy time, shit done changed now though. Dirty South Classics, it don't get no better than this.",
      }),
      clip({ id: 'r2-song', type: 'song', start: 259.1, end: 400, title: "It's Goin' Down", artist: 'Yung Wun' }),
    ];
    const retargeted = stitchBroadcastClips('vi', 'dirty-south-classics', tiedWrong);
    expect(retargeted.aliases['r1-t0']).toBe('r1-song');
    expect(retargeted.clips.find((c) => c.id === 'r2-song')?.introStart).toBeUndefined();
  });

  it('strictly ships ZERO standalone dj-generic, dj-tied, id, or stinger rows < 12.0s across ALL 151 public/custom files', () => {
    const customRoot = join(ROOT, 'public', 'custom');
    const badLt12: string[] = [];
    const badAliases: string[] = [];
    let fileCount = 0;

    for (const gameDir of readdirSync(customRoot, { withFileTypes: true })) {
      if (!gameDir.isDirectory()) continue;
      for (const file of readdirSync(join(customRoot, gameDir.name))) {
        if (!file.endsWith('.json')) continue;
        fileCount += 1;
        const doc = JSON.parse(readFileSync(join(customRoot, gameDir.name, file), 'utf8')) as {
          clips: CueClip[];
          aliases?: Record<string, string>;
        };
        const ids = new Set(doc.clips.map((c) => c.id));
        for (const c of doc.clips) {
          const dur = c.end - c.start;
          if ((c.type === 'dj-generic' || c.type === 'dj-tied' || c.type === 'id' || c.type === 'stinger') && dur < 12.0) {
            badLt12.push(`${gameDir.name}/${file}:${c.id}(${c.type},${dur.toFixed(2)}s)`);
          }
          if (c.introStart !== undefined) expect(c.introStart).toBeLessThan(c.start);
          if (c.outroEnd !== undefined) expect(c.outroEnd).toBeGreaterThan(c.end);
        }
        for (const [oldId, targetId] of Object.entries(doc.aliases ?? {})) {
          if (!ids.has(targetId) || ids.has(oldId)) {
            badAliases.push(`${gameDir.name}/${file}:${oldId}->${targetId}`);
          }
        }
      }
    }

    expect(fileCount).toBe(151);
    expect(badLt12).toEqual([]);
    expect(badAliases).toEqual([]);
  });

  it('resolves every clip id shipped at 8d197ed and efb09e3', () => {
    const legacy = JSON.parse(readFileSync(join(ROOT, 'src/custom/legacy-ids.json'), 'utf8')) as Record<string, string[]>;
    const unresolved: string[] = [];
    let checked = 0;
    for (const [station, ids] of Object.entries(legacy)) {
      const [game, id] = station.split('/');
      const doc = JSON.parse(readFileSync(join(ROOT, 'public/custom', game, `${id}.json`), 'utf8')) as {
        clips: CueClip[];
        aliases?: Record<string, string>;
      };
      for (const clipId of ids) {
        checked += 1;
        const resolved = resolveClipIdAlias(doc.clips, clipId, doc.aliases);
        if (!doc.clips.some((c) => c.id === resolved)) unresolved.push(`${station}:${clipId}`);
      }
    }
    expect(checked).toBeGreaterThan(4000);
    expect(unresolved).toEqual([]);
  });
});

describe('glued talk playback ranges, filter toggles, and alias resolution', () => {
  const gluedSong = clip({
    id: 'r2-song',
    type: 'song',
    start: 100,
    end: 300,
    introStart: 85,
    outroEnd: 312,
    title: 'Four Little Diamonds',
    artist: 'ELO',
    glued: [
      { id: 'r2-h0', type: 'dj-tied', role: 'intro', start: 85, end: 100, title: 'Toni intro · Four Little Diamonds', text: 'Next up ELO!' },
      { id: 'r2-t0', type: 'dj-tied', role: 'outro', start: 300, end: 312, title: 'Toni outro · Four Little Diamonds', text: 'That was ELO!' },
    ],
  });

  it('keeps Songs-only strictly [clip.start, clip.end] while Full radio / Songs+DJ use [introStart, outroEnd]', () => {
    expect(includesGluedTalk('songs')).toBe(false);
    expect(includesGluedTalk('songs-dj')).toBe(true);
    expect(includesGluedTalk('full')).toBe(true);
    expect(includesGluedTalk({ dj: false, ads: true, ids: true, promos: true })).toBe(false);
    expect(includesGluedTalk({ dj: true, ads: false, ids: false, promos: false })).toBe(true);

    expect(clipPlayRange(gluedSong, false)).toEqual({ start: 100, end: 300 });
    expect(itemSpan(gluedSong, false)).toBe(200);

    expect(clipPlayRange(gluedSong, true)).toEqual({ start: 85, end: 312 });
    expect(itemSpan(gluedSong, true)).toBe(227);

    expect(gluedTalkNote(gluedSong)).toBe('+DJ intro & outro');
    expect(gluedTalkTooltip(gluedSong)).toContain('DJ intro: Next up ELO!');
    expect(gluedTalkTooltip(gluedSong)).toContain('DJ outro: That was ELO!');

    // Station with ONLY glued talk still exposes DJ capability and splitCues
    expect(stationSplitsCues([gluedSong])).toBe(true);
    expect(cueCapabilities([gluedSong]).dj).toBe(true);
    expect(cueCapabilities([gluedSong]).splitCues).toBe(true);
  });

  it('handles filter toggle, seek, progress, warmNext, and armEnd across [effectiveStart, effectiveEnd]', () => {
    const song2 = clip({ id: 'r3-song', type: 'song', start: 320, end: 500, introStart: 312 });
    const map = new Map<string, CueClip>([
      ['vc/flash-fm:r2-song', gluedSong],
      ['vc/flash-fm:r3-song', song2],
    ]);
    const queue: QueueItem[] = [
      { gameId: 'vc', stationId: 'flash-fm', clipId: 'r2-song', key: 'vc/flash-fm:r2-song' },
      { gameId: 'vc', stationId: 'flash-fm', clipId: 'r3-song', key: 'vc/flash-fm:r3-song' },
    ];

    // Inside glued intro [85, 100): Full radio matches r2-song; Songs-only sees upcoming r2-song and clamps to clip.start (100)
    expect(indexAtFileTime(map, queue, 90, true)).toBe(0);
    expect(indexAtFileTime(map, queue, 90, false)).toBe(0);
    const songsRange = clipPlayRange(gluedSong, false);
    expect(90 >= songsRange.start && 90 < songsRange.end).toBe(false);

    // Inside [clip.start, clip.end]: both modes match r2-song without seeking (150 == start + offset)
    expect(indexAtFileTime(map, queue, 150, true)).toBe(0);
    expect(indexAtFileTime(map, queue, 150, false)).toBe(0);
    expect(150 - clipPlayRange(gluedSong, true).start).toBe(65);
    expect(150 - clipPlayRange(gluedSong, false).start).toBe(50);

    // armEnd / clipEndAction respect outroEnd when DJs included, and clip.end in Songs-only
    expect(clipEndAction(305, songsRange.start, songsRange.end)).toBe('advance');
    const fullRange = clipPlayRange(gluedSong, true);
    expect(clipEndAction(305, fullRange.start, fullRange.end)).toBe('rearm');
    expect(clipEndAction(312, fullRange.start, fullRange.end)).toBe('advance');
    expect(clipEndDelayMs(0, itemSpan(gluedSong, true), 1)).toBe(227_000);
    expect(clipEndDelayMs(0, itemSpan(gluedSong, false), 1)).toBe(200_000);

    // warmNext #t uses effectiveStart
    expect(Math.floor(clipPlayRange(song2, true).start)).toBe(312);
    expect(Math.floor(clipPlayRange(song2, false).start)).toBe(320);
  });

  it('resolves legacy/merged clip IDs via aliases and glued metadata in buildMixtapeQueue', () => {
    const djBreak = clip({ id: 'd1', type: 'dj-generic', start: 400, end: 420, title: 'Toni · Combined Banter' });
    const catalogs = new Map<string, readonly CueClip[]>([
      ['vc/flash-fm', [gluedSong, djBreak]],
    ]);
    const aliases = new Map<string, Readonly<Record<string, string>>>([
      ['vc/flash-fm', { 'r2-h0': 'r2-song', 'r2-t0': 'r2-song', 'd2': 'd1' }],
    ]);

    expect(resolveClipIdAlias([gluedSong, djBreak], 'r2-h0', aliases.get('vc/flash-fm'))).toBe('r2-song');
    expect(resolveClipIdAlias([gluedSong, djBreak], 'd2', aliases.get('vc/flash-fm'))).toBe('d1');

    // Old glued intro ID ('r2-h0') + host song ('r2-song') deduplicate to one host clip, plus merged DJ break ('d2' -> 'd1')
    const mixQueue = buildMixtapeQueue(
      catalogs,
      [
        { gameId: 'vc', stationId: 'flash-fm', clipId: 'r2-h0' },
        { gameId: 'vc', stationId: 'flash-fm', clipId: 'r2-song' },
        { gameId: 'vc', stationId: 'flash-fm', clipId: 'd2' },
      ],
      'in-order',
      1,
      aliases,
    );
    expect(mixQueue.map((item) => item.clipId)).toEqual(['r2-song', 'd1']);
  });

  it('keeps the round-2 song edges and drops the false splits', () => {
    const doc = (game: string, station: string) => JSON.parse(
      readFileSync(join(ROOT, 'public/custom', game, `${station}.json`), 'utf8'),
    ) as { clips: CueClip[]; aliases?: Record<string, string> };
    const love = doc('iv', 'the-beat-102-7').clips.find((c) => c.id === 'r22-song');
    expect(love && love.start <= 4175.1 && love.start > 4170).toBe(true);
    const goin = doc('vi', 'dirty-south-classics');
    const young = goin.clips.find((c) => c.id === 'r2-song');
    expect(young && young.end <= 484.2).toBe(true);
    const head = doc('gta3', 'head-radio');
    expect(head.clips.some((c) => c.id === 'r2b-song' || c.id === 'r2-t0')).toBe(false);
    expect(head.aliases?.['r2b-song']).toBe('r2-song');
    expect(head.aliases?.['r2-t0']).toBe('r2-song');
    expect((head.clips.find((c) => c.id === 'r2-song')?.end ?? 0) > 360).toBe(true);
    const mau5 = doc('ctw', 'deadmau5');
    expect(mau5.clips.some((c) => c.id === 'r7-song')).toBe(false);
    expect(mau5.aliases?.['r7-song']).toBe('r6-song');
    const titled: string[] = [];
    const customRoot = join(ROOT, 'public', 'custom');
    for (const gameDir of readdirSync(customRoot, { withFileTypes: true })) {
      if (!gameDir.isDirectory()) continue;
      for (const file of readdirSync(join(customRoot, gameDir.name))) {
        if (!file.endsWith('.json')) continue;
        const station = JSON.parse(readFileSync(join(customRoot, gameDir.name, file), 'utf8')) as { clips: CueClip[] };
        for (const clip of station.clips) {
          if (/Unconfirmed\b/i.test(clip.title) && /\(\d/.test(clip.title)) titled.push(`${gameDir.name}/${clip.id}`);
        }
      }
    }
    expect(titled).toEqual([]);
  });
});
