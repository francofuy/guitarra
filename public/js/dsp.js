// Análisis de sonido puro (sin APIs del navegador, para poder probarlo en Node).
// Todo trabaja a una frecuencia reducida de unos 12 kHz: a la guitarra le sobra y ahorra batería.

import { TUNING, chordPcs, mod12 } from './music.js';

export const LOW_NOTE = 38; // Re2, por si afinan en drop D
export const HIGH_NOTE = 80;

/* ---------- FFT ---------- */

export class FFT {
  constructor(n) {
    this.n = n;
    this.cos = new Float32Array(n / 2);
    this.sin = new Float32Array(n / 2);
    for (let i = 0; i < n / 2; i += 1) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / n);
      this.sin[i] = Math.sin((2 * Math.PI * i) / n);
    }
    this.rev = new Uint32Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i += 1) {
      let r = 0;
      for (let b = 0; b < bits; b += 1) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
      this.rev[i] = r;
    }
    this.re = new Float32Array(n);
    this.im = new Float32Array(n);
  }

  /** Magnitud del espectro de una señal real (se rellena con ceros hasta n). */
  magnitude(input, out) {
    const { n, re, im, rev, cos, sin } = this;
    im.fill(0);
    for (let i = 0; i < n; i += 1) re[rev[i]] = i < input.length ? input[i] : 0;
    for (let size = 2; size <= n; size *= 2) {
      const half = size / 2;
      const step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = 0, k = 0; j < half; j += 1, k += step) {
          const a = i + j;
          const b = a + half;
          const tr = re[b] * cos[k] + im[b] * sin[k];
          const ti = im[b] * cos[k] - re[b] * sin[k];
          re[b] = re[a] - tr;
          im[b] = im[a] - ti;
          re[a] += tr;
          im[a] += ti;
        }
      }
    }
    for (let i = 0; i < n / 2; i += 1) out[i] = Math.hypot(re[i], im[i]);
    return out;
  }
}

export const hann = (n) => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n));

/* ---------- Reducción de frecuencia de muestreo ---------- */

export class Decimator {
  constructor(sampleRate) {
    this.factor = Math.max(1, Math.round(sampleRate / 12000));
    this.rate = sampleRate / this.factor;
    const taps = this.factor === 1 ? 1 : this.factor * 12 + 1;
    const mid = (taps - 1) / 2;
    const fc = 0.42 / this.factor;
    this.h = new Float32Array(taps);
    let sum = 0;
    for (let i = 0; i < taps; i += 1) {
      const x = i - mid;
      const sinc = x === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * x) / (Math.PI * x);
      this.h[i] = sinc * (0.54 + 0.46 * Math.cos((Math.PI * x) / (mid + 1)));
      sum += this.h[i];
    }
    for (let i = 0; i < taps; i += 1) this.h[i] /= sum;
    this.tail = new Float32Array(taps - 1);
    this.phase = 0;
    /** Retardo del filtro, en segundos. */
    this.delay = mid / sampleRate;
  }

  process(block) {
    const { h, factor, tail } = this;
    const buf = new Float32Array(tail.length + block.length);
    buf.set(tail);
    buf.set(block, tail.length);
    const out = [];
    let i = this.phase;
    for (; i < block.length; i += factor) {
      let acc = 0;
      for (let k = 0; k < h.length; k += 1) acc += h[k] * buf[i + k];
      out.push(acc);
    }
    this.phase = i - block.length;
    this.tail = buf.slice(buf.length - tail.length);
    return out;
  }
}

/* ---------- Tono de una sola nota (YIN) ---------- */

/**
 * Frecuencia fundamental de un tramo. `clarity` va de 0 (ruido) a 1 (tono puro).
 */
