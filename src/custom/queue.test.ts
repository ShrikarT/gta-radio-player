import { describe, expect, it } from 'vitest';
import {
  breaksForFilter,
  buildMixtapeQueue,
  buildStationQueue,
  clipAllowed,
  consumePlaybackNext,
  enqueueUpNext,
  isCustomStation,
  moveItem,
  presetForBreaks,
  shuffleRepeatsEarly,
  songGroups,
  type CueClip,
  type QueueItem,
} from './queue';
import {
  CUSTOM_SCHEMA,
  DEFAULT_SAVED,
  parseMixtapeImport,
  parseSaved,
  parseUpNext,
  serializeMixtapeExport,
  serializeSaved,
  serializeUpNext,
} from './store';

function clip(partial: Partial<CueClip> & Pick<CueClip, 'id' | 'type' | 'start' | 'end'>): CueClip {
  return {
    gameId: 'vc',
    stationId: 'fever-105',
    title: partial.id,
    artist: 'Artist',
    hash: partial.id.padEnd(64, 'a'),
    ...partial,
  };
}

const station: CueClip[] = [
  clip({ id: 'lead-id', type: 'id', start: 0, end: 8 }),
  clip({ id: 's1-in', type: 'dj-tied', start: 8, end: 12, glueTo: 's1', glueRole: 'intro' }),
  clip({ id: 's1', type: 'song', start: 12, end: 40, title: 'One', artist: 'A' }),
  clip({ id: 's1-out', type: 'dj-tied', start: 40, end: 46, glueTo: 's1', glueRole: 'outro' }),
  clip({ id: 'ad', type: 'ad', start: 46, end: 60 }),
  clip({ id: 's2', type: 'song', start: 60, end: 90, title: 'Two', artist: 'B' }),
  clip({ id: 'dj', type: 'dj-generic', start: 90, end: 96 }),
  clip({ id: 's3-in', type: 'dj-tied', start: 96, end: 100, glueTo: 's3', glueRole: 'intro' }),
  clip({ id: 's3', type: 'song', start: 100, end: 130, title: 'Three', artist: 'C' }),
];

