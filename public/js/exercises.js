// Ejercicios que escuchan. Cada uno pinta en `el`, avisa con onDone(resultado) y devuelve su limpieza.
import { clickAt, audio, hush, keepAwake, latency, listen, now, playNote, playVoicing, strumAt } from './audio.js';
import { mainVoicing } from './chords.js';
import { verifyVoicing } from './dsp.js';
import { judgeNote } from './listener.js';
import { TUNING, chordId, freqToMidi, midiToFreq, mod12 } from './music.js';
import { CHANGE_GOAL, addClean, pairKey, recordChanges, state } from './store.js';
import { PATTERNS, SEQUENCES } from './data/sequences.js';
import { chordDiagram, neck, openName, patternSlots, tab } from './diagram.js';
import { $, $$, cn, frame, html, icon, micMessage, mount, nn, nnIn, on } from './ui.js';

const FINGER = ['', 'índice', 'medio', 'anular', 'meñique'];

/** Con cejilla mecánica todo suena más agudo: se baja lo oído antes de compararlo. */
export function hearChord(act, voicing, chord, capo = 0) {
  const shifted = capo ? Float32Array.from(act, (_, i) => act[i + capo] || 0) : act;
  const r = verifyVoicing(shifted, voicing, chord);
  const faults = r.strings.filter((s) => s.state === 'aire' || s.state === 'traste' || s.state === 'sobra').length;
  // En los cambios y canciones se perdona un roce; en la práctica de acorde, no.
  r.close = r.ok || (r.gap > -3 && !r.missing.length && faults <= 1);
  return r;
}

export function advice(r, voicing, chord) {
  if (r.ok) {
    const weak = r.strings.findIndex((s) => s.state === 'muda');
    return weak < 0 ? 'Suena limpio.' : `Bien. La cuerda ${6 - weak} casi no se oye: arquea más los dedos de al lado.`;
  }
  const other = r.heard && chordId(r.heard) !== chordId(chord) && r.gap < -7;
  if (other) return `Eso ha sonado más a ${cn(r.heard)}. Revisa la postura y prueba otra vez.`;
  const find = (st) => r.strings.findIndex((s) => s.state === st);
  let s = find('aire');
  if (s >= 0) return `La cuerda ${6 - s} suena al aire. Pisa el traste ${voicing.frets[s]} con el ${FINGER[voicing.fingers[s]]}.`;
  s = find('traste');
  if (s >= 0) return `El ${FINGER[voicing.fingers[s]]} está un traste ${r.strings[s].shift > 0 ? 'de más' : 'de menos'} en la cuerda ${6 - s}: va en el ${voicing.frets[s]}.`;
  s = find('sobra');
  if (s >= 0) return `Se cuela la cuerda ${6 - s}. Empieza el rasgueo en la ${6 - voicing.frets.findIndex((f) => f >= 0)}.`;
  s = r.strings.findIndex((x, i) => x.state === 'muda' && r.missing.includes(mod12(voicing.midi[i])));
  if (s >= 0) return voicing.frets[s] > 0 ? `La cuerda ${6 - s} no suena. Acerca el ${FINGER[voicing.fingers[s]]} al traste ${voicing.frets[s]} y aprieta un poco más.` : `La cuerda ${6 - s} no suena: algún dedo la está tocando.`;
  if (r.missing.length) return `Falta la nota ${r.missing.map((x) => nnIn(chord, x)).join(' y ')}. Prueba cuerda por cuerda para encontrarla.`;
  return 'Casi. Rasguea una vez, deja sonar y mira qué cuerda falla.';
}

