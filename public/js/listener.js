// Convierte el flujo del micrófono en sucesos musicales: golpes, notas y acordes.
// No usa APIs del navegador: recibe bloques de muestras y la hora de cada bloque.
import { Decimator, FFT, NoteAnalyzer, detectPitch, hann, LOW_NOTE } from './dsp.js';
import { freqToMidi } from './music.js';

const HOP = 64;
const FRAME = 256;
const RING = 32768;
export const CLICK_HZ = 4000; // El metrónomo suena aquí, por encima de lo que mira el detector de golpes.

const CHORD_START = 0.05; // se salta el ruido de la púa
const CHORD_LONG = 4096;
const CHORD_SHORT = 2560;
const NOTE_START = 0.03;
const NOTE_LEN = 2048;
const RISE = 1.25;
const BACK = 4;
const STAND_OUT = 0.12;
const NOISE_REF = 1.5;
const NOISE_GATE = 2.5;

export class Listener {
  /** @param {number} sampleRate @param {(event: object) => void} emit */
  constructor(sampleRate, emit) {
    this.dec = new Decimator(sampleRate);
    this.rate = this.dec.rate;
    this.emit = emit;
    this.notes = new NoteAnalyzer(this.rate, CHORD_LONG);
    this.ring = new Float32Array(RING);
    this.count = 0;
    this.origin = 0;
    this.fft = new FFT(FRAME);
    this.win = hann(FRAME);
    this.mag = new Float32Array(FRAME / 2);
    this.frame = new Float32Array(FRAME);
    this.lo = Math.ceil(200 / (this.rate / FRAME));
    this.hi = Math.floor(2500 / (this.rate / FRAME));
    this.history = [];
    this.flux = [];
    this.nextFrame = FRAME;
    this.nextPitch = 2048;
    this.peak = 1e-5;
    this.quiet = 1;
    this.topFlux = 0;
    this.floorWindow = [];
    this.floor = 1e-4;
    this.lastOnset = -1e9;
    this.pending = [];
    this.wants = { pitch: true, chords: true, notes: true };
    this.muteUntil = -1;
  }

  timeOf(sample) {
    return this.origin + sample / this.rate;
  }

  /** Ignora lo que suene hasta esa hora (la propia app tocando un ejemplo). */
  mute(until) {
    this.muteUntil = Math.max(this.muteUntil, until);
  }

  slice(from, length) {
    const start = Math.round(from);
    const out = new Float32Array(length);
    if (start < this.count - RING || start < 0) return out;
    for (let i = 0; i < length; i += 1) out[i] = this.ring[(start + i) % RING];
    return out;
  }

  /** @param {Float32Array} block @param {number} endTime hora (s) de la última muestra */
  push(block, endTime) {
    const low = this.dec.process(block);
    for (const v of low) {
      this.ring[this.count % RING] = v;
      this.count += 1;
    }
    this.origin = endTime - this.dec.delay - this.count / this.rate;
    while (this.nextFrame <= this.count) {
      this.onsetFrame(this.nextFrame);
      this.nextFrame += HOP;
    }
    this.flushPending();
    if (this.count >= this.nextPitch) {
      this.nextPitch = this.count + Math.round(this.rate * 0.045);
      this.levelAndPitch();
    }
  }

  levelAndPitch() {
    const n = 1536;
    const x = this.slice(this.count - n, n);
    let e = 0;
    for (const v of x) e += v * v;
    const rms = Math.sqrt(e / n);
    const muted = this.timeOf(this.count) < this.muteUntil;
    const active = !muted && rms > Math.max(4e-4, this.floor * 2);
    let pitch = null;
    if (active && this.wants.pitch) {
      const p = detectPitch(x, this.rate);
      if (p && p.clarity > 0.8) pitch = { freq: p.freq, midi: freqToMidi(p.freq), clarity: p.clarity };
    }
    // Ruido de fondo: el tramo más silencioso de los últimos segundos. Una cuerda que sigue
    // sonando no es ruido: si contara, el afinador se apagaría a mitad de una nota larga.
    if (!pitch) {
      this.floorWindow.push(rms);
      if (this.floorWindow.length > 90) this.floorWindow.shift();
      this.floor = Math.max(2e-5, Math.min(...this.floorWindow));
    }
    this.emit({ type: 'level', rms, active, pitch, time: this.timeOf(this.count) });
  }

