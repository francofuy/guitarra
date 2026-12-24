import { hush } from '../audio.js';
import { mainVoicing, voicings } from '../chords.js';
import { chordDiagram, chordNeck, guitarParts, neck, openName, patternSlots, tab } from '../diagram.js';
import { LESSONS, MODULES } from '../data/lessons.js';
import { PATTERNS, SEQUENCES } from '../data/sequences.js';
import { changesDrill, chordPractice, flashcards, noteRun, rhythmDrill, tuner } from '../exercises.js';
import { QUIZZES } from '../data/quizzes.js';
import { buildDrill, decoder, diagramParts, letterGrid, quiz, signList } from '../learn.js';
import { parseChord } from '../music.js';
import { getSong } from '../songs.js';
import { markStep, state } from '../store.js';
import { $, big, cn, html, icon, mount, raw } from '../ui.js';
import { playVoicing } from '../audio.js';
import { strummable } from '../strum.js';

const TITLES = {
  tuner: () => 'Afina las seis cuerdas',
  chord: (s) => `${cn(parseChord(s.chord))}, tres veces limpio`,
  strings: (s) => `${cn(parseChord(s.chord))}, cuerda por cuerda`,
  changes: (s) => `Cambio ${s.pair.map((c) => cn(parseChord(c))).join(' – ')}`,
  rhythm: () => 'Con el metrónomo',
  quiz: (s) => QUIZZES[s.set].title,
  song: (s) => getSong(s.song).title,
};

function figure(fig) {
  if (!fig) return '';
  switch (fig.kind) {
    case 'guitar': return html`<div class="fig wide">${guitarParts()}</div>`;
    case 'openneck': return html`<div class="fig wide" data-strum="open">${neck({ to: 4, dots: [0, 1, 2, 3, 4, 5].map((s) => ({ s, f: 0 })), label: 'Las seis cuerdas al aire' })}<ol class="string-names">${[5, 4, 3, 2, 1, 0].map((s) => html`<li><b>${6 - s}</b> ${openName(s)}</li>`)}</ol></div>`;
    case 'letras': case 'partes': case 'signos': case 'descifra': return html`<div class="fig" id="fig"></div>`;
    case 'fingers': return html`<ol class="fig fingers">${['Índice', 'Medio', 'Anular', 'Meñique'].map((f, i) => html`<li style="--h:${[0.86, 1, 0.92, 0.7][i]}"><b>${i + 1}</b><span>${f}</span></li>`)}</ol>`;
    case 'chord': { const c = parseChord(fig.chord); const v = voicings(c)[fig.voicing || 0]; return html`<div class="fig wide" data-strum="${fig.chord}" data-v="${fig.voicing || 0}">${chordNeck(c, v)}</div><div class="fig center crema">${chordDiagram(c, v)}</div>`; }
    case 'pair': return html`<div class="fig many">${fig.chords.map((n) => { const c = parseChord(n); return html`<button class="chord-card crema" data-play="${n}">${big(cn(c))}${chordDiagram(c, mainVoicing(c))}</button>`; })}</div>`;
    case 'neck': { const dots = fig.seq ? SEQUENCES[fig.seq].notes.map((n) => ({ s: n.s, f: n.f, label: n.d })) : fig.dots; return html`<div class="fig wide">${neck({ from: fig.from || 0, to: fig.to || 5, dots, label: fig.label })}</div>`; }
    case 'pattern': return html`<div class="fig pattern pantalla">${patternSlots(PATTERNS[fig.name])}</div>`;
    case 'tab': return html`<div class="fig wide crema">${tab(SEQUENCES[fig.seq].notes.slice(0, fig.count))}</div>`;
    default: return '';
  }
}