/** Conecta el micrófono a un ejercicio, con botón, medidor y mensajes de error. */
function micRig(el, handler) {
  let stop = null;
  let dead = false;
  const meter = $('.meter', el);
  const wrapped = (e) => {
    if (e.type === 'level' && meter) meter.style.setProperty('--lvl', Math.min(1, Math.sqrt(e.rms) * 2.6).toFixed(3));
    if (e.type === 'lost') { stop?.(); stop = null; el.dataset.live = ''; }
    handler(e);
  };
  return {
    get live() { return Boolean(stop); },
    async start() {
      if (stop) return true;
      try {
        const s = await listen(wrapped);
        if (dead) { s(); return false; }
        stop = s;
        el.dataset.live = 'on';
        keepAwake(true);
        return true;
      } catch (e) {
        const say = $('.say', el);
        if (say) { say.textContent = micMessage(e); say.dataset.tone = 'miss'; }
        return false;
      }
    },
    stop() {
      stop?.();
      stop = null;
      el.dataset.live = '';
      meter?.style.setProperty('--lvl', 0);
      keepAwake(false);
    },
    kill() { dead = true; this.stop(); },
  };
}

const say = (el, text, tone = '') => {
  const s = $('.say', el);
  if (!s) return;
  s.textContent = text;
  s.dataset.tone = tone;
};
const METER = html`<span class="meter" aria-hidden="true"></span>`;
const dots = (n, done) => html`<span class="reps" role="img" aria-label="${done} de ${n}">${Array.from({ length: n }, (_, i) => html`<i class="${i < done ? 'on' : ''}"></i>`)}</span>`;

/* ---------- Un acorde, varias veces limpio ---------- */

export function chordCheck(el, { chord, voicing = mainVoicing(chord), reps = 3, capo = 0, onDone = () => {} }) {
  let clean = 0;
  let finished = false;
  mount(el, html`<div class="ex duo">
    <div class="ex-pic"></div>
    <div class="ex-side">
      <div class="ex-count"></div>
      <p class="say" aria-live="polite">Pulsa «Escúchame», rasguea una vez y deja sonar.</p>
      <div class="row"><button class="btn" id="cc-go">${icon('mic')}<span>Escúchame</span>${METER}</button>
      <button class="btn quiet" id="cc-play">${icon('sonar')}Cómo suena</button></div>
    </div></div>`);
  const draw = (states) => {
    mount($('.ex-pic', el), chordDiagram(chord, voicing, { states }));
    mount($('.ex-count', el), dots(reps, clean));
  };
  draw(null);
  const rig = micRig(el, (e) => {
    if (e.type !== 'chord' || finished) return;
    const r = hearChord(e.act, voicing, chord, capo);
    if (r.ok) {
      clean += 1;
      addClean(chordId(chord));
    }
    draw(r.strings);
    say(el, r.ok && clean < reps ? `${advice(r, voicing, chord)} ${reps - clean === 1 ? 'Una más.' : `Faltan ${reps - clean}.`}` : advice(r, voicing, chord), r.ok ? 'hit' : 'miss');
    if (clean >= reps) {
      finished = true;
      say(el, `${cn(chord)} dominado: ${reps} rasgueos limpios.`, 'hit');
      rig.stop();
      $('#cc-go span', el).textContent = 'Repetir';
      onDone({ clean });
    }
  });
  $('#cc-go', el).onclick = async () => {
    if (rig.live) { rig.stop(); $('#cc-go span', el).textContent = 'Escúchame'; return; }
    if (finished) { finished = false; clean = 0; draw(null); }
    if (await rig.start()) { $('#cc-go span', el).textContent = 'Parar'; say(el, `Te escucho. Rasguea ${cn(chord)}.`); }
  };
  $('#cc-play', el).onclick = () => playVoicing(voicing.midi.map((m) => (m === null ? null : m + capo)), { arpeggio: true });
  return () => { rig.kill(); hush(); };
}

/* ---------- Cuerda por cuerda ---------- */

