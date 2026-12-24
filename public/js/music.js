// Notas, nombres y teoría básica. Sin dependencias del navegador.

export const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const LETTER_LATIN = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// Cuerdas de la 6 (grave) a la 1 (aguda), en MIDI.
export const TUNING = [40, 45, 50, 55, 59, 64];
export const STRING_NAMES = ['6', '5', '4', '3', '2', '1'];

export const midiToFreq = (m, a4 = 440) => a4 * 2 ** ((m - 69) / 12);
export const freqToMidi = (f, a4 = 440) => 69 + 12 * Math.log2(f / a4);
export const mod12 = (n) => ((n % 12) + 12) % 12;

/** Tipos de acorde: sufijo canónico -> intervalos, nombre y notas imprescindibles. */
export const QUALITIES = {
  '': { iv: [0, 4, 7], name: 'mayor' },
  m: { iv: [0, 3, 7], name: 'menor' },
  7: { iv: [0, 4, 7, 10], name: 'séptima' },
  m7: { iv: [0, 3, 7, 10], name: 'menor séptima' },
  maj7: { iv: [0, 4, 7, 11], name: 'mayor séptima' },
  5: { iv: [0, 7], name: 'quinta (power chord)' },
  sus2: { iv: [0, 2, 7], name: 'suspendido 2' },
  sus4: { iv: [0, 5, 7], name: 'suspendido 4' },
  '7sus4': { iv: [0, 5, 7, 10], name: 'séptima suspendido 4' },
  add9: { iv: [0, 4, 7, 14], name: 'novena añadida' },
  madd9: { iv: [0, 3, 7, 14], name: 'menor con novena añadida' },
  6: { iv: [0, 4, 7, 9], name: 'sexta' },
  m6: { iv: [0, 3, 7, 9], name: 'menor sexta' },
  '6/9': { iv: [0, 4, 7, 9, 14], name: 'sexta y novena' },
  dim: { iv: [0, 3, 6], name: 'disminuido' },
  dim7: { iv: [0, 3, 6, 9], name: 'disminuido séptima' },
  m7b5: { iv: [0, 3, 6, 10], name: 'semidisminuido' },
  aug: { iv: [0, 4, 8], name: 'aumentado' },
  '7#5': { iv: [0, 4, 8, 10], name: 'séptima con quinta aumentada' },
  '7b5': { iv: [0, 4, 6, 10], name: 'séptima con quinta disminuida' },
  mMaj7: { iv: [0, 3, 7, 11], name: 'menor con séptima mayor' },
  9: { iv: [0, 4, 7, 10, 14], name: 'novena' },
  m9: { iv: [0, 3, 7, 10, 14], name: 'menor novena' },
  maj9: { iv: [0, 4, 7, 11, 14], name: 'mayor novena' },
  '7b9': { iv: [0, 4, 7, 10, 13], name: 'séptima con novena bemol' },
  '7#9': { iv: [0, 4, 7, 10, 15], name: 'séptima con novena aumentada' },
  11: { iv: [0, 7, 10, 14, 17], name: 'oncena' },
  m11: { iv: [0, 3, 7, 10, 17], name: 'menor oncena' },
  13: { iv: [0, 4, 7, 10, 21], name: 'trecena' },
};

/** Orden de presentación (las claves numéricas de un objeto no conservan el orden). */
export const QUALITY_GROUPS = {
  Básicos: ['', 'm', '7', 'm7', 'maj7', '5'],
  'Suspendidos y añadidos': ['sus4', 'sus2', '7sus4', 'add9', 'madd9', '6', 'm6', '6/9'],
  'Disminuidos y aumentados': ['dim', 'dim7', 'm7b5', 'aug', '7#5', '7b5'],
  Extendidos: ['9', 'm9', 'maj9', 'mMaj7', '7b9', '7#9', '11', 'm11', '13'],
};

// Escrituras alternativas que aparecen en cancioneros.
const SUFFIX_ALIASES = {
  M: '', maj: '', Maj: '', MAJ: '', mayor: '', may: '',
  min: 'm', Min: 'm', '-': 'm', menor: 'm',
  '7M': 'maj7', M7: 'maj7', Maj7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', '7+': 'maj7', may7: 'maj7', '7maj': 'maj7',
  min7: 'm7', '-7': 'm7',
  sus: 'sus4', 4: 'sus4', 2: 'sus2', sus24: 'sus4', '7sus': '7sus4', '7/4': '7sus4', '9sus4': '7sus4', '9sus': '7sus4',
  add2: 'add9', '/9': 'add9', add4: 'sus4', add11: 'sus4', madd2: 'madd9', 'm(add9)': 'madd9', '(add9)': 'add9',
  69: '6/9', '6add9': '6/9', min6: 'm6', '-6': 'm6',
  '°': 'dim', o: 'dim', 'º': 'dim', '°7': 'dim7', o7: 'dim7', 'º7': 'dim7', mb5: 'dim',
  'ø': 'm7b5', 'ø7': 'm7b5', 'm7(b5)': 'm7b5', 'm7-5': 'm7b5', min7b5: 'm7b5',
  '+': 'aug', '5+': 'aug', '#5': 'aug', '(#5)': 'aug', '+7': '7#5', aug7: '7#5', '7(#5)': '7#5', '7+5': '7#5', '7-5': '7b5', '7(b5)': '7b5',
  'm(maj7)': 'mMaj7', mM7: 'mMaj7', 'm7M': 'mMaj7', mmaj7: 'mMaj7', 'm/maj7': 'mMaj7',
  min9: 'm9', '-9': 'm9', M9: 'maj9', '9M': 'maj9', Maj9: 'maj9', '7(9)': '9', '7/9': '9',
  '7(b9)': '7b9', '7-9': '7b9', '7(#9)': '7#9', '7+9': '7#9', min11: 'm11', '7/13': '13', '7(13)': '13', m13: 'm9', maj13: 'maj9', '7#11': '7b5', maj11: 'maj9', 'maj7#11': 'maj7',
};

