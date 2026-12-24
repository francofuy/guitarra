import test from 'node:test';
import assert from 'node:assert/strict';
import { voicings } from '../public/js/chords.js';
import { QUALITIES, chordId, chordName, chordPcs, mod12, parseChord } from '../public/js/music.js';
import { MEANING, closest, explain, fretText, identify, judgeShape, parseFrets, roles } from '../public/js/names.js';

const top = (t) => { const r = identify(parseFrets(t)).results[0]; return r ? chordName(r.chord) : null; };

test('nombra las posturas que todo el mundo conoce', () => {
  const want = {
    '022000': 'Em', x02210: 'Am', '022100': 'E', xx0232: 'D', x02220: 'A', 320003: 'G', 320033: 'G', x32010: 'C', xx0231: 'Dm', 133211: 'F', x24432: 'Bm', x21202: 'B7',
    x32000: 'Cmaj7', x32310: 'C7', x32030: 'Cadd9', x02010: 'Am7', x02200: 'Asus2', x02230: 'Asus4', xx3210: 'Fmaj7', '2x0232': 'D/F#', x20003: 'G/B', 332010: 'C/G', x32210: 'Am/C',
    x022xx: 'A5', '133xxx': 'F5', 'x 10 12 12 12 10': 'G', '022030': 'Em7', '020100': 'E7', '020000': 'Em7', x20202: 'Bm7', x7678x: 'E7#9', '0 7 6 7 8 0': 'E7#9', x3434x: 'Cm7b5', x3454x: 'Cdim', x2323x: 'Bm7b5', x33311: 'C7sus4', '302210': 'Am/G', x34242: 'Cdim7',
  };
  for (const [t, name] of Object.entries(want)) assert.equal(top(t), name, t);
});

const PLAIN = ['', 'm', '5', '7', 'm7', 'maj7', 'sus4', 'sus2', 'add9', '6', 'dim', 'm6', 'dim7', 'm7b5', 'aug', 'madd9', '7sus4', '9', 'm9', 'maj9', '6/9', 'mMaj7', '7#5', '7b5', '7b9', '7#9', '11', 'm11', '13'];
test('reconoce todas las posturas de la biblioteca', () => {
  let first = 0; let total = 0; let plain = 0; let plainFirst = 0;
  for (const suffix of Object.keys(QUALITIES)) {
    for (let root = 0; root < 12; root += 1) {
      const c = { root, suffix, bass: null };
      for (const v of voicings(c, 8)) {
        const { results } = identify(v.frets);
        const at = results.findIndex((r) => chordId(r.chord) === chordId(c));
        assert.ok(at >= 0, `${chordName(c)} ${fretText(v.frets)} → ${results.map((r) => chordName(r.chord)).join(', ')}`);
        total += 1; if (at === 0) first += 1;
        // Los corrientes no admiten duda, salvo los que comparten notas con otro (C6 sin quinta es Am/C).
        else if (PLAIN.includes(suffix)) assert.ok(['6', '6/9', '11', 'm11'].includes(suffix), `${chordName(c)} ${fretText(v.frets)} se llama antes ${chordName(results[0].chord)}`);
        if (PLAIN.includes(suffix)) { plain += 1; if (at === 0) plainFirst += 1; }
      }
    }
  }
  assert.ok(plainFirst / plain > 0.92, `primero en ${plainFirst} de ${plain}`);
  assert.ok(first / total > 0.7, `primero en ${first} de ${total}`);
});

test('lo que propone suena de verdad en la postura', () => {
  // Muestreo fijo de posturas cualesquiera, tengan sentido o no.
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let i = 0; i < 4000; i += 1) {
    const frets = Array.from({ length: 6 }, () => rnd(6) - 1);
    const { results, notes, near, bass } = identify(frets);
    if (!notes.length) { assert.deepEqual(frets, [-1, -1, -1, -1, -1, -1]); continue; }
    if (!results.length) assert.ok(near, fretText(frets));
    for (const r of results) {
      const pcs = new Set(chordPcs(r.chord));
      assert.ok(notes.every((n) => pcs.has(n)), `${fretText(frets)} no es ${chordName(r.chord)}`);
      assert.equal(r.chord.bass ?? r.chord.root, bass);
      assert.deepEqual([...pcs].filter((x) => !notes.includes(x)).sort(), [...r.missing].sort());
    }
  }
});