export function stringCheck(el, { chord, voicing = mainVoicing(chord), capo = 0, onDone = () => {} }) {
  const order = voicing.midi.map((m, s) => (m === null ? -1 : s)).filter((s) => s >= 0);
  const states = voicing.midi.map(() => ({ state: '' }));
  let at = 0;
  mount(el, html`<div class="ex duo">
    <div class="ex-pic"></div>
    <div class="ex-side">
      <p class="say" aria-live="polite">Pon la postura completa. Después pulsa las cuerdas de una en una, empezando por la ${6 - order[0]}.</p>
      <div class="row"><button class="btn" id="sc-go">${icon('mic')}<span>Revisar cuerdas</span>${METER}</button>
      <button class="btn quiet" id="sc-skip" hidden>Pasar a la siguiente</button></div>
    </div></div>`);
  const draw = () => mount($('.ex-pic', el), chordDiagram(chord, voicing, { states }));
  draw();
  const where = (s) => (voicing.frets[s] > 0 ? `traste ${voicing.frets[s]}, ${FINGER[voicing.fingers[s]]}` : 'al aire');
  const next = () => {
    at += 1;
    if (at < order.length) {
      states[order[at]] = { state: 'now' };
      draw();
      return;
    }
    const bad = order.filter((s) => states[s].state !== 'ok');
    rig.stop();
    $('#sc-skip', el).hidden = true;
    $('#sc-go span', el).textContent = 'Revisar otra vez';
    draw();
    if (bad.length) say(el, `Repasa ${bad.length === 1 ? 'la cuerda' : 'las cuerdas'} ${bad.map((s) => 6 - s).join(', ')}.`, 'miss');
    else say(el, 'Todas las cuerdas suenan limpias.', 'hit');
    onDone({ bad: bad.length });
  };
  let tries = 0;
  const rig = micRig(el, (e) => {
    if (e.type !== 'note' || at >= order.length) return;
    const s = order[at];
    const r = judgeNote(e, voicing.midi[s] + capo);
    if (r.ok) {
      states[s] = { state: 'ok' };
      tries = 0;
      next();
      if (at < order.length) say(el, `Bien. Ahora la cuerda ${6 - order[at]} (${where(order[at])}).`, 'hit');
      return;
    }
    tries += 1;
    states[s] = { state: r.muted ? 'muda' : 'aire' };
    draw();
    if (r.muted) say(el, voicing.frets[s] > 0 ? `La cuerda ${6 - s} suena apagada. Acerca el ${FINGER[voicing.fingers[s]]} al traste.` : `La cuerda ${6 - s} suena apagada: otro dedo la roza.`, 'miss');
    else if (r.heard === TUNING[s] + capo) say(el, `La cuerda ${6 - s} suena al aire. Pisa el traste ${voicing.frets[s]}.`, 'miss');
    else say(el, `Ha sonado ${nn(mod12(r.heard))}; aquí toca ${nn(mod12(voicing.midi[s] + capo))}: cuerda ${6 - s}, ${where(s)}.`, 'miss');
    if (tries >= 3) $('#sc-skip', el).hidden = false;
  });
  $('#sc-go', el).onclick = async () => {
    if (rig.live) { rig.stop(); $('#sc-go span', el).textContent = 'Revisar cuerdas'; return; }
    at = 0;
    states.forEach((_, i) => { states[i] = { state: '' }; });
    states[order[0]] = { state: 'now' };
    draw();
    if (await rig.start()) { $('#sc-go span', el).textContent = 'Parar'; say(el, `Pulsa solo la cuerda ${6 - order[0]} (${where(order[0])}).`); }
  };
  $('#sc-skip', el).onclick = () => { tries = 0; next(); if (at < order.length) say(el, `Ahora la cuerda ${6 - order[at]} (${where(order[at])}).`); };
  return () => { rig.kill(); hush(); };
}

/* ---------- Cambios en un minuto ---------- */

