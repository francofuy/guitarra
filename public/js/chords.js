// Posiciones de acordes: las abiertas habituales están escritas a mano y el resto
// se calcula buscando digitaciones que una mano pueda hacer.
import { QUALITIES, TUNING, chordId, chordPcs, mod12, parseChord } from './music.js';

const X = -1;

// Trastes de la cuerda 6 a la 1. La primera es la que se enseña en el curso.
const OPEN = {
  C: ['x32010'], Cmaj7: ['x32000'], C7: ['x32310'], Cadd9: ['x32030'], Cm: ['x35543'], Csus4: ['x33011'],
  D: ['xx0232'], Dm: ['xx0231'], D7: ['xx0212'], Dm7: ['xx0211'], Dmaj7: ['xx0222'], Dsus2: ['xx0230'], Dsus4: ['xx0233'], 'D/F#': ['2x0232'],
  E: ['022100'], Em: ['022000'], E7: ['020100'], Em7: ['022030', '020000'], Emaj7: ['021100'], Esus4: ['022200'],
  F: ['133211', 'xx3211'], Fmaj7: ['xx3210'], Fm: ['133111'],
  G: ['320003', '320033'], G7: ['320001'], Gmaj7: ['320002'], 'G/B': ['x20003'], Gm: ['355333'],
  A: ['x02220'], Am: ['x02210'], A7: ['x02020'], Am7: ['x02010'], Amaj7: ['x02120'], Asus2: ['x02200'], Asus4: ['x02230'],
  B: ['x24442'], Bm: ['x24432'], B7: ['x21202'], Bm7: ['x24232', 'x20202'],
  Bb: ['x13331'], 'C/G': ['332010'], 'Am/G': ['302210'], 'C/B': ['x22010'], 'D/A': ['x00232'], 'Em/D': ['xx0000'],
  'F#m': ['244222'], 'C#m': ['x46654'], 'G#m': ['466444'],
};

// Formas movibles con cejilla, contadas desde el traste de la raíz.
const E_SHAPES = { '': '022100', m: '022000', 7: '020100', m7: '020000', sus4: '022200', '7sus4': '020200' };
const A_SHAPES = { '': 'x02220', m: 'x02210', 7: 'x02020', m7: 'x02010', maj7: 'x02120', sus4: 'x02230', sus2: 'x02200', '7sus4': 'x02030' };

const OPEN_BY_ID = {};
for (const [name, list] of Object.entries(OPEN)) {
  OPEN_BY_ID[chordId(parseChord(name))] = list.map((s) => [...s].map((ch) => (ch === 'x' ? X : Number(ch))));
}

/** Asigna dedos (1-4). Devuelve null si la postura no cabe en una mano. */
export function assignFingers(frets) {
  const pressed = frets.map((f, s) => ({ f, s })).filter((n) => n.f > 0);
  const fingers = frets.map(() => 0);
  if (!pressed.length) return { fingers, barre: null };
  const min = Math.min(...pressed.map((n) => n.f));
  const max = Math.max(...pressed.map((n) => n.f));
  if (max - min > 3) return null;
  const atMin = pressed.filter((n) => n.f === min).map((n) => n.s);
  const [from, to] = [atMin[0], atMin[atMin.length - 1]];
  const clean = frets.slice(from, to + 1).every((f) => f !== 0);
  const wantsBarre = pressed.length > 4 || (pressed.length === 4 && max >= min + 2);
  let barre = null;
  let rest = pressed;
  if (atMin.length >= 2 && clean && wantsBarre) {
    // Una cejilla suena en todas las cuerdas que cruza hasta la 1, así que no puede tapar una al aire.
    barre = { fret: min, from, to };
    atMin.forEach((s) => { fingers[s] = 1; });
    rest = pressed.filter((n) => n.f !== min);
  }
  const free = barre ? [2, 3, 4] : [1, 2, 3, 4];
  if (rest.length > free.length) return null;
  rest = [...rest].sort((a, b) => a.f - b.f || a.s - b.s);
  const base = min > 4 || barre ? min : Math.max(1, Math.min(min, 1));
  let best = null;
  const pick = (i, start, acc, cost) => {
    if (best && cost > best.cost) return;
    if (i === rest.length) { best = { cost, acc: [...acc] }; return; }
    for (let k = start; k < free.length; k += 1) {
      pick(i + 1, k + 1, [...acc, free[k]], cost + Math.abs(free[k] - 1 - (rest[i].f - base)));
    }
  };
  pick(0, 0, [], 0);
  rest.forEach((n, i) => { fingers[n.s] = best.acc[i]; });
  return { fingers, barre };
}

/** Postura completa a partir de los trastes, o null si no cabe en una mano. */
export function makeVoicing(frets) {
  const hand = assignFingers(frets);
  if (!hand) return null;
  const pressed = frets.filter((f) => f > 0);
  const max = pressed.length ? Math.max(...pressed) : 0;
  const min = pressed.length ? Math.min(...pressed) : 0;
  return {
    frets,
    fingers: hand.fingers,
    barre: hand.barre,
    baseFret: max <= 4 ? 1 : min,
    midi: frets.map((f, s) => (f < 0 ? null : TUNING[s] + f)),
  };
}

/** Notas sin las que el acorde deja de ser ese acorde (la quinta de una séptima se puede omitir). */
export function essentials(chord) {
  const { iv } = QUALITIES[chord.suffix];
  const must = iv.length <= 3 ? iv : iv.filter((i) => i !== 7);
  const set = new Set(must.map((i) => mod12(chord.root + i)));
  if (chord.suffix === '11') set.delete(mod12(chord.root + 14));
  if (chord.bass != null) set.add(chord.bass);
  return set;
}

