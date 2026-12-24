import { mainVoicing } from '../chords.js';
import { chordDiagram } from '../diagram.js';
import { LESSONS, MODULES } from '../data/lessons.js';
import { canInstall, install } from '../install.js';
import { parseChord } from '../music.js';
import { save, state, today } from '../store.js';
import { AT, strummable } from '../strum.js';
import { $, $$, html, icon, knob, lens, mount, raw } from '../ui.js';

export const stepsDone = (l) => (state.steps[l.id] || []).filter((i) => i < l.steps.length).length;
export const isDone = (l) => stepsDone(l) >= l.steps.length;
export const nextLesson = () => LESSONS.find((l) => !isDone(l));
const byId = (id) => LESSONS.find((l) => l.id === id);

const nameOf = (l) => { const s = l.steps.find((x) => x.chord || x.pair || x.fig?.chord || x.fig?.chords); return s && (s.chord || s.pair?.[0] || s.fig?.chord || s.fig?.chords[0]); };

function week() {
  const names = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  const base = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 6 + i);
    return { name: names[d.getDay()], min: Math.round((state.days[today(d)] || 0) / 60), now: i === 6 };
  });
}

/** Reparte los minutos de hoy según lo que ya se ha aprendido. */
export function plan(minutes, next) {
  const items = [['Afinar', '#afinador', 0]];
  const lesson = next && [next.title.replace(/ \(.*\)$/, ''), `#leccion-${next.id}`];
  if (next && !isDone(byId(28))) items.push([...lesson, 1]);
  else if (next && !isDone(byId(11))) items.push([...lesson, 0.6], ['Arma acordes', '#practicar-arma', 0.4]);
  else if (next) items.push([...lesson, 0.4], ['Cambios', '#practicar-cambios', 0.3], ['Canción', '#canciones', 0.3]);
  else items.push(['Cambios', '#practicar-cambios', 0.3], ['Arma acordes', '#practicar-arma', 0.2], ['Canción', '#canciones', 0.5]);
  const left = minutes - 1;
  let used = 0;
  return items.map(([title, href, part], i) => {
    const min = i === 0 ? 1 : i === items.length - 1 ? left - used : Math.max(1, Math.round(left * part));
    if (i) used += min;
    return { title, href, min };
  });
}

function hole() {
  const w = [5, 4.2, 3.4, 2.6, 2, 1.6];
  const lines = [0, 1, 2, 3, 4, 5].map((s) => { const y = 95 + (5 - s) * 22; return `<g data-s="${s}"><path d="M-900 ${y + 6}H1300" stroke="#160308" stroke-opacity=".34" stroke-width="${w[s] + 1}"/><path class="hilo-h ${s < 3 ? 'gruesa' : ''}" d="M-900 ${y}H1300" stroke-width="${w[s]}"/>${s < 3 ? `<path d="M-900 ${y}H1300" stroke="#5e3517" stroke-width="${w[s] - 1}" stroke-dasharray="1.4 1.9" opacity=".5"/>` : ''}</g>`; }).join('');
  return raw(`<svg viewBox="0 0 390 304" aria-hidden="true"><defs><radialGradient id="ho"><stop offset="0" stop-color="#3b0d12"/><stop offset="1" stop-color="#100205"/></radialGradient></defs><g fill="none"><circle cx="195" cy="150" r="137" stroke="#23070d" stroke-width="22"/><circle class="roseta" cx="195" cy="150" r="137" stroke-width="10" stroke-dasharray="3.6 4.2"/><circle class="roseta" cx="195" cy="150" r="149" stroke-width="2.4"/><circle class="roseta" cx="195" cy="150" r="123" fill="url(#ho)" stroke-width="2.4"/></g>${lines}</svg>`);
}

