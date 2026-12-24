// Salida (guitarra sintetizada y metrónomo) y entrada (micrófono) sobre un único AudioContext.
import { Listener, clickSamples, findClick } from './listener.js';
import { midiToFreq } from './music.js';
import { pluck } from './pluck.js';
import { addPractice, save, state } from './store.js';

let ctx = null;
let master = null;
const buffers = new Map();

/** Debe llamarse desde un toque del usuario la primera vez: los móviles lo exigen. */
export async function audio() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctx({ latencyHint: 'interactive' });
    master = ctx.createGain();
    const body = ctx.createBiquadFilter();
    body.type = 'peaking'; body.frequency.value = 180; body.gain.value = 5; body.Q.value = 0.8;
    const air = ctx.createBiquadFilter();
    air.type = 'lowpass'; air.frequency.value = 5200;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.ratio.value = 6;
    master.connect(body).connect(air).connect(limiter).connect(ctx.destination);
  }
  master.gain.value = state.settings.volume;
  if (ctx.state !== 'running') await ctx.resume();
  return ctx;
}

export const now = () => (ctx ? ctx.currentTime : 0);

function noteBuffer(midi) {
  if (!buffers.has(midi)) {
    const data = pluck(midiToFreq(midi), ctx.sampleRate, 2.6);
    const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.copyToChannel(data, 0);
    buffers.set(midi, b);
  }
  return buffers.get(midi);
}

const playing = new Set();

function playAt(midi, at, gain, length = 2.6) {
  const src = ctx.createBufferSource();
  src.buffer = noteBuffer(midi);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, at);
  if (length < 2.6) g.gain.setTargetAtTime(0, at + length, 0.03);
  src.connect(g).connect(master);
  src.start(at);
  src.stop(at + Math.min(2.6, length + 0.25));
  playing.add(src);
  src.onended = () => playing.delete(src);
  mic.listener?.mute(at + Math.min(length, 1.6) + 0.25);
}

export function hush() {
  for (const s of playing) { try { s.stop(); } catch { /* ya había terminado */ } }
  playing.clear();
}

export async function playNote(midi, { gain = 0.5, delay = 0, length } = {}) {
  await audio();
  playAt(midi, ctx.currentTime + 0.02 + delay, gain, length);
}

/** Rasgueo de una postura. `at` es hora del AudioContext; sin ella, suena ya. */
export function strumAt(midis, at, { up = false, gain = 0.3, length } = {}) {
  let list = midis.filter((m) => m !== null);
  if (up) list = list.slice(-4).reverse();
  list.forEach((m, i) => playAt(m, at + i * (up ? 0.008 : 0.013), gain * (up ? 0.75 : 1), length));
}

export async function playVoicing(midis, { arpeggio = false } = {}) {
  await audio();
  hush();
  const at = ctx.currentTime + 0.03;
  if (!arpeggio) { strumAt(midis, at); return 0; }
  const list = midis.filter((m) => m !== null);
  list.forEach((m, i) => playAt(m, at + i * 0.32, 0.42));
  strumAt(midis, at + list.length * 0.32 + 0.25);
  return list.length * 0.32;
}

const clicks = new Map();
export function clickAt(at, accent = false) {
  const hz = accent ? 4600 : 4000;
  if (!clicks.has(hz)) {
    const data = clickSamples(ctx.sampleRate, hz);
    const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.copyToChannel(data, 0);
    clicks.set(hz, b);
  }
  const src = ctx.createBufferSource();
  src.buffer = clicks.get(hz);
  const g = ctx.createGain();
  g.gain.value = accent ? 0.8 : 0.5;
  src.connect(g).connect(ctx.destination);
  src.start(Math.max(at, ctx.currentTime));
  return src;
}

/** Retardo entre lo que la app hace sonar y lo que recibe el micrófono, en segundos. */
export function latency() {
  if (state.settings.latency !== null) return state.settings.latency;
  return (ctx?.outputLatency || ctx?.baseLatency || 0.02) + 0.04;
}

/* ---------- Micrófono ---------- */

export class MicError extends Error {
  constructor(kind) {
    super(kind);
    this.kind = kind;
  }
}

const mic = { stream: null, nodes: [], listener: null, handlers: new Set(), closing: null, opening: null, since: 0 };

