// Convierte un texto pegado de cualquier cancionero en algo que se puede practicar.
import { chordId, chordPcs, mod12, parseChord, quality, simplify, transpose } from './music.js';
import { difficulty, mainVoicing } from './chords.js';

const NEUTRAL = /^(\||\|\||-+|–|—|\/+|%|\.+|,|x\d+|\(?x\s?\d+\)?|\d+x|\(\d+\)|n\.?c\.?|\*+|~+|:\|+|\|+:)$/i;
const SECTION = /^\W*(intro(?:ducci[oó]n)?|verso|verse|estrofa|estribillo|coro|chorus|pre-?\s?coro|pre-?\s?chorus|pre-?estribillo|puente|bridge|solo|interludio|interlude|instrumental|outro|final|ending|coda|refr[aá]n|hook|riff|tag|break)\b[\s\d.ivx]*\W*$/i;
const LABELLED = /^\s*([A-Za-zÁÉÍÓÚáéíóúÑñ -]{3,22}\d?)\s*:\s*(.+)$/;
const TAB = /^\s*(?:[A-Ga-g][#b]?|\d)?\s*[|:]?[-|]*-{2,}.*[-|]\s*$/;
const META = [
  [/^\s*\{?\s*(?:capo|cejilla|cejuela|transporte|capotraste)\b[^\d\n]*(\d+).*$/i, 'capo'],
  [/^\s*\{?\s*(?:t[ií]tulo|title|t|canci[oó]n|song)\s*:\s*([^}]+)\}?\s*$/i, 'title'],
  [/^\s*\{?\s*(?:artista|artist|subtitle|st|int[eé]rprete|autor)\s*:\s*([^}]+)\}?\s*$/i, 'artist'],
  [/^\s*\{?\s*(?:tempo|bpm)\s*:?\s*(\d{2,3}).*$/i, 'bpm'],
];
const IGNORE = /^\s*(?:\{?\s*(?:key|tono|tonalidad|tuning|afinaci[oó]n|time|comp[aá]s|difficulty|dificultad|strumming|author|page)\s*:.*|standard tuning.*|afinaci[oó]n est[aá]ndar.*)$/i;

const strip = (t) => t.replace(/^[([{|]+|[)\]}|,.;:]+$/g, '');

function chordTokens(line) {
  const out = [];
  for (const m of line.matchAll(/\S+/g)) {
    if (NEUTRAL.test(m[0])) continue;
    // «G-D-Em» y «G/D»: lo primero son tres acordes; lo segundo, uno con bajo.
    const whole = strip(m[0]);
    if (parseChord(whole)) { out.push({ at: m.index, chord: whole }); continue; }
    const pieces = whole.split(/[-–|,]/).filter(Boolean);
    if (pieces.length > 1 && pieces.every((p) => parseChord(p))) {
      let at = m.index;
      pieces.forEach((p) => { out.push({ at, chord: p }); at += p.length + 1; });
      continue;
    }
    out.push({ at: m.index, chord: null });
  }
  return out;
}

export function isChordLine(line) {
  const tokens = chordTokens(line);
  if (!tokens.length) return false;
  const good = tokens.filter((t) => t.chord).length;
  return good / tokens.length >= 0.75;
}

function pair(chordLine, lyric) {
  const tokens = chordTokens(chordLine).filter((t) => t.chord);
  const parts = [];
  if (tokens[0].at > 0 && lyric.slice(0, tokens[0].at).trim()) parts.push({ chord: null, text: lyric.slice(0, tokens[0].at) });
  tokens.forEach((t, i) => {
    const from = i === 0 && !parts.length ? 0 : t.at;
    const to = tokens[i + 1]?.at ?? Math.max(lyric.length, t.at);
    parts.push({ chord: t.chord, text: lyric.slice(from, to) });
  });
  return parts;
}

function inline(line, pattern) {
  const parts = [];
  let last = 0;
  let chord = null;
  for (const m of line.matchAll(pattern)) {
    if (!parseChord(m[1])) continue;
    const text = line.slice(last, m.index);
    if (chord || text) parts.push({ chord, text });
    chord = m[1];
    last = m.index + m[0].length;
  }
  parts.push({ chord, text: line.slice(last) });
  return parts;
}

/** Texto pegado -> { title, artist, capo, bpm, lines }. */
export function parseSong(raw) {
  const text = String(raw)
    .replace(/\r\n?/g, '\n')
    .replace(/\[\/?(?:ch|tab)\]/gi, '')
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\t/g, '    ');
  const song = { title: '', artist: '', capo: 0, bpm: null, lines: [] };
  const src = text.split('\n').map((l) => l.replace(/\s+$/, ''));
  const push = (l) => song.lines.push(l);

  // Encabezado típico: «Título - Artista», «Título acordes de Artista» o «Title Chords by Artist».
  const first = src.findIndex((l) => l.trim());
  const head = first < 0 ? null : (/^\s*(.{2,70}?)\s+(?:chords?\s+by|acordes\s+de|tabs?\s+by)\s+(.{2,60})$/i.exec(src[first]) || /^\s*([^[\]|]{2,60}?)\s+[-–—]\s+([^[\]|]{2,60})$/.exec(src[first]));
  if (head && !isChordLine(src[first]) && !META.some(([re]) => re.test(src[first]))) {
    [, song.title, song.artist] = head;
    src.splice(0, first + 1);
  }

  for (let i = 0; i < src.length; i += 1) {
    const line = src[i];
    if (!line.trim()) {
      if (song.lines.length && song.lines.at(-1).kind !== 'blank') push({ kind: 'blank' });
      continue;
    }
    const meta = META.find(([re]) => re.test(line));
    if (meta) {
      const value = meta[0].exec(line)[1].trim();
      song[meta[1]] = meta[1] === 'capo' || meta[1] === 'bpm' ? Number(value) : value;
      if (meta[1] === 'capo') song.capo = Math.min(11, song.capo);
      continue;
    }
    if (IGNORE.test(line)) continue;
    const directive = /^\s*\{\s*(\w+)\s*(?::\s*([^}]*))?\}\s*$/.exec(line);
    if (directive) {
      const names = { soc: 'Coro', start_of_chorus: 'Coro', sov: 'Verso', start_of_verse: 'Verso', sob: 'Puente', start_of_bridge: 'Puente', c: directive[2], comment: directive[2] };
      if (names[directive[1]]) push({ kind: 'section', name: directive[2] || names[directive[1]] });
      continue;
    }
    if (TAB.test(line) && !isChordLine(line)) { push({ kind: 'tab', text: line }); continue; }
    const bracket = /^\s*[[(]([^\])]+)[\])]\s*:?\s*$/.exec(line);
    if (bracket && !isChordLine(bracket[1])) { push({ kind: 'section', name: bracket[1].trim() }); continue; }
    if (SECTION.test(line)) { push({ kind: 'section', name: line.replace(/[[\](){}:*#]/g, '').trim() }); continue; }
    const tagged = /^\s*\[([^\]]+)\]\s*:?\s+(\S.*)$/.exec(line);
    if (tagged && !parseChord(tagged[1].trim()) && isChordLine(tagged[2])) {
      push({ kind: 'section', name: tagged[1].trim() });
      push({ kind: 'line', parts: pair(tagged[2], '') });
      continue;
    }
    const label = LABELLED.exec(line);
    if (label && isChordLine(label[2]) && !parseChord(label[1].trim())) {
      push({ kind: 'section', name: label[1].trim() });
      push({ kind: 'line', parts: pair(label[2], '') });
      continue;
    }
    if (isChordLine(line)) {
      const next = src[i + 1] ?? '';
      const lyric = next.trim() && !isChordLine(next) && !TAB.test(next) && !SECTION.test(next) && !/^\s*[[{]/.test(next);
      push({ kind: 'line', parts: pair(line, lyric ? next : '') });
      if (lyric) i += 1;
      continue;
    }
    const boxed = [...line.matchAll(/\[([^\]\s]{1,24})\]/g)].filter((m) => parseChord(m[1]));
    if (boxed.length) { push({ kind: 'line', parts: inline(line, /\[([^\]\s]{1,24})\]/g) }); continue; }
    const round = [...line.matchAll(/\(([A-Z][^)\s]{0,23}(?:\([^)\s]+\))?)\)/g)].filter((m) => parseChord(m[1]));
    if (round.length) { push({ kind: 'line', parts: inline(line, /\(([A-Z][^)\s]{0,23}(?:\([^)\s]+\))?)\)/g) }); continue; }
    push({ kind: 'line', parts: [{ chord: null, text: line }] });
  }
  while (song.lines.at(-1)?.kind === 'blank') song.lines.pop();
  return song;
}