describe('custom queue', () => {
  it('offers Custom on music stations and not on talk or podcasts', () => {
    expect(isCustomStation('vc', 'flash-fm')).toBe(true);
    expect(isCustomStation('vcs', 'flash-fm')).toBe(true);
    expect(isCustomStation('vi', 'flash-fm')).toBe(true);
    expect(isCustomStation('gta3', 'head-radio')).toBe(true);
    expect(isCustomStation('vc', 'k-chat')).toBe(false);
    expect(isCustomStation('sa', 'wctr')).toBe(false);
    expect(isCustomStation('gta3', 'chatterbox-fm')).toBe(false);
    expect(isCustomStation('v', 'blaine-county-radio')).toBe(false);
    expect(isCustomStation('vi', 'drunk-kings')).toBe(false);
    expect(isCustomStation('gta1', 'the-fergus-buckner-show-fm')).toBe(false);
  });

  it('keeps tied talk with its song and breaks in their original place', () => {
    const { lead, groups } = songGroups(station);
    expect(lead.map((c) => c.id)).toEqual(['lead-id']);
    expect(groups.map((g) => g.songId)).toEqual(['s1', 's2', 's3']);
    expect(groups[0].clips.map((c) => c.id)).toEqual(['s1-in', 's1', 's1-out', 'ad']);
    expect(groups[1].clips.map((c) => c.id)).toEqual(['s2', 'dj']);
    expect(groups[2].clips.map((c) => c.id)).toEqual(['s3-in', 's3']);
  });

  it('plays In Order as the recording, and applies the three filters', () => {
    expect(buildStationQueue(station, 'in-order', 'full').map((i) => i.clipId)).toEqual([
      'lead-id', 's1-in', 's1', 's1-out', 'ad', 's2', 'dj', 's3-in', 's3',
    ]);
    expect(buildStationQueue(station, 'in-order', 'songs-dj').map((i) => i.clipId)).toEqual([
      'lead-id', 's1-in', 's1', 's1-out', 's2', 'dj', 's3-in', 's3',
    ]);
    expect(buildStationQueue(station, 'in-order', 'songs').map((i) => i.clipId)).toEqual(['s1', 's2', 's3']);
  });

  it('shuffles song groups without repeating a song early, and stays seeded', () => {
    const a = buildStationQueue(station, 'shuffle', 'full', 7);
    const b = buildStationQueue(station, 'shuffle', 'full', 7);
    expect(a.map((i) => i.key)).toEqual(b.map((i) => i.key));
    expect(shuffleRepeatsEarly(a, station)).toBeNull();
    const songs = a.filter((i) => ['s1', 's2', 's3'].includes(i.clipId)).map((i) => i.clipId);
    expect(songs).toHaveLength(3);
    expect(new Set(songs).size).toBe(3);
    const s1 = a.findIndex((i) => i.clipId === 's1');
    expect(a[s1 - 1]?.clipId).toBe('s1-in');
    expect(a[s1 + 1]?.clipId).toBe('s1-out');
    expect(buildStationQueue(station, 'shuffle', 'songs', 7).map((i) => i.clipId)).toEqual(songs);
  });

  it('builds a mixtape of song groups across stations', () => {
    const other = station.map((c) => ({ ...c, stationId: 'wave-103' }));
    const catalogs = new Map([
      ['vc/fever-105', station],
      ['vc/wave-103', other],
    ]);
    const songs = [
      { gameId: 'vc', stationId: 'fever-105', clipId: 's1' },
      { gameId: 'vc', stationId: 'wave-103', clipId: 's2' },
    ];
    const ordered = buildMixtapeQueue(catalogs, songs, 'in-order', 1);
    expect(ordered.map((i) => `${i.stationId}:${i.clipId}`)).toEqual([
      'fever-105:s1-in', 'fever-105:s1', 'fever-105:s1-out', 'wave-103:s2',
    ]);
    const shuffled = buildMixtapeQueue(catalogs, songs, 'shuffle', 3);
    expect(shuffled.filter((i) => i.clipId === 's1' || i.clipId === 's2')).toHaveLength(2);
    expect(shuffled.some((i) => i.clipId === 'ad')).toBe(false);
  });

  it('supports non-song clips (dj-tied, dj-generic, id, ad, promo, skit) in mixtapes in-order and shuffle', () => {
    const rich: CueClip[] = [
      ...station,
      clip({ id: 'p1', type: 'promo', start: 130, end: 140 }),
      clip({ id: 'k1', type: 'skit', start: 140, end: 150 }),
    ];
    const catalogs = new Map([['vc/fever-105', rich]]);
    const refs = [
      { gameId: 'vc', stationId: 'fever-105', clipId: 'lead-id' },
      { gameId: 'vc', stationId: 'fever-105', clipId: 's1' },
      { gameId: 'vc', stationId: 'fever-105', clipId: 'dj' },
      { gameId: 'vc', stationId: 'fever-105', clipId: 'ad' },
      { gameId: 'vc', stationId: 'fever-105', clipId: 'p1' },
      { gameId: 'vc', stationId: 'fever-105', clipId: 'k1' },
      { gameId: 'vc', stationId: 'fever-105', clipId: 's3-in' },
    ];
    const ordered = buildMixtapeQueue(catalogs, refs, 'in-order', 1);
    expect(ordered.map((i) => i.clipId)).toEqual([
      'lead-id', 's1-in', 's1', 's1-out', 'dj', 'ad', 'p1', 'k1', 's3-in',
    ]);

    const shuffled = buildMixtapeQueue(catalogs, refs, 'shuffle', 7);
    expect(shuffled).toHaveLength(ordered.length);
    expect(new Set(shuffled.map((i) => i.clipId))).toEqual(new Set(ordered.map((i) => i.clipId)));
    const s1Idx = shuffled.findIndex((i) => i.clipId === 's1');
    expect(shuffled[s1Idx - 1]?.clipId).toBe('s1-in');
    expect(shuffled[s1Idx + 1]?.clipId).toBe('s1-out');
  });

  it('round-trips resume state and rejects junk', () => {
    const item = { gameId: 'vc', stationId: 'flash-fm', clipId: 's1' };
    const saved = {
      ...DEFAULT_SAVED,
      mode: 'custom' as const,
      stationId: 'wave-103',
      order: 'shuffle' as const,
      filter: 'songs' as const,
      breaks: { dj: false, ads: false, ids: false, promos: false },
      djAmount: 'some' as const,
      repeat: 'one' as const,
      background: 'plain' as const,
      queue: 'mixtape' as const,
      index: 2,
      offset: 4.5,
      seed: 99,
      mixtape: [item],
      mixtapes: [{ id: 'default', name: 'My Mixtape', items: [item] }],
      activeMixtapeId: 'default',
    };
    expect(parseSaved(serializeSaved(saved))).toEqual(saved);
    expect(parseSaved('not json').mode).toBe('live');
    expect(parseSaved(null).mixtape).toEqual([]);
  });

  it('supports granular break switches, presets, and clipAllowed parity', () => {
    expect(breaksForFilter('full')).toEqual({ dj: true, ads: true, ids: true, promos: true });
    expect(breaksForFilter('songs-dj')).toEqual({ dj: true, ads: false, ids: true, promos: false });
    expect(breaksForFilter('songs')).toEqual({ dj: false, ads: false, ids: false, promos: false });
    expect(presetForBreaks({ dj: true, ads: false, ids: false, promos: false })).toBeNull();

    const rich: CueClip[] = [
      ...station,
      clip({ id: 'p1', type: 'promo', start: 130, end: 140 }),
      clip({ id: 'k1', type: 'skit', start: 140, end: 150 }),
    ];
    const noAds = { dj: true, ads: false, ids: true, promos: true };
    const q = buildStationQueue(rich, 'in-order', noAds);
    expect(q.some((i) => i.clipId === 'ad')).toBe(false);
    expect(q.some((i) => i.clipId === 'p1')).toBe(true);
    expect(q.some((i) => i.clipId === 'k1')).toBe(true);
    expect(q.map((i) => i.clipId)).toEqual(rich.filter((c) => clipAllowed(c, noAds)).map((c) => c.id));
  });

  it('applies djAmount (none, some, a-lot) deterministically in shuffle while keeping dj-tied', () => {
    const many: CueClip[] = [
      clip({ id: 's1-in', type: 'dj-tied', start: 0, end: 5, glueTo: 's1', glueRole: 'intro' }),
      clip({ id: 's1', type: 'song', start: 5, end: 35, title: 'One', artist: 'A' }),
      clip({ id: 'dj1', type: 'dj-generic', start: 35, end: 42 }),
      clip({ id: 's2', type: 'song', start: 42, end: 72, title: 'Two', artist: 'B' }),
      clip({ id: 'dj2', type: 'dj-generic', start: 72, end: 79 }),
      clip({ id: 's3', type: 'song', start: 79, end: 109, title: 'Three', artist: 'C' }),
      clip({ id: 'dj3', type: 'dj-generic', start: 109, end: 116 }),
      clip({ id: 's4', type: 'song', start: 116, end: 146, title: 'Four', artist: 'D' }),
      clip({ id: 'dj4', type: 'dj-generic', start: 146, end: 153 }),
    ];
    const none = buildStationQueue(many, 'shuffle', 'full', 5, 'none').map((i) => i.clipId);
    const someA = buildStationQueue(many, 'shuffle', 'full', 5, 'some').map((i) => i.clipId);
    const someB = buildStationQueue(many, 'shuffle', 'full', 5, 'some').map((i) => i.clipId);
    const alot = buildStationQueue(many, 'shuffle', 'full', 5, 'a-lot').map((i) => i.clipId);

    expect(none).toContain('s1-in');
    expect(none.filter((id) => id.startsWith('dj'))).toHaveLength(0);
    expect(alot.filter((id) => id.startsWith('dj'))).toHaveLength(4);
    expect(someA).toEqual(someB);
    expect(someA.filter((id) => id.startsWith('dj')).length).toBe(2);
    expect(someA).toContain('s1-in');
  });

  it('migrates v1/v2/v3 saves to schema v4 and validates mixtape export/import', () => {
    const v1 = parseSaved(JSON.stringify({
      schema: 1,
      mode: 'custom',
      stationId: 'flash-fm',
      filter: 'songs-dj',
      mixtape: ['vc/flash-fm:r1-song', 'k-dst:s2'],
    }));
    expect(v1.schema).toBe(CUSTOM_SCHEMA);
    expect(v1.gameId).toBe('vc');
    expect(v1.breaks).toEqual({ dj: true, ads: false, ids: true, promos: false });
    expect(v1.djAmount).toBe('a-lot');
    expect(v1.repeat).toBe('all');
    expect(v1.mixtape).toEqual([
      { gameId: 'vc', stationId: 'flash-fm', clipId: 'r1-song' },
      { gameId: 'sa', stationId: 'k-dst', clipId: 's2' },
    ]);

    const exported = serializeMixtapeExport(v1.mixtape);
    expect(JSON.parse(exported)).toEqual({ version: 1, tracks: v1.mixtape });
    expect(parseMixtapeImport(exported)).toEqual(v1.mixtape);
    expect(parseMixtapeImport('{"version":2,"tracks":[]}')).toBeNull();
    expect(parseMixtapeImport('bad json')).toBeNull();
  });

  it('reorders items, prioritizes Up Next over station queue, and round-trips Up Next store', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(['a', 'b'], -1, 1)).toEqual(['a', 'b']);

    const q: QueueItem[] = [
      { gameId: 'vc', stationId: 'flash-fm', clipId: 's1', key: 'vc/flash-fm:s1' },
      { gameId: 'vc', stationId: 'flash-fm', clipId: 's2', key: 'vc/flash-fm:s2' },
    ];
    const dj: QueueItem = { gameId: 'vc', stationId: 'flash-fm', clipId: 'dj1', key: 'vc/flash-fm:dj1' };
    const ad: QueueItem = { gameId: 'sa', stationId: 'k-dst', clipId: 'ad1', key: 'sa/k-dst:ad1' };
    let up = enqueueUpNext([], dj);
    up = enqueueUpNext(up, ad);

    const repeatOne = consumePlaybackNext(q, 0, up, 'one', q[0]);
    expect(repeatOne.source).toBe('repeat-one');
    expect(repeatOne.item?.clipId).toBe('s1');
    expect(repeatOne.remainingUpNext).toHaveLength(2);

    const first = consumePlaybackNext(q, 0, up, 'all', q[0]);
    expect(first.source).toBe('up-next');
    expect(first.item?.clipId).toBe('dj1');
    expect(first.nextIndex).toBe(0);
    expect(first.remainingUpNext.map((x) => x.clipId)).toEqual(['ad1']);

    const second = consumePlaybackNext(q, first.nextIndex, first.remainingUpNext, 'all', first.item);
    expect(second.source).toBe('up-next');
    expect(second.item?.clipId).toBe('ad1');
    expect(second.remainingUpNext).toEqual([]);

    const resumeQueue = consumePlaybackNext(q, second.nextIndex, second.remainingUpNext, 'all', second.item);
    expect(resumeQueue.source).toBe('queue');
    expect(resumeQueue.item?.clipId).toBe('s2');
    expect(resumeQueue.nextIndex).toBe(1);

    const endOff = consumePlaybackNext(q, 1, [], 'off', q[1]);
    expect(endOff.source).toBe('end');
    expect(endOff.item).toBeNull();

    expect(parseUpNext(serializeUpNext(up))).toEqual(up);
    expect(parseUpNext('bad json')).toEqual([]);
  });
});
