// Notas, nombres y teoría básica. Sin dependencias del navegador.
import { QUALITIES, QUALITY_GROUPS, normSuffix, quality } from './types.js';

export { QUALITIES, QUALITY_GROUPS, quality };

export const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const LETTER_LATIN = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Cuerdas de la 6 (grave) a la 1 (aguda), en MIDI.
export const TUNING = [40, 45, 50, 55, 59, 64];

export const midiToFreq = (m, a4 = 440) => a4 * 2 ** ((m - 69) / 12);
export const freqToMidi = (f, a4 = 440) => 69 + 12 * Math.log2(f / a4);
export const mod12 = (n) => ((n % 12) + 12) % 12;

const ROOT_EN = /^([A-G])(#|♯|b|♭)?/;
const ROOT_LAT = /^(Sol|SOL|Do|DO|Re|RE|Mi|MI|Fa|FA|La|LA|Si|SI)(#|♯|b|♭)?/;
const LAT_LETTER = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };

function parseRoot(s, english = false) {
  let m = english ? null : ROOT_LAT.exec(s);
  let letter;
  if (m) letter = LAT_LETTER[m[1].toLowerCase()];
  else {
    m = ROOT_EN.exec(s);
    if (!m) return null;
    letter = m[1];
  }
  const acc = m[2] ? (m[2] === '#' || m[2] === '♯' ? 1 : -1) : 0;
  return { pc: mod12(LETTER_PC[letter] + acc), flat: acc < 0, len: m[0].length, latin: LAT_LETTER[m[1].toLowerCase()] !== undefined && m[1].length > 1 };
}

/**
 * Interpreta un acorde escrito en notación inglesa (F#m7/C#) o latina (Fa#m7/Do#).
 * Devuelve null si no es un acorde.
 */
export function parseChord(text) {
  const s = String(text).trim();
  if (!s || s.length > 24) return null;
  // «Fadd9» y «Faug» son F add9 y F aug, no Fa seguido de algo raro.
  return readChord(s, parseRoot(s)) || readChord(s, parseRoot(s, true));
}

function readChord(s, root) {
  if (!root) return null;
  let rest = s.slice(root.len);
  let bass = null;
  const slash = rest.lastIndexOf('/');
  if (slash >= 0) {
    const b = parseRoot(rest.slice(slash + 1));
    if (b && slash + 1 + b.len === rest.length) {
      bass = b.pc;
      rest = rest.slice(0, slash);
    }
  }
  // «Solo», «Mio»… son palabras, no Sol disminuido.
  if (root.latin && rest.startsWith('o')) return null;
  const suffix = normSuffix(rest);
  if (suffix === null) return null;
  if (bass === root.pc) bass = null;
  return { root: root.pc, suffix, bass, flat: root.flat, latin: root.latin };
}

// «6» con bajo 9 (C6/A) no puede llamarse igual que el tipo «6/9».
export const chordId = (c) => `${c.root}:${c.suffix}${c.bass == null ? '' : c.bass === 9 && c.suffix.endsWith('6') ? '/bajo9' : `/${c.bass}`}`;

// En cada tonalidad se suele escribir así; se usa cuando no sabemos si la canción va con bemoles.
const COMMON_ROOT = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export function noteName(pc, { flat = null, latin = false } = {}) {
  const base = (flat === null ? COMMON_ROOT : flat ? FLAT : SHARP)[mod12(pc)];
  return latin ? LETTER_LATIN[base[0]] + base.slice(1) : base;
}

/** El bajo se escribe con la letra que le toca: E/G#, no E/Ab. */
export const bassName = (c, latin = false, flat = c.flat) => spell({ ...c, flat }, c.bass, latin);

export function chordName(c, opts = {}) {
  const o = { flat: c.flat || null, ...opts };
  const root = noteName(c.root, o);
  return root + c.suffix + (c.bass == null ? '' : `/${bassName(c, o.latin, o.flat)}`);
}

export function chordLongName(c) {
  const base = `${noteName(c.root, { flat: c.flat || null, latin: true })} ${quality(c.suffix).name}`;
  return c.bass == null ? base : `${base} con bajo en ${bassName(c, true)}`;
}

export const transpose = (c, n, flat = null) => ({
  ...c,
  root: mod12(c.root + n),
  bass: c.bass == null ? null : mod12(c.bass + n),
  flat: flat ?? (n === 0 ? c.flat : false),
});

export function chordPcs(c) {
  const set = new Set(quality(c.suffix).iv.map((i) => mod12(c.root + i)));
  if (c.bass != null) set.add(c.bass);
  return [...set];
}

/** Versión para principiantes: quita extensiones y bajos sin cambiar la función del acorde. */
export function simplify(c) {
  const { iv } = quality(c.suffix);
  const has = (n) => iv.includes(n);
  const suffix = c.suffix === 'aug' ? 'aug' : has(3) ? (has(6) ? 'dim' : 'm') : has(10) ? '7' : '';
  return { ...c, bass: null, suffix };
}

const LETTERS = 'CDEFGAB';
/**
 * Nombre de una nota dentro de un acorde, con la letra que le toca por teoría:
 * la tercera de E es G# (no Ab) y la séptima de C es Bb (no A#).
 */
export function spell(c, pc, latin = false) {
  const root = noteName(c.root, { flat: c.flat || null });
  const iv = mod12(pc - c.root);
  const { iv: all } = quality(c.suffix);
  const has = (n) => all.some((x) => mod12(x) === n);
  // Un bajo que no es del acorde: C/Eb, C/F#, C/Ab.
  const degree = !has(iv) ? [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6][iv] : [0, 1, 1, has(4) ? 1 : 2, 2, 3, all.includes(18) ? 3 : 4, 4, has(7) ? 5 : 4, has(3) && has(6) && !has(10) ? 6 : 5, 6, 6][iv];
  const letter = LETTERS[(LETTERS.indexOf(root[0]) + degree) % 7];
  const shift = mod12(pc - LETTER_PC[letter] + 6) - 6;
  if (Math.abs(shift) > 1) return noteName(pc, { flat: shift > 0 ? false : root.includes('b') || null, latin });
  return (latin ? LETTER_LATIN[letter] : letter) + (shift > 0 ? '#' : shift < 0 ? 'b' : '');
}