/** Aplica tono, cejilla y simplificación, y numera los acordes en el orden en que se tocan. */
export function arrange(song, { tone = 0, capo = song.capo, easy = false } = {}) {
  const shift = song.capo + tone - capo;
  const events = [];
  const sections = [];
  let section = -1;
  const lines = song.lines.map((l, n) => {
    if (l.kind === 'section') {
      sections.push({ name: l.name, from: events.length });
      section = sections.length - 1;
      return l;
    }
    if (l.kind !== 'line') return l;
    return {
      ...l,
      parts: l.parts.map((p) => {
        if (!p.chord) return p;
        let chord = transpose(parseChord(p.chord), shift);
        if (easy) chord = simplify(chord);
        events.push({ chord, id: chordId(chord), line: n, section });
        return { ...p, chord, event: events.length - 1 };
      }),
    };
  });
  const key = guessKey(events.map((e) => e.chord));
  const flat = key ? key.flat : null;
  events.forEach((e) => { e.chord.flat = shift === 0 ? e.chord.flat : flat; });
  sections.forEach((s, i) => { s.to = sections[i + 1]?.from ?? events.length; });
  return { lines, events, sections: sections.filter((s) => s.to > s.from), key };
}

const MAJOR = [[0, 'M'], [2, 'm'], [4, 'm'], [5, 'M'], [7, 'M'], [9, 'm']];
const FLAT_MAJOR = new Set([5, 10, 3, 8, 1]);

