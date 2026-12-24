// Mástil que se toca con el dedo: un toque pisa o suelta, y deslizar de lado hace una cejilla.
import { playNote } from './audio.js';
import { assignFingers } from './chords.js';
import { BOARD, fretboard } from './diagram.js';
import { TUNING } from './music.js';
import { state } from './store.js';
import { $, $$, html, mount } from './ui.js';

const OPEN = [0, 0, 0, 0, 0, 0];

export function board(el, { rows: least = 4, onChange = () => {} } = {}) {
  let rows = least;
  let frets = [...OPEN];
  let base = 1;
  let swipe = null; // cejilla hecha deslizando
  let marks = null;
  let fingers = null;
  let wave = false;
  let locked = false;
  const col = (c) => (state.settings.lefty ? 5 - c : c);
  mount(el, html`<div class="tabla"><div class="dib"></div><div class="celdas" role="group" aria-label="Mástil para colocar los dedos"></div></div>`);
  const cells = $('.celdas', el);
  // Una postura muy abierta necesita más trastes a la vista.
  const layout = (n) => {
    rows = n;
    for (const [k, v] of Object.entries({ filas: n, cab: BOARD.head, fila: BOARD.row, alto: BOARD.head + BOARD.row * n + BOARD.foot })) $('.tabla', el).style.setProperty(`--${k}`, v);
    mount(cells, html`${Array.from({ length: 6 }, (_, c) => html`<button data-h="${col(c)}"></button>`)}${Array.from({ length: n * 6 }, (_, i) => html`<button data-s="${col(i % 6)}" data-r="${Math.floor(i / 6)}"></button>`)}`);
  };
  layout(least);

  const paint = () => {
    const hand = assignFingers(frets);
    const held = swipe && frets.slice(swipe.from, swipe.to + 1).every((f) => f >= swipe.fret) ? swipe : null;
    mount($('.dib', el), fretboard({ frets, baseFret: base, barre: hand?.barre || held, fingers: fingers ? hand?.fingers : null }, { rows, states: marks, wave, label: frets.map((f, s) => `cuerda ${6 - s} ${f < 0 ? 'no suena' : f ? `traste ${f}` : 'al aire'}`).join(', ') }));
    $$('button', cells).forEach((b) => {
      const s = Number(b.dataset.s ?? b.dataset.h);
      const name = `Cuerda ${6 - s}`;
      if (b.dataset.h) b.setAttribute('aria-label', frets[s] > 0 ? `${name}, soltar` : frets[s] === 0 ? `${name}, al aire. Pulsa para que no suene` : `${name}, no suena. Pulsa para dejarla al aire`);
      else { b.setAttribute('aria-label', `${name}, traste ${base + Number(b.dataset.r)}`); b.setAttribute('aria-pressed', String(frets[s] === base + Number(b.dataset.r))); }
    });
  };
  const changed = () => { marks = null; fingers = null; wave = false; paint(); onChange([...frets]); };
  const ring = (s) => { if (frets[s] >= 0) playNote(TUNING[s] + frets[s], { gain: 0.3, length: 0.7 }); };
  const tap = (b) => {
    if (b.dataset.h) { const s = Number(b.dataset.h); frets[s] = frets[s] === 0 ? -1 : 0; ring(s); } else {
      const s = Number(b.dataset.s); const f = base + Number(b.dataset.r);
      frets[s] = frets[s] === f ? 0 : f;
      ring(s);
    }
    changed();
  };

  let drag = null;
  const stringAt = (x) => { const r = cells.getBoundingClientRect(); return col(Math.max(0, Math.min(5, Math.floor(((x - r.left) / r.width) * 6)))); };
  cells.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    if (!b || locked || e.button > 0) return;
    drag = { b, from: [...frets], swipe, moved: false };
    cells.setPointerCapture(e.pointerId);
  });
  cells.addEventListener('pointermove', (e) => {
    if (!drag || drag.b.dataset.h) return;
    const a = Number(drag.b.dataset.s); const z = stringAt(e.clientX);
    if (a === z && !drag.moved) return;
    drag.moved = true;
    const fret = base + Number(drag.b.dataset.r);
    swipe = { fret, from: Math.min(a, z), to: Math.max(a, z) };
    frets = drag.from.map((f, s) => (s >= swipe.from && s <= swipe.to ? Math.max(f, fret) : f));
    marks = null; fingers = null; wave = false;
    paint();
  });
  cells.addEventListener('pointerup', () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.moved) tap(d.b);
    else { for (let s = swipe.from; s <= swipe.to; s += 1) playNote(TUNING[s] + frets[s], { gain: 0.3, length: 0.7, delay: (s - swipe.from) * 0.04 }); changed(); }
  });
  cells.addEventListener('pointercancel', () => { if (drag) { frets = drag.from; swipe = drag.swipe; drag = null; paint(); } });
  // El teclado y algunos lectores de pantalla solo mandan «click».
  cells.addEventListener('click', (e) => { if (e.detail === 0 && !locked) { const b = e.target.closest('button'); if (b) tap(b); } });

  paint();
  return {
    get frets() { return [...frets]; },
    get base() { return base; },
    /** Pone una postura entera; `at` fija el primer traste visible. */
    set(next, { at = null, quiet = false } = {}) {
      frets = [...next];
      swipe = null;
      const on = frets.filter((f) => f > 0);
      const max = Math.max(0, ...on);
      const need = max <= least ? least : Math.max(least, max - Math.min(...on) + 1);
      if (need !== rows && need <= 7) layout(need);
      base = at ?? (max <= rows ? 1 : Math.max(1, Math.min(...on)));
      if (max >= base + rows) base = max - rows + 1;
      marks = null; fingers = null; wave = false;
      paint();
      if (!quiet) onChange([...frets]);
    },
    clear() { this.set(OPEN, { at: 1 }); },
    /** Desliza la mano entera por el mástil. */
    slide(d) {
      const to = Math.max(1, Math.min(12, base + d));
      const by = to - base;
      if (!by) return;
      base = to;
      if (swipe) swipe = { ...swipe, fret: swipe.fret + by };
      frets = frets.map((f) => (f > 0 ? f + by : f));
      changed();
    },
    mark(states, { withFingers = false, vibrate = false } = {}) { marks = states; fingers = withFingers; wave = vibrate; paint(); },
    lock(on) { locked = on; el.firstElementChild.classList.toggle('quieta', on); },
  };
}