export function lesson(root, id) {
  const l = LESSONS.find((x) => String(x.id) === id);
  if (!l) { location.hash = '#curso'; return () => {}; }
  const isStep = (i) => (state.steps[l.id] || []).includes(i);
  const first = l.steps.findIndex((_, i) => !isStep(i));
  let at = first < 0 ? 0 : first;
  let cleanup = null;
  const after = LESSONS.find((x) => x.n === l.n + 1);

  function show(focus = true) {
    cleanup?.();
    cleanup = null;
    hush();
    const s = l.steps[at];
    const talk = s.t === 'text';
    const title = talk || s.title ? s.title : TITLES[s.t](s);
    mount(root, html`<div class="lesson">
      <header class="lesson-head"><a class="icon-btn" href="#curso" aria-label="Volver al curso">${icon('atras')}</a>
        <div><p class="sobre">Lección ${l.n}, ${MODULES[l.module].name}</p><h1>${l.title}</h1></div></header>
      <ol class="steps" aria-label="Pasos">${l.steps.map((x, i) => html`<li><button data-go="${i}" class="${isStep(i) ? 'done' : ''}" ${i === at ? raw('aria-current="step"') : ''} aria-label="Paso ${i + 1}${isStep(i) ? ', hecho' : ''}"></button></li>`)}</ol>
      <main class="step" tabindex="-1">${title === l.title ? '' : html`<h2>${title}</h2>`}
        ${talk ? html`<div class="copy">${s.body.map((p) => html`<p>${raw(p)}</p>`)}</div>${figure(s.fig)}` : html`${s.body ? html`<p class="lead-text">${s.body}</p>` : ''}<div id="ex"></div>`}
      </main>
      <footer class="lesson-foot"><button class="icon-btn" id="prev" aria-label="Paso anterior" ${at === 0 ? raw('disabled') : ''}>${icon('atras')}</button>
        <button class="btn ${talk || isStep(at) ? '' : 'quiet'}" id="next">${at < l.steps.length - 1 ? (talk || isStep(at) ? 'Siguiente' : 'Saltar por ahora') : 'Terminar'}</button></footer>
    </div>`);
    const done = () => {
      markStep(l.id, at);
      const b = $('#next', root);
      b.classList.remove('quiet');
      b.textContent = at < l.steps.length - 1 ? 'Siguiente' : 'Terminar';
      $(`[data-go="${at}"]`, root).classList.add('done');
    };
    const ex = $('#ex', root);
    const run = {
      tuner: () => tuner(ex, { onDone: done }),
      chord: () => { const c = parseChord(s.chord); return chordPractice(ex, { chord: c, voicing: voicings(c)[s.voicing || 0], onDone: done }); },
      strings: () => chordPractice(ex, { start: 'una', chord: parseChord(s.chord), onDone: done }),
      quiz: () => quiz(ex, { set: s.set, onDone: done }),
      build: () => buildDrill(ex, { chords: s.chords, mode: s.mode, onDone: done }),
      cards: () => flashcards(ex, { chords: s.chords.map(parseChord), rounds: s.rounds, onDone: done }),
      changes: () => changesDrill(ex, { pair: s.pair.map(parseChord), goal: s.goal, onDone: done }),
      notes: () => noteRun(ex, { seq: s.seq, onDone: done }),
      rhythm: () => rhythmDrill(ex, { pattern: s.pattern, bpm: s.bpm, chord: parseChord(s.chord), onDone: (r) => { if (r.passed) done(); } }),
      song: () => { mount(ex, html`<div class="ex center"><p>Se abre en el reproductor. Cuando termines, vuelve aquí.</p><a class="btn big" href="#cancion-${s.song}" id="open-song">Abrir la canción</a></div>`); $('#open-song', ex).onclick = () => markStep(l.id, at); return null; },
    }[s.t];
    if (run) cleanup = run();
    const fig = $('#fig', root);
    if (fig) ({ letras: letterGrid, partes: diagramParts, signos: (e) => signList(e, s.fig.list), descifra: (e) => decoder(e, { value: s.fig.value }) })[s.fig.kind](fig);
    const strum = $('[data-strum]', root);
    if (strum) {
      const name = strum.dataset.strum;
      strummable(strum, name === 'open' ? { midi: [40, 45, 50, 55, 59, 64] } : voicings(parseChord(name))[Number(strum.dataset.v)]);
    }
    if (focus) { $('.step', root).focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }

  const go = (n) => {
    if (l.steps[at].t === 'text' && n > at) markStep(l.id, at);
    if (n >= l.steps.length) { finish(); return; }
    at = Math.max(0, n);
    show();
  };
  function finish() {
    cleanup?.();
    cleanup = null;
    const missing = l.steps.length - (state.steps[l.id] || []).length;
    mount(root, html`<div class="lesson"><div class="finish"><h1>${missing ? 'Lección a medias' : 'Lección completada'}</h1>
      <p>${missing ? `Te ${missing === 1 ? 'queda un paso' : `quedan ${missing} pasos`} de «${l.title}». Puedes seguir y volver otro día: tu progreso está guardado.` : `Has terminado «${l.title}».`}</p>
      <div class="row center">${after ? html`<a class="btn big" href="#leccion-${after.id}">Siguiente: ${after.title}</a>` : html`<a class="btn big" href="#canciones">Ir a mis canciones</a>`}
      ${missing ? html`<button class="btn quiet" id="back">Volver a los pasos</button>` : html`<a class="btn quiet" href="#curso">Ver el curso</a>`}</div></div></div>`);
    const b = $('#back', root);
    if (b) b.onclick = () => { at = l.steps.findIndex((_, i) => !isStep(i)); show(); };
  }
  root.onclick = null;
  const click = (e) => {
    if (e.target.closest('#prev')) go(at - 1);
    else if (e.target.closest('#next')) go(at + 1);
    else if (e.target.closest('[data-go]')) go(Number(e.target.closest('[data-go]').dataset.go));
    else if (e.target.closest('[data-play]')) playVoicing(mainVoicing(parseChord(e.target.closest('[data-play]').dataset.play)).midi);
  };
  root.addEventListener('click', click);
  show(false);
  return () => { cleanup?.(); root.removeEventListener('click', click); hush(); };
}