export function changesDrill(el, { pair, seconds = 60, goal = CHANGE_GOAL, capo = 0, onDone = () => {} }) {
  const voices = pair.map((c) => mainVoicing(c));
  const key = pairKey(chordId(pair[0]), chordId(pair[1]));
  let target = 0;
  let count = 0;
  let endsAt = 0;
  let running = false;
  const best = () => state.changes[key] || 0;
  mount(el, html`<div class="ex">
    <div class="versus">${pair.map((c, i) => html`<figure data-i="${i}"><figcaption>${cn(c)}</figcaption>${chordDiagram(c, voices[i])}</figure>`)}</div>
    <div class="score"><div><b id="cd-n">0</b><span>cambios</span></div><div><b id="cd-t">${seconds}</b><span>segundos</span></div><div><b id="cd-b">${best() || '–'}</b><span>tu mejor minuto</span></div></div>
    <p class="say" aria-live="polite">Un rasgueo por acorde, alternando. El reloj arranca con tu primer acorde. Meta: ${goal} por minuto.</p>
    <div class="row"><button class="btn" id="cd-go">${icon('mic')}<span>Empezar</span>${METER}</button></div></div>`);
  const paint = () => {
    $$('figure', el).forEach((f, i) => f.classList.toggle('now', running && i === target));
    $('#cd-n', el).textContent = count;
  };
  const finish = () => {
    running = false;
    const rate = Math.round((count * 60) / seconds);
    const top = recordChanges(key, rate);
    rig.stop();
    $('#cd-go span', el).textContent = 'Otra vez';
    $('#cd-b', el).textContent = top;
    $('#cd-t', el).textContent = seconds;
    paint();
    say(el, rate >= goal ? `${rate} cambios por minuto. Meta superada.` : `${rate} cambios por minuto. La meta es ${goal}: hazlo más despacio y sin mirar la mano derecha.`, rate >= goal ? 'hit' : '');
    onDone({ rate, passed: rate >= goal });
  };
  const rig = micRig(el, (e) => {
    if (running && endsAt && now() >= endsAt) { finish(); return; }
    if (running && endsAt) $('#cd-t', el).textContent = Math.max(0, Math.ceil(endsAt - now()));
    if (e.type !== 'chord' || !running) return;
    const r = hearChord(e.act, voices[target], pair[target], capo);
    if (!r.close) {
      const old = hearChord(e.act, voices[1 - target], pair[1 - target], capo);
      if (!old.close) say(el, `${cn(pair[target])}: ${advice(r, voices[target], pair[target])}`, 'miss');
      return;
    }
    if (!endsAt) endsAt = now() + seconds;
    else count += 1;
    target = 1 - target;
    say(el, `Ahora ${cn(pair[target])}.`, 'hit');
    paint();
  });
  $('#cd-go', el).onclick = async () => {
    if (running) { running = false; endsAt = 0; rig.stop(); $('#cd-go span', el).textContent = 'Empezar'; paint(); return; }
    count = 0; target = 0; endsAt = 0;
    if (await rig.start()) { running = true; $('#cd-go span', el).textContent = 'Parar'; say(el, `Empieza con ${cn(pair[0])}.`); paint(); }
  };
  on(el, 'click', 'figure', (f) => { if (!running) playVoicing(voices[Number(f.dataset.i)].midi); });
  return () => { running = false; rig.kill(); hush(); };
}

/* ---------- Notas en orden: melodías, escalas, arpegios ---------- */

