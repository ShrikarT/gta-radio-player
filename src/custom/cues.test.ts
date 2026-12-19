import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { games } from '../data/stations';
import {
  cueCapabilities,
  cueSpanAgainstSkip,
  cuesFromTracklist,
  gameIdForSchema2,
  gameShortName,
  gameStationKey,
  isTalkStation,
  stationSplitsCues,
} from './cues';
import { buildMixtapeQueue, type CueClip } from './queue';
import { parseSaved } from './store';

describe('cross-game custom identity', () => {
  it('migrates a schema-2 save onto Vice City and San Andreas only', () => {
    const saved = parseSaved(JSON.stringify({
      schema: 2,
      mode: 'custom',
      stationId: 'flash-fm',
      index: 3,
      offset: 12,
      mixtape: [
        { stationId: 'flash-fm', clipId: 'r1-song' },
        { stationId: 'k-dst', clipId: 's2' },
        { stationId: 'radio-los-santos', clipId: 's0' },
        { stationId: 'los-santos-rock-radio', clipId: 's1' },
      ],
    }));
    expect(saved.schema).toBe(4);
    expect(saved.gameId).toBe('vc');
    expect(saved.stationId).toBe('flash-fm');
    expect(saved.index).toBe(3);
    expect(saved.mixtape).toEqual([
      { gameId: 'vc', stationId: 'flash-fm', clipId: 'r1-song' },
      { gameId: 'sa', stationId: 'k-dst', clipId: 's2' },
      { gameId: 'sa', stationId: 'radio-los-santos', clipId: 's0' },
    ]);
    expect(gameIdForSchema2('radio-los-santos')).toBe('sa');
    expect(gameStationKey('v', 'radio-los-santos')).not.toBe(gameStationKey('sa', 'radio-los-santos'));
  });

  it('does not play a heart from one flash-fm on another game\'s flash-fm', () => {
    const vc: CueClip[] = [{
      id: 's1', gameId: 'vc', stationId: 'flash-fm', type: 'song', start: 0, end: 30,
      title: 'Out of Touch', artist: 'Hall & Oates', hash: 'vc',
    }];
    const vi: CueClip[] = [{
      id: 's1', gameId: 'vi', stationId: 'flash-fm', type: 'song', start: 0, end: 40,
      title: 'Different Song', artist: 'Someone Else', hash: 'vi',
    }];
    const queue = buildMixtapeQueue(new Map([
      ['vc/flash-fm', vc],
      ['vi/flash-fm', vi],
    ]), [{ gameId: 'vc', stationId: 'flash-fm', clipId: 's1' }], 'in-order', 1);
    expect(queue.map((item) => `${item.gameId}/${item.stationId}:${item.clipId}`)).toEqual(['vc/flash-fm:s1']);
    expect(stationSplitsCues(vc)).toBe(false);
    expect(stationSplitsCues([{ type: 'ad' }])).toBe(true);
    expect(cueCapabilities([{ type: 'id' }, { type: 'song' }])).toEqual({
      splitCues: false,
      dj: false,
      genericDj: false,
      ads: false,
      ids: true,
      promos: false,
    });
    expect(cueCapabilities([{ type: 'dj-generic' }, { type: 'ad' }, { type: 'song' }])).toEqual({
      splitCues: true,
      dj: true,
      genericDj: true,
      ads: true,
      ids: false,
      promos: false,
    });
    expect(isTalkStation('vi', 'drunk-kings')).toBe(true);
    expect(isTalkStation('vi', 'flash-fm')).toBe(false);
  });

  it('keeps each clip game name when the open game is Vice City or San Andreas', () => {
    const hosts = ['vc', 'sa'].map((id) => gameShortName(id));
    const clips = [
      ['vcs', 'flash-fm'],
      ['vi', 'flash-fm'],
      ['v', 'radio-los-santos'],
    ] as const;
    for (const [gameId, stationId] of clips) {
      const own = games.find((game) => game.id === gameId)?.short ?? '';
      const label = gameShortName(gameId);
      expect(gameStationKey(gameId, stationId)).toBe(`${gameId}/${stationId}`);
      expect(label).toBe(own);
      expect(hosts).not.toContain(label);
    }
    expect(gameShortName('vcs')).toBe('Vice City Stories');
    expect(gameShortName('vi')).toBe('GTA VI');
    expect(gameShortName('v')).toBe('GTA V');
  });
});

