import { presentClip, STATION_HOSTS } from './present';
import type { CueClip, CueType, GluedSegment } from './queue';

export const MIN_STANDALONE_DJ_SECONDS = 12.0;
export const DJ_MERGE_MAX_GAP_SECONDS = 1.5;
export const SONG_GLUE_MAX_GAP_SECONDS = 2.0;

const BARE_TITLES = new Set(['DJ', 'DJ intro', 'DJ outro', 'Station ID', 'Ad', 'Promo', 'News', 'Skit', 'Clip']);

export function isStitchableDjType(type: CueType): boolean {
  return type === 'dj-generic' || type === 'id' || type === 'stinger';
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function clipSpan(clip: Pick<CueClip, 'start' | 'end'>): number {
  return Math.max(0, clip.end - clip.start);
}

interface WorkingClip extends CueClip {
  parts?: CueClip[];
}

function cloneClip(clip: CueClip): WorkingClip {
  return {
    ...clip,
    ...(clip.glued ? { glued: clip.glued.map((g) => ({ ...g })) } : {}),
  };
}

function toGluedSegment(part: CueClip, role: 'intro' | 'outro'): GluedSegment {
  return {
    id: part.id,
    type: part.type,
    role,
    start: round3(part.start),
    end: round3(part.end),
    ...(part.title ? { title: part.title } : {}),
    ...(part.text ? { text: part.text } : {}),
  };
}

function attachToSong(
  host: WorkingClip,
  piece: WorkingClip,
  role: 'intro' | 'outro',
  recordAlias: (fromId: string, toId: string) => void,
): void {
  const parts = piece.parts?.length ? piece.parts : [piece];
  const segs = host.glued ? host.glued.slice() : [];
  for (const part of parts) {
    segs.push(toGluedSegment(part, role));
    recordAlias(part.id, host.id);
  }
  recordAlias(piece.id, host.id);
  segs.sort((a, b) => a.start - b.start || a.end - b.end);
  host.glued = segs;
  if (role === 'intro') {
    const minStart = Math.min(host.introStart ?? host.start, piece.start);
    if (minStart < host.start) host.introStart = round3(minStart);
  } else {
    const maxEnd = Math.max(host.outroEnd ?? host.end, piece.end);
    if (maxEnd > host.end) host.outroEnd = round3(maxEnd);
  }
}

function stripSpeakerPrefix(title: string, prefixes: readonly string[]): string {
  const t = title.trim();
  for (const prefix of prefixes) {
    if (prefix && t.startsWith(prefix)) return t.slice(prefix.length).trim();
  }
  const sep = t.indexOf(' · ');
  if (sep > 0) return t.slice(sep + 3).trim();
  const em = t.indexOf(' — ');
  if (em > 0) return t.slice(em + 3).trim();
  return t;
}

function isGenericTopic(topic: string, stationName: string): boolean {
  if (!topic) return true;
  if (BARE_TITLES.has(topic)) return true;
  const lower = topic.toLowerCase();
  if (lower === 'dj banter' || lower === 'station id' || lower === 'radio clip') return true;
  if (stationName && lower === `${stationName.toLowerCase()} banter`) return true;
  if (stationName && lower === stationName.toLowerCase()) return true;
  return false;
}

function joinUniqueText(parts: readonly CueClip[]): string {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const t = (part.text || '').trim();
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out.join(' ');
}

function mergeDjRun(
  gameId: string,
  stationId: string,
  parts: readonly CueClip[],
  recordAlias: (fromId: string, toId: string) => void,
): WorkingClip {
  if (parts.length === 1) return cloneClip(parts[0]);

  const head = parts[0];
  const mergedType: CueType = parts.every((p) => p.type === 'id') ? 'id' : 'dj-generic';
  const start = round3(Math.min(...parts.map((p) => p.start)));
  const end = round3(Math.max(...parts.map((p) => p.end)));
  const combinedText = joinUniqueText(parts);

  const info = STATION_HOSTS[`${gameId}/${stationId}`];
  const stationName = info?.station ?? '';

  const synthetic: CueClip = {
    id: head.id,
    gameId,
    stationId,
    type: mergedType,
    start,
    end,
    title: '',
    artist: '',
    hash: head.hash,
    text: combinedText,
  };
  const presented = presentClip(synthetic);
  const speaker =
    presented.host ||
    parts.find((p) => p.artist && p.artist !== stationName && !p.artist.includes(' · '))?.artist ||
    stationName ||
    head.artist ||
    'DJ';

  const prefixes = [
    ...new Set([presented.host, info?.primary, ...(info?.hosts ?? []), stationName].filter(Boolean)),
  ].flatMap((name) => [`${name} · `, `${name} — `]);

  const topics: string[] = [];
  const seenTopic = new Set<string>();
  for (const part of parts) {
    const rawTopic = stripSpeakerPrefix(part.title, prefixes);
    if (isGenericTopic(rawTopic, stationName)) continue;
    const key = rawTopic.toLowerCase();
    if (seenTopic.has(key)) continue;
    seenTopic.add(key);
    topics.push(rawTopic);
  }

  let title = presented.title;
  if (mergedType === 'id') {
    if (topics.length > 0 && stationName) {
      const joined = topics.slice(0, 2).join(' · ');
      title = joined.length <= 72 ? `${stationName} — ${joined}` : `${stationName} — ${topics[0]}`;
    }
  } else if (topics.length > 0) {
    const joined = topics.slice(0, 2).join(' · ');
    const hook = joined.length <= 72 ? joined : topics[0];
    title = speaker ? `${speaker} · ${hook}` : hook;
  }

  if (!title || BARE_TITLES.has(title)) {
    title = presented.title || (stationName ? `${stationName} · DJ Break` : 'DJ Break');
  }

  const artist = presented.host || presented.subtitle || speaker || stationName || 'DJ';

  for (let i = 1; i < parts.length; i++) {
    recordAlias(parts[i].id, head.id);
  }

  return {
    id: head.id,
    gameId,
    stationId,
    type: mergedType,
    start,
    end,
    title,
    artist,
    hash: head.hash,
    text: combinedText,
    parts: parts.map((p) => ({ ...p })),
  };
}

function canGlueAsIntro(clip: WorkingClip, nextSong: WorkingClip | undefined): boolean {
  if (!nextSong || nextSong.type !== 'song') return false;
  const effStart = nextSong.introStart ?? nextSong.start;
  if (Math.abs(nextSong.start - clip.end) <= SONG_GLUE_MAX_GAP_SECONDS) return true;
  if (Math.abs(effStart - clip.end) <= SONG_GLUE_MAX_GAP_SECONDS) return true;
  return clip.start >= effStart - 0.05 && clip.end <= nextSong.start + 0.05;
}

function canGlueAsOutro(clip: WorkingClip, prevSong: WorkingClip | undefined): boolean {
  if (!prevSong || prevSong.type !== 'song') return false;
  const effEnd = prevSong.outroEnd ?? prevSong.end;
  if (Math.abs(clip.start - prevSong.end) <= SONG_GLUE_MAX_GAP_SECONDS) return true;
  if (Math.abs(clip.start - effEnd) <= SONG_GLUE_MAX_GAP_SECONDS) return true;
  return clip.start >= prevSong.end - 0.05 && clip.end <= effEnd + 0.05;
}

function normSpeech(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mentionsName(text: string, name: string): boolean {
  const n = normSpeech(name);
  if (n.length < 4) return false;
  const hay = ` ${normSpeech(text)} `;
  if (hay.includes(` ${n} `)) return true;
  // "Tom Brown" is how the host says "Tom Browne".
  if (n.length >= 7 && n.endsWith('e') && hay.includes(` ${n.slice(0, -1)} `)) return true;
  const compact = n.replace(/ /g, '');
  return compact.length >= 4 && hay.includes(` ${compact} `);
}

function primaryCredit(artist: string): string {
  return artist.split(/\s+(?:feat\.?|ft\.?|featuring|&)\s+/i)[0] ?? artist;
}

export type SpeechGlueRole = 'intro' | 'outro' | 'both' | 'unclear';

/**
 * Decide whether a DJ line is introducing the next song or back-announcing the previous one
 * from what it actually says. `both` means it does the two jobs in one breath (caller keeps
 * the old intro-first behaviour unless the audio was split into two rows).
 */
export function glueRoleFromSpeech(
  text: string,
  previous: { title?: string; artist?: string } | null | undefined,
  next: { title?: string; artist?: string } | null | undefined,
): SpeechGlueRole {
  const spoken = text.trim();
  if (!spoken) return 'unclear';
  let outro = 0;
  let intro = 0;
  if (/\b(that was|this was|you(?:'ve| have) just heard|we just (?:played|heard))\b/i.test(spoken)) outro += 3;
  if (/\b(up next|next up|coming up|here(?:'s| is)|now playing)\b/i.test(spoken)) intro += 2;
  if (/\bthis is\b/i.test(spoken)) intro += 1;
  const prevTitle = previous?.title ?? '';
  const nextTitle = next?.title ?? '';
  const prevArtist = primaryCredit(previous?.artist ?? '');
  const nextArtist = primaryCredit(next?.artist ?? '');
  if (mentionsName(spoken, prevTitle)) outro += 4;
  if (mentionsName(spoken, nextTitle)) intro += 4;
  const sameArtist = normSpeech(prevArtist) !== '' && normSpeech(prevArtist) === normSpeech(nextArtist);
  if (!sameArtist && mentionsName(spoken, prevArtist)) outro += 3;
  if (!sameArtist && mentionsName(spoken, nextArtist)) intro += 3;
  if (outro >= 3 && intro >= 3) return 'both';
  if (outro > intro && outro >= 3) return 'outro';
  if (intro > outro && intro >= 3) return 'intro';
  return 'unclear';
}

function songEndingBefore(songs: Iterable<WorkingClip>, clip: WorkingClip): WorkingClip | undefined {
  let best: WorkingClip | undefined;
  for (const song of songs) {
    if (song.end <= clip.start + SONG_GLUE_MAX_GAP_SECONDS && (!best || song.end > best.end)) best = song;
  }
  return best;
}

function resolveTransitiveAliases(
  rawAlias: ReadonlyMap<string, string>,
  validIds: ReadonlySet<string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const oldId of rawAlias.keys()) {
    if (validIds.has(oldId)) continue;
    let cur: string | undefined = oldId;
    const seen = new Set<string>();
    while (cur && !validIds.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      cur = rawAlias.get(cur);
    }
    if (cur && validIds.has(cur) && cur !== oldId) {
      out[oldId] = cur;
    }
  }
  return out;
}

export interface StitchResult {
  clips: CueClip[];
  aliases: Record<string, string>;
}

/**
 * Repeatable build-time broadcast stitching:
 * - Rule 1: Glue dj-tied intros/outros and <12s contiguous DJ/ID/stinger intros/outros onto host songs
 *           without altering exact song [start, end] boundaries.
 * - Rule 2: Merge adjacent standalone dj-generic, id, stinger rows (gap <= 1.5s) into one DJ break.
 * - Rule 3: Never merge across ad, promo, news, weather, skit, or song.
 * - Rule 4: Guarantee zero standalone dj-generic, id, dj-tied, or stinger rows under 12.0s remain.
 * - Rule 5: Emit flattened oldClipId -> hostClipId aliases for backward-compatible saves/shares.
 */
export function stitchBroadcastClips(
  gameId: string,
  stationId: string,
  inputClips: readonly CueClip[],
  seedAliases?: Readonly<Record<string, string>>,
): StitchResult {
  const rawAlias = new Map<string, string>(Object.entries(seedAliases ?? {}));
  const recordAlias = (fromId: string, toId: string): void => {
    if (fromId && toId && fromId !== toId) rawAlias.set(fromId, toId);
  };

  // Clone input clips and index host songs.
  const cloned = inputClips.map(cloneClip);
  const songsById = new Map<string, WorkingClip>();
  for (const clip of cloned) {
    if (clip.type === 'song') songsById.set(clip.id, clip);
  }

  // Pass 1: Glue dj-tied intros/outros onto their host song (Rule 1).
  const afterPass1: WorkingClip[] = [];
  for (const clip of cloned) {
    if (clip.type === 'dj-tied') {
      const host = clip.glueTo ? songsById.get(clip.glueTo) : undefined;
      if (host) {
        let role: 'intro' | 'outro' = clip.glueRole === 'outro' ? 'outro' : 'intro';
        if (role === 'intro' && clip.start >= host.start) role = 'outro';
        else if (role === 'outro' && clip.end <= host.end) role = 'intro';
        const prevSong = songEndingBefore(songsById.values(), clip);
        const speech = glueRoleFromSpeech(clip.text || clip.title, prevSong, host);
        // A line that only back-announces the song before it was often glued onto the next song.
        if (speech === 'outro' && prevSong && prevSong.id !== host.id && canGlueAsOutro(clip, prevSong)) {
          attachToSong(prevSong, clip, 'outro', recordAlias);
          continue;
        }
        attachToSong(host, clip, role, recordAlias);
        continue;
      }
      // Orphaned dj-tied falls through as dj-generic so Rules 2 & 4 still clean it up.
      const fallback: WorkingClip = { ...clip, type: 'dj-generic' };
      delete fallback.glueTo;
      delete fallback.glueRole;
      afterPass1.push(fallback);
      continue;
    }
    afterPass1.push(clip);
  }

  // Pass 2: Merge adjacent standalone dj-generic, id, stinger rows (gap <= 1.5s) (Rules 2 & 3).
  const afterPass2: WorkingClip[] = [];
  let idx = 0;
  while (idx < afterPass1.length) {
    const first = afterPass1[idx];
    if (!isStitchableDjType(first.type)) {
      afterPass2.push(first);
      idx += 1;
      continue;
    }
    let endIdx = idx + 1;
    while (
      endIdx < afterPass1.length &&
      isStitchableDjType(afterPass1[endIdx].type) &&
      afterPass1[endIdx].start - afterPass1[endIdx - 1].end <= DJ_MERGE_MAX_GAP_SECONDS
    ) {
      endIdx += 1;
    }
    const run = afterPass1.slice(idx, endIdx);
    afterPass2.push(mergeDjRun(gameId, stationId, run, recordAlias));
    idx = endIdx;
  }

  // Pass 3: Glue any remaining <12.0s DJ/ID/stinger (or stitched break still <12.0s) onto an adjacent song (Rules 1 & 4).
  const out: WorkingClip[] = [];
  for (let i = 0; i < afterPass2.length; i++) {
    const clip = afterPass2[i];
    if (isStitchableDjType(clip.type) && clipSpan(clip) < MIN_STANDALONE_DJ_SECONDS) {
      const next = afterPass2[i + 1];
      const prev = out[out.length - 1];
      const nextSong = next?.type === 'song' ? next : undefined;
      const prevSong = prev?.type === 'song' ? prev : undefined;
      const speech = glueRoleFromSpeech(clip.text || clip.title, prevSong, nextSong);
      // Back-announces ("that was…", the previous title) belong to the song before them.
      // A line that both closes one song and opens the next stays on the next song unless
      // the label was split at the silence between the two sentences.
      if (speech === 'outro' && canGlueAsOutro(clip, prevSong)) {
        attachToSong(prevSong!, clip, 'outro', recordAlias);
        continue;
      }
      if ((speech === 'intro' || speech === 'both' || speech === 'unclear') && canGlueAsIntro(clip, nextSong)) {
        attachToSong(nextSong!, clip, 'intro', recordAlias);
        continue;
      }
      if (speech !== 'outro' && canGlueAsOutro(clip, prevSong)) {
        attachToSong(prevSong!, clip, 'outro', recordAlias);
        continue;
      }
      if (speech === 'outro' && canGlueAsIntro(clip, nextSong)) {
        // Named the previous song but it is not close enough to glue behind. Keep it audible.
        attachToSong(nextSong!, clip, 'intro', recordAlias);
        continue;
      }
    }
    out.push(clip);
  }

  // Strip internal working field `parts` and finalize glued segment ordering.
  const finalClips: CueClip[] = out.map((item) => {
    const { parts: _parts, ...clean } = item;
    if (clean.glued?.length) {
      clean.glued = clean.glued.slice().sort((a, b) => a.start - b.start || a.end - b.end);
    }
    return clean;
  });

  const validIds = new Set(finalClips.map((c) => c.id));
  const aliases = resolveTransitiveAliases(rawAlias, validIds);

  return { clips: finalClips, aliases };
}