export function noteRun(el, { seq, onDone = () => {} }) {
  const { notes } = SEQUENCES[seq];
  const midi = (n) => TUNING[n.s] + n.f;
  const max = Math.max(...notes.map((n) => n.f));
  const pressed = notes.filter((n) => n.f > 0).map((n) => n.f);
  const from = pressed.length && Math.min(...pressed) > 4 ? Math.min(...pressed) - 1 : 0;
  let at = 0;
  let misses = 0;
  let timers = [];
  mount(el, html`<div class="ex">
    <div class="ex-neck"></div><div class="ex-tab"></div>
    <p class="say" aria-live="polite">Toca las notas en orden. La app espera a que aciertes cada una.</p>
    <div class="row"><button class="btn" id="nr-go">${icon('mic')}<span>Empezar</span>${METER}</button>
    <button class="btn quiet" id="nr-play">${icon('sonar')}Escuchar</button>
    <button class="btn quiet" id="nr-skip" hidden>Saltar nota</button></div></div>`);
  const draw = (cls = 'target') => {
    const n = notes[Math.min(at, notes.length - 1)];
    mount($('.ex-neck', el), neck({ from, to: Math.max(from + 5, max), dots: [{ s: n.s, f: n.f, label: n.d || '', cls }], label: `Cuerda ${6 - n.s}, ${n.f ? `traste ${n.f}` : 'al aire'}` }));
    if (!$('.tab', el)) mount($('.ex-tab', el), tab(notes, at));
    $$('.tnote', el).forEach((g, i) => { g.classList.toggle('now', i === at); g.classList.toggle('done', i < at); });
    const box = $('.tab', el);
    box.scrollTo({ left: 40 + at * 34 - box.clientWidth / 2, behavior: 'smooth' });
  };
  draw();
  const place = (n) => `cuerda ${6 - n.s}, ${n.f ? `traste ${n.f}` : 'al aire'}`;
  const step = () => {
    at += 1;
    if (at < notes.length) { draw(); return; }
    rig.stop();
    draw('hit');
    $('#nr-go span', el).textContent = 'Repetir';
    $('#nr-skip', el).hidden = true;
    say(el, misses ? `Completa, con ${misses} ${misses === 1 ? 'tropiezo' : 'tropiezos'}.` : 'Completa y sin un solo fallo.', 'hit');
    onDone({ misses });
  };
  const rig = micRig(el, (e) => {
    if (e.type !== 'note' || at >= notes.length) return;
    const n = notes[at];
    const r = judgeNote(e, midi(n));
    if (r.ok) { step(); if (at < notes.length) say(el, `Bien. Sigue: ${place(notes[at])}.`, 'hit'); return; }
    misses += 1;
    draw('miss');
    if (r.muted) say(el, `Ha sonado apagada. ${n.f ? 'Pisa más cerca del traste.' : 'Deja la cuerda libre.'}`, 'miss');
    else {
      const d = midi(n) - r.heard;
      const near = Math.abs(d) <= 2 && n.f - d >= 0 ? ` Estás ${Math.abs(d)} ${Math.abs(d) === 1 ? 'traste' : 'trastes'} ${d > 0 ? 'por debajo' : 'por encima'}.` : '';
      say(el, `Ha sonado ${nn(mod12(r.heard))} y toca ${nn(mod12(midi(n)))}: ${place(n)}.${near}`, 'miss');
    }
  });
  const stopDemo = () => { timers.forEach(clearTimeout); timers = []; hush(); };
  $('#nr-go', el).onclick = async () => {
    stopDemo();
    if (rig.live) { rig.stop(); $('#nr-go span', el).textContent = 'Seguir'; $('#nr-skip', el).hidden = true; return; }
    if (at >= notes.length) { at = 0; misses = 0; draw(); }
    if (await rig.start()) { $('#nr-go span', el).textContent = 'Parar'; $('#nr-skip', el).hidden = false; say(el, `Empieza: ${place(notes[at])}.`); }
  };
  $('#nr-skip', el).onclick = () => { misses += 1; step(); };
  $('#nr-play', el).onclick = async () => {
    stopDemo();
    await audio();
    notes.forEach((n, i) => {
      playNote(midi(n), { delay: i * 0.42, length: 0.6 });
      timers.push(setTimeout(() => $$('.tnote', el).forEach((g, k) => g.classList.toggle('now', k === i)), i * 420));
    });
    timers.push(setTimeout(() => draw(), notes.length * 420 + 200));
  };
  return () => { stopDemo(); rig.kill(); };
}

/* ---------- Ritmo ---------- */

const ON_TIME = 0.08; // segundos de margen, antes o después

