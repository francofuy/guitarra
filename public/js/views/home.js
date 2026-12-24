import { playNote } from '../audio.js';
import { mainVoicing } from '../chords.js';
import { chordNeck } from '../diagram.js';
import { LESSONS, MODULES } from '../data/lessons.js';
import { parseChord } from '../music.js';
import { state, today } from '../store.js';
import { $, cn, html, icon, mount, on } from '../ui.js';

export const stepsDone = (l) => (state.steps[l.id] || []).filter((i) => i < l.steps.length).length;
export const isDone = (l) => stepsDone(l) >= l.steps.length;
export const nextLesson = () => LESSONS.find((l) => !isDone(l));

function lessonChord(l) {
  const s = l?.steps.find((x) => x.chord || x.pair || x.fig?.chord);
  return parseChord(s?.chord || s?.pair?.[0] || s?.fig?.chord || 'Em');
}

function week() {
  const names = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  const base = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 6 + i);
    return { name: names[d.getDay()], min: Math.round((state.days[today(d)] || 0) / 60), now: i === 6 };
  });
}

/** Deja rasguear un mástil dibujado pasando el dedo o el ratón por encima. */
export function strummable(el, voicing) {
  let last = null;
  const hit = (e) => {
    const svg = $('svg', el);
    const box = svg.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    const scale = Math.min(box.width / vb.width, box.height / vb.height);
    const y = (e.clientY - box.top - (box.height - vb.height * scale) / 2) / scale;
    return 5 - (y - 24) / ((vb.height - 48) / 5);
  };
  const ring = (s) => {
    if (s < 0 || s > 5 || voicing.midi[s] === null) return;
    playNote(voicing.midi[s], { gain: 0.42 });
    const line = $(`.nstring[data-s="${s}"]`, el);
    line.classList.remove('ring');
    line.getBoundingClientRect();
    line.classList.add('ring');
  };
  el.addEventListener('pointerdown', (e) => { last = hit(e); ring(Math.round(last)); el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (last === null) return;
    const p = hit(e);
    const [a, b] = [Math.min(last, p), Math.max(last, p)];
    const crossed = [];
    for (let s = Math.ceil(a); s <= Math.floor(b); s += 1) if (s !== last) crossed.push(s);
    if (p < last) crossed.reverse();
    if (crossed.length) { crossed.forEach(ring); last = p + (p > last ? 1e-6 : -1e-6); }
  });
  const end = () => { last = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

export function home(root) {
  const next = nextLesson();
  const chord = lessonChord(next);
  const v = mainVoicing(chord);
  const started = LESSONS.some((l) => stepsDone(l));
  const days = week();
  const total = days.reduce((s, d) => s + d.min, 0);
  const doneCount = LESSONS.filter(isDone).length;
  mount(root, html`
  <section class="hero">
    <div class="hero-text">
      <h1>${next ? next.title : 'Curso completo'}</h1>
      <p>${next ? `Lección ${next.id} de ${LESSONS.length} · ${MODULES[next.module].name} · ${next.min} min` : 'Sigue con tus canciones y los ejercicios de práctica.'}</p>
      <a class="btn big" href="${next ? `#leccion-${next.id}` : '#canciones'}">${next ? (stepsDone(next) ? 'Seguir la lección' : started ? 'Empezar la lección' : 'Empezar desde cero') : 'Ir a mis canciones'}</a>
    </div>
    <div class="hero-neck ${state.settings.lefty ? 'left' : ''}" id="hero-neck">${chordNeck(chord, v, { to: 14 })}</div>
    <p class="hero-cap">${cn(chord)}. Pasa el dedo por las cuerdas para oírlo.</p>
  </section>
  <div class="band">
    <div class="week"><div><h2>Esta semana</h2><p>${total ? `${total} ${total === 1 ? 'minuto' : 'minutos'} tocando` : 'Aquí verás los minutos que toques con el micrófono abierto.'}</p></div>
      <ol>${days.map((d) => html`<li class="${d.min ? 'on' : ''} ${d.now ? 'now' : ''}"><i style="--h:${Math.min(1, d.min / 20)}"></i><span>${d.name}</span></li>`)}</ol></div>
    <h2 class="path-title">El curso <span>${doneCount} de ${LESSONS.length} lecciones</span></h2>
    <div class="modules">${MODULES.map((m) => {
      const done = m.lessons.filter(isDone).length;
      return html`<section class="module"><h3>${m.name}<span>${done}/${m.lessons.length}</span></h3>
        <ul>${m.lessons.map((l) => { const n = stepsDone(l); const full = isDone(l); return html`<li><a href="#leccion-${l.id}" class="${full ? 'done' : ''} ${next && l.id === next.id ? 'next' : ''}">
          <span class="ring" style="--p:${n / l.steps.length}">${full ? icon('ok') : l.id}</span><span class="t">${l.title}</span><span class="m">${full ? 'Hecha' : `${l.min} min`}</span></a></li>`; })}</ul></section>`;
    })}</div>
  </div>`);
  strummable($('#hero-neck', root), v);
  on(root, 'animationend', '.nstring', (n) => n.classList.remove('ring'));
  return () => {};
}
