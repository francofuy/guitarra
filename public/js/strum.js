// Rasguear un dibujo: pasar el dedo o el ratón por encima de las cuerdas las hace sonar.
import { playNote } from './audio.js';
import { state } from './store.js';
import { $, on } from './ui.js';

const inBox = (svg, e) => {
  const box = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const k = Math.min(box.width / vb.width, box.height / vb.height);
  return { x: vb.x + (e.clientX - box.left - (box.width - vb.width * k) / 2) / k, y: vb.y + (e.clientY - box.top - (box.height - vb.height * k) / 2) / k, vb };
};
/** Posición del dedo en cuerdas (0 = la 6) para cada tipo de dibujo. */
export const AT = {
  neck: (svg, e) => { const p = inBox(svg, e); return 5 - (p.y - 24) / ((p.vb.height - 48) / 5); },
  board: (svg, e) => { const p = inBox(svg, e); const c = p.x / (p.vb.width / 6) - 0.5; return state.settings.lefty ? 5 - c : c; },
  hole: (svg, e) => 5 - (inBox(svg, e).y - 95) / 22,
};

export function strummable(el, voicing, at = AT.neck) {
  let last = null;
  const where = (e) => at($('svg', el), e);
  const ring = (s) => {
    if (s < 0 || s > 5 || voicing.midi[s] === null) return;
    playNote(voicing.midi[s], { gain: 0.42 });
    const line = $(`svg [data-s="${s}"]`, el);
    line.classList.remove('vib');
    line.getBoundingClientRect();
    line.classList.add('vib');
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a,button')) return;
    last = where(e);
    ring(Math.round(last));
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (last === null) return;
    const p = where(e);
    const [a, b] = [Math.min(last, p), Math.max(last, p)];
    const crossed = [];
    for (let s = Math.ceil(a); s <= Math.floor(b); s += 1) if (s !== last) crossed.push(s);
    if (p < last) crossed.reverse();
    if (crossed.length) { crossed.forEach(ring); last = p + (p > last ? 1e-6 : -1e-6); }
  });
  const end = () => { last = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  on(el, 'animationend', '[data-s]', (n) => n.classList.remove('vib'));
}
