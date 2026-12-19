import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { catchUp } from '../audio-math';
import { games } from '../data/stations';
import {
  clipEndAction,
  clipEndDelayMs,
  effectiveFilter,
  formatSleepRemaining,
  fileTimeMatchesTarget,
  indexAtFileTime,
  isAbortedMediaError,
  isSleepDue,
  nextIndexOnAdvance,
  sameFileTuneAction,
  shouldSeekFile,
  shouldWarmFile,
  warmTargets,
  shuffleWrapIndex,
  sleepDeadlineMs,
  songSlug,
  stableSongKey,
  uniqueSongHash,
} from './playback';
import { buildStationQueue } from './queue';
import { cuesFromTracklist } from './cues';
import { prepareLabeledClips, prepareVcClips, presentClip, type LabelClip } from './present';
import { stitchBroadcastClips } from './stitch';
import { migrateMixtape, parseSaved } from './store';
import type { CueClip, QueueItem } from './queue';

function clip(partial: Partial<CueClip> & Pick<CueClip, 'id' | 'type' | 'start' | 'end'>): CueClip {
  return {
    gameId: 'vc',
    stationId: 'flash-fm',
    title: partial.title ?? partial.id,
    artist: partial.artist ?? 'Flash FM',
    hash: 'h',
    ...partial,
  };
}

