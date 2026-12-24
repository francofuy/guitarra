import test from 'node:test';
import assert from 'node:assert/strict';
import { QUALITIES, QUALITY_GROUPS, chordPcs, mod12, parseChord, chordName, transpose, simplify, spell } from '../public/js/music.js';
import { voicings, mainVoicing } from '../public/js/chords.js';

test('los grupos cubren todos los tipos de acorde, sin repetir', () => {
  const listed = Object.values(QUALITY_GROUPS).flat();
  assert.deepEqual([...listed].sort(), Object.keys(QUALITIES).sort());
  assert.equal(new Set(listed).size, listed.length);
});

test('cada posición suena exactamente a su acorde y cabe en una mano', () => {
  let total = 0;
  for (const suffix of Object.keys(QUALITIES)) {
    for (let root = 0; root < 12; root += 1) {
      const c = { root, suffix, bass: null };
      const pcs = new Set(chordPcs(c));
      const vs = voicings(c);
      assert.ok(vs.length >= 2, `${chordName(c)}: solo ${vs.length} posiciones`);
      for (const v of vs) {
        total += 1;
        const label = `${chordName(c)} ${v.frets.join(' ')}`;
        const sounding = v.midi.filter((m) => m !== null);
        for (const m of sounding) assert.ok(pcs.has(mod12(m)), `${label}: nota ajena`);
        assert.equal(mod12(sounding[0]), root, `${label}: el bajo no es la raíz`);
        const got = new Set(sounding.map(mod12));
        const third = QUALITIES[suffix].iv.find((i) => i === 3 || i === 4);
        if (third) assert.ok(got.has(mod12(root + third)), `${label}: sin tercera`);
        const pressed = v.frets.filter((f) => f > 0);
        if (pressed.length) assert.ok(Math.max(...pressed) - Math.min(...pressed) <= 3, `${label}: demasiada apertura`);
        v.frets.forEach((f, s) => assert.equal(f > 0, v.fingers[s] > 0, `${label}: dedo sin traste`));
        // un dedo no puede estar en dos trastes, y solo la cejilla cubre varias cuerdas
        for (let d = 1; d <= 4; d += 1) {
          const at = v.frets.filter((_, s) => v.fingers[s] === d);
          assert.ok(new Set(at).size <= 1, `${label}: dedo ${d} en dos trastes`);
          if (at.length > 1) assert.ok(d === 1 && v.barre, `${label}: dedo ${d} repetido`);
        }
      }
    }
  }
  assert.ok(total > 1200, `solo ${total}`);
});

test('digitaciones de los acordes abiertos que enseña el curso', () => {
  const expected = {
    Em: '022000/023000', Am: 'x02210/002310', E: '022100/023100', D: 'xx0232/000132', A: 'x02220/001230',
    G: '320003/320004', C: 'x32010/032010', Dm: 'xx0231/000231', F: '133211/134211', Bm: 'x24432/013421', B7: 'x21202/021304',
    D7: 'xx0212/000213', C7: 'x32310/032410', G7: '320001/320001', E7: '020100/020100', A7: 'x02020/002030',
  };
  for (const [name, want] of Object.entries(expected)) {
    const v = mainVoicing(parseChord(name));
    const got = `${v.frets.map((f) => (f < 0 ? 'x' : f)).join('')}/${v.fingers.join('')}`;
    assert.equal(got, want, name);
  }
});

test('interpreta notación inglesa y latina', () => {
  const same = [['Am', 'Lam'], ['F#m7', 'Fa#m7'], ['Bb', 'Sib'], ['C/G', 'Do/Sol'], ['G7', 'SOL7'], ['Bm', 'SIm'], ['Cmaj7', 'Do7M'], ['Dsus4', 'Resus'], ['Ab', 'Lab'], ['Bdim', 'Si°']];
  for (const [a, b] of same) {
    const x = parseChord(a); const y = parseChord(b);
    assert.ok(x && y, `${a} ${b}`);
    assert.deepEqual([x.root, x.suffix, x.bass], [y.root, y.suffix, y.bass], `${a} = ${b}`);
  }
  for (const w of ['Hola', 'Amor', 'Dame', 'Cada', 'Sin', 'Era', 'Mira', 'Solo', 'Fuego', 'Gracias', '', 'N.C.', 'Dos', 'Lado']) assert.equal(parseChord(w), null, w);
  assert.equal(chordName(parseChord('Bb7'), { latin: true }), 'Sib7');
});

test('bajos distintos, transporte y simplificación', () => {
  const v = mainVoicing(parseChord('D/F#'));
  assert.equal(mod12(v.midi.find((m) => m !== null)), 6);
  for (const n of ['G/B', 'C/E', 'F/C', 'A/C#', 'Em/D', 'Bb/D']) assert.ok(mainVoicing(parseChord(n)), n);
  assert.equal(chordName(transpose(parseChord('G/B'), 5)), 'C/E');
  assert.equal(chordName(simplify(parseChord('Cmaj7/E'))), 'C');
  assert.equal(chordName(simplify(parseChord('Bm7b5'))), 'Bdim');
});

test('cada nota se escribe con la letra que le toca en su acorde', () => {
  const spelled = (n) => { const c = parseChord(n); return chordPcs(c).map((x) => spell(c, x)).join(' '); };
  const want = { E: 'E G# B', E7: 'E G# B D', 'F#': 'F# A# C#', Cm: 'C Eb G', C7: 'C E G Bb', Bb: 'Bb D F', Ab: 'Ab C Eb', Bm: 'B D F#', 'C#m': 'C# E G#', Caug: 'C E G#', Bdim: 'B D F', Cdim7: 'C Eb Gb A', Dsus4: 'D G A', B7: 'B D# F# A' };
  for (const [n, w] of Object.entries(want)) assert.deepEqual(spelled(n).split(' ').sort(), w.split(' ').sort(), n);
  assert.equal(spell(parseChord('E'), 8, true), 'Sol#');
});