export function detectPitch(x, rate, { min = 65, max = 1100 } = {}) {
  const maxLag = Math.min(Math.floor(rate / min), Math.floor(x.length / 2));
  const minLag = Math.max(2, Math.floor(rate / max));
  const w = x.length - maxLag;
  const d = new Float32Array(maxLag + 1);
  let energy = 0;
  for (let i = 0; i < x.length; i += 1) energy += x[i] * x[i];
  if (energy / x.length < 1e-10) return null;
  let running = 0;
  d[0] = 1;
  for (let lag = 1; lag <= maxLag; lag += 1) {
    let acc = 0;
    for (let i = 0; i < w; i += 1) {
      const diff = x[i] - x[i + lag];
      acc += diff * diff;
    }
    running += acc;
    d[lag] = running > 0 ? (acc * lag) / running : 1;
  }
  let lag = -1;
  for (let i = minLag; i < maxLag; i += 1) {
    if (d[i] < 0.15) {
      while (i + 1 < maxLag && d[i + 1] < d[i]) i += 1;
      lag = i;
      break;
    }
  }
  if (lag < 0) {
    let best = Infinity;
    for (let i = minLag; i < maxLag; i += 1) if (d[i] < best) { best = d[i]; lag = i; }
  }
  if (lag <= 0) return null;
  const vertex = (i) => {
    if (i <= 0 || i >= maxLag) return i;
    const a = d[i - 1]; const b = d[i]; const c = d[i + 1];
    const den = a - 2 * b + c;
    // Fuera de un valle la parábola se dispara; el vértice nunca puede estar a más de una muestra.
    return den > 0 ? i + Math.max(-1, Math.min(1, (0.5 * (a - c)) / den)) : i;
  };
  let period = vertex(lag);
  const clarity = Math.max(0, 1 - d[lag]);
  // Medir sobre varios periodos divide el error: imprescindible para afinar cuerdas agudas.
  for (let k = 2; k * period < maxLag - 1; k += 1) {
    const guess = Math.round(k * period);
    let at = guess;
    for (let i = Math.max(1, guess - 1); i <= Math.min(maxLag - 1, guess + 1); i += 1) if (d[i] < d[at]) at = i;
    if (d[at] > 0.3) break;
    period = vertex(at) / k;
  }
  return { freq: rate / period, clarity };
}

/* ---------- Notas simultáneas (NNLS sobre espectro logarítmico) ---------- */

const PER_SEMI = 3;
const LOG_LOW = LOW_NOTE - 1;
const LOG_HIGH = 102;
const LOG_BINS = (LOG_HIGH - LOG_LOW) * PER_SEMI;
export const NOTE_COUNT = HIGH_NOTE - LOW_NOTE + 1;

export class NoteAnalyzer {
  constructor(rate, windowSize = 4096) {
    this.rate = rate;
    this.size = windowSize;
    this.fft = new FFT(windowSize * 2);
    this.mag = new Float32Array(windowSize);
    this.windows = new Map();
    this.dictionaries = new Map();
  }

  window(n) {
    if (!this.windows.has(n)) this.windows.set(n, hann(n));
    return this.windows.get(n);
  }

  /** Plantillas armónicas de cada nota, con el ancho que tendrán los picos para esta duración. */
  dictionary(n) {
    if (this.dictionaries.has(n)) return this.dictionaries.get(n);
    const blurHz = (0.85 * this.rate) / n;
    const atoms = [];
    for (let m = LOW_NOTE; m <= HIGH_NOTE; m += 1) {
      const atom = new Float32Array(LOG_BINS);
      const f0 = 440 * 2 ** ((m - 69) / 12);
      for (let h = 1; h <= 14; h += 1) {
        const f = f0 * h * Math.sqrt(1 + 0.00006 * h * h);
        const pos = (69 + 12 * Math.log2(f / 440) - LOG_LOW) * PER_SEMI;
        if (pos > LOG_BINS + 3) break;
        const sigma = Math.hypot(0.2, (blurHz / f) * 17.31) * PER_SEMI;
        const amp = 0.7 ** (h - 1);
        for (let b = Math.max(0, Math.floor(pos - 3 * sigma)); b <= Math.min(LOG_BINS - 1, pos + 3 * sigma); b += 1) {
          atom[b] += amp * Math.exp(-0.5 * ((b - pos) / sigma) ** 2);
        }
      }
      let norm = 0;
      for (const v of atom) norm += v * v;
      norm = Math.sqrt(norm);
      for (let b = 0; b < LOG_BINS; b += 1) atom[b] /= norm;
      atoms.push(atom);
    }
    const gram = atoms.map((a) => Float32Array.from(atoms, (b) => a.reduce((s, v, i) => s + v * b[i], 0)));
    const dict = { atoms, gram };
    this.dictionaries.set(n, dict);
    return dict;
  }

