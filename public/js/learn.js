// Leer acordes sin micrófono: preguntas, armar posturas en la pantalla, ponerles nombre y descifrar símbolos.
import { hush, playNote, playVoicing } from './audio.js';
import { board } from './board.js';
import { mainVoicing, makeVoicing } from './chords.js';
import { chordDiagram } from './diagram.js';
import { QUIZZES } from './data/quizzes.js';
import { TUNING, chordId, mod12, parseChord } from './music.js';
import { MEANING, explain, fretText, identify, intervalName, judgeShape, parseFrets, roles } from './names.js';
import { state } from './store.js';
import { $, $$, big, cn, cnLong, html, icon, lens, mount, nn, nnIn, on, panel, raw, say, setLabel, side, upper } from './ui.js';

const FINGER = ['', 'índice', 'medio', 'anular', 'meñique'];
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a.at(-1)}`);
const midiOf = (frets) => frets.map((f, s) => (f < 0 ? null : TUNING[s] + f));
const fingersOn = (v) => new Set(v.fingers.filter(Boolean)).size;
const leds = (n, done, bad = new Set()) => html`<span class="reps" role="img" aria-label="${done} de ${n}">${Array.from({ length: n }, (_, i) => html`<i class="${bad.has(i) ? 'mal' : i < done ? 'on' : ''}"></i>`)}</span>`;

/* ---------- Preguntas ---------- */

export function quiz(el, { set, questions = QUIZZES[set].questions, onDone = () => {} }) {
  const total = questions.length;
  let queue = questions.map((q) => ({ q, first: true }));
  let right = 0;
  let solved = 0;
  let order = [];
  const face = (o) => (o.c ? html`<b class="simbolo">${cn(parseChord(o.c))}</b>` : o.l ? upper(cnLong(parseChord(o.l))) : o.d ? chordDiagram(parseChord(o.d), mainVoicing(parseChord(o.d)), { bare: true }) : o.t.length < 3 ? html`<b class="simbolo">${o.t}</b>` : o.t);
  const chordOf = (q) => { const x = q.name || q.diagram || q.long || q.options[0].c || q.options[0].l; return x ? parseChord(x) : null; };
  const show = () => {
    const { q } = queue[0];
    // «A la izquierda» se invierte en los diagramas para zurdos.
    const options = q.lefty && state.settings.lefty ? [q.options[1], q.options[0], ...q.options.slice(2)] : q.options;
    order = options.map((o, i) => ({ o, ok: i === 0 })).sort(() => Math.random() - 0.5);
    const kind = options[0].d ? 'dibujos' : options[0].c ? 'simbolos' : 'textos';
    mount(el, html`<div class="ex quiz"><section class="crema pregunta"><div class="cabeza-q"><h3>${q.q}</h3>${leds(total, solved)}</div>
        ${q.name ? big(cn(parseChord(q.name))) : q.long ? html`<p class="largo">${upper(cnLong(parseChord(q.long)))}</p>` : q.diagram ? chordDiagram(parseChord(q.diagram), mainVoicing(parseChord(q.diagram)), { bare: true }) : ''}</section>
      <div class="opciones ${kind}" role="group" aria-label="Respuestas">${order.map((x, i) => html`<button class="btn quiet opcion" data-o="${i}" ${x.o.d ? raw(`aria-label="Dibujo ${i + 1}"`) : ''}>${face(x.o)}</button>`)}</div>
      ${panel({ text: 'Elige una respuesta.', mic: false })}
      <button class="btn big ancho" id="qz-next" disabled>${queue.length === 1 ? 'Terminar' : 'Continuar'}</button></div>`);
  };
  const answer = (b) => {
    const x = order[Number(b.dataset.o)];
    const item = queue[0];
    if (item.done) return;
    item.done = true;
    $$('.opcion', el).forEach((n, i) => { n.disabled = true; if (order[i].ok) n.classList.add('bien'); });
    if (x.ok) {
      if (item.first) right += 1;
      solved += 1;
      const c = chordOf(item.q);
      if (c) playVoicing(mainVoicing(c).midi);
    } else { b.classList.add('mal'); item.again = true; }
    const ok = order.find((n) => n.ok).o;
    const what = ok.c ? cn(parseChord(ok.c)) : ok.l ? cnLong(parseChord(ok.l)) : ok.t || cn(parseChord(ok.d));
    say(el, x.ok ? `Bien. ${item.q.why || ''}` : `No es esa. ${item.q.why || `Era ${what}.`} Te la repito al final.`, x.ok ? 'hit' : 'miss');
    mount($('.pregunta .reps', el).parentElement, html`<h3>${item.q.q}</h3>${leds(total, solved)}`);
    const next = $('#qz-next', el);
    next.disabled = false;
    if (item.again) next.textContent = 'Continuar';
    next.focus({ preventScroll: true });
  };
  const next = () => {
    const item = queue.shift();
    if (item.again) queue.push({ q: item.q, first: false });
    if (queue.length) { show(); return; }
    const all = right === total;
    mount(el, html`<div class="ex quiz">${panel({ name: `${right}/${total}`, text: all ? 'Todas a la primera. Ya sabes leerlo.' : 'Acertadas a la primera. Las demás las has corregido.', mic: false })}<button class="btn quiet ancho" id="qz-again">Repetir</button></div>`);
    $('.say', el).dataset.tone = 'hit';
    $('#qz-again', el).onclick = () => { queue = questions.map((q) => ({ q, first: true })); right = 0; solved = 0; show(); };
    onDone({ right, total });
  };
  on(el, 'click', '.opcion', answer);
  on(el, 'click', '#qz-next', next);
  show();
  return hush;
}

/* ---------- Arma el acorde ---------- */

/** Consejo tras una postura equivocada; al segundo intento ya dice el traste. */
export function shapeAdvice(r, chord, frets, tries) {
  const d = r.target.diffs;
  const where = (x) => (x.want < 0 ? `la ${6 - x.s} no suena` : x.want === 0 ? `la ${6 - x.s} va al aire` : `la ${6 - x.s} va en el traste ${x.want}`);
  const strings = d.map((x) => 6 - x.s).sort((a, b) => b - a);
  const check = tries > 1 ? `Cuerdas: ${list(d.slice(0, 3).map(where))}.` : `Revisa ${strings.length === 1 ? 'la cuerda' : 'las cuerdas'} ${list(strings)}.`;
  if (r.why === 'vacio') return 'Faltan los dedos. Toca el mástil donde irían.';
  if (r.why === 'bajo') return `Casi. Las notas son de ${cn(chord)}, pero la más grave es ${nn(r.bass)} y tiene que ser ${nn(chord.bass ?? chord.root)}. ${check}`;
  if (r.why === 'mano') return `Suena a ${cn(chord)}. Pero esa postura no cabe en una mano: junta los dedos.`;
  const heard = identify(frets).results[0];
  const other = heard && !heard.missing.length && chordId(heard.chord) !== chordId(chord) ? `Así suena ${cn(heard.chord)}.` : 'Todavía no.';
  return `${other} ${check}`;
}

/**
 * Pide acordes y el usuario los coloca. `mode`: 'memoria' (solo el nombre), 'copia' (con el dibujo delante)
 * o 'cifras' (escrito x02210).
 */
export function buildDrill(el, { chords, mode = 'memoria', onDone = () => {}, onNext = null }) {
  let at = 0;
  let tries = 0;
  let helped = false;
  let solved = false;
  const clean = [];
  const chord = () => parseChord(chords[at]);
  mount(el, html`<div class="ex armar"><div id="ba-top"></div><div id="ba"></div>
    <div class="mandos">${side('ba-hint', 'Pista', 'pista')}${lens('ba-ok', 'Comprobar', { ic: 'ok' })}${side('ba-hear', 'Cómo suena', 'sonar', { right: true })}</div>
    <p class="hint center">Toca para pisar una cuerda. Arriba, cambia entre ○ y ×. Desliza de lado para una cejilla.</p></div>`);
  const need = Math.max(...chords.map((n) => { const v = mainVoicing(parseChord(n)); return Math.max(...v.frets) - (v.baseFret - 1); }));
  const b = board($('#ba', el), { rows: Math.max(4, need), onChange: () => { if (!solved && $('.say', el).dataset.tone === 'miss') ask(); } });
  const top = () => {
    const c = chord();
    const v = mainVoicing(c);
    mount($('#ba-top', el), panel({ name: mode === 'cifras' ? fretText(v.frets) : cn(c), text: '', mic: false, extra: html`<span class="de">${at + 1} de ${chords.length}</span>${leds(chords.length, clean.length, new Set(clean.flatMap((x, i) => (x ? [] : [i]))))}` }));
    if (mode === 'copia') $('.lee', el).insertAdjacentHTML('beforeend', String(chordDiagram(c, v, { bare: true })));
  };
  const ask = () => say(el, mode === 'cifras' ? 'Ponlo en el mástil. De la cuerda 6 a la 1.' : mode === 'copia' ? 'Copia el dibujo. Dedos, ○ y ×.' : `${upper(cnLong(chord()))}. Ponlo de memoria.`);
  const start = () => {
    tries = 0; helped = false; solved = false;
    const v = mainVoicing(chord());
    top();
    b.lock(false);
    b.set([0, 0, 0, 0, 0, 0], { at: v.baseFret, quiet: true });
    setLabel(el, 'ba-ok', 'Comprobar', 'ok');
    $('#ba-hint', el).disabled = false;
    ask();
  };
  const win = (r) => {
    solved = true;
    const first = tries === 1 && !helped;
    clean[at] = first;
    top();
    b.mark(b.frets.map((f) => (f < 0 ? null : { state: 'ok' })), { withFingers: true, vibrate: true });
    b.lock(true);
    playVoicing(midiOf(b.frets));
    const c = chord();
    const notes = list(roles(c).map((n) => nnIn(c, n.pc)));
    say(el, mode === 'cifras' ? `Es ${cn(c)}. ${upper(cnLong(c))}: ${notes}.` : r.main ? `Eso es. Sus notas son ${notes}.` : `También vale. Es otra forma de tocar ${cn(c)}.`, 'hit');
    $('#ba-hint', el).disabled = true;
    setLabel(el, 'ba-ok', at < chords.length - 1 || onNext ? 'Siguiente' : 'Terminar', 'sigue');
  };
  const finish = () => {
    const good = clean.filter(Boolean).length;
    mount(el, html`<div class="ex">${panel({ name: `${good}/${chords.length}`, text: good === chords.length ? 'Todos a la primera. Ahora prueba con la guitarra de verdad.' : 'Sin ayuda y a la primera. Repite hasta que salgan todos.', mic: false })}<button class="btn quiet ancho" id="ba-again">Repetir</button></div>`);
    $('.say', el).dataset.tone = 'hit';
    let redo = null;
    $('#ba-again', el).onclick = () => { redo = buildDrill(el, { chords, mode, onDone, onNext }); };
    onDone({ good, total: chords.length });
    return () => redo?.();
  };
  $('#ba-ok', el).onclick = () => {
    if (solved) {
      if (at < chords.length - 1) { at += 1; start(); } else if (onNext) onNext({ first: clean[at] });
      else finish();
      return;
    }
    tries += 1;
    const c = chord();
    const frets = b.frets;
    let r = judgeShape(frets, c);
    // Copiando o leyendo cifras cuenta la postura exacta, no otra equivalente.
    if (mode !== 'memoria') {
      const v = mainVoicing(c);
      const diffs = v.frets.map((want, s) => ({ s, want, got: frets[s] })).filter((x) => x.want !== x.got);
      r = diffs.length ? { ok: false, why: frets.some((f) => f > 0) ? 'copia' : 'vacio', target: { voicing: v, diffs } } : { ...r, ok: true, main: true };
    }
    if (r.ok) { win(r); return; }
    b.mark(frets.map((_, s) => (r.target.diffs.some((x) => x.s === s) ? { state: 'aire' } : null)));
    say(el, shapeAdvice(r, c, frets, tries), 'miss');
  };
  $('#ba-hint', el).onclick = () => {
    const frets = b.frets;
    const { target } = judgeShape(frets, chord());
    const v = mode === 'memoria' ? target.voicing : mainVoicing(chord());
    // Primero los dedos, luego las cuerdas que no suenan.
    const s = [0, 1, 2, 3, 4, 5].filter((i) => v.frets[i] !== frets[i]).sort((x, y) => (v.frets[y] > 0) - (v.frets[x] > 0))[0];
    helped = true;
    if (s === undefined) { say(el, 'Ya está. Pulsa «Comprobar».', 'hit'); return; }
    frets[s] = v.frets[s];
    b.set(frets, { at: b.base, quiet: true });
    b.mark(frets.map((_, i) => (i === s ? { state: 'ok' } : null)));
    say(el, v.frets[s] < 0 ? `Cuerda ${6 - s}. No se toca, por eso lleva una ×.` : v.frets[s] === 0 ? `Cuerda ${6 - s}. Suena al aire.` : `Cuerda ${6 - s}, traste ${v.frets[s]}. Va con el ${FINGER[v.fingers[s]]}.`);
  };
  $('#ba-hear', el).onclick = () => playVoicing(mainVoicing(chord()).midi, { arpeggio: true });
  start();
  return hush;
}

/* ---------- ¿Qué acorde es? ---------- */

export function identifier(el, { onPractice }) {
  let current = null;
  mount(el, html`<div class="ex">${panel({ name: '?', text: 'Pon los dedos. Te digo qué acorde es.', mic: false })}<div id="id-b"></div>
    <div class="fila-pos"><label class="campo-pos" for="id-t"><span>Escríbela</span><input id="id-t" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="20" placeholder="x32010" aria-describedby="id-h"></label>
      <div class="stepper" role="group" aria-label="Primer traste"><span>Traste</span><button data-m="-1" aria-label="Bajar la mano un traste">${icon('menos')}</button><output id="id-f">1</output><button data-m="1" aria-label="Subir la mano un traste">${icon('mas')}</button></div></div>
    <div class="mandos">${side('id-x', 'Borrar', 'borrar')}${lens('id-p', 'Oír', { ic: 'sonar', size: 92 })}${side('id-go', 'Practicar', 'mic', { right: true })}</div>
    <div id="id-more"></div>
    <p class="hint" id="id-h">Al escribir, una cifra por cuerda, de la 6 a la 1: el traste, 0 al aire o x si no suena. Con trastes de dos cifras, separa con espacios.</p></div>`);
  const text = $('#id-t', el);
  const read = (frets, typed = false) => {
    const r = identify(frets);
    const v = makeVoicing(frets);
    const best = r.results[0];
    current = best && v ? { chord: best.chord, voicing: v } : null;
    $('#id-f', el).textContent = b.base;
    if (!typed) text.value = fretText(frets);
    $('#id-go', el).disabled = !current;
    const c = best?.chord;
    const name = c ? cn(c) : '?';
    $('.nota', el).outerHTML = String(big(name));
    if (best) {
      const gone = best.missing.length ? ` Le ${best.missing.length > 1 ? 'faltan' : 'falta'} ${list(best.missing.map((x) => nnIn(c, x)))}, pero se entiende.` : '';
      say(el, `${upper(cnLong(c))}. ${list(r.notes.map((x) => nnIn(c, x)))}.${gone}${v ? '' : ' No cabe en una mano: harían falta más de cuatro dedos.'}`, 'hit');
    } else if (!r.notes.length) say(el, 'No suena ninguna cuerda. Deja alguna sin ×.');
    else if (r.notes.length === 1) say(el, `Solo suena ${nn(r.notes[0])}. Un acorde lleva al menos dos notas distintas.`);
    else if (r.notes.length === 2) say(el, `Son dos notas. ${nn(r.notes[0])} y ${nn(r.notes[1])}: ${intervalName(...r.notes)}.`);
    else {
      const out = r.near.extra.map((pc) => 6 - frets.findIndex((f, s) => f >= 0 && mod12(TUNING[s] + f) === pc));
      const fix = [out.length ? `sobra ${out.length === 1 ? 'la nota de la cuerda' : 'lo que suena en las cuerdas'} ${list(out)}` : '', r.near.missing.length ? `falta ${list(r.near.missing.map((x) => nnIn(r.near.chord, x)))}` : ''].filter(Boolean).join(' y ');
      say(el, `No tiene un nombre habitual. Se parece a ${cn(r.near.chord)}: ${fix}.`, 'miss');
    }
    const others = r.results.slice(1, 4);
    mount($('#id-more', el), best ? html`<section class="crema detalle"><h3>Sus notas</h3><ul class="papeles">${roles(c).map((n) => html`<li class="${best.missing.includes(n.pc) ? 'falta' : ''}"><b>${nnIn(c, n.pc)}</b><span>${n.role}${best.missing.includes(n.pc) ? ', no suena' : ''}</span></li>`)}</ul>
      <h3>Qué dice el nombre</h3><dl class="partes">${explain(c, state.settings.latin).map((p) => html`<div><dt>${p.sign || '–'}</dt><dd><b>${p.name}</b> ${p.text}</dd></div>`)}</dl>
      ${others.length ? html`<h3>También se puede llamar</h3><p class="chips">${others.map((x) => html`<i>${cn(x.chord)}</i>`)}</p>` : ''}</section>` : '');
  };
  const b = board($('#id-b', el), { rows: 4, onChange: (f) => read(f) });
  $('#id-go', el).disabled = true;
  text.oninput = () => {
    const f = parseFrets(text.value);
    if (f) { b.set(f, { quiet: true }); read(f, true); } else if (text.value.replace(/[\s,.-]/g, '').length >= 6) say(el, 'No lo entiendo. Son seis posiciones, como x32010.', 'miss');
  };
  on(el, 'click', '[data-m]', (x) => { b.slide(Number(x.dataset.m)); $('#id-f', el).textContent = b.base; });
  $('#id-x', el).onclick = () => {
    b.clear();
    current = null;
    text.value = '';
    $('.nota', el).outerHTML = String(big('?'));
    say(el, 'Pon los dedos. Te digo qué acorde es.');
    mount($('#id-more', el), '');
    $('#id-go', el).disabled = true;
  };
  $('#id-p', el).onclick = () => { b.mark(null, { withFingers: true, vibrate: true }); playVoicing(midiOf(b.frets)); };
  $('#id-go', el).onclick = () => { if (current) onPractice(current.chord, current.voicing); };
  return hush;
}

/* ---------- Piezas de la guía ---------- */

const LETTERS = [['A', 9], ['B', 11], ['C', 0], ['D', 2], ['E', 4], ['F', 5], ['G', 7]];
const LATIN = { A: 'La', B: 'Si', C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol' };
export function letterGrid(el) {
  mount(el, html`<div class="crema letras">${LETTERS.map(([k, pc]) => html`<button data-pc="${pc}"><b class="nota">${k}</b><span>${LATIN[k]}</span></button>`)}</div>`);
  on(el, 'click', '[data-pc]', (b) => playNote(48 + Number(b.dataset.pc)));
}

const PARTS = [
  ['cuerdas', 'C', '.string', 'Las líneas de arriba abajo', 'Son las seis cuerdas. La más gruesa, la 6, queda a la izquierda.'],
  ['trastes', 'C', '.fret', 'Las líneas de lado a lado', 'Son los trastes. El primer hueco es el traste 1, el segundo es el 2.'],
  ['cejuela', 'C', '.nut', 'La línea gruesa de arriba', 'Es la cejuela, donde empieza el mástil.'],
  ['dedos', 'C', '.dot, .finger', 'Los puntos con número', 'Dónde pisar y con qué dedo: 1 índice, 2 medio, 3 anular, 4 meñique.'],
  ['aire', 'C', '.open', 'El círculo vacío', 'Esa cuerda suena al aire, sin pisarla.'],
  ['equis', 'C', '.mute', 'La ×', 'Esa cuerda no se toca.'],
  ['cejilla', 'F', '.barre', 'La barra', 'Una cejilla: el índice pisa varias cuerdas a la vez.'],
  ['numero', 'C#m', '.base', 'El número al lado', 'El traste donde empieza el dibujo. Aquí, el 4.'],
];
export function diagramParts(el) {
  const show = (k) => {
    const [, name, sel, title, text] = PARTS.find((p) => p[0] === k);
    const c = parseChord(name);
    mount(el, html`<div class="crema partes-dib"><div class="dibujo">${chordDiagram(c, mainVoicing(c), { bare: true })}</div>
      <div class="explica" aria-live="polite"><h3>${title}</h3><p>${text.replace('a la izquierda', state.settings.lefty ? 'a la derecha' : 'a la izquierda')}</p></div>
      <div class="leyenda" role="group" aria-label="Partes del dibujo">${PARTS.map((p) => html`<button data-p="${p[0]}" aria-pressed="${p[0] === k}">${({ cuerdas: 'Cuerdas', trastes: 'Trastes', cejuela: 'Cejuela', dedos: 'Dedos', aire: '○', equis: '×', cejilla: 'Cejilla', numero: '4' })[p[0]]}</button>`)}</div></div>`);
    $('.chord-svg', el).classList.add('foco');
    $$(sel, $('.dibujo', el)).forEach((n) => n.classList.add('luz'));
  };
  on(el, 'click', '[data-p]', (b) => { const k = b.dataset.p; show(k); $(`[data-p="${k}"]`, el).focus({ preventScroll: true }); });
  show('cuerdas');
}

export function decoder(el, { value = 'F#m7' } = {}) {
  mount(el, html`<div class="crema descifra"><label for="de-q">Escribe un acorde</label><input id="de-q" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="24" value="${value}"><div class="chips">${['Am', 'Bb', 'G7', 'Cmaj7', 'Dsus4', 'D/F#'].map((n) => html`<button data-x="${n}">${cn(parseChord(n))}</button>`)}</div><div id="de-o" aria-live="polite"></div></div>`);
  let chord = null;
  const read = () => {
    const t = $('#de-q', el).value.trim();
    const c = t ? parseChord(t) || parseChord(t[0].toUpperCase() + t.slice(1)) : null;
    if (!c || !mainVoicing(c)) { if (t) mount($('#de-o', el), html`<p>No reconozco ese acorde. Prueba con Am, G7 o Rem.</p>`); return; }
    chord = c;
    mount($('#de-o', el), html`<div class="junto"><div>${big(cn(c))}<p class="largo">${upper(cnLong(c))}</p></div><button class="icon-btn" id="de-p" aria-label="Oír ${cn(c)}">${icon('sonar')}</button></div>
      <dl class="partes">${explain(c, state.settings.latin).map((p) => html`<div><dt>${p.sign || '–'}</dt><dd><b>${p.name}</b> ${p.text}</dd></div>`)}</dl>
      <h3>Sus notas</h3><ul class="papeles">${roles(c).map((n) => html`<li><b>${nnIn(c, n.pc)}</b><span>${n.role}</span></li>`)}</ul>`);
  };
  $('#de-q', el).oninput = read;
  on(el, 'click', '[data-x]', (b) => { $('#de-q', el).value = b.dataset.x; read(); });
  on(el, 'click', '#de-p', () => playVoicing(mainVoicing(chord).midi, { arpeggio: true }));
  read();
}

/** Lista de signos con su significado y un botón para oírlos en Do. */
export function signList(el, suffixes) {
  // Con nombres largos la explicación va debajo del signo, no al lado.
  mount(el, html`<ul class="crema signos${suffixes.some((s) => cn({ root: 0, suffix: s, bass: null }).length > 6) ? ' debajo' : ''}">${suffixes.map((s) => { const c = { root: 0, suffix: s, bass: null, flat: false }; return html`<li><button data-s="${s}" aria-label="Oír ${cnLong(c)}"><b class="simbolo">${cn(c)}</b>${icon('sonar')}</button><p><b>${upper(MEANING[s][0])}.</b> ${MEANING[s][1]} <em>${MEANING[s][2]}</em></p></li>`; })}</ul>`);
  on(el, 'click', '[data-s]', (b) => playVoicing(mainVoicing({ root: 0, suffix: b.dataset.s, bass: null }).midi, { arpeggio: true }));
}