const ROOT_EN = /^([A-G])(#|♯|b|♭)?/;
const ROOT_LAT = /^(Sol|SOL|Do|DO|Re|RE|Mi|MI|Fa|FA|La|LA|Si|SI)(#|♯|b|♭)?/;
const LAT_LETTER = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };

function parseRoot(s) {
  let m = ROOT_LAT.exec(s);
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

function normSuffix(raw) {
  let s = raw.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/\s+/g, '');
  if (Object.hasOwn(QUALITIES, s)) return s;
  if (Object.hasOwn(SUFFIX_ALIASES, s)) return SUFFIX_ALIASES[s];
  const bare = s.replace(/[()]/g, '');
  if (Object.hasOwn(QUALITIES, bare)) return bare;
  if (Object.hasOwn(SUFFIX_ALIASES, bare)) return SUFFIX_ALIASES[bare];
  const low = bare.toLowerCase();
  if (bare !== low && !bare.startsWith('M')) {
    if (Object.hasOwn(QUALITIES, low)) return low;
    if (Object.hasOwn(SUFFIX_ALIASES, low)) return SUFFIX_ALIASES[low];
  }
  return null;
}

/**
 * Interpreta un acorde escrito en notación inglesa (F#m7/C#) o latina (Fa#m7/Do#).
 * Devuelve null si no es un acorde.
 */
export function parseChord(text) {
  const s = String(text).trim();
  if (!s || s.length > 16) return null;
  const root = parseRoot(s);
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

export const chordId = (c) => `${c.root}:${c.suffix}${c.bass == null ? '' : `/${c.bass}`}`;

// En cada tonalidad se suele escribir así; se usa cuando no sabemos si la canción va con bemoles.
const COMMON_ROOT = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export function noteName(pc, { flat = null, latin = false } = {}) {
  const base = (flat === null ? COMMON_ROOT : flat ? FLAT : SHARP)[mod12(pc)];
  return latin ? LETTER_LATIN[base[0]] + base.slice(1) : base;
}

export function chordName(c, opts = {}) {
  const o = { flat: c.flat || null, ...opts };
  const root = noteName(c.root, o);
  return root + c.suffix + (c.bass == null ? '' : `/${noteName(c.bass, o)}`);
}

export function chordLongName(c) {
  const q = QUALITIES[c.suffix];
  const base = `${noteName(c.root, { flat: c.flat || null, latin: true })} ${q.name}`;
  return c.bass == null ? base : `${base} con bajo en ${noteName(c.bass, { latin: true })}`;
}

export const transpose = (c, n, flat = null) => ({
  ...c,
  root: mod12(c.root + n),
  bass: c.bass == null ? null : mod12(c.bass + n),
  flat: flat ?? (n === 0 ? c.flat : false),
});

export function chordPcs(c) {
  const set = new Set(QUALITIES[c.suffix].iv.map((i) => mod12(c.root + i)));
  if (c.bass != null) set.add(c.bass);
  return [...set];
}

/** Versión para principiantes: quita extensiones y bajos sin cambiar la función del acorde. */
export function simplify(c) {
  const map = {
    m7: 'm', m9: 'm', m11: 'm', m6: 'm', madd9: 'm', mMaj7: 'm', m7b5: 'dim', dim7: 'dim',
    maj7: '', maj9: '', add9: '', 6: '', '6/9': '', sus2: '', sus4: '', 5: '',
    9: '7', 11: '7', 13: '7', '7b9': '7', '7#9': '7', '7sus4': '7', '7#5': '7', '7b5': '7',
  };
  return { ...c, bass: null, suffix: Object.hasOwn(map, c.suffix) ? map[c.suffix] : c.suffix };
}

const LETTERS = 'CDEFGAB';
/**
 * Nombre de una nota dentro de un acorde, con la letra que le toca por teoría:
 * la tercera de E es G# (no Ab) y la séptima de C es Bb (no A#).
 */
export function spell(c, pc, latin = false) {
  const root = noteName(c.root, { flat: c.flat || null });
  const iv = mod12(pc - c.root);
  const { iv: all } = QUALITIES[c.suffix];
  const has = (n) => all.some((x) => mod12(x) === n);
  const degree = [0, 1, 1, has(4) ? 1 : 2, 2, 3, 4, 4, has(7) ? 5 : 4, has(3) && has(6) && !has(10) ? 6 : 5, 6, 6][iv];
  const letter = LETTERS[(LETTERS.indexOf(root[0]) + degree) % 7];
  const shift = mod12(pc - LETTER_PC[letter] + 6) - 6;
  if (Math.abs(shift) > 1) return noteName(pc, { flat: shift > 0 ? false : root.includes('b') || null, latin });
  return (latin ? LETTER_LATIN[letter] : letter) + (shift > 0 ? '#' : shift < 0 ? 'b' : '');
}