describe('custom playback decisions', () => {
  it('does not re-seek when the next clip in the same file is already under the playhead', () => {
    expect(shouldSeekFile(120, 120.2)).toBe(false);
    expect(shouldSeekFile(120, 121)).toBe(true);
    expect(shouldSeekFile(null, 10)).toBe(true);
  });

  it('warms a preload only for a different recording', () => {
    expect(shouldWarmFile('abc', 'abc')).toBe(false);
    expect(shouldWarmFile('abc', 'def')).toBe(true);
    expect(shouldWarmFile(null, 'def')).toBe(true);
  });

  it('does not prefetch the open recording, or anything, until that recording is playing', () => {
    expect(warmTargets({ playingYt: 'abc', playingReady: false, nextYt: 'def', prevYt: 'ghi' })).toEqual({ next: null, prev: null });
    expect(warmTargets({ playingYt: 'abc', playingReady: true, nextYt: 'abc', prevYt: 'abc' })).toEqual({ next: null, prev: null });
    expect(warmTargets({ playingYt: 'abc', playingReady: true, nextYt: 'def', prevYt: 'ghi' })).toEqual({ next: 'def', prev: null });
    expect(warmTargets({ playingYt: 'abc', playingReady: true, nextYt: 'abc', prevYt: 'ghi' })).toEqual({ next: null, prev: 'ghi' });
  });

  it('schedules the clip end from the time still left', () => {
    expect(clipEndDelayMs(10, 40)).toBe(30000);
    expect(clipEndDelayMs(10, 40, 2)).toBe(15000);
    expect(clipEndDelayMs(0, 3, 1)).toBe(3000);
  });

  it('keeps Live catch-up moving while a Custom seek stays exact in the player', () => {
    expect(catchUp(53, 4000, 3000, false)).toBe(57);
  });

  it('continues a filter change from the current place in the recording', () => {
    const songs = [
      clip({ id: 'a', type: 'song', start: 0, end: 30 }),
      clip({ id: 'b', type: 'song', start: 40, end: 80 }),
    ];
    const map = new Map(songs.map((item) => [`flash-fm:${item.id}`, item]));
    const queue: QueueItem[] = songs.map((item) => ({ gameId: 'vc', stationId: 'flash-fm', clipId: item.id, key: `flash-fm:${item.id}` }));
    expect(indexAtFileTime(map, queue, 50)).toBe(1);
    expect(indexAtFileTime(map, queue, 10)).toBe(0);
    const shuffledSongs = [
      clip({ id: 'a', type: 'song', start: 0, end: 30 }),
      clip({ id: 'b', type: 'song', start: 40, end: 80 }),
      clip({ id: 'c', type: 'song', start: 100, end: 140 }),
    ];
    const shuffledMap = new Map(shuffledSongs.map((item) => [`flash-fm:${item.id}`, item]));
    const shuffled: QueueItem[] = ['c', 'a', 'b'].map((id) => ({ gameId: 'vc', stationId: 'flash-fm', clipId: id, key: `flash-fm:${id}` }));
    expect(indexAtFileTime(shuffledMap, shuffled, 35)).toBe(2);
    expect(indexAtFileTime(shuffledMap, shuffled, 50)).toBe(2);
    expect(indexAtFileTime(shuffledMap, shuffled, 90)).toBe(0);
  });

  it('does not end a clip until the playhead reaches it', () => {
    expect(clipEndAction(25, 0, 30)).toBe('rearm');
    expect(clipEndAction(30, 0, 30)).toBe('advance');
    expect(clipEndAction(null, 0, 30)).toBe('wait');
    expect(clipEndAction(10, 40, 80)).toBe('wait');
  });

  it('keeps an unsplit station on the full broadcast when songs-only is saved', () => {
    expect(effectiveFilter(true, 'songs')).toBe('songs');
    expect(effectiveFilter(false, 'songs')).toBe('full');
    const clips = [
      clip({ id: 'id0', stationId: 'k-dst', type: 'id', start: 0, end: 9, title: 'K-DST Intro', artist: 'K-DST' }),
      clip({ id: 's1', stationId: 'k-dst', type: 'song', start: 9, end: 196, title: 'Some Kind of Wonderful', artist: 'Grand Funk Railroad' }),
    ];
    const filtered = buildStationQueue(clips, 'in-order', 'songs', 1).map((item) => item.clipId);
    const played = buildStationQueue(clips, 'in-order', effectiveFilter(false, 'songs'), 1).map((item) => item.clipId);
    expect(filtered).toEqual(['s1']);
    expect(played).toEqual(['id0', 's1']);
  });

  it('does not restart a shuffle pass on the song that just finished', () => {
    const queue = [{ key: 'flash-fm:a' }, { key: 'flash-fm:b' }];
    expect(shuffleWrapIndex(queue, 'flash-fm:a', 1)).toBe(1);
    expect(shuffleWrapIndex(queue, 'flash-fm:b', 1)).toBe(0);
  });

  it('builds a stable song id and migrates a positional heart', () => {
    expect(stableSongKey('flash-fm', 'Hall & Oates', 'Out of Touch')).toBe('flash-fm:hall-and-oates-out-of-touch');
    expect(songSlug('Hall & Oates', 'Out of Touch')).toBe('hall-and-oates-out-of-touch');
    const song = clip({ id: 'r1-song', type: 'song', start: 0, end: 10, title: 'Out of Touch', artist: 'Hall & Oates' });
    const migrated = migrateMixtape(
      [{ gameId: 'vc', stationId: 'flash-fm', clipId: 'r1-song' }],
      new Map([['vc/flash-fm:r1-song', song]]),
    );
    expect(migrated).toEqual([{ gameId: 'vc', stationId: 'flash-fm', clipId: 'hall-and-oates-out-of-touch' }]);
    const saved = parseSaved(JSON.stringify({ schema: 2, mode: 'custom', stationId: 'wildstyle', mixtape: [], index: 2, offset: 4 }));
    expect(saved.schema).toBe(4);
    expect(saved.gameId).toBe('vc');
    expect(saved.index).toBe(2);
    expect(saved.offset).toBe(4);
  });

  it('computes sleep deadlines, countdowns, and repeat advance targets', () => {
    expect(sleepDeadlineMs('off', 1000)).toBe(0);
    expect(sleepDeadlineMs('end-of-song', 1000)).toBe(0);
    expect(sleepDeadlineMs('15', 1000)).toBe(1000 + 15 * 60_000);
    expect(isSleepDue('15', 10_000, 9_999, false)).toBe(false);
    expect(isSleepDue('15', 10_000, 10_000, false)).toBe(true);
    expect(isSleepDue('end-of-song', 0, 10_000, false)).toBe(false);
    expect(isSleepDue('end-of-song', 0, 10_000, true)).toBe(true);
    expect(formatSleepRemaining(65_000, 5_000)).toBe('1:00');
    expect(formatSleepRemaining(64_200, 5_000)).toBe('1:00');

    expect(nextIndexOnAdvance(2, 3, 'all')).toBe(0);
    expect(nextIndexOnAdvance(1, 3, 'one')).toBe(1);
    expect(nextIndexOnAdvance(1, 3, 'off')).toBe(2);
    expect(nextIndexOnAdvance(2, 3, 'off')).toBeNull();
  });
});

