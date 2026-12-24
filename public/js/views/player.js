import { audio, clickAt, hush, keepAwake, latency, listen, now, strumAt } from '../audio.js';
import { mainVoicing } from '../chords.js';
import { chordDiagram } from '../diagram.js';
import { PATTERNS } from '../data/sequences.js';
import { advice, hearChord } from '../exercises.js';
import { getSong, patchSong, prepare } from '../songs.js';
import { addClean } from '../store.js';
import { $, $$, big, cn, frame, html, icon, knob, lens, micMessage, mount, on, say as tell, setLabel, side } from '../ui.js';
import { songSheet } from './songs.js';

const MODES = { espera: 'Me espera', tempo: 'A tempo', escuchar: 'Escuchar' };

export function player(root, id) {
  const s = getSong(id);
  if (!s) { location.hash = '#canciones'; return () => {}; }
  const { lines, events, sections, capo } = prepare(s);
  if (!events.length) { location.hash = `#cancion-${id}`; return () => {}; }
  const voices = events.map((e) => mainVoicing(e.chord));
  let mode = 'espera';
  let speed = 60;
  let range = [0, events.length];
  let at = 0;
  let live = null; // sesión en marcha
  let stopMic = null;
  let stopFrame = null;
  let dead = false;
  const result = new Map();

  mount(root, html`<div class="player">
    <header class="cab con-atras"><a class="icon-btn" href="#cancion-${id}" aria-label="Volver a la canción">${icon('atras')}</a><div><h1>${s.title}</h1><p>${capo ? `Cejilla en el traste ${capo}` : 'Sin cejilla'}</p></div>${sections.length > 1 ? html`<select id="part" aria-label="Parte de la canción"><option value="">Toda</option>${sections.map((x, i) => html`<option value="${i}">${x.name}</option>`)}</select>` : ''}</header>
    <section class="pantalla ahora"><div class="izq"><div id="cur"></div><p id="nxt"></p><p class="say" aria-live="polite"></p></div><div id="pic"></div><div class="pie"><span class="meter" aria-hidden="true">${icon('mic')}<i></i></span></div></section>
    <div class="hoja crema"><div class="tabs" role="group" aria-label="Modo" style="--n:3">${Object.entries(MODES).map(([k, t]) => html`<button data-mode="${k}" aria-pressed="${k === mode}">${t}</button>`)}</div>
      <div class="sheet-music big" id="music">${songSheet(lines)}</div></div>
    <div class="dock">${side('skip', 'Saltar', 'saltar')}${lens('go', 'Empezar', { size: 112 })}<div class="lado der de-perilla" id="speed">${knob('vel', { value: speed, min: 30, max: 120, step: 5, label: 'Velocidad en tanto por ciento', size: 54 })}<output></output></div></div></div>`);

  const say = (t, tone = '') => tell(root, t, tone);
  const intro = { espera: 'Rasguea el acorde marcado. Si lo oigo bien, paso al siguiente.', tempo: 'Sigue el clic. Al final te digo qué acordes repasar.', escuchar: 'La app toca la canción para que oigas el ritmo y los cambios.' };

  let shownLine = -1;
  function paint() {
    const i = Math.min(at, range[1] - 1);
    mount($('#cur', root), big(cn(events[i].chord)));
    mount($('#pic', root), chordDiagram(events[i].chord, voices[i], { bare: true }));
    const n = i + 1 < range[1] ? i + 1 : null;
    mount($('#nxt', root), n === null ? 'Último acorde' : html`Después, <b>${cn(events[n].chord)}</b>`);
    $$('.ch[data-e]', root).forEach((b) => {
      const k = Number(b.dataset.e);
      b.classList.toggle('now', k === i);
      b.classList.toggle('hit', result.get(k) === true);
      b.classList.toggle('miss', result.get(k) === false);
      b.classList.toggle('out', k < range[0] || k >= range[1]);
    });
    if (events[i].line !== shownLine) {
      shownLine = events[i].line;
      const box = $('#music', root);
      const el = $(`.ch[data-e="${i}"]`, root);
      box.scrollTo({ top: el.offsetTop - box.offsetTop - box.clientHeight * 0.32, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }
  function controls() {
    setLabel(root, 'go', live ? 'Parar' : mode === 'escuchar' ? 'Escuchar' : 'Empezar', live ? 'stop' : mode === 'escuchar' ? 'play' : 'mic');
    $('.player', root).dataset.live = live && mode !== 'escuchar' ? 'on' : '';
    $('#speed output', root).textContent = mode === 'espera' ? 'A tu ritmo' : `${speed} %`;
    $('#vel', root).disabled = mode === 'espera';
    $('#skip', root).disabled = !(live && mode === 'espera');
    $('.tabs', root).style.setProperty('--i', Object.keys(MODES).indexOf(mode));
    $$('[data-mode]', root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  }

  function halt() {
    stopFrame?.();
    stopFrame = null;
    stopMic?.();
    stopMic = null;
    live = null;
    keepAwake(false);
    hush();
    controls();
  }

  function advance(ok) {
    result.set(at, ok);
    at += 1;
    if (at >= range[1]) {
      const skipped = [...result.values()].filter((v) => !v).length;
      const whole = range[0] === 0 && range[1] === events.length;
      halt();
      if (whole && skipped <= events.length * 0.1) patchSong(id, { best: { ...getSong(id).best, wait: true } });
      say(skipped ? `Terminada, saltando ${skipped}. Repite hasta no saltar ninguno.` : 'Terminada. Ahora prueba a tempo, al 60 %.', 'hit');
      at = range[0];
      paint();
      return;
    }
    paint();
  }

  function summary() {
    const played = events.map((e, i) => ({ e, i })).slice(...range);
    const good = played.filter((x) => result.get(x.i)).length;
    const pct = Math.round((good / played.length) * 100);
    const by = new Map();
    played.forEach(({ e, i }) => { const r = by.get(e.id) || { chord: e.chord, n: 0, ok: 0 }; r.n += 1; r.ok += result.get(i) ? 1 : 0; by.set(e.id, r); });
    const worst = [...by.values()].filter((r) => r.ok < r.n).sort((a, b) => a.ok / a.n - b.ok / b.n).slice(0, 2);
    if (range[0] === 0 && range[1] === events.length && speed >= 100) patchSong(id, { best: { ...getSong(id).best, tempo: Math.max(getSong(id).best?.tempo || 0, pct) } });
    const next = pct >= 80 ? (speed < 100 ? `Sube al ${speed + 10} %.` : 'Ya la tienes.') : 'Baja la velocidad o practica solo una parte.';
    say(`${pct} % de los acordes a tiempo. ${worst.length ? `Repasa ${worst.map((w) => cn(w.chord)).join(' y ')}. ` : ''}${next}`, pct >= 80 ? 'hit' : 'miss');
  }

  function roll() {
    const spb = 60 / (s.bpm * (speed / 100));
    const t0 = now() + 0.4;
    const start = t0 + s.beats * spb;
    const times = [];
    let t = start;
    for (let i = range[0]; i < range[1]; i += 1) { times.push(t); t += events[i].beats * spb; }
    const end = t;
    const beatsTotal = Math.round((end - t0) / spb);
    const strums = [];
    if (mode === 'escuchar') {
      const { slots } = PATTERNS[s.pattern];
      times.forEach((from, k) => {
        const ev = events[range[0] + k];
        for (let h = 0; h < ev.beats * 2; h += 1) {
          const c = slots[h % slots.length];
          if (c !== '-') strums.push({ t: from + (h * spb) / 2, up: c === 'U', midi: voices[range[0] + k].midi.map((m) => (m === null ? null : m + capo)) });
        }
      });
    }
    live = { times, end };
    let click = 0;
    let strum = 0;
    stopFrame = frame(() => {
      const n = now();
      while (click < beatsTotal && t0 + click * spb < n + 0.25) { clickAt(t0 + click * spb, click % s.beats === 0); click += 1; }
      while (strum < strums.length && strums[strum].t < n + 0.25) { strumAt(strums[strum].midi, strums[strum].t, { up: strums[strum].up, length: spb * 0.9 }); strum += 1; }
      if (n < start) { say(`Prepárate: ${Math.min(s.beats, Math.floor(Math.max(0, n - t0) / spb) + 1)}`); return; }
      let k = times.length - 1;
      while (k > 0 && times[k] > n) k -= 1;
      if (range[0] + k !== at || live.first === undefined) {
        live.first = true;
        at = range[0] + k;
        if (mode === 'escuchar') say(`Suena ${cn(events[at].chord)}.`); else say(cn(events[at].chord));
        paint();
      }
      // Un acorde se da por fallado cuando ya no puede llegar su análisis (unos 0,45 s después).
      if (mode === 'tempo') for (let i = 0; i < times.length; i += 1) { const until = (times[i + 1] ?? end) + 0.5 + latency(); if (n > until && !result.has(range[0] + i)) { result.set(range[0] + i, false); paint(); } }
      if (n > end + 0.6 + latency()) {
        const m = mode;
        for (let i = range[0]; i < range[1]; i += 1) if (!result.has(i)) result.set(i, false);
        halt();
        if (m === 'tempo') summary(); else { result.clear(); say('Tu turno.'); }
        at = range[0];
        paint();
      }
    });
  }

  const heard = (e) => {
    if (e.type === 'level') $('.meter', root).style.setProperty('--lvl', Math.min(1, Math.sqrt(e.rms) * 2.6).toFixed(3));
    if (e.type === 'lost') { halt(); say('Se ha cortado el micrófono.', 'miss'); }
    if (e.type !== 'chord' || !live) return;
    if (mode === 'espera') {
      const r = hearChord(e.act, voices[at], events[at].chord, capo);
      if (r.close) { say(`Bien, ${cn(events[at].chord)}.`, 'hit'); if (r.ok) addClean(events[at].id); advance(true); return; }
      // El rasgueo repetido del acorde anterior no es un error.
      if (at > range[0] && hearChord(e.act, voices[at - 1], events[at - 1].chord, capo).close) return;
      say(`${cn(events[at].chord)}: ${advice(r, voices[at], events[at].chord)}`, 'miss');
      return;
    }
    const t = e.time - latency();
    let k = -1;
    live.times.forEach((x, i) => { if (t >= x - 0.15) k = i; });
    if (k < 0) return;
    const i = range[0] + k;
    if (result.get(i) !== true && hearChord(e.act, voices[i], events[i].chord, capo).close) { result.set(i, true); paint(); }
  };

  async function begin() {
    result.clear();
    at = range[0];
    shownLine = -1;
    if (mode !== 'escuchar') {
      try {
        const stop = await listen(heard);
        if (dead) { stop(); return; }
        stopMic = stop;
      } catch (e) { say(micMessage(e), 'miss'); return; }
    } else await audio();
    keepAwake(true);
    live = { times: [] };
    if (mode === 'espera') say(`Empieza con ${cn(events[at].chord)}.`);
    else roll();
    controls();
    paint();
  }

  $('#go', root).onclick = () => { if (live) { halt(); say(intro[mode]); } else begin(); };
  $('#skip', root).onclick = () => advance(false);
  on(root, 'click', '[data-mode]', (b) => { halt(); mode = b.dataset.mode; result.clear(); at = range[0]; say(intro[mode]); controls(); paint(); });
  $('#vel', root).oninput = (e) => { speed = Number(e.target.value); $('#speed output', root).textContent = `${speed} %`; };
  $('#vel', root).onchange = () => { if (live) { halt(); say(`Ahora al ${speed} %. Pulsa para empezar.`); } };
  on(root, 'click', '.ch[data-e]', (b) => { const k = Number(b.dataset.e); if (mode === 'espera' && k >= range[0] && k < range[1]) { at = k; paint(); } });
  if ($('#part', root)) $('#part', root).onchange = (e) => { halt(); const x = sections[Number(e.target.value)]; range = e.target.value === '' ? [0, events.length] : [x.from, x.to]; result.clear(); at = range[0]; paint(); };
  say(intro[mode]);
  controls();
  paint();
  return () => { dead = true; halt(); };
}