export function guessKey(chords) {
  if (!chords.length) return null;
  const third = (c) => (quality(c.suffix).iv.includes(3) ? 'm' : 'M');
  let best = null;
  for (let tonic = 0; tonic < 12; tonic += 1) {
    let score = 0;
    for (const c of chords) if (MAJOR.some(([d, q]) => mod12(tonic + d) === c.root && q === third(c))) score += 1;
    score /= chords.length;
    for (const minor of [false, true]) {
      const root = minor ? mod12(tonic + 9) : tonic;
      const home = (c) => (c.root === root && (third(c) === 'm') === minor ? 1 : 0);
      // En menor es habitual que el quinto grado sea mayor (Mi en La menor).
      const fifth = minor && chords.some((c) => c.root === mod12(root + 7) && third(c) === 'M') ? 0.08 : 0;
      const total = score + 0.12 * home(chords[0]) + 0.16 * home(chords.at(-1)) + fifth;
      if (!best || total > best.score) best = { root, minor, score: total, flat: FLAT_MAJOR.has(tonic) };
    }
  }
  return best;
}

export function uniqueChords(events) {
  const map = new Map();
  for (const e of events) {
    if (!map.has(e.id)) map.set(e.id, { id: e.id, chord: e.chord, count: 0 });
    map.get(e.id).count += 1;
  }
  return [...map.values()];
}

/** Cambios que aparecen en la canción, del más útil de practicar al menos. */
export function changesOf(events) {
  const map = new Map();
  for (let i = 1; i < events.length; i += 1) {
    const a = events[i - 1];
    const b = events[i];
    if (a.id === b.id) continue;
    const key = [a.id, b.id].sort().join('|');
    if (!map.has(key)) map.set(key, { key, pair: [a.chord, b.chord], count: 0 });
    map.get(key).count += 1;
  }
  return [...map.values()].sort((x, y) => y.count - x.count);
}

/** Cejilla que deja la canción sonando igual pero con las posturas más fáciles. */
export function suggestCapo(song, { tone = 0, easy = false } = {}) {
  const hard = (capo) => {
    const { events } = arrange(song, { tone, capo, easy });
    if (!events.length) return 0;
    return events.reduce((s, e) => s + difficulty(mainVoicing(e.chord)), 0) / events.length + capo * 0.08;
  };
  const current = hard(song.capo);
  let best = { capo: song.capo, score: current };
  for (let capo = 0; capo <= 7; capo += 1) {
    const score = hard(capo);
    if (score < best.score - 1e-9) best = { capo, score };
  }
  return best.capo !== song.capo && current - best.score > 0.45 ? best.capo : null;
}

export { chordPcs };