export function rhythmDrill(el, { pattern, bpm = 70, bars = 4, chord, onDone = () => {} }) {
  const p = PATTERNS[pattern];
  const slots = [...p.slots];
  const voicing = mainVoicing(chord);
  let run = null;
  let stopFrame = null;
  let speed = bpm;
  mount(el, html`<div class="ex">
    ${patternSlots(p)}
    <p class="hint">El punto bajo cada flecha indica si llegaste antes (izquierda) o después (derecha).</p>
    <p class="say" aria-live="polite">Toca ${cn(chord)} con el clic durante ${bars} compases. Con auriculares sale mejor.</p>
    <div class="row"><button class="btn" id="rd-go">${icon('mic')}<span>Empezar</span>${METER}</button>
    <button class="btn quiet" id="rd-demo">${icon('sonar')}Escuchar</button>
    <div class="stepper" role="group" aria-label="Velocidad"><button data-d="-5" aria-label="Más lento">${icon('menos')}</button><output id="rd-bpm">${speed}</output><button data-d="5" aria-label="Más rápido">${icon('mas')}</button></div></div></div>`);
  const mark = (i, err) => {
    const dot = $(`.slot[data-i="${i}"] em`, el);
    if (err === null) { dot.className = 'lost'; dot.style.setProperty('--x', 0); return; }
    dot.className = Math.abs(err) < ON_TIME ? 'hit' : 'off';
    dot.style.setProperty('--x', Math.max(-1, Math.min(1, err / 0.15)).toFixed(2));
  };
  const clear = () => $$('.slot em', el).forEach((d) => { d.className = ''; });

  const begin = (demo) => {
    const eighth = 30 / speed;
    const t0 = now() + 0.35;
    const start = t0 + p.beats * 2 * eighth;
    const expected = [];
    for (let b = 0; b < bars; b += 1) slots.forEach((c, i) => { if (c !== '-') expected.push({ t: start + (b * slots.length + i) * eighth, i, up: c === 'U', err: undefined }); });
    run = { eighth, start, end: start + bars * slots.length * eighth, expected, extra: 0, next: 0, t0, demo, nextStrum: 0 };
    clear();
    const totalBeats = p.beats * (bars + 1);
    stopFrame = frame(() => {
      if (!run) return;
      const t = now();
      while (run.next < totalBeats && t0 + run.next * 2 * eighth < t + 0.25) { clickAt(t0 + run.next * 2 * eighth, run.next % p.beats === 0); run.next += 1; }
      while (demo && run.nextStrum < expected.length && expected[run.nextStrum].t < t + 0.25) {
        const x = expected[run.nextStrum];
        strumAt(voicing.midi, x.t, { up: x.up, length: eighth * 1.6 });
        run.nextStrum += 1;
      }
      const k = Math.floor((t - start) / eighth);
      $$('.slot', el).forEach((s, i) => s.classList.toggle('now', k >= 0 && k % slots.length === i && t < run.end));
      if (t < start) say(el, `Prepárate: ${Math.min(p.beats, Math.max(1, Math.floor((t - t0) / (2 * eighth)) + 1))}`);
      else if (run.phase !== 'on') { run.phase = 'on'; say(el, demo ? 'Fíjate en el movimiento.' : 'Ahora.'); }
      if (!demo) expected.forEach((x) => { if (x.err === undefined && t - latency() > x.t + 0.3) { x.err = null; mark(x.i, null); } });
      if (t > run.end + (demo ? 0.4 : 0.55 + latency())) finish();
    });
  };
  const halt = () => { stopFrame?.(); stopFrame = null; run = null; $$('.slot', el).forEach((s) => s.classList.remove('now')); };
  const finish = () => {
    const r = run;
    halt();
    rig.stop();
    $('#rd-go span', el).textContent = 'Otra vez';
    if (r.demo) { say(el, 'Tu turno.'); return; }
    const hits = r.expected.filter((x) => typeof x.err === 'number');
    const good = hits.filter((x) => Math.abs(x.err) < ON_TIME).length / r.expected.length;
    const drift = hits.length ? hits.reduce((s, x) => s + x.err, 0) / hits.length : 0;
    const passed = good >= 0.75;
    const pace = Math.abs(drift) < 0.025 ? 'Vas clavado al pulso.' : drift < 0 ? `Te adelantas unos ${Math.round(-drift * 1000)} ms: respira y espera al clic.` : `Llegas unos ${Math.round(drift * 1000)} ms tarde: prepara el golpe antes.`;
    const unsure = state.settings.latency === null && Math.abs(drift) >= 0.04 ? ' Si crees que ibas bien, mide el retardo del micrófono en Ajustes.' : '';
    if (!hits.length) say(el, 'No he oído ningún golpe. Acerca el móvil a la guitarra.', 'miss');
    else say(el, `${Math.round(good * 100)} % de los golpes a tiempo. ${pace}${r.extra > r.expected.length / 3 ? ' Has metido golpes de más: respeta los silencios.' : ''}${unsure}`, passed ? 'hit' : 'miss');
    onDone({ good, drift, passed });
  };
  const rig = micRig(el, (e) => {
    if (e.type !== 'strum' || !run || run.demo) return;
    const t = e.time - latency();
    let best = null;
    for (const x of run.expected) {
      const err = t - x.t;
      if (Math.abs(err) < Math.min(0.17, run.eighth * 0.5) && (!best || Math.abs(err) < Math.abs(best.err))) best = { x, err };
    }
    if (best && typeof best.x.err !== 'number') { best.x.err = best.err; mark(best.x.i, best.err); } else if (t > run.start - 0.1 && t < run.end) run.extra += 1;
  });
  $('#rd-go', el).onclick = async () => {
    if (run) { halt(); rig.stop(); hush(); $('#rd-go span', el).textContent = 'Empezar'; return; }
    if (await rig.start()) { $('#rd-go span', el).textContent = 'Parar'; begin(false); }
  };
  $('#rd-demo', el).onclick = async () => { halt(); rig.stop(); hush(); await audio(); $('#rd-go span', el).textContent = 'Parar'; begin(true); };
  on(el, 'click', '[data-d]', (b) => { if (run) return; speed = Math.max(40, Math.min(180, speed + Number(b.dataset.d))); $('#rd-bpm', el).textContent = speed; });
  return () => { halt(); rig.kill(); hush(); };
}

