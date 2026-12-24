import test from 'node:test';
import assert from 'node:assert/strict';
import { pluck } from '../public/js/pluck.js';
import { Listener, judgeNote, clickSamples, findClick } from '../public/js/listener.js';
import { detectPitch, Decimator, verifyVoicing } from '../public/js/dsp.js';
import { mainVoicing } from '../public/js/chords.js';
import { TUNING, freqToMidi, midiToFreq, parseChord } from '../public/js/music.js';

const SR = 48000;
function random(seed) {
  let s = seed;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}

function track(seconds, noise = 0.0006, seed = 3) {
  const r = random(seed);
  const x = new Float32Array(Math.floor(SR * seconds));
  for (let i = 0; i < x.length; i += 1) x[i] = (r() * 2 - 1) * noise;
  return x;
}
function add(x, at, midi, gain = 0.2, seconds = 1.5, seed = 5) {
  const s = pluck(midiToFreq(midi), SR, seconds, { random: random(seed + midi) });
  const from = Math.floor(at * SR);
  for (let i = 0; i < s.length && from + i < x.length; i += 1) x[from + i] += s[i] * gain;
}
const strum = (x, at, midis, seconds = 1.2) => midis.filter((m) => m !== null).forEach((m, i) => add(x, at + i * 0.005, m, 0.12, seconds, 11 + Math.round(at * 100)));

function addClick(x, at, gain) {
  clickSamples(SR).forEach((v, i) => { x[Math.floor(at * SR) + i] += v * gain; });
}

function listen(x, sr = SR) {
  const events = [];
  const l = new Listener(sr, (e) => events.push(e));
  for (let i = 0; i < x.length; i += 480) l.push(x.subarray(i, i + 480), Math.min(x.length, i + 480) / sr);
  return events;
}

test('el afinador mide con menos de 2 centésimas de error', () => {
  for (const sr of [44100, 48000]) {
    for (const cents of [-23, 0, 17]) {
      for (const m of TUNING) {
        const want = m + cents / 100;
        const d = new Decimator(sr);
        const n = sr * 0.4;
        const x = Float32Array.from({ length: n }, (_, i) => {
          let v = 0;
          for (let h = 1; h <= 6; h += 1) v += Math.sin((2 * Math.PI * midiToFreq(want) * h * i) / sr + h) / h;
          return v * 0.1;
        });
        const p = detectPitch(Float32Array.from(d.process(x)).subarray(600, 600 + 1536), d.rate);
        const err = Math.abs(freqToMidi(p.freq) - want) * 100;
        assert.ok(err < 2, `${sr} Hz, nota ${want}: error de ${err.toFixed(2)} centésimas`);
      }
    }
  }
});

test('reconoce cuerdas al aire aunque sigan sonando las anteriores', () => {
  const x = track(6.5);
  const seq = [40, 45, 50, 55, 59, 64];
  seq.forEach((m, i) => add(x, 0.3 + i, m, 0.2, 3));
  const notes = listen(x).filter((e) => e.type === 'note');
  assert.equal(notes.length, 6);
  notes.forEach((e, i) => assert.ok(judgeNote(e, seq[i]).ok, `cuerda ${6 - i}: oyó ${e.midi} / ${e.added}`));
});

test('una nota equivocada no se da por buena', () => {
  for (const [played, want] of [[45, 40], [46, 45], [60, 59], [52, 40], [65, 64]]) {
    const x = track(1.2);
    add(x, 0.3, played);
    const [e] = listen(x).filter((n) => n.type === 'note');
    const r = judgeNote(e, want);
    assert.equal(r.ok, false, `tocó ${played}, se esperaba ${want}`);
    assert.equal(r.heard, played);
  }
});

