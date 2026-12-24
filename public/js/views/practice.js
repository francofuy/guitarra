import { LESSONS } from '../data/lessons.js';
import { PATTERNS, SEQUENCES } from '../data/sequences.js';
import { changesDrill, flashcards, noteRun, rhythmDrill } from '../exercises.js';
import { chordId, parseChord } from '../music.js';
import { CLEAN_GOAL, pairKey, state } from '../store.js';
import { $, $$, cn, html, icon, mount, on, raw } from '../ui.js';
import { isDone } from './home.js';

const BASIC = ['Em', 'Am', 'E', 'D', 'A', 'G', 'C', 'Dm', 'G7', 'C7', 'D7', 'A7', 'E7', 'B7', 'Fmaj7', 'F', 'Bm'];
const PAIRS = [['Em', 'Am'], ['E', 'Am'], ['D', 'A'], ['G', 'Em'], ['C', 'Am'], ['G', 'C'], ['G', 'D'], ['Em', 'C'], ['Dm', 'Am'], ['C', 'G7'], ['A7', 'D7'], ['F', 'C'], ['Bm', 'G']];
const memory = { a: 'Em', b: 'Am', pattern: 'negras', chord: 'Em', seq: 'arana' };

const select = (id, label, value, options) => html`<label class="field" for="${id}">${label}<select id="${id}">${options.map(([v, t]) => html`<option value="${v}" ${v === value ? raw('selected') : ''}>${t}</option>`)}</select></label>`;
const chordOptions = () => BASIC.map((n) => [n, cn(parseChord(n))]);

const KINDS = {
  cambios: {
    name: 'Cambios en un minuto', text: 'Lo que más acelera a quien empieza.', icon: 'acordes',
    open(el) {
      let stop = null;
      mount(el, html`<div class="row fields">${select('pa', 'De', memory.a, chordOptions())}${select('pb', 'a', memory.b, chordOptions())}</div><div id="x"></div>
        <h3>Tus marcas</h3><div class="marks">${PAIRS.map(([a, b]) => { const v = state.changes[pairKey(chordId(parseChord(a)), chordId(parseChord(b)))] || 0; return html`<button data-pair="${a}|${b}"><span>${cn(parseChord(a))} – ${cn(parseChord(b))}</span><i style="--p:${Math.min(1, v / 60)}"></i><b>${v || '–'}</b></button>`; })}</div>`);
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
  azar: {
    name: 'Acordes de memoria', text: 'Sale un nombre y lo tocas sin mirar el dibujo.', icon: 'curso',
    open(el) {
      const seen = new Set(LESSONS.filter(isDone).flatMap((l) => l.steps.filter((s) => s.t === 'chord').map((s) => s.chord)));
      const known = BASIC.filter((n) => seen.has(n) || (state.chords[chordId(parseChord(n))] || 0) >= CLEAN_GOAL);
      const list = known.length >= 3 ? known : ['Em', 'Am', 'E', 'D'];
      let stop = null;
      mount(el, html`<fieldset class="picks"><legend>Acordes que entran</legend>${BASIC.map((n) => html`<label><input type="checkbox" value="${n}" ${list.includes(n) ? raw('checked') : ''}><span>${cn(parseChord(n))}</span></label>`)}</fieldset><div id="x"></div>`);
      const run = () => {
        stop?.();
        const picked = $$('.picks input:checked', el).map((i) => parseChord(i.value));
        if (picked.length < 2) { mount($('#x', el), html`<p class="say" data-tone="miss">Marca al menos dos acordes.</p>`); stop = null; return; }
        stop = flashcards($('#x', el), { chords: picked });
      };
      $('.picks', el).onchange = run;
      run();
      return () => stop?.();
    },
  },
};

export function practice(root, kind) {
  if (!KINDS[kind]) {
    mount(root, html`<div class="band page"><h1>Practicar</h1><p class="intro">Todos los ejercicios escuchan lo que tocas y te dicen qué corregir.</p>
      <ul class="drills">${Object.entries(KINDS).map(([k, d]) => html`<li><a href="#practicar-${k}">${icon(d.icon)}<b>${d.name}</b><span>${d.text}</span></a></li>`)}
      <li><a href="#afinador">${icon('afinar')}<b>Afinador</b><span>Antes de cada sesión, treinta segundos.</span></a></li></ul></div>`);
    return () => {};
  }
  mount(root, html`<div class="band page"><header class="sub"><a class="icon-btn" href="#practicar" aria-label="Volver a practicar">${icon('atras')}</a><h1>${KINDS[kind].name}</h1></header><div id="drill"></div></div>`);
  return KINDS[kind].open($('#drill', root));
}