describe('skip clamping', () => {
  it('drops in-skip starts and clamps a cue that runs into a skip', () => {
    const iv = games.find((game) => game.id === 'iv');
    const station = iv?.stations.find((item) => item.id === 'liberty-rock-radio');
    expect(station && 'skip' in station && station.skip).toBeTruthy();
    if (!station || !('skip' in station) || !station.skip || !('duration' in station)) return;
    const tracks = [
      { t: 0, title: 'Artist A - First' },
      { t: 100, title: 'Artist B - Runs Into Skip' },
      { t: station.skip[0][0] + 6, title: 'Artist C - Inside Skip' },
      { t: station.skip[0][1] + 10, title: 'Artist D - After Skip' },
      { t: station.duration - 2, title: 'Artist E - Tiny Tail' },
    ];
    const { cues, dropped } = cuesFromTracklist(tracks, station.duration, station.name, station.skip);
    expect(cues.map((cue) => cue.title)).toEqual(['First', 'Runs Into Skip', 'After Skip']);
    expect(cues[1].end).toBe(station.skip[0][0]);
    expect(cues.every((cue) => cue.end - cue.start >= 5)).toBe(true);
    expect(dropped.some((line) => line.includes('Inside Skip'))).toBe(true);
    expect(dropped.some((line) => line.includes('Tiny Tail'))).toBe(true);
    for (const cue of cues) {
      for (const [from, to] of station.skip) {
        expect(cue.start < to && cue.end > from).toBe(false);
      }
    }
    expect(cueSpanAgainstSkip(10, 12, undefined)).toBeNull();
  });

  it('uses the published Los Santos Rock Radio skip when building cues', () => {
    const v = games.find((game) => game.id === 'v');
    const station = v?.stations.find((item) => item.id === 'los-santos-rock-radio');
    if (!station?.skip) return;
    const lists = JSON.parse(readFileSync('src/data/tracklists.json', 'utf8')) as Record<string, { tracks: { t: number; title: string }[] }>;
    const tracks = lists['v/los-santos-rock-radio']?.tracks ?? [];
    const { cues } = cuesFromTracklist(tracks, station.duration, station.name, station.skip);
    expect(cues.length).toBeGreaterThanOrEqual(2);
    expect(cues.some((cue) => cue.start >= station.skip![0][0] && cue.start < station.skip![0][1])).toBe(false);
    const crossing = cues.find((cue) => cue.end === station.skip![0][0]);
    expect(crossing).toBeTruthy();
  });

  it('does not ship talk stations and keeps generated cues off skip ranges', () => {
    expect(existsSync('public/custom/gta3/chatterbox-fm.json')).toBe(false);
    expect(existsSync('public/custom/v/blaine-county-radio.json')).toBe(false);
    expect(existsSync('public/custom/vi/drunk-kings.json')).toBe(false);
    expect(existsSync('public/custom/vi/the-sniper-of-la-perle.json')).toBe(true);
    expect(existsSync('public/custom/vc/flash-fm.json')).toBe(true);
    const iv = games.find((game) => game.id === 'iv');
    const station = iv?.stations.find((item) => item.id === 'liberty-rock-radio');
    if (!station || !('skip' in station) || !station.skip) return;
    const doc = JSON.parse(readFileSync('public/custom/iv/liberty-rock-radio.json', 'utf8')) as { clips: { hash: string; start: number; end: number }[] };
    const hashes = doc.clips.map((clip) => clip.hash);
    expect(new Set(hashes).size).toBe(hashes.length);
    for (const clip of doc.clips) {
      expect(clip.end).toBeGreaterThan(clip.start);
      for (const [from, to] of station.skip) expect(clip.start < to && clip.end > from).toBe(false);
    }
  });

  it('ships GTA Online custom cues without skip overlaps and keeps GTA Advance Live-only', () => {
    const manifest = JSON.parse(readFileSync('src/custom/custom-stations.json', 'utf8')) as Record<string, string[]>;
    const total = Object.values(manifest).reduce((sum, ids) => sum + ids.length, 0);
    expect(manifest.online).toEqual([
      'the-lab',
      'blonded-los-santos',
      'los-santos-underground-radio',
      'ifruit-radio',
      'still-slipping',
      'kult-fm',
      'music-locker',
      'motomami',
    ]);
    expect(total).toBe(151);
    expect(manifest.advance).toBeUndefined();
    expect(existsSync('public/custom/advance/jacking-in-hilltown.json')).toBe(false);
    expect(existsSync('public/custom/online/media-player.json')).toBe(false);

    const online = games.find((game) => game.id === 'online');
    expect(online).toBeTruthy();
    for (const station of online!.stations) {
      if (station.id === 'media-player') continue;
      const doc = JSON.parse(readFileSync(`public/custom/online/${station.id}.json`, 'utf8')) as {
        game: string;
        stationId: string;
        yt: string;
        artwork: string;
        clips: { hash: string; start: number; end: number }[];
      };
      expect(doc.game).toBe('online');
      expect(doc.stationId).toBe(station.id);
      expect(doc.yt.length).toBeGreaterThan(0);
      expect(doc.yt).not.toMatch(/^https?:/);
      expect(doc.yt).not.toContain('gtamusic');
      expect(doc.artwork).toBe(`/logos/online/${station.id}.webp`);
      expect(doc.clips.length).toBeGreaterThanOrEqual(2);
      const hashes = doc.clips.map((clip) => clip.hash);
      expect(new Set(hashes).size).toBe(hashes.length);
      const skip = 'skip' in station ? station.skip : undefined;
      for (const clip of doc.clips) {
        expect(clip.end).toBeGreaterThan(clip.start);
        for (const [from, to] of skip ?? []) expect(clip.start < to && clip.end > from).toBe(false);
      }
    }
  });
});