/* ---------- Acordes al azar ---------- */

export function flashcards(el, { chords, rounds = 10, onDone = () => {} }) {
  let left = [];
  let current = null;
  let shownAt = 0;
  let times = [];
  let slow = [];
  mount(el, html`<div class="ex">
    <div class="flash"><b>?</b><div class="flash-pic"></div></div>
    <p class="say" aria-live="polite">Te digo un acorde y lo tocas de memoria. ${rounds} rondas.</p>
    <div class="row"><button class="btn" id="fc-go">${icon('mic')}<span>Empezar</span>${METER}</button><button class="btn quiet" id="fc-see" hidden>Ver postura</button></div></div>`);
  const next = () => {
    if (times.length >= rounds) {
      rig.stop();
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      slow.sort((a, b) => b.t - a.t);
      $('.flash b', el).textContent = `${avg.toFixed(1)} s`;
      mount($('.flash-pic', el), '');
      $('#fc-see', el).hidden = true;
      $('#fc-go span', el).textContent = 'Otra vez';
      say(el, `Media por acorde. El que más te costó: ${cn(slow[0].c)}.`, 'hit');
      onDone({ avg });
      return;
    }
    if (!left.length) left = [...chords].sort(() => Math.random() - 0.5);
    let c = left.pop();
    if (current && chordId(c) === chordId(current) && left.length) { left.unshift(c); c = left.pop(); }
    current = c;
    shownAt = performance.now();
    $('.flash b', el).textContent = cn(c);
    mount($('.flash-pic', el), '');
  };
  const rig = micRig(el, (e) => {
    if (e.type !== 'chord' || !current || times.length >= rounds) return;
    const v = mainVoicing(current);
    const r = hearChord(e.act, v, current);
    if (!r.close) { say(el, advice(r, v, current), 'miss'); return; }
    const t = (performance.now() - shownAt) / 1000;
    times.push(t);
    slow.push({ c: current, t });
    addClean(chordId(current));
    say(el, `Bien, ${t.toFixed(1)} s. ${times.length} de ${rounds}.`, 'hit');
    next();
  });
  $('#fc-see', el).onclick = () => { if (current) mount($('.flash-pic', el), chordDiagram(current, mainVoicing(current))); };
  $('#fc-go', el).onclick = async () => {
    if (rig.live) { rig.stop(); $('#fc-go span', el).textContent = 'Empezar'; return; }
    times = []; slow = []; left = []; current = null;
    if (await rig.start()) { $('#fc-go span', el).textContent = 'Parar'; $('#fc-see', el).hidden = false; say(el, 'Rasguea el acorde que ves.'); next(); }
  };
  return () => rig.kill();
}

/* ---------- Afinador ---------- */

