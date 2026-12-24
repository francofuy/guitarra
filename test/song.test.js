import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, changesOf, guessKey, isChordLine, parseSong, suggestCapo, uniqueChords } from '../public/js/song.js';
import { chordName, parseChord } from '../public/js/music.js';

const names = (song, opts) => arrange(song, opts).events.map((e) => chordName(e.chord));

test('acordes escritos encima de la letra', () => {
  const s = parseSong(`Título: Prueba
Capo: 2

[Verso 1]
G            D7
Una casa en el monte
   Em   C
Mira la luna

Coro:
G  D
la la la la`);
  assert.equal(s.title, 'Prueba');
  assert.equal(s.capo, 2);
  assert.deepEqual(names(s), ['G', 'D7', 'Em', 'C', 'G', 'D']);
  const first = s.lines.find((l) => l.kind === 'line');
  assert.deepEqual(first.parts, [{ chord: 'G', text: 'Una casa en e' }, { chord: 'D7', text: 'l monte' }]);
  assert.deepEqual(arrange(s).sections.map((x) => [x.name, x.from, x.to]), [['Verso 1', 0, 4], ['Coro', 4, 6]]);
});

test('notación latina, ChordPro, paréntesis y etiquetas de sección', () => {
  assert.deepEqual(names(parseSong('Lam      Fa\nHola mi amor\nDo  Sol7\nadiós')), ['Am', 'F', 'C', 'G7']);
  assert.deepEqual(names(parseSong('[Am]Hola mi [F]amor [C/G]adiós')), ['Am', 'F', 'C/G']);
  assert.deepEqual(names(parseSong('(Am)Hola mi (F)amor (repite)')), ['Am', 'F']);
  assert.deepEqual(names(parseSong('Intro: Am | F | C - G x2')), ['Am', 'F', 'C', 'G']);
  assert.deepEqual(names(parseSong('{title: Uno}\n{soc}\n[G]la [C]la\n{eoc}')), ['G', 'C']);
  assert.deepEqual(names(parseSong('[ch]Am[/ch]   [ch]F[/ch]\nhola que tal')), ['Am', 'F']);
  assert.deepEqual(names(parseSong('SOL-RE-MIm-DO')), ['G', 'D', 'Em', 'C']);
});

test('no confunde la letra con acordes', () => {
  for (const l of ['La la la la', 'Si tú me dices ven', 'A mi manera', 'Mi corazón', 'Do you remember', 'Dame la mano', 'Sol de mi vida', 'Am I wrong', 'Fa la la la la']) {
    assert.equal(isChordLine(l), false, l);
  }
  for (const l of ['La  Mi  Re', 'C', 'Am F C G', '| G | D | Em | C |', 'F#m7b5  B7  Em', 'Sib   Fa/La', 'G  D  (x2)']) {
    assert.equal(isChordLine(l), true, l);
  }
});

test('las tablaturas se conservan y no generan acordes', () => {
  const s = parseSong('e|---0---3---|\nB|---1---0---|\nG|---0---0---|\n\nAm  C\nhola tú');
  assert.equal(s.lines.filter((l) => l.kind === 'tab').length, 3);
  assert.deepEqual(names(s), ['Am', 'C']);
});

test('tono, cejilla y versión fácil', () => {
  const s = parseSong('F  Bb  C7  Gm7  F\nna na na na na');
  assert.deepEqual(names(s, { tone: 2 }), ['G', 'C', 'D7', 'Am7', 'G']);
  assert.deepEqual(names(s, { capo: 5 }), ['C', 'F', 'G7', 'Dm7', 'C']);
  assert.deepEqual(names(s, { capo: 3, easy: true }), ['D', 'G', 'A7', 'Em', 'D']);
  assert.ok([3, 5, 1].includes(suggestCapo(s)), String(suggestCapo(s)));
  assert.equal(suggestCapo(parseSong('G D Em C')), null);
  // La cejilla cambia la postura, no lo que suena.
  const k = guessKey(['Am', 'F', 'C', 'G', 'Am'].map(parseChord));
  assert.deepEqual([k.root, k.minor], [9, true]);
});

test('acordes únicos y cambios ordenados por frecuencia', () => {
  const { events } = arrange(parseSong('G D G D Em C G D'));
  assert.deepEqual(uniqueChords(events).map((u) => [chordName(u.chord), u.count]), [['G', 3], ['D', 3], ['Em', 1], ['C', 1]]);
  const top = changesOf(events)[0];
  assert.equal(top.count, 4);
  assert.deepEqual(top.pair.map((c) => chordName(c)), ['G', 'D']);
});

test('un texto vacío o sin acordes no rompe nada', () => {
  for (const t of ['', '   \n\n', 'solo letra\nsin acordes']) {
    const a = arrange(parseSong(t));
    assert.equal(a.events.length, 0);
    assert.equal(a.key, null);
  }
});

test('saca título y artista de la primera línea y separa «[Intro] G Em»', () => {
  const a = parseSong('Mi tema - Alguien\n[Intro] G  Em\n\n[Am]hola');
  assert.deepEqual([a.title, a.artist], ['Mi tema', 'Alguien']);
  assert.deepEqual(a.lines[0], { kind: 'section', name: 'Intro' });
  assert.equal(a.lines[1].parts.length, 2);
  const b = parseSong('Mi tema Chords by Alguien\nG\nhola');
  assert.deepEqual([b.title, b.artist], ['Mi tema', 'Alguien']);
  assert.equal(parseSong('G - Em - C\nhola').title, '');
});
