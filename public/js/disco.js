// El tocadiscos del buscador: disco, brazo y fundas. Solo dibuja; qué suena lo decide views/search.js.
import { html, lens, raw } from './ui.js';

/** Eje del brazo y su largo, en radios del disco y con el centro del disco en 0,0. Lo mismo dice `.brazo` en app.css. */
export const ARM = { x: 1.394, y: -0.939, length: 1.409 };
const FIRST = 0.924;
const LAST = 0.545;

/** Radio del surco de la canción `t`: 0 es la primera, en el borde; 1, la última. */
export const groove = (t) => FIRST - t * (FIRST - LAST);
/** Grados que gira el brazo, desde la vertical, para que la aguja caiga en ese surco. */
export function armTurn(t) {
  const r = groove(t);
  const d = Math.hypot(ARM.x, ARM.y);
  const toward = Math.atan2(-ARM.y, -ARM.x) - Math.PI / 2;
  return ((toward - Math.acos((d * d + ARM.length ** 2 - r * r) / (2 * d * ARM.length))) * 180) / Math.PI;
}
/** Brazo apartado, fuera del disco. */
export const REST = armTurn(-0.62);

const SHINE = raw('<svg class="brillo" viewBox="-146 -146 292 292" aria-hidden="true"><path d="M0-118A118 118 0 0 1 83-84M0 101A101 101 0 0 1-78 64M-86 8A86 86 0 0 1-44-74"/></svg>');
const ARM_ART = raw('<svg class="brazo" viewBox="0 -34 34 236" aria-hidden="true"><defs><linearGradient id="tubo"><stop stop-color="#7e898e"/><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="#8e989c"/></linearGradient></defs><rect x="8" y="-32" width="18" height="24" rx="5" fill="url(#tubo)"/><rect x="13.5" y="-10" width="7" height="176" rx="3.5" fill="url(#tubo)"/><path d="M9 160h16l-2 28q-6 6-12 0z" fill="#d5301b"/><rect x="9" y="158" width="16" height="7" rx="2" fill="url(#tubo)"/></svg><i class="lp-eje"></i>');

/** Tocadiscos. La galleta del disco es el botón `id`; sin `id`, gira solo mientras se busca. */
export const turntable = (id, label) => html`<section class="plato" aria-label="Tocadiscos" style="--g:${REST.toFixed(1)}deg"><i class="lp"></i>${SHINE}${id ? lens(id, label, { ic: 'play', size: 116, offs: [-42.5, -25.5, -8.5, 8.5, 25.5, 42.5], widths: [1.6, 2, 2.6, 3.4, 4.2, 5] }) : html`<i class="galleta"></i>`}${ARM_ART}</section>`;

const INKS = [['#e2542f', '#f7b24a'], ['#0f3b46', '#17707f'], ['#b3253a', '#fbeccd'], ['#1c0f0c', '#d98a2b'], ['#10414d', '#8ed3df'], ['#7a1230', '#e2542f'], ['#0a6f60', '#fbeccd']];
// Los seis cantantes con los que empieza el buscador llevan funda propia, para que no se repita ninguna.
const OWN = { soda_stereo: [0, 0], juanes: [1, 1], mana: [2, 2], shakira: [3, 3], luis_miguel: [4, 4], jarabe_de_palo: [5, 0] };
/** Dibujo de la funda de un artista: siempre el mismo para el mismo nombre. No son portadas reales. */
export function cover(dir) {
  let h = 7;
  for (const c of dir) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [p, ink] = OWN[dir] || [h % 6, (h >>> 4) % INKS.length];
  return { p, a: INKS[ink][0], b: INKS[ink][1] };
}
/** Funda con su disco asomando. `attrs` son atributos ya escritos con html``. */
export function sleeve(name, dir, attrs, note = '') {
  const { p, a, b } = cover(dir);
  return html`<button class="funda" ${attrs}><i class="vinilo"></i><span class="tapa" data-p="${p}" style="--a:${a};--b:${b}"><b>${name}${note ? html`<small>${note}</small>` : ''}</b></span></button>`;
}
