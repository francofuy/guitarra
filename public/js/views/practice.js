import { LESSONS } from '../data/lessons.js';
import { PATTERNS, SEQUENCES } from '../data/sequences.js';
import { randomQuestions } from '../data/quizzes.js';
import { changesDrill, flashcards, noteRun, rhythmDrill } from '../exercises.js';
import { buildDrill, quiz } from '../learn.js';
import { chordId, parseChord } from '../music.js';
import { CLEAN_GOAL, pairKey, state } from '../store.js';
import { $, $$, cn, html, icon, mount, on, raw } from '../ui.js';
import { isDone } from './home.js';

const BASIC = ['Em', 'Am', 'E', 'D', 'A', 'G', 'C', 'Dm', 'G7', 'C7', 'D7', 'A7', 'E7', 'B7', 'Fmaj7', 'F', 'Bm'];
const PAIRS = [['Em', 'Am'], ['E', 'Am'], ['D', 'A'], ['G', 'Em'], ['C', 'Am'], ['G', 'C'], ['G', 'D'], ['Em', 'C'], ['Dm', 'Am'], ['C', 'G7'], ['A7', 'D7'], ['F', 'C'], ['Bm', 'G']];
const LEVELS = { primeros: ['Primeros', ['Em', 'Am', 'E', 'D', 'A']], abiertos: ['Abiertos', ['Em', 'Am', 'E', 'D', 'A', 'G', 'C', 'Dm']], septimas: ['Séptimas', ['G7', 'C7', 'D7', 'A7', 'E7', 'B7', 'Am7', 'Dm7', 'Em7', 'Cmaj7', 'Fmaj7']], cejilla: ['Con cejilla', ['F', 'Bm', 'F#m', 'Bb', 'C#m', 'Fm', 'Gm', 'B', 'Cm']] };
const memory = { where: 'pantalla', level: null, a: 'Em', b: 'Am', pattern: 'negras', chord: 'Em', seq: 'arana' };

const select = (id, label, value, options) => html`<label class="field" for="${id}">${label}<select id="${id}">${options.map(([v, t]) => html`<option value="${v}" ${v === value ? raw('selected') : ''}>${t}</option>`)}</select></label>`;
const chordOptions = () => BASIC.map((n) => [n, cn(parseChord(n))]);

const KINDS = {
  cambios: {
    name: 'Cambios en un minuto', text: 'Lo que más acelera a quien empieza.', icon: 'acordes',
    open(el) {
      let stop = null;
      mount(el, html`<div class="row fields">${select('pa', 'De', memory.a, chordOptions())}${select('pb', 'a', memory.b, chordOptions())}</div><div id="x"></div>
        <h3>Tus marcas</h3><div class="marks crema">${PAIRS.map(([a, b]) => { const v = state.changes[pairKey(chordId(parseChord(a)), chordId(parseChord(b)))] || 0; return html`<button data-pair="${a}|${b}"><span>${cn(parseChord(a))} – ${cn(parseChord(b))}</span><i style="--p:${Math.min(1, v / 60)}"></i><b>${v || '–'}</b></button>`; })}</div>`);
      const run = () => {
        stop?.();
        memory.a = $('#pa', el).value; memory.b = $('#pb', el).value;
        if (memory.a === memory.b) { mount($('#x', el), html`<p class="say" data-tone="miss">Elige dos acordes distintos.</p>`); stop = null; return; }
        stop = changesDrill($('#x', el), { pair: [parseChord(memory.a), parseChord(memory.b)] });
      };
      $('#pa', el).onchange = run; $('#pb', el).onchange = run;
      on(el, 'click', '[data-pair]', (b) => { [$('#pa', el).value, $('#pb', el).value] = b.dataset.pair.split('|'); run(); el.scrollIntoView({ block: 'start' }); });
      run();
      return () => stop?.();
    },
  },
  ritmo: {
    name: 'Ritmo con metrónomo', text: 'Mide si te adelantas o te retrasas.', icon: 'practicar',
    open(el) {
      let stop = null;
      mount(el, html`<div class="row fields">${select('rp', 'Patrón', memory.pattern, Object.entries(PATTERNS).map(([k, p]) => [k, p.name]))}${select('rc', 'Acorde', memory.chord, chordOptions())}</div><div id="x"></div>`);
      const run = () => { stop?.(); memory.pattern = $('#rp', el).value; memory.chord = $('#rc', el).value; stop = rhythmDrill($('#x', el), { pattern: memory.pattern, chord: parseChord(memory.chord), bpm: 70 }); };
      $('#rp', el).onchange = run; $('#rc', el).onchange = run;
      run();
      return () => stop?.();
    },
  },
  notas: {
    name: 'Notas y melodías', text: 'Escalas, arpegios y melodías nota a nota.', icon: 'canciones',
    open(el) {
      let stop = null;
      mount(el, html`<div class="row fields">${select('ns', 'Ejercicio', memory.seq, Object.entries(SEQUENCES).map(([k, s]) => [k, `${s.kind}: ${s.name}`]))}</div><div id="x"></div>`);
      const run = () => { stop?.(); memory.seq = $('#ns', el).value; stop = noteRun($('#x', el), { seq: memory.seq }); };
      $('#ns', el).onchange = run;
      run();
      return () => stop?.();
    },
  },
  arma: {
    name: 'Arma el acorde', text: 'Te digo el nombre y lo pones, aquí o en tu guitarra.', icon: 'mano',
    open(el) {
      let stop = null;
      mount(el, html`<div class="fila-arma"><div class="tabs" role="group" aria-label="Dónde lo pones" style="--n:2">${[['pantalla', 'Pantalla'], ['guitarra', 'Guitarra']].map(([k, t]) => html`<button data-w="${k}">${t}</button>`)}</div><select id="nivel" aria-label="Acordes que entran">${Object.entries(LEVELS).map(([k, [t]]) => html`<option value="${k}">${t}</option>`)}</select></div><div id="w"></div>`);
      const level = $('#nivel', el);
      level.value = startLevel();
      level.onchange = () => { memory.level = level.value; show(); };
      const show = () => {
        stop?.();
        const i = memory.where === 'pantalla' ? 0 : 1;
        $('.tabs', el).style.setProperty('--i', i);
        $$('[data-w]', el).forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
        level.hidden = i === 1;
        stop = (i ? onGuitar : onScreen)(fresh(el, 'w'));
      };
      on(el, 'click', '[data-w]', (b) => { memory.where = b.dataset.w; show(); });
      show();
      return () => stop?.();
    },
  },
  leer: {
    name: 'Leer acordes', text: 'Ocho preguntas de nombres y dibujos.', icon: 'duda',
    open(el) {
      let stop = null;
      const run = (level) => { stop?.(); memory.level = level; stop = quiz(fresh(el, 'x'), { questions: randomQuestions(LEVELS[level][1]) }); };
      mount(el, html`${levels()}<div id="x"></div>`);
      wireLevels(el, run);
      return () => stop?.();
    },
  },
};