  /** Espectro en escala musical, con el fondo restado. */
  logSpectrum(x, cents = 0) {
    const n = x.length;
    const w = this.window(n);
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i += 1) buf[i] = x[i] * w[i];
    this.fft.magnitude(buf, this.mag);
    const binHz = this.rate / this.fft.n;
    const out = new Float32Array(LOG_BINS);
    for (let b = 0; b < LOG_BINS; b += 1) {
      const center = LOG_LOW + b / PER_SEMI + cents / 100;
      const f = 440 * 2 ** ((center - 69) / 12);
      const lo = (f * 2 ** (-0.5 / PER_SEMI / 12)) / binHz;
      const hi = (f * 2 ** (0.5 / PER_SEMI / 12)) / binHz;
      let v = 0;
      if (hi - lo < 1) {
        const i = Math.floor((lo + hi) / 2);
        const t = (lo + hi) / 2 - i;
        v = (this.mag[i] || 0) * (1 - t) + (this.mag[i + 1] || 0) * t;
      } else {
        for (let i = Math.ceil(lo); i <= hi; i += 1) v = Math.max(v, this.mag[i] || 0);
      }
      out[b] = v;
    }
    return out;
  }

  /** Desafinación global en centésimas, a partir de los picos más fuertes. */
  tuningOffset(x) {
    this.logSpectrum(x);
    const { mag } = this;
    const binHz = this.rate / this.fft.n;
    let top = 0;
    for (let i = 2; i < mag.length; i += 1) top = Math.max(top, mag[i]);
    let re = 0;
    let im = 0;
    let total = 0;
    for (let i = Math.floor(140 / binHz); i < Math.min(mag.length - 1, 1500 / binHz); i += 1) {
      if (mag[i] < top * 0.05 || mag[i] <= mag[i - 1] || mag[i] < mag[i + 1]) continue;
      const den = mag[i - 1] - 2 * mag[i] + mag[i + 1];
      const f = (i + (den ? (0.5 * (mag[i - 1] - mag[i + 1])) / den : 0)) * binHz;
      const semis = 69 + 12 * Math.log2(f / 440);
      const angle = 2 * Math.PI * (semis - Math.round(semis));
      re += mag[i] * Math.cos(angle);
      im += mag[i] * Math.sin(angle);
      total += mag[i];
    }
    if (!total || Math.hypot(re, im) / total < 0.3) return 0;
    return Math.max(-40, Math.min(40, (Math.atan2(im, re) / (2 * Math.PI)) * 100));
  }

  /** Cuánto suena cada nota MIDI de LOW_NOTE a HIGH_NOTE. */
  activations(x, { before = null, cents = null } = {}) {
    const tune = cents ?? this.tuningOffset(x);
    const spec = this.logSpectrum(x, tune);
    if (before) {
      const old = this.logSpectrum(before, tune);
      for (let b = 0; b < LOG_BINS; b += 1) spec[b] = Math.max(0, spec[b] - 1.15 * old[b]);
    }
    const y = whiten(spec);
    const { atoms, gram } = this.dictionary(x.length);
    const target = Float32Array.from(atoms, (a) => {
      let s = 0;
      for (let b = 0; b < LOG_BINS; b += 1) s += a[b] * y[b];
      return s;
    });
    const act = Float32Array.from(target, (v) => Math.max(v, 1e-6));
    const sparsity = 0.03 * Math.max(...target);
    for (let it = 0; it < 120; it += 1) {
      for (let m = 0; m < NOTE_COUNT; m += 1) {
        const row = gram[m];
        let den = sparsity;
        for (let k = 0; k < NOTE_COUNT; k += 1) den += row[k] * act[k];
        act[m] *= Math.max(0, target[m]) / (den + 1e-9);
      }
    }
    return { act, cents: tune };
  }
}

