import test from 'node:test';
import assert from 'node:assert/strict';
import { QUALITIES, QUALITY_GROUPS, chordId, chordPcs, mod12, parseChord, chordName, quality, transpose, simplify, spell } from '../public/js/music.js';
import { essentials, voicings, mainVoicing } from '../public/js/chords.js';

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
        for (const pc of essentials(c)) assert.ok(got.has(pc), `${label}: falta una nota que lo distingue`);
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
  assert.ok(total > 4000, `solo ${total}`);
});

test('las notas de cada tipo son las suyas', () => {
  const want = {
    '': '0 4 7', m: '0 3 7', 5: '0 7', 7: '0 4 7 10', m7: '0 3 7 10', maj7: '0 4 7 11', sus2: '0 2 7', sus4: '0 5 7', sus2sus4: '0 2 5 7', '7sus4': '0 5 7 10', '7sus2': '0 2 7 10', maj7sus4: '0 5 7 11', '9sus4': '0 5 7 10 14', '13sus4': '0 5 7 10 14 21', '7b9sus4': '0 5 7 10 13',
    add9: '0 4 7 14', madd9: '0 3 7 14', add11: '0 4 7 17', madd11: '0 3 7 17', 'add#11': '0 4 7 18', 6: '0 4 7 9', m6: '0 3 7 9', mb6: '0 3 7 20', '6/9': '0 4 7 9 14', 'm6/9': '0 3 7 9 14',
    dim: '0 3 6', dim7: '0 3 6 9', m7b5: '0 3 6 10', m9b5: '0 3 6 10 14', mMaj7b5: '0 3 6 11', '(b5)': '0 4 6', aug: '0 4 8', 'maj7#5': '0 4 8 11', 'm7#5': '0 3 8 10',
    9: '0 4 7 10 14', m9: '0 3 7 10 14', maj9: '0 4 7 11 14', 11: '0 7 10 14 17', m11: '0 3 7 10 14 17', maj11: '0 4 7 11 14 17', 13: '0 4 7 10 14 21', m13: '0 3 7 10 14 21', maj13: '0 4 7 11 14 21', mMaj7: '0 3 7 11', mMaj9: '0 3 7 11 14', mMaj11: '0 3 7 11 14 17', mMaj13: '0 3 7 11 14 21',
    '7b5': '0 4 6 10', '7#5': '0 4 8 10', '7b9': '0 4 7 10 13', '7#9': '0 4 7 10 15', '7#11': '0 4 7 10 18', '7b13': '0 4 7 10 20', '7alt': '0 4 8 10 15', '7b5b9': '0 4 6 10 13', '7b5#9': '0 4 6 10 15', '7#5b9': '0 4 8 10 13', '7#5#9': '0 4 8 10 15', '9b5': '0 4 6 10 14', '9#5': '0 4 8 10 14', '9#11': '0 4 7 10 14 18', '13b9': '0 4 7 10 13 21', '13#9': '0 4 7 10 15 21', '13#11': '0 4 7 10 14 18 21', 'maj7b5': '0 4 6 11', 'maj7#11': '0 4 7 11 18', 'maj9#11': '0 4 7 11 14 18',
  };
  assert.deepEqual(Object.fromEntries(Object.entries(QUALITIES).map(([k, q]) => [k, q.iv.join(' ')])), want);
});

test('todos los acordes tienen postura con cualquier bajo', () => {
  for (const suffix of [...Object.keys(QUALITIES), '13b9#11', 'maj13#11', '7no3', 'sus4add9', '5add9']) {
    for (let root = 0; root < 12; root += 1) for (let bass = 0; bass < 12; bass += 1) {
      const c = { root, suffix, bass: bass === root ? null : bass };
      const v = mainVoicing(c);
      assert.ok(v, chordName(c));
      const midi = v.midi.filter((m) => m !== null);
      assert.equal(mod12(midi[0]), bass, chordName(c));
      const pcs = new Set(chordPcs(c));
      assert.ok(midi.every((m) => pcs.has(mod12(m))), chordName(c));
    }
  }
});

test('el nombre de cualquier acorde se vuelve a leer igual', () => {
  for (const suffix of [...Object.keys(QUALITIES), '7b9#11', '13b9#11', 'sus4add9', '7no3', 'm11b5', 'm#5', '6#11']) {
    for (let root = 0; root < 12; root += 1) for (const bass of [null, (root + 4) % 12]) for (const latin of [false, true]) {
      const c = { root, suffix, bass, flat: false, latin: false };
      const again = parseChord(chordName(c, { latin }));
      assert.ok(again, chordName(c, { latin }));
      assert.equal(chordId(again), chordId(c), chordName(c, { latin }));
    }
  }
});

