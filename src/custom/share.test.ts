import { describe, expect, it } from 'vitest';
import { buildCustomShareUrl, encodeCustomShare, parseCustomShare } from './share';
import { createMixtape, DEFAULT_SAVED, type CustomSaved } from './store';

describe('custom share link', () => {
  it('encodes and decodes station share settings without mixtape when empty', () => {
    const state: CustomSaved = {
      ...DEFAULT_SAVED,
      mode: 'custom',
      gameId: 'vc',
      stationId: 'flash-fm',
      order: 'shuffle',
      filter: 'songs-dj',
      breaks: { dj: true, ads: false, ids: true, promos: false },
      djAmount: 'some',
      repeat: 'one',
      background: 'game',
      queue: 'station',
      seed: 42,
      mixtape: [],
    };
    const url = buildCustomShareUrl(state, 'https://gtamusic.fun/gta-vice-city-radio-stations/flash-fm/#old');
    expect(url).toMatch(/^https:\/\/gtamusic\.fun\/gta-vice-city-radio-stations\/flash-fm\/#custom=/);
    const parsed = parseCustomShare(url);
    expect(parsed).toEqual({
      g: 'vc',
      s: 'flash-fm',
      q: 'station',
      o: 'shuffle',
      f: 'songs-dj',
      breaks: { dj: true, ads: false, ids: true, promos: false },
      dj: 'some',
      bg: 'game',
      r: 'one',
      seed: 42,
    });
  });

  it('preserves granular breaks without a preset and includes mixtape when non-empty', () => {
    const state: CustomSaved = {
      ...DEFAULT_SAVED,
      mode: 'custom',
      gameId: 'sa',
      stationId: 'k-dst',
      order: 'in-order',
      breaks: { dj: true, ads: false, ids: false, promos: true },
      djAmount: 'none',
      repeat: 'off',
      background: 'plain',
      queue: 'mixtape',
      seed: 7,
      mixtape: [
        { gameId: 'vc', stationId: 'flash-fm', clipId: 'hall-and-oates-out-of-touch' },
        { gameId: 'sa', stationId: 'k-dst', clipId: 'toto-hold-the-line' },
      ],
    };
    const hash = `#custom=${encodeCustomShare(state)}`;
    const parsed = parseCustomShare(hash);
    expect(parsed).toEqual({
      g: 'sa',
      s: 'k-dst',
      q: 'mixtape',
      o: 'in-order',
      breaks: { dj: true, ads: false, ids: false, promos: true },
      dj: 'none',
      bg: 'plain',
      r: 'off',
      seed: 7,
      mix: state.mixtape,
    });
  });

  it('preserves non-song clips and custom mixtape name across share URLs', () => {
    const items = [
      { gameId: 'vc', stationId: 'wildstyle', clipId: 'r0-id' },
      { gameId: 'vc', stationId: 'flash-fm', clipId: 'r1-t0' },
      { gameId: 'vi', stationId: 'flash-fm', clipId: 'r2-t0' },
      { gameId: 'vc', stationId: 'v-rock', clipId: 'r5-t0' },
    ];
    const base: CustomSaved = {
      ...DEFAULT_SAVED,
      mode: 'custom',
      gameId: 'vc',
      stationId: 'wildstyle',
      queue: 'mixtape',
    };
    const named = createMixtape(base, 'Night Drive Breaks', items);
    const parsed = parseCustomShare(`#custom=${encodeCustomShare(named)}`);
    expect(parsed?.q).toBe('mixtape');
    expect(parsed?.mixName).toBe('Night Drive Breaks');
    expect(parsed?.mix).toEqual(items);
  });

  it('rejects corrupt, empty, or non-custom talk station payloads safely', () => {
    expect(parseCustomShare('')).toBeNull();
    expect(parseCustomShare('#custom=not-valid-base64!!!')).toBeNull();
    const badStation = btoa(JSON.stringify({ g: 'vc', s: 'k-chat', o: 'in-order' }))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    expect(parseCustomShare(`#custom=${badStation}`)).toBeNull();
  });

  it('round-trips art and blurred background modes cleanly', () => {
    for (const bg of ['art', 'blurred'] as const) {
      const state: CustomSaved = { ...DEFAULT_SAVED, mode: 'custom', background: bg };
      const parsed = parseCustomShare(buildCustomShareUrl(state, 'https://gtamusic.fun/'));
      expect(parsed?.bg).toBe(bg);
    }
  });
});