const startLevel = () => memory.level || (LESSONS.filter(isDone).length > 14 ? 'abiertos' : 'primeros');
/** Cambia un hueco por otro vacío: así no quedan los avisos del ejercicio anterior. */
const fresh = (el, id) => { const n = document.createElement('div'); n.id = id; $(`#${id}`, el).replaceWith(n); return n; };
const levels = () => html`<div class="tabs" id="lv" role="group" aria-label="Acordes que entran" style="--n:4">${Object.entries(LEVELS).map(([k, [t]]) => html`<button data-l="${k}">${t}</button>`)}</div>`;
function wireLevels(el, run) {
  const pick = (k) => { $$('[data-l]', el).forEach((b, i) => { const me = b.dataset.l === k; b.setAttribute('aria-pressed', String(me)); if (me) $('#lv', el).style.setProperty('--i', i); }); run(k); };
  on(el, 'click', '[data-l]', (b) => pick(b.dataset.l));
  pick(startLevel());
}

function onScreen(el) {
  return buildDrill(el, { chords: [...LEVELS[startLevel()][1]].sort(() => Math.random() - 0.5).slice(0, 5) });
}

function onGuitar(el) {
  const seen = new Set(LESSONS.filter(isDone).flatMap((l) => l.steps.filter((s) => s.t === 'chord').map((s) => s.chord)));
  const known = BASIC.filter((n) => seen.has(n) || (state.chords[chordId(parseChord(n))] || 0) >= CLEAN_GOAL);
  const list = known.length >= 3 ? known : ['Em', 'Am', 'E', 'D'];
  let stop = null;
  mount(el, html`<details class="modulo"><summary><h3>Acordes que entran</h3><span id="n"></span></summary><fieldset class="picks"><legend class="oculto">Acordes que entran</legend>${BASIC.map((n) => html`<label><input type="checkbox" value="${n}" ${list.includes(n) ? raw('checked') : ''}><span>${cn(parseChord(n))}</span></label>`)}</fieldset></details><div id="x"></div>`);
  const run = () => {
    stop?.();
    const picked = $$('.picks input:checked', el).map((i) => parseChord(i.value));
    $('#n', el).textContent = picked.length;
    if (picked.length < 2) { mount($('#x', el), html`<p class="say" data-tone="miss">Marca al menos dos acordes.</p>`); stop = null; return; }
    stop = flashcards($('#x', el), { chords: picked });
  };
  $('.picks', el).onchange = run;
  run();
  return () => stop?.();
}

const MENU = [['Con la guitarra', ['cambios', 'ritmo', 'notas', 'afinador']], ['Sin la guitarra', ['arma', 'leer', 'identificar']]];
const EXTRA = {
  afinador: { name: 'Afinar', text: 'Antes de cada sesión, treinta segundos.', icon: 'afinar', href: '#afinador' },
  identificar: { name: '¿Qué acorde es?', text: 'Pon los dedos y te digo el nombre.', icon: 'acordes', href: '#identificar' },
};

export function practice(root, kind) {
  if (kind === 'azar') { memory.where = 'guitarra'; kind = 'arma'; }
  if (!KINDS[kind]) {
    document.body.dataset.view = 'tab';
    mount(root, html`<div class="page"><header class="cab"><h1>Practicar</h1></header>
      ${MENU.map(([t, list]) => html`<section><h2>${t}</h2><ul class="drills">${list.map((k) => { const d = KINDS[k] || EXTRA[k]; return html`<li><a href="${d.href || `#practicar-${k}`}"><span class="icon-btn">${icon(d.icon)}</span><span><b>${d.name}</b><small>${d.text}</small></span></a></li>`; })}</ul></section>`)}</div>`);
    return () => {};
  }
  mount(root, html`<div class="page"><header class="cab con-atras"><a class="icon-btn" href="#practicar" aria-label="Volver a practicar">${icon('atras')}</a><h1>${KINDS[kind].name}</h1></header><div id="drill"></div></div>`);
  return KINDS[kind].open($('#drill', root));
}