  onsetFrame(end) {
    const { frame, win, mag, lo, hi } = this;
    for (let i = 0; i < FRAME; i += 1) frame[i] = this.ring[(end - FRAME + i) % RING] * win[i];
    this.fft.magnitude(frame, mag);
    let sum = 0;
    for (let k = lo; k <= hi; k += 1) sum += mag[k] * mag[k];
    const energy = Math.sqrt(sum / (hi - lo + 1));
    this.peak = Math.max(energy, this.peak * 0.9985, 3e-4);
    // Ruido de la sala: baja al instante y sube un 2 % por segundo, para que tocar sin pausas no lo infle.
    // El arranque del micrófono suele traer silencio digital, que no sirve de referencia.
    if (end < this.rate * 0.2) return;
    this.quiet = Math.max(6e-5, Math.min(energy, this.quiet * 1.0001));
    // Compresión relativa al volumen reciente: así no depende de la ganancia de cada móvil.
    const ref = Math.max(this.peak * 0.03, this.quiet * NOISE_REF);
    const cur = new Float32Array(hi - lo + 1);
    for (let k = lo; k <= hi; k += 1) cur[k - lo] = Math.log2(1 + mag[k] / ref);
    this.history.push(cur);
    if (this.history.length > 5) this.history.shift();
    const old = this.history[0];
    let flux = 0;
    for (let k = 0; k < cur.length; k += 1) {
      const was = Math.max(old[k], old[k - 1] ?? 0, old[k + 1] ?? 0);
      flux += Math.max(0, cur[k] - was);
    }
    flux /= cur.length;
    this.topFlux = Math.max(flux, this.topFlux * 0.998);
    this.flux.push({ flux, energy, end });
    if (this.flux.length > 48) this.flux.shift();

    // Pico local con 3 tramos de margen (~16 ms).
    const at = this.flux.length - 4;
    if (at < 6) return;
    const c = this.flux[at];
    for (let i = at - 5; i < this.flux.length; i += 1) if (i !== at && this.flux[i].flux > c.flux) return;
    let mean = 0;
    const from = Math.max(0, at - 36);
    for (let i = from; i < at - 4; i += 1) mean += this.flux[i].flux;
    mean /= Math.max(1, at - 4 - from);
    // Un golpe de verdad destaca también frente a los anteriores; los batidos entre cuerdas, no.
    if (c.flux < 0.08 + 1.3 * mean || c.flux < this.topFlux * STAND_OUT) return;
    const later = Math.max(...this.flux.slice(at).map((f) => f.energy));
    const before = Math.min(...this.flux.slice(Math.max(0, at - BACK), at).map((f) => f.energy));
    if (later < before * RISE) return; // cambia el timbre pero no entra energía nueva
    if (later < 0.002 || later < this.peak * 0.1 || later < this.quiet * NOISE_GATE) return;
    // Desfase medido con grabaciones reales anotadas (error mediano de 2 ms).
    const onset = c.end - FRAME * 0.42;
    if (onset - this.lastOnset < this.rate * 0.07) return;
    this.lastOnset = onset;
    const time = this.timeOf(onset);
    if (time < this.muteUntil) return;
    this.emit({ type: 'strum', time, strength: later });
    // Si llega otro golpe antes de tener la ventana completa, se analiza lo que haya.
    this.flushPending(onset);
    this.pending = [{ onset, time, note: false, chord: false }];
  }