/** Iguala graves y agudos para que cuente qué suena, no con qué timbre. */
function whiten(spec) {
  const half = 2 * PER_SEMI;
  const n = spec.length;
  const out = new Float32Array(n);
  let peak = 0;
  for (const v of spec) peak = Math.max(peak, v);
  if (!peak) return out;
  const sum = new Float64Array(n + 1);
  const sq = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    sum[i + 1] = sum[i] + spec[i];
    sq[i + 1] = sq[i] + spec[i] * spec[i];
  }
  for (let i = 0; i < n; i += 1) {
    const a = Math.max(0, i - half);
    const b = Math.min(n, i + half + 1);
    const mean = (sum[b] - sum[a]) / (b - a);
    const rms = Math.sqrt((sq[b] - sq[a]) / (b - a));
    // El suelo evita convertir en «notas» el ruido de las zonas donde no hay nada.
    out[i] = Math.max(0, spec[i] - 0.8 * mean) / (rms + 0.01 * peak);
  }
  return out;
}

/** Suma las notas por nombre (Do, Do#…): 12 valores, el mayor vale 1. */
export function chromaOf(act) {
  const c = new Float32Array(12);
  for (let i = 0; i < act.length; i += 1) c[mod12(LOW_NOTE + i)] += act[i];
  const top = Math.max(...c);
  if (top > 0) for (let i = 0; i < 12; i += 1) c[i] /= top;
  return c;
}

/* ---------- Comprobar un acorde ---------- */

// Indicio de que una nota suena según su valor en el cromagrama. Ajustado con grabaciones
// reales de rasgueos: por debajo de ~0.3 casi nunca está; por encima de ~0.6, casi siempre.
const evidence = (v) => 6 * Math.tanh((v - 0.36) * 2.6);

const CANDIDATE_SUFFIXES = ['', 'm', '7', 'm7', 'maj7', 'sus4', 'sus2', 'dim'];
const CANDIDATES = [];
for (let root = 0; root < 12; root += 1) {
  for (const suffix of CANDIDATE_SUFFIXES) {
    CANDIDATES.push({ root, suffix, bass: null, pcs: chordPcs({ root, suffix, bass: null }), prior: suffix === '' || suffix === 'm' ? 0 : suffix === '7' || suffix === 'm7' ? -1.5 : -3 });
  }
}

const scorePcs = (chroma, pcs) => pcs.reduce((s, pc) => s + evidence(chroma[pc]), 0);

/** El acorde común que mejor explica lo que suena. */
export function recognizeChord(chroma) {
  let best = null;
  for (const c of CANDIDATES) {
    const score = scorePcs(chroma, c.pcs) + c.prior;
    if (!best || score > best.score) best = { ...c, score };
  }
  return best;
}

/**
 * Compara lo que suena con las notas esperadas.
 * `pcs` son las notas del acorde; `optional`, las que pueden faltar (la quinta).
 */
export function verifyChord(chroma, pcs, { optional = [] } = {}) {
  const inside = new Set(pcs);
  const missing = pcs.filter((pc) => chroma[pc] < (optional.includes(pc) ? 0.08 : 0.2));
  const extra = [];
  for (let pc = 0; pc < 12; pc += 1) if (!inside.has(pc) && chroma[pc] > 0.6) extra.push(pc);
  extra.sort((a, b) => chroma[b] - chroma[a]);
  const heard = recognizeChord(chroma);
  const own = scorePcs(chroma, pcs);
  const gap = own - heard.score;
  const ok = missing.length === 0 && extra.length === 0 && gap > -3;
  return { ok, gap, missing, extra, heard };
}