test('marca el momento de cada rasgueo con menos de 25 ms de error', () => {
  const x = track(5);
  const midi = mainVoicing(parseChord('G')).midi;
  const times = [0.5, 1.0, 1.5, 1.75, 2.0, 2.5, 2.75, 3.0, 3.25, 3.75];
  // Volver a rasguear corta lo que sonaba en cada cuerda.
  times.forEach((t, i) => strum(x, t, midi, Math.min(1.2, (times[i + 1] ?? 9) - t + 0.03)));
  const got = listen(x).filter((e) => e.type === 'strum').map((e) => e.time);
  const list = got.map((t) => t.toFixed(2)).join(' ');
  for (const t of times) assert.ok(got.some((g) => Math.abs(g - t) < 0.025), `falta ${t}: ${list}`);
  assert.ok(got.length <= times.length + 1, `golpes de más: ${list}`);
});

test('ni el ruido ni el clic del metrónomo cuentan como golpes', () => {
  const x = track(5, 0.004);
  for (let b = 0; b < 9; b += 1) addClick(x, 0.4 + b * 0.5, 0.4);
  assert.deepEqual(listen(x).filter((e) => e.type === 'strum').map((e) => e.time), []);
});

test('mide el retardo del altavoz al micrófono con un clic', () => {
  const x = track(1, 0.003);
  addClick(x, 0.237, 0.05);
  const d = new Decimator(SR);
  const found = findClick(Float32Array.from(d.process(x)), d.rate);
  assert.ok(found && Math.abs(found.at - d.delay - 0.237) < 0.003, JSON.stringify(found));
  assert.equal(findClick(Float32Array.from(new Decimator(SR).process(track(1, 0.003))), d.rate), null);
});

test('distingue el acorde bien tocado del que tiene un dedo levantado o es otro', () => {
  const names = ['Em', 'Am', 'E', 'D', 'A', 'G', 'C', 'Dm', 'F'];
  const hear = (midis) => {
    const x = track(1.2);
    strum(x, 0.5, midis);
    return listen(x).find((e) => e.type === 'chord').act;
  };
  for (const n of names) {
    const c = parseChord(n);
    const v = mainVoicing(c);
    assert.ok(verifyVoicing(hear(v.midi), v, c).ok, `${n} bien tocado`);
    const other = parseChord(n === 'G' ? 'D' : 'G');
    assert.equal(verifyVoicing(hear(mainVoicing(other).midi), v, c).ok, false, `${n} con otro acorde`);
  }
  const c = parseChord('E');
  const v = mainVoicing(c);
  const lifted = [...v.midi];
  lifted[3] = TUNING[3]; // índice levantado: suena Mi menor
  const r = verifyVoicing(hear(lifted), v, c);
  assert.equal(r.ok, false);
  assert.equal(r.strings[3].state, 'aire');
});

test('acepta también los acordes con notas pegadas o notas que se omiten', () => {
  // Emaj7 y Em7b5 tienen notas a un traste, y en F13 no cabe la novena.
  for (const n of ['Emaj7', 'Em7b5', 'F13', 'Em13', 'Gmaj11', 'C7#9', 'Cmaj7#11', 'C9sus4', 'Fm6/9']) {
    const c = parseChord(n);
    const v = mainVoicing(c);
    const hear = (midis) => { const x = track(1.2); strum(x, 0.5, midis); return listen(x).find((e) => e.type === 'chord').act; };
    assert.ok(verifyVoicing(hear(v.midi), v, c).ok, `${n} bien tocado`);
    assert.equal(verifyVoicing(hear(mainVoicing(parseChord('Bb')).midi), v, c).ok, false, `${n} con Sib`);
  }
});

test('el afinador no se apaga aunque la cuerda suene muchos segundos', () => {
  const sr = 48000;
  const x = new Float32Array(sr * 12);
  for (let i = 0; i < x.length; i += 1) x[i] = 0.2 * Math.exp(-i / sr / 6) * (Math.sin((2 * Math.PI * 82.41 * i) / sr) + 0.5 * Math.sin((2 * Math.PI * 164.82 * i) / sr));
  let last = 0;
  const l = new Listener(sr, (e) => { if (e.type === 'level' && e.pitch) last = e.time; });
  for (let i = 0; i < x.length; i += 480) l.push(x.subarray(i, i + 480), (i + 480) / sr);
  assert.ok(last > 11.8, `dejó de medir a los ${last.toFixed(1)} s`);
});
