import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { LESSONS } from '../public/js/data/lessons.js';
import { PATTERNS, SEQUENCES } from '../public/js/data/sequences.js';
import { DEMO_SONGS } from '../public/js/data/songs.js';
import { voicings } from '../public/js/chords.js';
import { parseChord } from '../public/js/music.js';
import { arrange, parseSong } from '../public/js/song.js';

const pub = new URL('../public/', import.meta.url);

test('la copia sin conexión incluye todos los archivos que usa la app', () => {
  const listed = [...readFileSync(new URL('sw.js', pub), 'utf8').matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);
  for (const f of listed) assert.ok(existsSync(new URL(f, pub)), `no existe ${f}`);
  const real = readdirSync(new URL('js/', pub), { recursive: true }).map(String).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`);
  for (const f of real) assert.ok(listed.includes(f), `falta en sw.js: ${f}`);
});

test('las lecciones solo usan acordes, ejercicios y canciones que existen', () => {
  LESSONS.forEach((l, i) => {
    assert.equal(l.id, i + 1);
    for (const s of l.steps) {
      const names = [s.chord, ...(s.pair || []), s.fig?.chord, ...(s.fig?.chords || [])].filter(Boolean);
      names.forEach((n) => assert.ok(voicings(parseChord(n))[s.voicing || s.fig?.voicing || 0], `${l.title}: ${n}`));
      for (const q of [s.seq, s.fig?.seq].filter(Boolean)) assert.ok(SEQUENCES[q], q);
      if (s.pattern) assert.ok(PATTERNS[s.pattern], s.pattern);
      if (s.song) assert.ok(DEMO_SONGS.some((d) => d.id === s.song), s.song);
    }
  });
});

test('los patrones cuadran con su compás y las canciones de ejemplo están completas', () => {
  for (const [k, p] of Object.entries(PATTERNS)) assert.equal(p.slots.length, p.beats * 2, k);
  for (const s of DEMO_SONGS) {
    const { events } = arrange(parseSong(s.text));
    assert.ok(events.length);
    for (const i of Object.keys(s.durations || {})) assert.ok(Number(i) < events.length, `${s.id}: duración ${i}`);
    const beats = events.reduce((sum, _, i) => sum + (s.durations?.[i] ?? s.per), 0);
    assert.equal(beats % s.beats, 0, `${s.id}: compases incompletos`);
    assert.equal(PATTERNS[s.pattern].beats, s.beats);
  }
});

test('las figuras de patrón de las lecciones existen', () => {
  for (const l of LESSONS) for (const s of l.steps) if (s.fig?.kind === 'pattern') assert.ok(PATTERNS[s.fig.name], s.fig.name);
});
