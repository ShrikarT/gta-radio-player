import { describe, expect, it } from 'vitest';
import type { CueClip } from './queue';
import {
  activeMixtape,
  createMixtape,
  CUSTOM_SCHEMA,
  DEFAULT_MIXTAPE_ID,
  DEFAULT_MIXTAPE_NAME,
  DEFAULT_SAVED,
  deleteMixtape,
  migrateMixtape,
  parseMixtapeImport,
  parseNamedMixtapeImport,
  parseSaved,
  renameMixtape,
  serializeMixtapeExport,
  serializeSaved,
  setActiveMixtapeItems,
  switchMixtape,
} from './store';

describe('custom store & multi-mixtape support', () => {
  it('initializes DEFAULT_SAVED with at least one default mixtape', () => {
    expect(DEFAULT_SAVED.activeMixtapeId).toBe(DEFAULT_MIXTAPE_ID);
    expect(DEFAULT_SAVED.mixtapes).toEqual([
      { id: DEFAULT_MIXTAPE_ID, name: DEFAULT_MIXTAPE_NAME, items: [] },
    ]);
    expect(activeMixtape(DEFAULT_SAVED)).toEqual({
      id: DEFAULT_MIXTAPE_ID,
      name: DEFAULT_MIXTAPE_NAME,
      items: [],
    });
  });

  it('migrates legacy single-mixtape saves (including non-song clips) into mixtapes[0]', () => {
    const legacy = {
      schema: 3,
      mode: 'custom',
      gameId: 'vc',
      stationId: 'flash-fm',
      mixtape: [
        { gameId: 'vc', stationId: 'flash-fm', clipId: 'hall-and-oates-out-of-touch' },
        { gameId: 'vc', stationId: 'wildstyle', clipId: 'r0-id' },
        { gameId: 'vi', stationId: 'flash-fm', clipId: 'r2-t0' },
        { gameId: 'vc', stationId: 'flash-fm', clipId: 'hall-and-oates-out-of-touch' },
      ],
    };
    const parsed = parseSaved(JSON.stringify(legacy));
    expect(parsed.schema).toBe(CUSTOM_SCHEMA);
    expect(parsed.activeMixtapeId).toBe(DEFAULT_MIXTAPE_ID);
    expect(parsed.mixtapes).toHaveLength(1);
    expect(parsed.mixtapes[0]).toEqual({
      id: DEFAULT_MIXTAPE_ID,
      name: DEFAULT_MIXTAPE_NAME,
      items: [
        { gameId: 'vc', stationId: 'flash-fm', clipId: 'hall-and-oates-out-of-touch' },
        { gameId: 'vc', stationId: 'wildstyle', clipId: 'r0-id' },
        { gameId: 'vi', stationId: 'flash-fm', clipId: 'r2-t0' },
      ],
    });
    expect(parsed.mixtape).toEqual(parsed.mixtapes[0].items);
  });

  it('supports create, rename, switch, update, and safe delete of mixtapes', () => {
    const s0 = parseSaved(null);
    const trackA = { gameId: 'vc', stationId: 'flash-fm', clipId: 'out-of-touch' };
    const trackB = { gameId: 'sa', stationId: 'k-dst', clipId: 'r1-t0' };

    const s1 = setActiveMixtapeItems(s0, [trackA]);
    expect(s1.mixtape).toEqual([trackA]);
    expect(activeMixtape(s1).items).toEqual([trackA]);

    const s2 = createMixtape(s1, 'Night Drive', [trackB]);
    expect(s2.mixtapes).toHaveLength(2);
    expect(s2.activeMixtapeId).toBe('night-drive');
    expect(activeMixtape(s2).name).toBe('Night Drive');
    expect(s2.mixtape).toEqual([trackB]);

    // Duplicate name generates unique id
    const s3 = createMixtape(s2, 'Night Drive', [], false);
    expect(s3.mixtapes).toHaveLength(3);
    expect(s3.mixtapes[2].id).toBe('night-drive-2');
    expect(s3.activeMixtapeId).toBe('night-drive');

    const s4 = renameMixtape(s3, 'night-drive', 'Vice Cruise');
    expect(activeMixtape(s4).name).toBe('Vice Cruise');
    // Blank rename is ignored
    expect(renameMixtape(s4, 'night-drive', '   ')).toEqual(s4);

    // Switching mixtape updates activeMixtapeId and synced mixtape array
    const s5 = switchMixtape({ ...s4, queue: 'mixtape', index: 4, offset: 12 }, DEFAULT_MIXTAPE_ID);
    expect(s5.activeMixtapeId).toBe(DEFAULT_MIXTAPE_ID);
    expect(s5.mixtape).toEqual([trackA]);
    expect(s5.index).toBe(0);
    expect(s5.offset).toBe(0);

    // Deleting active mixtape falls back to next remaining mixtape
    const s6 = deleteMixtape(s5, DEFAULT_MIXTAPE_ID);
    expect(s6.mixtapes).toHaveLength(2);
    expect(s6.activeMixtapeId).toBe('night-drive');
    expect(s6.mixtape).toEqual([trackB]);

    // Cannot delete the last remaining mixtape
    const s7 = deleteMixtape(s6, 'night-drive-2');
    expect(s7.mixtapes).toHaveLength(1);
    const s8 = deleteMixtape(s7, 'night-drive');
    expect(s8.mixtapes).toHaveLength(1);
    expect(s8.activeMixtapeId).toBe('night-drive');

    // Round-trips cleanly via serializeSaved / parseSaved
    expect(parseSaved(serializeSaved(s5))).toEqual(s5);
  });

  it('syncs direct mutations to saved.mixtape when serializing for backwards compatibility', () => {
    const s0 = parseSaved(null);
    const ref = { gameId: 'vc', stationId: 'wildstyle', clipId: 'r2-t0' };
    s0.mixtape.push(ref);
    const reloaded = parseSaved(serializeSaved(s0));
    expect(reloaded.mixtape).toEqual([ref]);
    expect(reloaded.mixtapes[0].items).toEqual([ref]);
  });

  it('keeps non-song clip refs intact during migrateMixtape while upgrading positional song ids', () => {
    const songs = new Map<string, CueClip>([
      [
        'vc/flash-fm:r1-song',
        {
          id: 'r1-song',
          gameId: 'vc',
          stationId: 'flash-fm',
          type: 'song',
          start: 10,
          end: 100,
          title: 'Out of Touch',
          artist: 'Hall & Oates',
          hash: 'h1',
        },
      ],
      [
        'vc/flash-fm:r1-t0',
        {
          id: 'r1-t0',
          gameId: 'vc',
          stationId: 'flash-fm',
          type: 'promo',
          start: 0,
          end: 10,
          title: 'Promo · Flash Fantasy Giveaway',
          artist: 'Toni',
          hash: 'h0',
        },
      ],
    ]);
    const migrated = migrateMixtape(
      [
        { gameId: 'vc', stationId: 'flash-fm', clipId: 'r1-song' },
        { gameId: 'vc', stationId: 'flash-fm', clipId: 'r1-t0' },
        { gameId: 'vc', stationId: 'wildstyle', clipId: 'r0-id' },
      ],
      songs,
    );
    expect(migrated).toEqual([
      { gameId: 'vc', stationId: 'flash-fm', clipId: 'hall-and-oates-out-of-touch' },
      { gameId: 'vc', stationId: 'flash-fm', clipId: 'r1-t0' },
      { gameId: 'vc', stationId: 'wildstyle', clipId: 'r0-id' },
    ]);
  });

  it('supports named mixtape export and backwards-compatible import', () => {
    const tracks = [
      { gameId: 'vc', stationId: 'flash-fm', clipId: 'hall-and-oates-out-of-touch' },
      { gameId: 'vc', stationId: 'v-rock', clipId: 'r5-t0' },
    ];

    // Unnamed export stays identical to legacy v1 schema
    const legacyJson = serializeMixtapeExport(tracks);
    expect(JSON.parse(legacyJson)).toEqual({ version: 1, tracks });
    expect(parseMixtapeImport(legacyJson)).toEqual(tracks);
    expect(parseNamedMixtapeImport(legacyJson)).toEqual({ tracks });

    // Named export preserves name + tracks
    const namedJson = serializeMixtapeExport(tracks, 'V-Rock & Flash');
    expect(JSON.parse(namedJson)).toEqual({ version: 1, name: 'V-Rock & Flash', tracks });
    expect(parseMixtapeImport(namedJson)).toEqual(tracks);
    expect(parseNamedMixtapeImport(namedJson)).toEqual({ name: 'V-Rock & Flash', tracks });

    // Legacy array import
    expect(parseNamedMixtapeImport(JSON.stringify(['vc/flash-fm:r1-t0']))).toEqual({
      tracks: [{ gameId: 'vc', stationId: 'flash-fm', clipId: 'r1-t0' }],
    });

    // Rejects invalid payloads
    expect(parseNamedMixtapeImport('{"version":2,"tracks":[]}')).toBeNull();
    expect(parseNamedMixtapeImport('not json')).toBeNull();
  });
});