function generate(chord) {
  const pcs = new Set(chordPcs(chord));
  const need = essentials(chord);
  const bassPc = chord.bass ?? chord.root;
  const minStrings = QUALITIES[chord.suffix].iv.length <= 3 ? 3 : 4;
  const fifth = mod12(chord.root + 7);
  const seen = new Map();

  for (let pos = 1; pos <= 12; pos += 1) {
    const options = TUNING.map((open) => {
      const o = [X];
      if (pcs.has(mod12(open))) o.push(0);
      for (let f = pos; f < pos + 4; f += 1) if (pcs.has(mod12(open + f))) o.push(f);
      return o;
    });
    const walk = (s, frets, sounding, innerMutes, muted) => {
      if (innerMutes > 1) return;
      if (s === 6) {
        if (sounding.length < minStrings) return;
        const key = frets.join();
        if (seen.has(key)) return;
        const got = new Set(sounding.map((m) => mod12(m)));
        for (const pc of need) if (!got.has(pc)) return;
        const v = makeVoicing(frets);
        if (!v) return;
        const pressed = frets.filter((f) => f > 0);
        const hasOpen = frets.includes(0);
        const max = Math.max(0, ...pressed);
        const min = pressed.length ? Math.min(...pressed) : 0;
        if (hasOpen && max > 5) return;
        if (v.barre && hasOpen) return;
        const used = new Set(v.fingers.filter(Boolean)).size;
        let topMutes = 0;
        for (let i = 5; i >= 0 && frets[i] < 0; i -= 1) topMutes += 1;
        let score = min * 0.4 + used * 0.7 + (v.barre ? 0.6 : 0) + innerMutes * 5 + topMutes * 1.6;
        score += (6 - sounding.length) ** 1.6 * 0.5 + (max - min) * 0.6;
        // Mezclar cuerdas al aire con trastes altos o muy abiertos suena bien pero cuesta mucho.
        if (hasOpen) score += Math.max(0, max - 3) * 1.5 + (max - min >= 3 ? 1.5 : 0);
        if (pcs.has(fifth) && !got.has(fifth)) score += 0.8;
        seen.set(key, { ...v, score });
        return;
      }
      for (const f of options[s]) {
        if (f === X) {
          walk(s + 1, [...frets, X], sounding, innerMutes, sounding.length ? muted + 1 : 0);
        } else {
          const midi = TUNING[s] + f;
          if (!sounding.length && mod12(midi) !== bassPc) continue;
          walk(s + 1, [...frets, f], [...sounding, midi], innerMutes + muted, 0);
        }
      }
    };
    walk(0, [], [], 0, 0);
  }
  return [...seen.values()].sort((a, b) => a.score - b.score);
}

/** ¿Es `b` casi la misma mano que `a`? Evita listar variantes que solo quitan una cuerda. */
function tooSimilar(a, b) {
  let diff = 0;
  for (let s = 0; s < 6; s += 1) if (a.frets[s] !== b.frets[s]) diff += 1;
  return diff <= 1;
}

const cache = new Map();

/** Posiciones de un acorde, de la más recomendable a la menos. */
export function voicings(chord, limit = 6) {
  const id = chordId(chord);
  if (!cache.has(id)) {
    const list = (OPEN_BY_ID[id] || []).map(makeVoicing);
    const power = chord.suffix === '5';
    const f6 = mod12(chord.root - 4); // traste de la raíz en la cuerda 6
    const f5 = mod12(chord.root - 9); // y en la cuerda 5
    if (chord.bass == null) {
      const movable = [[E_SHAPES[chord.suffix], f6], [A_SHAPES[chord.suffix], f5]];
      movable.sort((a, b) => a[1] - b[1]);
      for (const [shape, at] of movable) {
        if (!shape || at === 0) continue;
        const v = makeVoicing([...shape].map((ch) => (ch === 'x' ? X : Number(ch) + at)));
        if (!list.some((o) => o.frets.join() === v.frets.join())) list.push(v);
      }
    }
    if (power) {
      // Power chords: la forma útil es la movible de 3 cuerdas.
      const six = [f6, f6 + 2, f6 + 2, X, X, X];
      const five = [X, f5, f5 + 2, f5 + 2, X, X];
      (f6 <= f5 ? [six, five] : [five, six]).forEach((f) => list.push(makeVoicing(f)));
    }
    for (const v of power ? [] : generate(chord)) {
      if (list.length >= 8) break;
      if (!list.some((o) => tooSimilar(o, v))) list.push(v);
    }
    cache.set(id, list);
  }
  return cache.get(id).slice(0, limit);
}

export const mainVoicing = (chord) => voicings(chord, 1)[0];

/** Dificultad aproximada 1-5 de una postura, para sugerir cejilla y ordenar la práctica. */
export function difficulty(v) {
  const pressed = v.frets.filter((f) => f > 0);
  const used = new Set(v.fingers.filter(Boolean)).size;
  const span = pressed.length ? Math.max(...pressed) - Math.min(...pressed) : 0;
  let d = used >= 4 ? 3 : used >= 3 ? 2 : 1;
  if (span >= 3) d += 1;
  if (v.barre) d = v.barre.to - v.barre.from >= 3 ? 5 : Math.max(d, 3);
  return Math.min(5, d);
}