/**
 * Revisa un rasgueo cuerda por cuerda contra una postura concreta.
 * Estados: ok · muda (apenas suena) · aire (el dedo no pisa) · traste (un traste corrido, `shift`)
 *          · sobra (no debería sonar) · nada (no se toca).
 */
export function verifyVoicing(act, voicing, chord) {
  const pcs = chordPcs(chord);
  const inside = new Set(pcs);
  const chroma = chromaOf(act);
  const fifth = mod12(chord.root + 7);
  const base = verifyChord(chroma, pcs, { optional: pcs.length > 3 ? [fifth] : [] });
  const top = Math.max(...act) || 1;
  const level = (m) => (act[m - LOW_NOTE] || 0) / top;
  const shared = new Set(voicing.midi.filter((m) => m !== null));
  // Armónicos fuertes de las otras cuerdas: ahí puede haber energía sin que nadie haya fallado.
  const overtones = new Set([...shared].flatMap((m) => [12, 19, 24, 28, 31].map((d) => m + d)));

  // La caja resuena cerca de la 5.ª cuerda al aire aunque nadie la toque: ahí hace falta más energía para dar un fallo.
  const BOX = TUNING[1];
  const strings = voicing.midi.map((m, s) => {
    const open = TUNING[s];
    if (m === null) {
      const stray = !shared.has(open) && !inside.has(mod12(open)) && level(open) > (open === BOX ? 0.5 : 0.2);
      return { state: stray ? 'sobra' : 'nada' };
    }
    if (voicing.frets[s] > 0) {
      const lifted = !shared.has(open) && !inside.has(mod12(open)) && level(open) > 0.14;
      if (lifted && level(open) > level(m) * (open === BOX ? 1.5 : overtones.has(open) ? 1.2 : 0.5)) return { state: 'aire' };
      for (const shift of [1, -1]) {
        const near = m + shift;
        if (near !== open && !shared.has(near) && !overtones.has(near) && !inside.has(mod12(near)) && level(near) > 0.2 && level(near) > level(m)) return { state: 'traste', shift };
      }
    }
    return { state: level(m) < 0.09 ? 'muda' : 'ok' };
  });

  const wrong = strings.some((s) => s.state === 'aire' || s.state === 'traste' || s.state === 'sobra');

  // Una nota falta si ninguna cuerda la da y tampoco aparece en otra octava.
  const sounded = new Set(voicing.midi.filter((m, s) => strings[s].state === 'ok').map(mod12));
  const tones = new Set(voicing.midi.filter((m) => m !== null).map(mod12));
  // Con cuatro notas o más se pide menos a cada una, y menos aún si tiene otra pegada, porque el análisis casi no las separa.
  const enough = (pc) => (pcs.length < 4 ? 0.5 : pcs.some((x) => mod12(x - pc) === 1 || mod12(pc - x) === 1) ? 0.15 : 0.3);
  const missing = [...tones].filter((pc) => !sounded.has(pc) && chroma[pc] < enough(pc) && !(pcs.length > 3 && pc === fifth));

  // Solo cuentan como sobrantes notas que esa mano podría dar por error; el resto son ecos del análisis.
  const reachable = new Set(TUNING);
  voicing.midi.forEach((m, s) => {
    if (m !== null && voicing.frets[s] > 0) for (let d = -2; d <= 2; d += 1) reachable.add(m + d);
  });
  const extra = base.extra.filter((pc) => {
    let at = -1;
    for (let i = 0; i < act.length; i += 1) if (mod12(LOW_NOTE + i) === pc && (at < 0 || act[i] > act[at])) at = i;
    return reachable.has(LOW_NOTE + at);
  });
  // Se compara con lo que suena en esta postura: un C13 tocado sin novena sigue siendo un C13.
  const gap = Math.max(base.gap, scorePcs(chroma, [...tones]) - base.heard.score);
  return { ...base, gap, missing, extra, ok: !wrong && !missing.length && !extra.length && gap > -5, strings };
}
