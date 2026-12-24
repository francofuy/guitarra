import { hush, playNote, playVoicing } from '../audio.js';
import { voicings } from '../chords.js';
import { chordDiagram } from '../diagram.js';
import { chordPractice } from '../exercises.js';
import { decoder } from '../learn.js';
import { QUALITIES, QUALITY_GROUPS, chordId, chordPcs, parseChord } from '../music.js';
import { CLEAN_GOAL, state } from '../store.js';
import { strummable } from '../strum.js';
import { $, $$, big, cn, cnLong, html, icon, mount, nn, nnIn, on, raw, sheet, upper } from '../ui.js';

const memory = { root: 0, suffix: '', pick: 0 };
const QUICK = [['', 'Mayor'], ['m', 'Menor'], ['7', '7'], ['m7', 'm7'], ['maj7', 'maj7']];

/** Las tres partes de la sección Acordes. */
export const chordTabs = (now) => html`<nav class="tabs" aria-label="Acordes" style="--n:3;--i:${['acordes', 'identificar', 'guia'].indexOf(now)}">${[['acordes', 'Biblioteca'], ['identificar', '¿Cuál es?'], ['guia', 'Cómo se leen']].map(([k, t]) => html`<a href="#${k}" ${k === now ? raw('aria-current="page"') : ''}>${t}</a>`)}</nav>`;

export function practiceSheet(chord, voicing, capo = 0) {
  sheet(upper(cnLong(chord)), (body) => { mount(body, html`<div id="ps"></div>`); return chordPractice($('#ps', body), { chord, voicing, capo }); });
}