describe('vice city presentation', () => {
  it('never shows truncated speech as the row title', () => {
    const bad = clip({
      id: 'r0-id',
      type: 'id',
      start: 0,
      end: 53,
      title: 'If nobody understands you, we do. Slash FM, musi',
    });
    const view = presentClip(bad);
    expect(view.title).toBe('Flash FM — Music for the Me Generation');
    expect(view.host).toBe('Toni');
    expect(view.badge).toBe('ID');
    expect(view.title).not.toMatch(/Slash FM|musi/);
    expect(view.tooltip).toContain('Slash FM');
  });

  it('labels ads and promos instead of raw lines', () => {
    const ad = presentClip(clip({ id: 'r16-h0', type: 'ad', start: 0, end: 4, title: 'Giggle cream! It makes dessert funny.' }));
    expect(ad.title).toBe('Ad · Giggle Cream');
    expect(ad.badge).toBe('AD');
    const promo = presentClip(clip({ id: 'r1-t0', type: 'promo', start: 0, end: 15, title: 'Flash Fantasy Giveaway' }));
    expect(promo.badge).toBe('PROMO');
    expect(promo.title).toBe('Promo · Flash Fantasy Giveaway');
    const dj = presentClip(
      clip({ id: 'r2-h0', type: 'dj-tied', start: 0, end: 8, title: 'Dance Hall Days', glueTo: 'r2-song', glueRole: 'intro' }),
      new Map([['r2-song', clip({ id: 'r2-song', type: 'song', start: 8, end: 40, title: 'Dance Hall Days', artist: 'Wang Chung' })]]),
    );
    expect(dj.title).toBe('Toni intro · Dance Hall Days');
    expect(dj.host).toBe('Toni');
    expect(dj.badge).toBe('DJ');
  });

  it('folds the named Vice City fragments and retitles the rest with specific host/brand labels', () => {
    if (!existsSync('data/labels/vc/fever-105.json')) return;
    const fever = JSON.parse(readFileSync('data/labels/vc/fever-105.json', 'utf8')) as { clips: LabelClip[] };
    const feverCues = prepareVcClips('fever-105', fever.clips);
    expect(feverCues.some((clip) => clip.id === 'r9-t0' || clip.id === 'r10-t0' || clip.id === 'r13-t0')).toBe(false);
    const law = feverCues.find((clip) => clip.id === 'r3-t0');
    expect(law?.type).toBe('ad');
    expect(law?.title).toBe('Ad · Delio & Furex Law Firm');
    expect(feverCues.find((clip) => clip.id === 'r0-id')?.title).toBe("Fever 105 — Vice City's Soul & Disco");
    expect(feverCues.find((clip) => clip.id === 'r0-id')?.artist).toBe('Oliver Biscuit');

    const flash = JSON.parse(readFileSync('data/labels/vc/flash-fm.json', 'utf8')) as { clips: LabelClip[] };
    const flashCues = prepareVcClips('flash-fm', flash.clips);
    expect(flashCues.find((clip) => clip.id === 'r1-t0')).toMatchObject({ type: 'promo' });
    expect(flashCues.find((clip) => clip.id === 'r1-t0')?.title).toBe('Promo · Flash Fantasy Giveaway');
    expect(flashCues.some((clip) => clip.id === 'r7-t0')).toBe(false);
    const jingle = flashCues.find((clip) => clip.id === 'r8-h0');
    expect(jingle?.type).toBe('id');
    expect(jingle && jingle.end - jingle.start).toBeGreaterThan(10);
    expect(flashCues.find((clip) => clip.id === 'r0-id')?.title).toBe('Flash FM — If nobody understands you, we do');

    for (const station of ['fever-105', 'flash-fm', 'wave-103', 'emotion-98-3', 'wildstyle', 'v-rock', 'radio-espantoso']) {
      const doc = JSON.parse(readFileSync(`data/labels/vc/${station}.json`, 'utf8')) as { clips: LabelClip[] };
      for (const clip of prepareVcClips(station, doc.clips)) {
        if (clip.type === 'song') continue;
        expect(clip.title, `${station} ${clip.id}`).not.toMatch(/Slash FM|Beaver 105|Fellando Martinez|Merk prostate/);
        expect(clip.title, `${station} ${clip.id}`).not.toMatch(/^(Station ID|DJ|Ad|Promo|Skit|News|Clip)$/);
        expect(clip.artist.length, `${station} ${clip.id}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('same-file skip decisions', () => {
  it('seeks when the file is already open and holds the load while the header is still coming in', () => {
    expect(sameFileTuneAction({
      sameUrl: true, forceReload: false, hasError: false, srcAssigned: true, haveMetadata: true,
    })).toBe('seek');
    expect(sameFileTuneAction({
      sameUrl: true, forceReload: false, hasError: false, srcAssigned: true, haveMetadata: false,
    })).toBe('hold');
    expect(sameFileTuneAction({
      sameUrl: false, forceReload: false, hasError: false, srcAssigned: true, haveMetadata: true,
    })).toBe('reload');
    expect(sameFileTuneAction({
      sameUrl: true, forceReload: true, hasError: false, srcAssigned: true, haveMetadata: false,
    })).toBe('reload');
    expect(sameFileTuneAction({
      sameUrl: true, forceReload: false, hasError: true, srcAssigned: true, haveMetadata: false,
    })).toBe('reload');
    expect(isAbortedMediaError(1)).toBe(true);
    expect(isAbortedMediaError(2)).toBe(false);
    expect(isAbortedMediaError(undefined)).toBe(false);
  });

  it('treats a playhead still on the previous clip as not landed', () => {
    expect(fileTimeMatchesTarget(3925, 3962.74)).toBe(false);
    expect(fileTimeMatchesTarget(3963.1, 3962.74)).toBe(true);
    expect(fileTimeMatchesTarget(null, 10)).toBe(false);
  });
});

describe('published cue files', () => {
  it('gives every San Andreas cue a unique hash instead of tracklist', () => {
    const used = new Set<string>();
    expect(uniqueSongHash('Dazz Band', 'Let It Whip', used)).toBe('dazz-band-let-it-whip');
    expect(uniqueSongHash('Dazz Band', 'Let It Whip', used)).toBe('dazz-band-let-it-whip-2');
    for (const file of readdirSync('public/custom/sa')) {
      const doc = JSON.parse(readFileSync(`public/custom/sa/${file}`, 'utf8')) as { clips: { id: string; hash: string; title: string; start: number; end: number }[] };
      const hashes = doc.clips.map((clip) => clip.hash);
      expect(new Set(hashes).size, file).toBe(hashes.length);
      expect(hashes, file).not.toContain('tracklist');
      for (const clip of doc.clips) expect(clip.hash, `${file} ${clip.id}`).not.toMatch(/^(s\d+|id\d+)$/);
    }
    const bounce = JSON.parse(readFileSync('public/custom/sa/bounce-fm.json', 'utf8')) as { clips: { title: string; start: number; end: number; hash: string }[] };
    expect(bounce.clips.find((clip) => clip.title === 'Let It Whip')?.hash).toBe('dazz-band-let-it-whip');
    // Those length checks need the label files this player does not ship. The cues here are the heard cuts.
    if (!existsSync('data/labels/sa/bounce-fm.json')) return;
    const whip = bounce.clips.find((clip) => clip.title === 'Let It Whip');
    const sfur = JSON.parse(readFileSync('public/custom/sa/sf-ur.json', 'utf8')) as { clips: { title: string; start: number; end: number; hash: string }[] };
    const rhythm = sfur.clips.find((clip) => clip.title === 'I Need A Rhythm');
    const los = JSON.parse(readFileSync('public/custom/sa/radio-los-santos.json', 'utf8')) as { clips: { title: string; start: number; end: number; hash: string }[] };
    const raza = los.clips.find((clip) => clip.title === 'La Raza');
    expect(whip && whip.end > whip.start && whip.end - whip.start <= 32).toBe(true);
    expect(rhythm).toBeUndefined();
    expect(raza && raza.end - raza.start >= 170).toBe(true);
    expect(los.clips.find((clip) => clip.title === 'Guerillas in tha Mist')?.start).toBe(3625);
  });

  it('copies San Andreas starts and ends from the tracklist timestamps', () => {
    const lists = JSON.parse(readFileSync('src/data/tracklists.json', 'utf8')) as Record<string, { tracks: { t: number; title: string }[] }>;
    const sa = games.find((game) => game.id === 'sa');
    expect(sa).toBeTruthy();
    for (const id of ['bounce-fm', 'sf-ur', 'radio-los-santos', 'radio-x']) {
      const station = sa!.stations.find((item) => item.id === id);
      expect(station && 'duration' in station).toBe(true);
      if (!station || !('duration' in station)) continue;
      const tracks = lists[`sa/${id}`]?.tracks ?? [];
      const doc = JSON.parse(readFileSync(`public/custom/sa/${id}.json`, 'utf8')) as { clips: { id: string; title: string; start: number; end: number }[] };
      const labelPath = `data/labels/sa/${id}.json`;
      if (!existsSync(labelPath)) continue;
      if (existsSync(labelPath)) {
        const label = JSON.parse(readFileSync(labelPath, 'utf8')) as { clips: LabelClip[] };
        const prepared = prepareLabeledClips('sa', id, label.clips);
        const { clips: stitched } = stitchBroadcastClips('sa', id, prepared);
        const round3 = (n: number) => Math.round(n * 1000) / 1000;
        expect(doc.clips.map((clip) => ({ title: clip.title, start: clip.start, end: clip.end }))).toEqual(
          stitched.map((clip) => ({ title: clip.title, start: round3(clip.start), end: round3(clip.end) })),
        );
      } else {
        const built = cuesFromTracklist(tracks, station.duration, station.name, 'skip' in station ? station.skip : undefined);
        expect(doc.clips.map((clip) => ({ title: clip.title, start: clip.start, end: clip.end }))).toEqual(
          built.cues.map((clip) => ({ title: clip.title, start: clip.start, end: clip.end })),
        );
      }
    }
  });

  it('names labeled clips from any game without putting the transcript in the title', () => {
    const clips: LabelClip[] = [
      { id: 'r0-id', type: 'id', start: 0, end: 8, title: 'yo this is k dst raw', artist: 'K-DST', hash: 'a', text: 'yo this is k dst raw' },
      { id: 'r1-h0', type: 'dj-tied', start: 8, end: 14, title: 'Some Kind of Wonderful', artist: 'Grand Funk Railroad', hash: 'b', text: 'next up some kind of wonderful', glueTo: 'r1-song', glueRole: 'intro' },
      { id: 'r1-song', type: 'song', start: 14, end: 180, title: 'Some Kind of Wonderful', artist: 'Grand Funk Railroad', hash: 'c' },
      { id: 'r1-t0', type: 'ad', start: 180, end: 200, title: 'call weazel now', artist: 'K-DST', hash: 'd', text: 'call weazel now' },
      { id: 'r2-glitch', type: 'dj-generic', start: 200, end: 202, title: 'uh', artist: 'K-DST', hash: 'e', text: 'uh' },
    ];
    const out = prepareLabeledClips('sa', 'k-dst', clips);
    expect(out.map((clip) => clip.title)).toEqual([
      'K-DST — The Dust — Classic Rock',
      'Tommy "The Nightmare" Smith intro · Some Kind of Wonderful',
      'Some Kind of Wonderful',
      'Ad · Weazel News',
    ]);
    expect(out.every((clip) => clip.gameId === 'sa' && clip.end - clip.start >= 5 && clip.artist.length > 0)).toBe(true);
    expect(out.some((clip) => clip.title.includes('yo this is'))).toBe(false);
    expect(out.find((clip) => clip.type === 'id')?.text).toContain('k dst');
  });

  it('names the merged Vice City clips from the label timestamps they absorb', () => {
    if (!existsSync('data/labels/vc/fever-105.json')) return;
    const load = (station: string) => (JSON.parse(readFileSync(`data/labels/vc/${station}.json`, 'utf8')) as { clips: LabelClip[] }).clips;
    const at = (rows: LabelClip[], id: string): LabelClip => {
      const clip = rows.find((item) => item.id === id);
      if (!clip) throw new Error(id);
      return clip;
    };
    const feverSrc = load('fever-105');
    const fever = prepareVcClips('fever-105', feverSrc);
    expect(fever.some((clip) => clip.id === 'r9-t0' || clip.id === 'r10-t0' || clip.id === 'r13-t0')).toBe(false);
    expect(fever.find((clip) => clip.id === 'r9-song')).toMatchObject({
      title: 'Shame',
      start: at(feverSrc, 'r9-song')!.start,
      end: at(feverSrc, 'r9-t0')!.end,
    });
    expect(fever.find((clip) => clip.id === 'r3-t0')).toMatchObject({
      id: 'r3-t0',
      type: 'ad',
      title: 'Ad · Delio & Furex Law Firm',
      artist: 'Fever 105 · Commercial',
      start: at(feverSrc, 'r3-t0')!.start,
      end: at(feverSrc, 'r3-t0')!.end,
    });
    expect(fever.find((clip) => clip.id === 'r0-id')).toMatchObject({
      id: 'r0-id',
      title: "Fever 105 — Vice City's Soul & Disco",
      artist: 'Oliver Biscuit',
      start: at(feverSrc, 'r0-id')!.start,
      end: at(feverSrc, 'r0-id')!.end,
    });

    const flashSrc = load('flash-fm');
    const flash = prepareVcClips('flash-fm', flashSrc);
    expect(flash.find((clip) => clip.id === 'r1-t0')).toMatchObject({
      id: 'r1-t0',
      type: 'promo',
      title: 'Promo · Flash Fantasy Giveaway',
      artist: 'Toni',
      start: at(flashSrc, 'r1-t0')!.start,
      end: at(flashSrc, 'r1-t0')!.end,
    });
    expect(flash.some((clip) => clip.id === 'r7-t0')).toBe(false);
    expect(flash.find((clip) => clip.id === 'r8-h0')).toMatchObject({
      id: 'r8-h0',
      type: 'id',
      artist: 'Toni',
      start: at(flashSrc, 'r7-t0')!.start,
      end: at(flashSrc, 'r8-h0')!.end,
    });
    expect(flash.find((clip) => clip.id === 'r8-h0')?.title).toMatch(/^Flash FM — /);
    expect(flash.find((clip) => clip.id === 'r0-id')).toMatchObject({
      title: 'Flash FM — If nobody understands you, we do',
      artist: 'Toni',
      start: at(flashSrc, 'r0-id')!.start,
      end: at(flashSrc, 'r0-id')!.end,
    });

    const rockSrc = load('v-rock');
    const rock = prepareVcClips('v-rock', rockSrc);
    expect(rock.some((clip) => clip.id === 'r10-t0')).toBe(false);
    for (const id of ['r2-song', 'r3-song', 'r5-song']) {
      const src = at(rockSrc, id)!;
      expect(rock.find((clip) => clip.id === id)).toMatchObject({ id, title: src.title, start: src.start, end: src.end });
    }
    expect(rock.find((clip) => clip.id === 'r11-song')).toMatchObject({
      title: at(rockSrc, 'r11-song')!.title,
      start: at(rockSrc, 'r10-t0')!.start,
      end: at(rockSrc, 'r11-song')!.end,
    });

    const wildSrc = load('wildstyle');
    const wild = prepareVcClips('wildstyle', wildSrc);
    expect(wild.some((clip) => clip.id === 'r5-t0')).toBe(false);
    expect(wild.find((clip) => clip.id === 'r6-song')).toMatchObject({
      title: at(wildSrc, 'r6-song')!.title,
      start: at(wildSrc, 'r6-song')!.start,
      end: at(wildSrc, 'r6-song')!.end,
    });
  });

  it('ships Vice City titles without raw truncated transcripts or bare generic labels', () => {
    for (const file of readdirSync('public/custom/vc')) {
      const doc = JSON.parse(readFileSync(`public/custom/vc/${file}`, 'utf8')) as {
        clips: { type: string; title: string; artist: string; id: string }[];
      };
      for (const clip of doc.clips) {
        expect(clip.title, `${file} ${clip.id}`).not.toMatch(/Slash FM|Beaver 105|Fellando Martinez|Merk prostate/);
        if (clip.type !== 'song') {
          expect(clip.title, `${file} ${clip.id}`).not.toMatch(/^(Station ID|DJ|Ad|Promo|Skit|News|Clip)$/);
          expect(clip.artist.length, `${file} ${clip.id}`).toBeGreaterThan(0);
        }
      }
    }
    const flash = JSON.parse(readFileSync('public/custom/vc/flash-fm.json', 'utf8')) as { clips: { id: string; type: string }[] };
    expect(flash.clips.find((clip) => clip.id === 'r1-t0')?.type).toBe('promo');
    expect(flash.clips.some((clip) => clip.id === 'r7-t0')).toBe(false);
    const fever = JSON.parse(readFileSync('public/custom/vc/fever-105.json', 'utf8')) as { clips: { id: string }[] };
    expect(fever.clips.some((clip) => clip.id === 'r9-t0' || clip.id === 'r10-t0' || clip.id === 'r13-t0')).toBe(false);
  });
});