test('casos sin acorde: silencio, una nota, dos notas y notas que no encajan', () => {
  assert.deepEqual(identify([-1, -1, -1, -1, -1, -1]).notes, []);
  assert.equal(identify(parseFrets('0xxxx0')).notes.length, 1);
  assert.equal(identify(parseFrets('0xxxx0')).results.length, 0);
  const third = identify(parseFrets('x32xxx')).results[0];
  assert.equal(chordName(third.chord), 'C');
  assert.deepEqual(third.missing, [7]);
  const odd = identify(parseFrets('x33010'));
  assert.ok(odd.near === null || odd.near.extra.length + odd.near.missing.length > 0);
});

test('corrige posturas: acepta otras digitaciones y dice qué falla', () => {
  const j = (t, n) => judgeShape(parseFrets(t), parseChord(n));
  assert.deepEqual([j('022000', 'Em').ok, j('022000', 'Em').main], [true, true]);
  assert.equal(j('320033', 'G').ok, true);
  assert.equal(j('x02210', 'Em').ok, false);
  assert.equal(j('000000', 'Em').why, 'vacio');
  assert.equal(j('xx0000', 'Em/D').ok, true);
  assert.equal(j('x00232', 'D').why, 'bajo');
  assert.equal(j('000232', 'D').why, 'nota');
  assert.deepEqual(j('000232', 'D').strings, [0]);
  assert.equal(j('x22000', 'Em').why, 'bajo');
  assert.equal(j('0xx000', 'Em').why, 'vacio');
  assert.deepEqual(closest(parseChord('Em'), parseFrets('002000')).diffs, [{ s: 1, want: 2, got: 0 }]);
  for (const s of Object.keys(QUALITIES)) for (const v of voicings({ root: 4, suffix: s, bass: null }, 8)) assert.ok(judgeShape(v.frets, { root: 4, suffix: s, bass: null }).ok);
});

test('lee posturas escritas de varias maneras', () => {
  const c = [-1, 3, 2, 0, 1, 0];
  for (const t of ['x32010', 'X32010', 'x 3 2 0 1 0', 'x-3-2-0-1-0', ' x,3,2,0,1,0 ']) assert.deepEqual(parseFrets(t), c, t);
  assert.deepEqual(parseFrets('10 12 12 11 10 10'), [10, 12, 12, 11, 10, 10]);
  for (const t of ['', 'x3201', 'x320100', 'hola12', '1 2 3', '99 0 0 0 0 0', 'x-3-2']) assert.equal(parseFrets(t), null, t);
  assert.equal(fretText([10, 12, 12, 11, 10, 10]), '10 12 12 11 10 10');
});

test('explica cada parte del nombre', () => {
  assert.deepEqual(Object.keys(MEANING).sort(), Object.keys(QUALITIES).sort());
  assert.deepEqual(explain(parseChord('F#m7/C#')).map((p) => p.sign), ['F', '#', 'm7', '/C#']);
  assert.deepEqual(explain(parseChord('Bb')).map((p) => p.sign), ['B', 'b', '']);
  assert.match(explain(parseChord('F#m'))[1].text, /Fa sostenido/);
  assert.deepEqual(explain(parseChord('Solm'), true).map((p) => p.sign), ['Sol', 'm']);
  assert.deepEqual(explain(parseChord('C7b9#11')).map((p) => p.sign), ['C', '7', 'b9', '#11']);
  assert.deepEqual(explain(parseChord('C7no3/E')).map((p) => p.sign), ['C', '7', 'no3', '/E']);
  for (const suffix of [...Object.keys(QUALITIES), '7b9#11', 'm11b5', 'sus4add9', '7no3', '13b9b13']) {
    const c = { root: 0, suffix, bass: null };
    assert.ok(explain(c).every((p) => p.name && p.text), suffix);
    assert.ok(roles(c).every((r) => r.role), suffix);
    assert.deepEqual(new Set(roles(c).map((r) => mod12(r.pc))), new Set(chordPcs(c)));
  }
});