export function chords(root) {
  const total = 12 * Object.keys(QUALITIES).length;
  mount(root, html`<div class="page"><header class="cab"><h1>Acordes</h1><button class="icon-btn" id="find" aria-label="Buscar un acorde">${icon('buscar')}</button></header>${chordTabs('acordes')}
    <section class="crema carta" id="chord" aria-live="polite"></section>
    <div class="tabs" id="kinds" role="group" aria-label="Tipo de acorde" style="--n:6">${QUICK.map(([k, t]) => html`<button data-k="${k}">${t}</button>`)}<button id="more">Más</button></div>
    <div class="rueda" role="group" aria-label="Nota"><span class="aqui" aria-hidden="true"></span>${Array.from({ length: 12 }, (_, r) => html`<button data-r="${r}" style="--a:${r * 30}deg">${nn(r)}</button>`)}<button class="disco" id="wheel" aria-label="Rueda de notas"><i class="cabeza"></i></button></div>
    <h2>Otras posiciones</h2><div class="positions scroll" id="pos"></div></div>`);
  let chord = { root: memory.root, suffix: memory.suffix, bass: null };
  let pick = memory.pick;
  let angle = chord.root * 30;
  const paint = () => {
    Object.assign(memory, { root: chord.root, suffix: chord.suffix, pick });
    $$('[data-r]', root).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.r) === chord.root)));
    const quick = chord.bass == null ? QUICK.findIndex(([k]) => k === chord.suffix) : -1;
    $$('#kinds [data-k]', root).forEach((b, i) => b.setAttribute('aria-pressed', String(i === quick)));
    const more = $('#more', root);
    more.textContent = quick < 0 && chord.suffix && chord.suffix.length < 6 ? chord.suffix : 'Más';
    more.setAttribute('aria-pressed', String(quick < 0));
    $('#kinds', root).style.setProperty('--i', quick < 0 ? 5 : quick);
    $('.rueda', root).style.setProperty('--g', `${angle}deg`);
    $('.rueda', root).style.setProperty('--r', `${chord.root * 30}deg`);
    $('#wheel', root).setAttribute('aria-label', `Rueda de notas, ${nn(chord.root)}. Pulsa para pasar a la siguiente`);
    const list = voicings(chord);
    pick = Math.min(pick, list.length - 1);
    const v = list[pick];
    const clean = state.chords[chordId(chord)] || 0;
    const fingers = new Set(v.fingers.filter(Boolean)).size;
    mount($('#chord', root), html`<div class="datos">${big(cn(chord))}<p class="largo">${upper(cnLong(chord))}</p><p>${chordPcs(chord).map((x) => nnIn(chord, x)).join(', ')}</p><p>${clean >= CLEAN_GOAL ? 'Lo dominas' : v.barre ? 'Con cejilla' : fingers ? `${fingers} ${fingers === 1 ? 'dedo' : 'dedos'}` : 'Al aire'}</p></div>
      <div class="dib" id="cd">${chordDiagram(chord, v)}</div>
      <div class="acciones"><button class="btn" id="try">${icon('mic')}Practicar</button><button class="btn quiet" id="hear">${icon('sonar')}Oír</button><button class="btn quiet" id="why" aria-label="Qué significa ${cn(chord)}">${icon('duda')}</button></div>`);
    mount($('#pos', root), list.map((x, i) => html`<button class="crema" data-v="${i}" aria-pressed="${i === pick}" aria-label="Posición ${i + 1}">${chordDiagram(chord, x, { bare: true })}</button>`));
    strummable($('#cd', root), v, (svg, e) => { const b = svg.getBoundingClientRect(); const c = (((e.clientX - b.left) / b.width) * 150 - 23) / 22; return state.settings.lefty ? 5 - c : c; });
    $('#try', root).onclick = () => practiceSheet(chord, v);
    $('#hear', root).onclick = () => playVoicing(v.midi, { arpeggio: true });
    $('#why', root).onclick = () => sheet('Qué significa', (b) => { mount(b, html`<div id="de"></div>`); decoder($('#de', b), { value: cn(chord) }); return hush; });
  };
  const turn = (r) => {
    if (r === chord.root && chord.bass == null) return;
    angle += (((r - chord.root + 18) % 12) - 6) * 30;
    chord = { ...chord, root: r, bass: null, flat: false };
    pick = 0;
    paint();
    playNote(48 + r, { gain: 0.3, length: 0.5 });
  };
  on(root, 'click', '.rueda [data-r]', (b) => turn(Number(b.dataset.r)));
  on(root, 'click', '#kinds [data-k]', (b) => { chord = { ...chord, suffix: b.dataset.k, bass: null }; pick = 0; paint(); });
  on(root, 'click', '[data-v]', (b) => { pick = Number(b.dataset.v); paint(); playVoicing(voicings(chord)[pick].midi); });

  // La rueda gira con el dedo; un toque pasa a la nota siguiente.
  const wheel = $('#wheel', root);
  let grab = null;
  const angleOf = (e) => { const b = wheel.getBoundingClientRect(); return (Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 180) / Math.PI; };
  wheel.addEventListener('pointerdown', (e) => { grab = { a: angleOf(e), r: chord.root, moved: false }; wheel.setPointerCapture(e.pointerId); });
  wheel.addEventListener('pointermove', (e) => {
    if (!grab) return;
    const n = Math.round(((((angleOf(e) - grab.a) + 540) % 360) - 180) / 30);
    if (n) grab.moved = true;
    if (grab.moved) turn((grab.r + n + 24) % 12);
  });
  const drop = (e) => { if (grab && !grab.moved && e.type === 'pointerup') turn((chord.root + 1) % 12); grab = null; };
  wheel.addEventListener('pointerup', drop);
  wheel.addEventListener('pointercancel', drop);
  wheel.addEventListener('click', (e) => { if (e.detail === 0) turn((chord.root + 1) % 12); });

  const finder = (focus) => sheet('Elige un acorde', (body, close) => {
    mount(body, html`<label class="field" for="q">Escríbelo<input id="q" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Am7, Fa#m, D/F#…"></label><p id="q-msg" class="hint" role="status">Hay ${total}, y cualquiera con otro bajo.</p>
      ${Object.entries(QUALITY_GROUPS).map(([g, list]) => html`<div class="kinds" role="group" aria-label="${g}"><h3>${g}</h3><div>${list.map((s) => html`<button class="btn quiet" data-k="${s}" aria-pressed="${s === chord.suffix}" title="${QUALITIES[s].name}">${s || 'mayor'}</button>`)}</div></div>`)}`);
    on(body, 'click', '[data-k]', (b) => { chord = { ...chord, suffix: b.dataset.k, bass: null }; pick = 0; paint(); close(); });
    const q = $('#q', body);
    q.oninput = () => {
      const t = q.value.trim();
      if (!t) return;
      const c = parseChord(t) || parseChord(t[0].toUpperCase() + t.slice(1));
      if (c && voicings(c).length) { angle += (((c.root - chord.root + 18) % 12) - 6) * 30; chord = c; pick = 0; paint(); $('#q-msg', body).textContent = `${upper(cnLong(c))}. Pulsa Intro para verlo.`; } else $('#q-msg', body).textContent = 'No reconozco ese acorde. Prueba con Am, G7 o Rem.';
    };
    q.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); close(); } };
    if (focus) q.focus();
    return null;
  });
  $('#find', root).onclick = () => finder(true);
  $('#more', root).onclick = () => finder(false);
  paint();
  return hush;
}