  flushPending(cut = null) {
    for (const p of this.pending) {
      if (this.wants.notes && !p.note) {
        const from = p.onset + NOTE_START * this.rate;
        if (from + NOTE_LEN <= this.count) {
          p.note = true;
          this.emitNote(p, from);
        } else if (cut !== null && cut - from > 1200) {
          p.note = true;
          this.emitNote(p, from, Math.floor(cut - from));
        }
      }
      if (this.wants.chords && !p.chord) {
        const from = p.onset + CHORD_START * this.rate;
        const have = (cut ?? this.count) - from;
        const size = have >= CHORD_LONG ? CHORD_LONG : cut !== null && have >= CHORD_SHORT ? CHORD_SHORT : 0;
        if (size) {
          p.chord = true;
          const { act, cents } = this.notes.activations(this.slice(from, size));
          this.emit({ type: 'chord', time: p.time, act, cents });
        }
      }
    }
    this.pending = this.pending.filter((p) => (this.wants.notes && !p.note) || (this.wants.chords && !p.chord));
  }

  emitNote(p, from, length = NOTE_LEN) {
    const x = this.slice(from, length);
    const pitch = detectPitch(x, this.rate);
    const windowed = length === NOTE_LEN ? x : x.slice(0, 1200);
    const before = this.slice(p.onset - windowed.length - 0.015 * this.rate, windowed.length);
    // Resta lo que ya sonaba: así se reconoce la cuerda nueva aunque sigan vibrando otras.
    const { act } = this.notes.activations(windowed, { before, cents: 0 });
    let top = 0;
    for (let i = 1; i < act.length; i += 1) if (act[i] > act[top]) top = i;
    const tail = this.slice(from + length * 0.6, Math.floor(length * 0.4));
    const head = x.subarray(0, Math.floor(length * 0.25));
    const power = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
    this.emit({
      type: 'note',
      time: p.time,
      midi: pitch && pitch.clarity > 0.85 ? freqToMidi(pitch.freq) : null,
      clarity: pitch ? pitch.clarity : 0,
      added: LOW_NOTE + top,
      act,
      sustain: power(tail) / (power(head) || 1),
    });
  }
}

/** ¿Ese golpe es la nota esperada? Devuelve 'ok', 'muda' o la nota MIDI oída. */
export function judgeNote(event, expected) {
  const near = (m) => m !== null && Math.abs(m - expected) < 0.5;
  if (near(event.midi) || event.added === expected) return { ok: true };
  const top = Math.max(...event.act) || 1;
  if ((event.act[expected - LOW_NOTE] || 0) / top > 0.6) return { ok: true };
  if (event.midi === null && event.clarity < 0.6) return { ok: false, muted: true };
  if (event.sustain < 0.12) return { ok: false, muted: true };
  return { ok: false, heard: Math.round(event.midi ?? event.added) };
}

/** El clic del metrónomo: un pulso agudo y redondeado que el detector de golpes no ve. */
export function clickSamples(sampleRate, hz = CLICK_HZ) {
  const n = Math.floor(0.03 * sampleRate);
  return Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * hz * i) / sampleRate) * Math.sin((Math.PI * i) / n) ** 2);
}

/** Busca el clic en un tramo grabado. Sirve para medir el retardo altavoz → micrófono. */
export function findClick(x, rate) {
  const size = Math.floor(rate * 0.03);
  const env = [];
  for (let from = 0; from + size <= x.length; from += 8) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < size; i += 1) {
      const w = Math.sin((Math.PI * i) / size) ** 2 * x[from + i];
      re += w * Math.cos((2 * Math.PI * CLICK_HZ * i) / rate);
      im += w * Math.sin((2 * Math.PI * CLICK_HZ * i) / rate);
    }
    env.push(Math.hypot(re, im));
  }
  if (!env.length) return null;
  let top = 0;
  env.forEach((v, i) => { if (v > env[top]) top = i; });
  const middle = [...env].sort((a, b) => a - b)[env.length >> 1] || 1e-9;
  const ratio = env[top] / middle;
  return ratio > 6 ? { at: (top * 8) / rate, ratio } : null;
}