export function tuner(el, { onDone = () => {} } = {}) {
  let locked = null;
  let recent = [];
  let steady = 0;
  let lastHeard = 0;
  const done = new Set();
  mount(el, html`<div class="ex tuner">
    <div class="dial"><div class="dial-note"><b>–</b><span>Pulsa una cuerda</span></div>
      <div class="scale" aria-hidden="true">${Array.from({ length: 21 }, (_, i) => html`<i class="${i === 10 ? 'mid' : i % 5 === 0 ? 'big' : ''}"></i>`)}<div class="needle"></div></div>
      <div class="ends"><span>Baja: tensa</span><span>Alta: afloja</span></div></div>
    <div class="pegs">${TUNING.map((m, s) => html`<button data-s="${s}" aria-pressed="false"><b>${openName(s)}</b><span>${6 - s}</span></button>`)}</div>
    <p class="say" aria-live="polite">Detecto la cuerda sola. Si está muy desafinada, toca su botón para fijarla y oír cómo debe sonar.</p>
    <div class="row"><button class="btn" id="tu-go">${icon('mic')}<span>Afinar</span>${METER}</button></div></div>`);
  const dial = $('.dial', el);
  const rig = micRig(el, (e) => {
    if (e.type !== 'level') return;
    if (!e.pitch || e.pitch.clarity < 0.88) {
      if (now() - lastHeard > 1.2) { recent = []; steady = 0; dial.dataset.on = ''; }
      return;
    }
    lastHeard = now();
    const heard = freqToMidi(e.pitch.freq);
    const s = locked ?? TUNING.reduce((b, m, i) => (Math.abs(m - heard) < Math.abs(TUNING[b] - heard) ? i : b), 0);
    if (recent.length && recent[0].s !== s) { recent = []; steady = 0; }
    recent.push({ s, cents: (heard - TUNING[s]) * 100 });
    if (recent.length > 6) recent.shift();
    const cents = recent.map((r) => r.cents).sort((a, b) => a - b)[recent.length >> 1];
    const good = Math.abs(cents) <= 5;
    dial.dataset.on = good ? 'good' : 'off';
    dial.style.setProperty('--x', Math.max(-50, Math.min(50, cents)) / 50);
    $('.dial-note b', el).textContent = openName(s);
    $('.dial-note span', el).textContent = good ? 'Afinada' : Math.abs(cents) > 90 ? `Cuerda ${6 - s}: muy ${cents < 0 ? 'baja' : 'alta'}` : `Cuerda ${6 - s}: ${Math.abs(Math.round(cents))} centésimas ${cents < 0 ? 'baja' : 'alta'}`;
    $$('.pegs button', el).forEach((b, i) => b.classList.toggle('now', i === s));
    steady = good ? steady + 1 : 0;
    if (steady === 10 && !done.has(s)) {
      done.add(s);
      $(`.pegs [data-s="${s}"]`, el).classList.add('done');
      say(el, done.size === 6 ? 'Las seis cuerdas están afinadas.' : `Cuerda ${6 - s} afinada. ${done.size === 5 ? 'Queda una.' : `Quedan ${6 - done.size}.`}`, 'hit');
      if (done.size === 6) onDone({});
    }
  });
  on(el, 'click', '.pegs button', (b) => {
    const s = Number(b.dataset.s);
    locked = locked === s ? null : s;
    recent = []; steady = 0;
    $$('.pegs button', el).forEach((x, i) => x.setAttribute('aria-pressed', String(i === locked)));
    if (locked !== null) { playNote(TUNING[s]); say(el, `Fijada la cuerda ${6 - s} (${openName(s)}, ${midiToFreq(TUNING[s]).toFixed(1)} Hz). Tócala de nuevo para soltarla.`); }
  });
  $('#tu-go', el).onclick = async () => {
    if (rig.live) { rig.stop(); dial.dataset.on = ''; $('#tu-go span', el).textContent = 'Afinar'; return; }
    if (await rig.start()) { $('#tu-go span', el).textContent = 'Parar'; say(el, 'Pulsa una cuerda y déjala sonar.'); }
  };
  return () => { rig.kill(); hush(); };
}