async function captureNode() {
  if (ctx.audioWorklet) {
    try {
      if (!mic.workletReady) {
        await ctx.audioWorklet.addModule(new URL('./capture-worklet.js', import.meta.url));
        mic.workletReady = true;
      }
      const node = new AudioWorkletNode(ctx, 'capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
      node.port.onmessage = (e) => mic.listener?.push(e.data.block, e.data.end);
      return node;
    } catch { /* algunos marcos no dejan cargar worklets: se usa el método antiguo */ }
  }
  const node = ctx.createScriptProcessor(1024, 1, 1);
  node.onaudioprocess = (e) => {
    const block = e.inputBuffer.getChannelData(0).slice();
    mic.listener?.push(block, ctx.currentTime);
  };
  return node;
}

async function openMic() {
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError(window.isSecureContext ? 'unsupported' : 'insecure');
  await audio();
  // Los filtros de llamada borran la guitarra; hay que apagarlos.
  const wanted = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
  if (navigator.audioSession) { try { navigator.audioSession.type = 'play-and-record'; } catch { /* sin soporte */ } }
  try {
    mic.stream = await navigator.mediaDevices.getUserMedia({ audio: wanted });
  } catch (e) {
    if (e.name === 'NotAllowedError' || e.name === 'SecurityError') throw new MicError('denied');
    if (e.name === 'NotFoundError') throw new MicError('missing');
    if (e.name === 'NotReadableError') throw new MicError('busy');
    mic.stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => { throw new MicError('denied'); });
  }
  mic.listener = new Listener(ctx.sampleRate, (ev) => { for (const h of [...mic.handlers]) h(ev); });
  const source = ctx.createMediaStreamSource(mic.stream);
  const node = await captureNode();
  const silent = ctx.createGain();
  silent.gain.value = 0;
  source.connect(node).connect(silent).connect(ctx.destination);
  mic.nodes = [source, node, silent];
  mic.since = Date.now();
  mic.stream.getAudioTracks()[0].onended = () => {
    closeMic();
    for (const h of [...mic.handlers]) h({ type: 'lost' });
  };
  document.documentElement.dataset.mic = 'on';
}

function closeMic() {
  clearTimeout(mic.closing);
  mic.closing = null;
  if (!mic.stream) return;
  mic.stream.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  mic.nodes.forEach((n) => n.disconnect());
  mic.stream = null;
  mic.nodes = [];
  mic.listener = null;
  addPractice(Math.round((Date.now() - mic.since) / 1000));
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch { /* sin soporte */ } }
  delete document.documentElement.dataset.mic;
}

/**
 * Empieza a escuchar. Devuelve una función para dejar de hacerlo; el micrófono se apaga
 * unos segundos después si ningún otro ejercicio lo necesita.
 */
export async function listen(handler) {
  clearTimeout(mic.closing);
  mic.closing = null;
  if (!mic.stream) {
    mic.opening ??= openMic().finally(() => { mic.opening = null; });
    await mic.opening;
  }
  mic.handlers.add(handler);
  return () => {
    mic.handlers.delete(handler);
    if (!mic.handlers.size && mic.stream) {
      clearTimeout(mic.closing);
      mic.closing = setTimeout(closeMic, 4000);
    }
  };
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && mic.stream && !mic.handlers.size) closeMic();
});
window.addEventListener('pagehide', closeMic);

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** Mide el retardo real haciendo sonar unos clics por el altavoz. Devuelve segundos o null. */
export async function calibrate(onStep = () => {}) {
  const stop = await listen(() => {});
  try {
    await wait(500);
    const found = [];
    for (let i = 0; i < 6; i += 1) {
      const at = ctx.currentTime + 0.08;
      clickAt(at, false);
      await wait(620);
      const l = mic.listener;
      if (!l) return null;
      const from = (at - l.origin) * l.rate;
      const hit = findClick(l.slice(from, Math.floor(l.rate * 0.45)), l.rate);
      if (hit) found.push(hit.at);
      onStep(i + 1, 6);
    }
    if (found.length < 4) return null;
    found.sort((a, b) => a - b);
    const mid = found[found.length >> 1];
    if (found.filter((v) => Math.abs(v - mid) < 0.015).length < 4) return null;
    state.settings.latency = mid;
    save();
    return mid;
  } finally {
    stop();
  }
}

/* ---------- Pantalla encendida mientras se practica ---------- */

let lock = null;
export async function keepAwake(on) {
  try {
    if (on && !lock && navigator.wakeLock) lock = await navigator.wakeLock.request('screen');
    if (!on && lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}
