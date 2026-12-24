// Ejercicios que escuchan. Cada uno pinta en `el`, avisa con onDone(resultado) y devuelve su limpieza.
import { clickAt, audio, hush, keepAwake, latency, listen, now, playNote, playVoicing, strumAt } from './audio.js';
import { mainVoicing } from './chords.js';
import { verifyVoicing } from './dsp.js';
import { judgeNote } from './listener.js';
import { TUNING, chordId, freqToMidi, mod12 } from './music.js';
import { CHANGE_GOAL, addClean, pairKey, recordChanges, state } from './store.js';
import { PATTERNS, SEQUENCES } from './data/sequences.js';
import { chordDiagram, fretboard, describe, neck, openName, patternSlots, rowsFor, tab } from './diagram.js';
import { $, $$, big, cn, frame, html, icon, knob, lens, micMessage, mount, nn, nnIn, on, panel, raw, say, setLabel, side } from './ui.js';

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
        say(el, micMessage(e), 'miss');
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

const dots = (n, done) => html`<span class="reps" role="img" aria-label="${done} de ${n}">${Array.from({ length: n }, (_, i) => html`<i class="${i < done ? 'on' : ''}"></i>`)}</span>`;

/* ---------- Un acorde, varias veces limpio ---------- */

const picture = (chord, voicing, states, wave = false) => fretboard(voicing, { rows: rowsFor(voicing), states, wave, label: describe(chord, voicing) });

export function chordCheck(el, { chord, voicing = mainVoicing(chord), reps = 3, capo = 0, onDone = () => {}, onStrings = null }) {
  let clean = 0;
  let finished = false;
  const count = voicing.midi.filter((m) => m !== null).length;
  mount(el, html`<div class="ex">
    ${panel({ name: cn(chord), text: `Rasguea una vez. Deja sonar ${count === 6 ? 'las seis cuerdas' : `desde la cuerda ${6 - voicing.frets.findIndex((f) => f >= 0)}`}.`, extra: html`<span class="ex-count"></span>` })}
    <div class="ex-pic"></div>
    <div class="mandos">${side('cc-play', 'Cómo suena', 'sonar')}${lens('cc-go', 'Escucha')}${onStrings ? side('cc-una', 'Una a una', 'cuerdas', { right: true }) : ''}</div></div>`);
  const draw = (states, wave = false) => {
    mount($('.ex-pic', el), picture(chord, voicing, states, wave));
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
    draw(r.strings, r.ok);
    say(el, r.ok && clean < reps ? `${advice(r, voicing, chord)} ${reps - clean === 1 ? 'Una más.' : `Faltan ${reps - clean}.`}` : advice(r, voicing, chord), r.ok ? 'hit' : 'miss');
    if (clean >= reps) {
      finished = true;
      say(el, `${cn(chord)} dominado: ${reps} rasgueos limpios.`, 'hit');
      rig.stop();
      setLabel(el, 'cc-go', 'Repetir');
      onDone({ clean });
    }
  });
  $('#cc-go', el).onclick = async () => {
    if (rig.live) { rig.stop(); setLabel(el, 'cc-go', 'Escucha'); return; }
    if (finished) { finished = false; clean = 0; draw(null); }
    if (await rig.start()) { setLabel(el, 'cc-go', 'Parar'); say(el, `Te escucho. Rasguea ${cn(chord)}.`); }
  };
  $('#cc-play', el).onclick = () => playVoicing(voicing.midi.map((m) => (m === null ? null : m + capo)), { arpeggio: true });
  if (onStrings) $('#cc-una', el).onclick = onStrings;
  return () => { rig.kill(); hush(); };
}

/** Un acorde con los dos modos: rasgueo completo o cuerda por cuerda. */
export function chordPractice(el, { start = 'todo', ...opts }) {
  let cleanup = null;
  const open = (m) => {
    cleanup?.();
    cleanup = m === 'una' ? stringCheck(el, { ...opts, onDone: start === 'una' ? opts.onDone : undefined, onStrum: () => open('todo') }) : chordCheck(el, { ...opts, onDone: start === 'todo' ? opts.onDone : undefined, onStrings: () => open('una') });
  };
  open(start);
  return () => cleanup?.();
}