export function home(root) {
  const next = nextLesson();
  const v = mainVoicing(parseChord((next && nameOf(next)) || 'Em'));
  const started = LESSONS.some((l) => stepsDone(l));
  const days = week();
  const total = days.reduce((s, d) => s + d.min, 0);
  const s = state.settings;
  const go = next ? (stepsDone(next) ? 'Seguir' : 'Empezar') : 'Tocar';
  mount(root, html`<div class="page inicio">
    <header class="cab"><div><p class="sobre">${next ? `Lección ${next.n} de ${LESSONS.length}, ${next.min} min` : `${LESSONS.length} lecciones hechas`}</p><h1>${next ? next.title : 'Curso completo'}</h1></div>
      <a class="icon-btn" href="#ajustes" aria-label="Ajustes">${icon('ajustes')}</a></header>
    <div class="boca" id="boca">${hole()}${lens('go-lesson', go, { ic: 'play', size: 172, offs: [-55, -33, -11, 11, 33, 55], widths: [1.6, 2, 2.6, 3.4, 4.2, 5], href: next ? `#leccion-${next.id}` : '#canciones' })}</div>
    ${started || s.minutes ? '' : html`<p class="hint center">Pasa el dedo por las cuerdas: suenan.</p>`}
    <section class="crema hoy" aria-label="Plan de hoy">${knob('min', { value: s.minutes || 15, min: 5, max: 45, step: 5, label: 'Minutos de práctica de hoy', size: 146, ticks: 9 })}<div><h2>Hoy, <output id="min-t"></output> min</h2><ol id="plan"></ol></div></section>
    <button class="btn quiet ancho" id="install" ${canInstall() ? '' : raw('hidden')}>${icon('abajo')}Instalar en este dispositivo</button>
    ${MODULES.map((m, i) => { const list = LESSONS.filter((l) => l.module === i); const done = list.filter(isDone).length; const open = next ? next.module === i : i === 0;
      return html`<details class="modulo" ${open ? raw('open') : ''}><summary><h2>${m.name}</h2><span>${done === list.length ? html`${icon('ok')}Hecho` : `${done} de ${list.length}`}</span></summary>
        <ul class="pantalla lista">${list.map((l) => { const full = isDone(l); const n = stepsDone(l); const c = l.steps.find((x) => x.t === 'chord')?.chord; return html`<li><a href="#leccion-${l.id}" ${next && l.id === next.id ? raw('aria-current="step"') : ''}><i class="led ${full ? 'on' : next && l.id === next.id ? 'ahora' : ''}"></i><span><b>${l.title}</b><small>Lección ${l.n}, ${full ? 'hecha' : n ? `${n} de ${l.steps.length} pasos` : `${l.min} min`}</small></span>${c ? chordDiagram(parseChord(c), mainVoicing(parseChord(c)), { small: true }) : icon('sigue')}</a></li>`; })}</ul></details>`; })}
    <section class="crema semana"><div><h2>Esta semana</h2><p>${total ? `${total} ${total === 1 ? 'minuto' : 'minutos'} tocando` : 'Cuenta lo que tocas con el micrófono abierto'}</p></div>
      <ol>${days.map((d) => html`<li class="${d.now ? 'now' : ''}" aria-label="${d.name}, ${d.min} minutos"><i style="--h:${Math.min(1, d.min / (s.minutes || 15))}"></i><span aria-hidden="true">${d.name}</span></li>`)}</ol></section>
  </div>`);
  const paint = () => {
    const min = Number($('#min', root).value);
    $('#min-t', root).textContent = min;
    mount($('#plan', root), plan(min, next).map((p) => html`<li><a href="${p.href}"><span>${p.title}</span><b>${p.min}</b><i style="--w:${p.min / min}"></i></a></li>`));
  };
  $('#min', root).oninput = paint;
  $('#min', root).onchange = (e) => { s.minutes = Number(e.target.value); save(); };
  paint();
  strummable($('#boca', root), v, AT.hole);
  $('#install', root).onclick = install;
  const offer = () => { $$('#install', root).forEach((b) => { b.hidden = !canInstall(); }); };
  window.addEventListener('cejilla-install', offer);
  return () => window.removeEventListener('cejilla-install', offer);
}