test('entiende las distintas maneras de escribir un acorde', () => {
  const same = {
    Cmaj13: 'CM13 CΔ13 Cma13 Cmaj7(13) Cmaj7add13', Cadd11: 'Cadd4 C(add11) C(add4)', Cm13: 'C-13 Cmin13 Cm7add13 Cm7(13)', 'C7#11': 'C7(#11) C7+11 C7/11+ C7add#11', 'Cmaj7#11': 'CM7(#11) CΔ7#11 C7M(#11)', C7alt: 'Calt C7(alt)',
    C9sus4: 'C9sus C7/4/9 C7sus4add9', C13sus4: 'C13sus C7sus4/13', C7b9sus4: 'C7sus4b9 C(b9)sus C7sus(b9)', 'C7#5#9': 'C7#9#5 C7(#5,#9) Caug7#9 C7+5+9', C7b9b13: 'C7(b9,b13) C7b13b9', 'C6/9': 'C69 C6add9 C(6/9)', 'Cm6/9': 'Cm69', C13: 'C7/13 C7add13 C7/6', C9: 'C7/9 C7add9', C7b9: 'C7/9- C7-9 C7(b9)',
    'C7#5': 'C+7 Caug7 C7+5 C7aug C7(#5) C7/5+', Caug: 'C+ C(#5) C5+', Cm7b5: 'Cø C-7b5 Cm7-5 Cm7(b5) Cø7', Cdim7: 'C°7 Co7', Cdim: 'C° Co Cmb5 Cm(b5)', CmMaj7: 'Cm(maj7) CmM7 C-maj7 Cm7M Cm/maj7', Cmaj7: 'CM7 C7M CΔ Cma7 C^7', Cm: 'C- Cmin', C5: 'Cno3 C(no3)', Csus2sus4: 'Csus24 Csus4sus2 Csus2/4',
  };
  for (const [name, list] of Object.entries(same)) for (const t of list.split(' ')) assert.equal(parseChord(t) && chordName(parseChord(t)), name, t);
});

test('una combinación rara conserva todas sus notas y su nombre', () => {
  const want = { 'C7b9#11': '0 1 4 6 7 10', 'C13b9#11': '0 1 4 6 7 9 10', Cm11b5: '0 2 3 5 6 10', Csus4add9: '0 2 5 7', C7no3: '0 7 10', 'C6#11': '0 4 6 7 9' };
  for (const [n, pcs] of Object.entries(want)) assert.equal(chordPcs(parseChord(n)).sort((a, b) => a - b).join(' '), pcs, n);
  assert.equal(quality('7b9#11').name, 'séptima con novena bemol y oncena aumentada');
  assert.equal(quality('7no3').name, 'séptima sin tercera');
  for (const t of ['Cm5', 'C79', 'Cdim9', 'Cmajor7x', 'C7b7', 'Cadd', 'C##', 'Cm7m7', 'Cb9b9b9b9b9b9b9b9b9b9b9b9b9']) assert.equal(parseChord(t), null, t);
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
  for (const w of ['Ay', 'Al', 'Fe', 'Es', 'El', 'De', 'Date', 'Dale', 'Ama', 'Baja', 'Gol', 'Café', 'Edad', 'Dios', 'Bien', 'Gran', 'Como', 'Amo', 'Feo', 'Hola', 'Amor', 'Dame', 'Cada', 'Sin', 'Era', 'Mira', 'Solo', 'Fuego', 'Gracias', '', 'N.C.', 'Dos', 'Lado']) assert.equal(parseChord(w), null, w);
  assert.equal(chordName(parseChord('Bb7'), { latin: true }), 'Sib7');
});

test('bajos distintos, transporte y simplificación', () => {
  const v = mainVoicing(parseChord('D/F#'));
  assert.equal(mod12(v.midi.find((m) => m !== null)), 6);
  for (const n of ['G/B', 'C/E', 'F/C', 'A/C#', 'Em/D', 'Bb/D']) assert.ok(mainVoicing(parseChord(n)), n);
  assert.equal(chordName(transpose(parseChord('G/B'), 5)), 'C/E');
  assert.equal(chordName(simplify(parseChord('Cmaj7/E'))), 'C');
  const easy = { Bm7b5: 'Bdim', 'C13#11': 'C7', Cm13: 'Cm', 'Cmaj9#11': 'C', C7alt: 'C7', Cadd11: 'C', Csus4: 'C', C9sus4: 'C7', Caug: 'Caug', 'Dm6/9': 'Dm', Cdim7: 'Cdim' };
  for (const [a, b] of Object.entries(easy)) assert.equal(chordName(simplify(parseChord(a))), b, a);
});

test('cada nota se escribe con la letra que le toca en su acorde', () => {
  const spelled = (n) => { const c = parseChord(n); return chordPcs(c).map((x) => spell(c, x)).join(' '); };
  const want = { E: 'E G# B', E7: 'E G# B D', 'F#': 'F# A# C#', Cm: 'C Eb G', C7: 'C E G Bb', Bb: 'Bb D F', Ab: 'Ab C Eb', Bm: 'B D F#', 'C#m': 'C# E G#', Caug: 'C E G#', Bdim: 'B D F', Cdim7: 'C Eb Gb A', Dsus4: 'D G A', B7: 'B D# F# A', 'C7#11': 'C E G Bb F#', Cadd11: 'C E G F', C7b5: 'C E Gb Bb', 'C7#5': 'C E G# Bb', 'C7#9': 'C E G Bb D#', Cmb6: 'C Eb G Ab', Gmaj13: 'G B D F# A E' };
  for (const [n, w] of Object.entries(want)) assert.deepEqual(spelled(n).split(' ').sort(), w.split(' ').sort(), n);
  assert.equal(spell(parseChord('E'), 8, true), 'Sol#');
  for (const n of ['E/G#', 'B/D#', 'C#m/G#', 'A/G#', 'D/F#', 'C/Eb', 'C/F#', 'C/Bb', 'Bb/D', 'Eb/G', 'Am/G', 'F/Eb', 'Gb/Bb', 'C#m7/G#']) assert.equal(chordName(parseChord(n)), n);
  assert.equal(chordName(parseChord('E/G#'), { latin: true }), 'Mi/Sol#');
});