/* ---------- Cuerda por cuerda ---------- */

export function stringCheck(el, { chord, voicing = mainVoicing(chord), capo = 0, onDone = () => {}, onStrum = null }) {
  const order = voicing.midi.map((m, s) => (m === null ? -1 : s)).filter((s) => s >= 0);
  const states = voicing.midi.map(() => ({ state: '' }));
  let at = 0;
  mount(el, html`<div class="ex">
    ${panel({ name: cn(chord), text: `Cuerda por cuerda. Pon la postura y empieza por la ${6 - order[0]}.` })}
    <div class="ex-pic"></div>
    <div class="mandos">${onStrum ? side('sc-all', 'Todas a la vez', 'acordes') : ''}${lens('sc-go', 'Revisar')}${side('sc-skip', 'Siguiente', 'saltar', { right: true, hidden: true })}</div></div>`);
  const draw = () => mount($('.ex-pic', el), picture(chord, voicing, states));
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
    setLabel(el, 'sc-go', 'Repetir');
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
    if (rig.live) { rig.stop(); setLabel(el, 'sc-go', 'Revisar'); return; }
    at = 0;
    states.forEach((_, i) => { states[i] = { state: '' }; });
    states[order[0]] = { state: 'now' };
    draw();
    if (await rig.start()) { setLabel(el, 'sc-go', 'Parar'); say(el, `Pulsa solo la cuerda ${6 - order[0]} (${where(order[0])}).`); }
  };
  if (onStrum) $('#sc-all', el).onclick = onStrum;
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
    ${panel({ top: html`<div class="score"><div><b id="cd-n">0</b><span>cambios</span></div><div><b id="cd-t">${seconds}</b><span>segundos</span></div><div><b id="cd-b">${best() || '–'}</b><span>tu récord</span></div></div>`, text: `Un rasgueo por acorde. El reloj arranca con el primero. Meta: ${goal} por minuto.` })}
    <div class="versus">${pair.map((c, i) => html`<figure class="crema" data-i="${i}"><figcaption>${big(cn(c))}</figcaption>${chordDiagram(c, voices[i])}</figure>`)}</div>
    <div class="mandos">${lens('cd-go', 'Empezar')}</div></div>`);
  const paint = () => {
    $$('figure', el).forEach((f, i) => f.classList.toggle('now', running && i === target));
    $('#cd-n', el).textContent = count;
  };
  const finish = () => {
    running = false;
    const rate = Math.round((count * 60) / seconds);
    const top = recordChanges(key, rate);
    rig.stop();
    setLabel(el, 'cd-go', 'Otra vez');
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
    if (running) { running = false; endsAt = 0; rig.stop(); setLabel(el, 'cd-go', 'Empezar'); paint(); return; }
    count = 0; target = 0; endsAt = 0;
    if (await rig.start()) { running = true; setLabel(el, 'cd-go', 'Parar'); say(el, `Empieza con ${cn(pair[0])}.`); paint(); }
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
    ${panel({ text: 'Toca las notas en orden. Te espero hasta que aciertes cada una.' })}
    <div class="ex-neck"></div><div class="ex-tab crema"></div>
    <div class="mandos">${side('nr-play', 'Escuchar', 'sonar')}${lens('nr-go', 'Empezar')}${side('nr-skip', 'Saltar', 'saltar', { right: true, hidden: true })}</div></div>`);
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
    setLabel(el, 'nr-go', 'Repetir');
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
    if (rig.live) { rig.stop(); setLabel(el, 'nr-go', 'Seguir'); $('#nr-skip', el).hidden = true; return; }
    if (at >= notes.length) { at = 0; misses = 0; draw(); }
    if (await rig.start()) { setLabel(el, 'nr-go', 'Parar'); $('#nr-skip', el).hidden = false; say(el, `Empieza: ${place(notes[at])}.`); }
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
    ${panel({ top: patternSlots(p), text: `Toca ${cn(chord)} con el clic. Son ${bars} compases. Con auriculares sale mejor.` })}
    <p class="hint center">La luz bajo cada flecha se mueve a la izquierda si llegas antes y a la derecha si llegas tarde.</p>
    <div class="mandos">${side('rd-demo', 'Escuchar', 'sonar')}${lens('rd-go', 'Empezar')}<div class="lado der de-perilla">${knob('rd-vel', { value: speed, min: 40, max: 180, step: 5, label: 'Pulsos por minuto', size: 62 })}<span><output id="rd-bpm">${speed}</output> bpm</span></div></div></div>`);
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
    setLabel(el, 'rd-go', 'Otra vez');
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
    if (run) { halt(); rig.stop(); hush(); setLabel(el, 'rd-go', 'Empezar'); return; }
    if (await rig.start()) { setLabel(el, 'rd-go', 'Parar'); begin(false); }
  };
  $('#rd-demo', el).onclick = async () => { halt(); rig.stop(); hush(); await audio(); setLabel(el, 'rd-go', 'Parar'); begin(true); };
  $('#rd-vel', el).oninput = (e) => { speed = Number(e.target.value); $('#rd-bpm', el).textContent = speed; };
  // Cambiar la velocidad a media ronda la corta: los golpes ya no valdrían.
  $('#rd-vel', el).onchange = () => { if (run) { halt(); rig.stop(); hush(); setLabel(el, 'rd-go', 'Empezar'); say(el, `Ahora a ${speed}. Pulsa para empezar.`); } };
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
    <div class="flash">${panel({ name: '?', text: `Te digo un acorde y lo tocas. Son ${rounds} rondas.` })}</div><div class="flash-pic"></div>
    <div class="mandos">${lens('fc-go', 'Empezar')}${side('fc-see', 'Ver postura', 'pista', { right: true, hidden: true })}</div></div>`);
  const title = (t) => { $('.flash .nota', el).outerHTML = String(big(t)); };
  const next = () => {
    if (times.length >= rounds) {
      rig.stop();
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      slow.sort((a, b) => b.t - a.t);
      title(`${avg.toFixed(1)} s`);
      mount($('.flash-pic', el), '');
      $('#fc-see', el).hidden = true;
      setLabel(el, 'fc-go', 'Otra vez');
      say(el, `Media por acorde. El que más te costó: ${cn(slow[0].c)}.`, 'hit');
      onDone({ avg });
      return;
    }
    if (!left.length) left = [...chords].sort(() => Math.random() - 0.5);
    let c = left.pop();
    if (current && chordId(c) === chordId(current) && left.length) { left.unshift(c); c = left.pop(); }
    current = c;
    shownAt = performance.now();
    title(cn(c));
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
  $('#fc-see', el).onclick = () => { if (current) mount($('.flash-pic', el), picture(current, mainVoicing(current))); };
  $('#fc-go', el).onclick = async () => {
    if (rig.live) { rig.stop(); setLabel(el, 'fc-go', 'Empezar'); return; }
    times = []; slow = []; left = []; current = null;
    if (await rig.start()) { setLabel(el, 'fc-go', 'Parar'); $('#fc-see', el).hidden = false; say(el, 'Rasguea el acorde que ves.'); next(); }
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
  mount(el, html`<div class="ex tuner"><section class="crema vu" aria-label="Aguja">${meterFace()}<b class="nota" aria-hidden="true">–</b><span class="cents" aria-hidden="true"></span></section>
    <p class="say lectura" aria-live="polite"><strong>Toca el micrófono</strong> <span>Reconozco la cuerda sola</span></p>
    <div class="clavijero">${headstock()}${TUNING.map((m, s) => html`<button class="clavija ${s < 3 ? 'iz' : 'de'}" data-s="${s}" style="--y:${[640, 556, 472, 472, 556, 640][s]}" aria-pressed="false" aria-label="Cuerda ${6 - s}, ${openName(s)}"><i></i><b class="nota" data-l="${openName(s).length}">${openName(s)}</b><em>${icon('ok')}</em></button>`)}${lens('tu-go', 'Afinar', { size: 90 })}</div></div>`);
  const box = $('.tuner', el);
  const strings = $$('.cuerda', el);
  let shown = '';
  // El mensaje solo cambia cuando cambia la instrucción; si no, un lector de pantalla no pararía de hablar.
  const tell = (key, main, more, tone = '') => { if (shown === key) return; shown = key; mount($('.say', el), html`<strong>${main}</strong> <span>${more}</span>`); $('.say', el).dataset.tone = tone; };
  const needle = (cents, on) => { box.dataset.on = on; box.style.setProperty('--g', `${Math.max(-50, Math.min(50, cents)) * 0.96}deg`); };
  const point = (s) => $$('.clavija', el).forEach((b, i) => b.classList.toggle('now', i === s));
  const rig = micRig(el, (e) => {
    if (e.type !== 'level') return;
    if (!e.pitch || e.pitch.clarity < 0.88) {
      if (now() - lastHeard > 1.2) { recent = []; steady = 0; needle(-50, ''); $('.cents', el).textContent = ''; }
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
    needle(cents, good ? 'good' : 'off');
    $('.vu .nota', el).textContent = openName(s);
    $('.cents', el).textContent = Math.abs(cents) > 200 ? '' : `${cents > 0 ? '+' : cents < -0.5 ? '−' : ''}${Math.abs(Math.round(cents))}`;
    point(s);
    const far = Math.abs(cents) > 90 ? 'muy' : 'un poco';
    if (good) tell(`ok${s}`, 'Afinada', `Cuerda ${6 - s}, perfecta`, 'hit');
    else tell(`${s}${cents < 0}${far}`, cents < 0 ? 'Aprieta la clavija' : 'Afloja la clavija', `Cuerda ${6 - s}, suena ${far} ${cents < 0 ? 'grave' : 'aguda'}`);
    steady = good ? steady + 1 : 0;
    if (steady === 10 && !done.has(s)) {
      done.add(s);
      $(`.clavija[data-s="${s}"]`, el).classList.add('done');
      strings[s].classList.add('done', 'vib');
      if (done.size === 6) {
        rig.stop();
        setLabel(el, 'tu-go', 'Repetir', 'mic');
        point(-1);
        strings.forEach((x) => x.classList.add('vib'));
        tell('fin', 'Lista para tocar', 'Las seis cuerdas están en su sitio', 'hit');
        playVoicing([40, 47, 52, 55, 59, 64]);
        onDone({});
      } else tell(`hecha${s}`, 'Afinada', `Cuerda ${6 - s}. ${done.size === 5 ? 'Queda una' : `Quedan ${6 - done.size}`}`, 'hit');
    }
  });
  on(el, 'animationend', '.cuerda', (n) => n.classList.remove('vib'));
  on(el, 'click', '.clavija', (b) => {
    const s = Number(b.dataset.s);
    locked = locked === s ? null : s;
    recent = []; steady = 0;
    $$('.clavija', el).forEach((x, i) => x.setAttribute('aria-pressed', String(i === locked)));
    if (locked === null) { tell('suelta', 'Reconozco la cuerda sola', rig.live ? 'Pulsa una y déjala sonar' : 'Toca el micrófono para empezar'); return; }
    playNote(TUNING[s]);
    strings[s].classList.add('vib');
    $('.vu .nota', el).textContent = openName(s);
    point(s);
    tell(`fija${s}`, `Así suena ${openName(s)}`, `Cuerda ${6 - s} fijada. Tócala otra vez para soltarla`);
  });
  $('#tu-go', el).onclick = async () => {
    if (rig.live) { rig.stop(); needle(-50, ''); setLabel(el, 'tu-go', 'Afinar', 'mic'); tell('pausa', 'En pausa', 'Toca el micrófono para seguir'); return; }
    if (done.size === 6) { done.clear(); $$('.clavija.done, .cuerda.done', el).forEach((n) => n.classList.remove('done')); }
    if (await rig.start()) { setLabel(el, 'tu-go', 'Parar', 'stop'); tell('oye', 'Pulsa una cuerda', 'Una sola, y déjala sonar'); } else shown = '';
  };
  return () => { rig.kill(); hush(); };
}

/** Esfera de la aguja: 50 centésimas a cada lado, con la zona afinada marcada. */
function meterFace() {
  const [cx, cy, r] = [183, 196, 150];
  const at = (c, k) => { const a = (c * 0.96 * Math.PI) / 180; return `${(cx + k * Math.sin(a)).toFixed(1)} ${(cy - k * Math.cos(a)).toFixed(1)}`; };
  const ticks = [];
  for (let c = -50; c <= 50; c += 5) if (c) { const big = c % 25 === 0 ? 20 : c % 10 === 0 ? 12 : 7; ticks.push(`<path d="M${at(c, r)}L${at(c, r + big)}" stroke-width="${big > 7 ? 3 : 1.8}"/>`); }
  return raw(`<svg viewBox="0 0 366 206" aria-hidden="true"><path class="zona" d="M${at(-5, r + 9)}A${r + 9} ${r + 9} 0 0 1 ${at(5, r + 9)}"/><g class="rayas">${ticks.join('')}</g><text x="24" y="146">Floja</text><text x="342" y="146" text-anchor="end">Tensa</text><g class="aguja"><path d="M${cx} ${cy}V${cy - r + 4}"/></g><circle class="eje" cx="${cx}" cy="${cy}" r="67"/><circle class="aro-eje" cx="${cx}" cy="${cy}" r="63"/></svg>`);
}

/** Clavijero visto de frente: 6, 5 y 4 a la izquierda; 3, 2 y 1 a la derecha. */
function headstock() {
  const post = [[136, 640], [145, 556], [154, 472], [236, 472], [245, 556], [254, 640]];
  const nut = [149, 167.4, 185.8, 204.2, 222.6, 241];
  const w = [4.3, 3.6, 2.9, 2.2, 1.7, 1.4];
  return raw(`<svg viewBox="0 410 390 440" aria-hidden="true"><defs><linearGradient id="hs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--pala1)"/><stop offset="1" stop-color="var(--pala2)"/></linearGradient><radialGradient id="hp" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#c0c9cc"/><stop offset="1" stop-color="#6c777c"/></radialGradient><linearGradient id="he" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#8f9a9f"/><stop offset="1" stop-color="#e3e8ea"/></linearGradient><linearGradient id="hw" x1="0" x2="1"><stop offset="0" stop-color="#2a0f0d"/><stop offset=".5" stop-color="#57261d"/><stop offset="1" stop-color="#260c0b"/></linearGradient></defs>${post.map(([, y], i) => `<rect x="${i < 3 ? 82 : 276}" y="${y - 7}" width="32" height="14" rx="3" fill="url(#he)"/>`).join('')}<path d="M104 456C104 432 146 416 195 416 244 416 286 432 286 456L278 640C276 690 254 700 252 736H138C136 700 114 690 112 640Z" fill="url(#hs)" stroke="#fff" stroke-opacity=".28" stroke-width="1.5"/><path d="M138 744H252V850H138Z" fill="url(#hw)"/><path d="M138 800H252" stroke="#e6d3c6" stroke-width="4"/><rect x="135" y="734" width="120" height="11" rx="2.5" fill="#fff4e4"/>${post.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="14" fill="url(#hp)" stroke="#1a1010" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="5" fill="#2a1d1c"/>`).join('')}${post.map(([x, y], i) => `<path class="cuerda ${i < 3 ? 'gruesa' : ''}" d="M${x + (i < 3 ? 9 : -9)} ${y}L${nut[i]} 736V850" stroke-width="${w[i]}"/>`).join('')}</svg>`);
}
