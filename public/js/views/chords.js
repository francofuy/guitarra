import { hush, playVoicing } from '../audio.js';
import { voicings } from '../chords.js';
import { chordDiagram, chordNeck } from '../diagram.js';
import { chordCheck, stringCheck } from '../exercises.js';
import { QUALITIES, QUALITY_GROUPS, chordId, chordPcs, parseChord } from '../music.js';
import { CLEAN_GOAL, state } from '../store.js';
import { $, $$, cn, cnLong, html, icon, mount, nn, nnIn, on, raw, sheet } from '../ui.js';
import { strummable } from './home.js';

const memory = { root: 0, suffix: '', pick: 0 };

export function practiceSheet(chord, voicing, capo = 0) {
  sheet(cnLong(chord), (body) => {
    let cleanup = null;
    mount(body, html`<div class="tabs" role="tablist"><button role="tab" data-m="todo" aria-selected="true">Rasguear</button><button role="tab" data-m="una" aria-selected="false">Cuerda por cuerda</button></div><div id="ps"></div>`);
    const open = (m) => {
      cleanup?.();
      $$('[role=tab]', body).forEach((t) => t.setAttribute('aria-selected', String(t.dataset.m === m)));
      cleanup = (m === 'una' ? stringCheck : chordCheck)($('#ps', body), { chord, voicing, capo });
    };
    on(body, 'click', '[role=tab]', (t) => open(t.dataset.m));
    open('todo');
    return () => cleanup?.();
  });
}

export function chords(root) {
  const total = 12 * Object.keys(QUALITIES).length;
  mount(root, html`<div class="band page"><h1>Acordes</h1>
    <div class="finder"><label for="q">Escribe un acorde</label><input id="q" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Am7, Fa#m, D/F#…"><p id="q-msg" role="status">${total} acordes, y cualquiera con otro bajo.</p></div>
    <div class="roots" role="group" aria-label="Nota raíz">${Array.from({ length: 12 }, (_, r) => html`<button data-r="${r}">${nn(r)}</button>`)}</div>
    <div class="kinds">${Object.entries(QUALITY_GROUPS).map(([g, list]) => html`<div role="group" aria-label="${g}"><span>${g}</span><div>${list.map((s) => html`<button data-k="${s}" title="${QUALITIES[s].name}">${s || 'mayor'}</button>`)}</div></div>`)}</div>
    <section id="chord" aria-live="polite"></section></div>`);
  let chord = { root: memory.root, suffix: memory.suffix, bass: null };
  let pick = memory.pick;
  const paint = () => {
    Object.assign(memory, { root: chord.root, suffix: chord.suffix, pick });
    $$('[data-r]', root).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.r) === chord.root)));
    $$('[data-k]', root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === chord.suffix)));
    const list = voicings(chord);
    pick = Math.min(pick, list.length - 1);
    const v = list[pick];
    const clean = state.chords[chordId(chord)] || 0;
    mount($('#chord', root), html`<div class="chord-top"><div><h2>${cn(chord)}</h2><p>${cnLong(chord)} · ${chordPcs(chord).map((x) => nnIn(chord, x)).join(', ')}${clean >= CLEAN_GOAL ? ' · Lo dominas' : ''}</p></div>
      <div class="row"><button class="btn" id="try">${icon('mic')}Comprobar</button><button class="btn quiet" id="hear">${icon('sonar')}Escuchar</button></div></div>
      <div class="chord-neck" id="cn">${chordNeck(chord, v)}</div>
      <h3>Otras posiciones</h3>
      <div class="positions">${list.map((x, i) => html`<button data-v="${i}" ${i === pick ? raw('aria-pressed="true"') : raw('aria-pressed="false"')} aria-label="Posición ${i + 1}">${chordDiagram(chord, x)}</button>`)}</div>`);
    strummable($('#cn', root), v);
    $('#try', root).onclick = () => practiceSheet(chord, v);
    $('#hear', root).onclick = () => playVoicing(v.midi, { arpeggio: true });
  };
  on(root, 'click', '[data-r]', (b) => { chord = { ...chord, root: Number(b.dataset.r), bass: null, flat: false }; pick = 0; paint(); });
  on(root, 'click', '[data-k]', (b) => { chord = { ...chord, suffix: b.dataset.k, bass: null }; pick = 0; paint(); });
  on(root, 'click', '[data-v]', (b) => { pick = Number(b.dataset.v); paint(); playVoicing(voicings(chord)[pick].midi); });
  $('#q', root).oninput = (e) => {
    const t = e.target.value.trim();
    if (!t) return;
    const c = parseChord(t) || parseChord(t[0].toUpperCase() + t.slice(1));
    const msg = $('#q-msg', root);
    if (c && voicings(c).length) { chord = c; pick = 0; paint(); msg.textContent = cnLong(c); } else msg.textContent = 'No reconozco ese acorde. Prueba con Am, G7 o Rem.';
  };
  paint();
  return hush;
}
