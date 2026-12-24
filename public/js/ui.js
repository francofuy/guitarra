// Plantillas con escape automático y piezas de interfaz comunes.
import { chordLongName, chordName, noteName, spell } from './music.js';
import { state } from './store.js';

class Safe {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Safe(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const out = (v) => {
  if (v === null || v === undefined || v === false) return '';
  if (Array.isArray(v)) return v.map(out).join('');
  return v instanceof Safe ? v.s : esc(v);
};
export function html(strings, ...values) {
  let s = strings[0];
  values.forEach((v, i) => { s += out(v) + strings[i + 1]; });
  return new Safe(s);
}

export function mount(el, content) {
  el.innerHTML = out(content);
  return el;
}
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

/** Delegación: on(el, 'click', '[data-x]', (nodo, evento) => …) */
export function on(el, type, sel, fn) {
  el.addEventListener(type, (e) => {
    const node = e.target.closest(sel);
    if (node && el.contains(node)) fn(node, e);
  });
}

const ICONS = {
  curso: '<path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM5 16.5a3 3 0 0 1 3-3h11"/>',
  acordes: '<path d="M5 4h14M7 4v16M12 4v16M17 4v16M7 10h10M7 16h10"/><circle cx="12" cy="13" r="1.8" fill="currentColor"/>',
  practicar: '<path d="M9 3.5h6l3.5 17h-13zM7 14.5h10M12 14.5l5-8"/>',
  canciones: '<circle cx="7" cy="17.5" r="2.6"/><circle cx="17" cy="15.5" r="2.6"/><path d="M9.6 17.5V6l10-2v11.5"/>',
  afinar: '<path d="M8 3v6a4 4 0 0 0 8 0V3M12 13v8"/>',
  ajustes: '<path d="M4 8h7M17 8h3M4 16h3M13 16h7"/><circle cx="14" cy="8" r="2.6"/><circle cx="10" cy="16" r="2.6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  play: '<path d="M8 5.2v13.6L19 12z" fill="currentColor"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>',
  sonar: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  atras: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  sigue: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  cerrar: '<path d="m6 6 12 12M18 6 6 18"/>',
  borrar: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
  abajo: '<path d="M12 4v15M6 13l6 6 6-6"/>',
  arriba: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  cuerdas: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="12" r="2.4" fill="currentColor"/>',
  saltar: '<path d="M6 6v12l9-6z" fill="currentColor"/><path d="M18.5 6v12"/>',
  buscar: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  pista: '<path d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.4 10.9c.6.5.9 1 .9 1.6h5c0-.6.3-1.1.9-1.6A6 6 0 0 0 12 3.5Z"/>',
  duda: '<path d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.1-1.5 2.3"/><path d="M12 18.4v.1" stroke-width="2.8"/>',
  mano: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.3 4v16M14.6 4v16"/><circle cx="9.3" cy="9.5" r="2" fill="currentColor"/><circle cx="14.6" cy="14.5" r="2" fill="currentColor"/>',
};
export const icon = (name) => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`);

/* ---------- Piezas del diseño: cristal para pulsar, cromo para ajustar, pantalla negra para lo que oye la app ---------- */

let serial = 0;
/** Vidrio de una lente de diámetro `d` con las cuerdas `offs` (distancia al centro) curvadas por la refracción. */
export function lensArt(d, offs = [-0.37, -0.23, 0.23, 0.37].map((k) => k * d), widths = [2, 2.6, 3.4, 4.2]) {
  serial += 1;
  const id = `l${serial}`;
  const r = d / 2;
  const lines = offs.map((o, i) => {
    if (Math.abs(o) > r * 0.92) return '';
    const m = Math.max(-r * 0.93, Math.min(r * 0.93, Math.sign(o) * (r * 0.464 + Math.abs(o) * 0.6)));
    const y = r + o;
    return `<path d="M0 ${y.toFixed(1)}Q${r} ${(2 * (r + m) - y).toFixed(1)} ${d} ${y.toFixed(1)}" stroke="${widths[i] < 3 ? '#fff3e2' : '#ffc88f'}" stroke-width="${(widths[i] * 1.05).toFixed(1)}" fill="none" opacity=".8"/>`;
  }).join('');
  return raw(`<svg class="vidrio" viewBox="0 0 ${d} ${d}" aria-hidden="true"><defs><linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".3" stop-color="#fff" stop-opacity=".12"/><stop offset=".72" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></linearGradient><radialGradient id="${id}e"><stop offset=".72" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".34"/></radialGradient></defs>${lines}<circle cx="${r}" cy="${r}" r="${r}" fill="url(#${id}e)"/><circle cx="${r}" cy="${r}" r="${r - 1.3}" fill="none" stroke="url(#${id}r)" stroke-width="2.4"/><path d="M${d * 0.125} ${d * 0.34}C${d * 0.2} ${d * 0.15} ${d * 0.4} ${d * 0.06} ${d * 0.59} ${d * 0.07}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="${Math.max(2, d * 0.019)}" stroke-linecap="round"/></svg>`);
}

/** Botón principal de cada pantalla. */
export function lens(id, label, { ic = 'mic', size = 118, offs, widths, href } = {}) {
  const face = html`${lensArt(size, offs, widths)}<span class="cara">${icon(ic)}<span class="txt">${label}</span></span>`;
  return html`<span class="aro" style="--d:${size}px">${href ? html`<a class="lente" id="${id}" href="${href}">${face}</a>` : html`<button class="lente" id="${id}">${face}</button>`}</span>`;
}
/** Botón de cristal con su nombre debajo, a un lado de la lente. */
export const side = (id, label, ic, { right = false, hidden = false } = {}) => html`<button class="lado ${right ? 'der' : ''}" id="${id}" ${hidden ? raw('hidden') : ''}><span class="icon-btn">${icon(ic)}</span><span class="txt">${label}</span></button>`;
export const setLabel = (el, id, text, ic) => {
  const b = $(`#${id}`, el);
  $('.txt', b).textContent = text;
  if (ic) $('.cara .i, .icon-btn .i', b).outerHTML = icon(ic).s;
};

/** Nombre de acorde o nota en la letra ancha; se encoge si es largo. */
export const big = (name) => html`<b class="nota" data-l="${Math.min(9, String(name).length)}">${String(name).split('/').map((t, i) => (i ? html`<wbr>/${t}` : t))}</b>`;

/** Pantalla negra: nombre, mensaje y nivel del micrófono. */
export const panel = ({ name = null, text = '', mic = true, extra = '', top = '' } = {}) => html`<section class="pantalla">${top}<div class="lee">${name === null ? '' : big(name)}<p class="say" aria-live="polite">${message(text)}</p></div>${mic || extra ? html`<div class="pie">${mic ? html`<span class="meter" aria-hidden="true">${icon('mic')}<i></i></span>` : ''}${extra}</div>` : ''}</section>`;

/** Parte un mensaje en titular y detalle: «La 5 suena al aire. Aprieta más.» */
function message(text) {
  const m = /^(.{2,38}?)([.…:])\s+(\S.*)$/s.exec(text);
  return m ? html`<strong>${m[1]}${m[2] === '.' ? '' : m[2]}</strong> <span>${m[3]}</span>` : html`<strong class="${text.length > 52 ? 'larga' : ''}">${text.replace(/([^.])\.$/, '$1')}</strong>`;
}
export function say(el, text, tone = '') {
  const s = $('.say', el);
  if (!s) return;
  mount(s, message(text));
  s.dataset.tone = tone;
}

/** Perilla de cromo. Por dentro es un deslizador normal, así que también funciona con teclado y lector de pantalla. */
export function knob(id, { value, min, max, step, label, size = 64, ticks = 0 }) {
  const R = size / 2;
  const marks = Array.from({ length: ticks }, (_, i) => { const a = ((-135 + (270 * i) / (ticks - 1)) * Math.PI) / 180; const p = (k) => `${(R + R * k * Math.sin(a)).toFixed(1)} ${(R - R * k * Math.cos(a)).toFixed(1)}`; return `M${p(0.86)}L${p(0.97)}`; }).join('');
  return html`<span class="perilla ${ticks ? 'con-marcas' : ''}" style="--d:${size}px;--g:${turn(value, min, max)}deg">${ticks ? raw(`<svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><path d="${marks}"/></svg>`) : ''}<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}"><i class="cabeza" aria-hidden="true"></i></span>`;
}
const turn = (v, min, max) => Math.round(-135 + ((v - min) / (max - min)) * 270);

if (typeof document !== 'undefined') {
  document.addEventListener('input', (e) => {
    const k = e.target.closest?.('.perilla');
    if (k) k.style.setProperty('--g', `${turn(Number(e.target.value), Number(e.target.min), Number(e.target.max))}deg`);
  });
  // Las perillas grandes se giran como una de verdad; en las pequeñas no cabe el giro y se arrastra hacia arriba
  // o a la derecha. En ambas, un toque en cada mitad cambia un paso.
  document.addEventListener('pointerdown', (e) => {
    const k = e.target.closest?.('.perilla');
    if (!k || e.button > 0) return;
    const input = $('input', k);
    if (input.disabled) return;
    e.preventDefault();
    input.focus({ preventScroll: true });
    const [min, max, step, from] = [input.min, input.max, input.step, input.value].map(Number);
    const box = k.getBoundingClientRect();
    let moved = false;
    const angle = (m) => (Math.atan2(m.clientX - box.left - box.width / 2, box.top + box.height / 2 - m.clientY) * 180) / Math.PI;
    let last = angle(e);
    let turned = 0;
    const put = (v) => {
      const n = Math.max(min, Math.min(max, min + Math.round((v - min) / step) * step));
      if (n === Number(input.value)) return;
      input.value = n;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const move = (m) => {
      const d = (m.clientX - e.clientX) - (m.clientY - e.clientY);
      if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > 5) moved = true;
      if (!moved) return;
      if (box.width < 100) { put(from + (d / 170) * (max - min)); return; }
      const now = angle(m);
      turned += ((now - last + 540) % 360) - 180;
      last = now;
      put(from + (turned / 270) * (max - min));
    };
    const end = (m) => {
      k.removeEventListener('pointermove', move);
      k.removeEventListener('pointerup', end);
      k.removeEventListener('pointercancel', end);
      if (!moved && m.type === 'pointerup') put(from + (e.clientX < box.left + box.width / 2 ? -step : step));
      if (Number(input.value) !== from) input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    k.setPointerCapture(e.pointerId);
    k.addEventListener('pointermove', move);
    k.addEventListener('pointerup', end);
    k.addEventListener('pointercancel', end);
  });
}

const nameOpts = () => ({ latin: state.settings.latin });
/** Nombre del acorde según el ajuste (Am o Lam). */
export const cn = (c) => chordName(c, nameOpts());
export const cnLong = (c) => chordLongName(c);
export const upper = (t) => t[0].toUpperCase() + t.slice(1);
export const nn = (pc) => noteName(pc, nameOpts());
/** Nota `pc` escrita como corresponde dentro del acorde `c`. */
export const nnIn = (c, pc) => spell(c, pc, state.settings.latin);

/** Mensaje breve que los lectores de pantalla también anuncian. */
export function toast(text) {
  const box = $('#toast');
  box.textContent = text;
  box.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => box.classList.remove('on'), 2600);
}

/** Diálogo modal. `render(body, close)` pinta el contenido. */
export function sheet(title, render) {
  const d = document.createElement('dialog');
  d.className = 'sheet';
  mount(d, html`<header><h2>${title}</h2><button class="icon-btn" data-close aria-label="Cerrar">${icon('cerrar')}</button></header><div class="sheet-body"></div>`);
  document.body.append(d);
  let cleanup = null;
  const close = () => d.close();
  d.addEventListener('close', () => { cleanup?.(); d.remove(); });
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) close(); });
  cleanup = render($('.sheet-body', d), close);
  d.showModal();
  return close;
}

export function ask(title, text, action) {
  return new Promise((resolve) => {
    let yes = false;
    const close = sheet(title, (body) => {
      mount(body, html`<p>${text}</p><div class="row end"><button class="btn quiet" data-close>Cancelar</button><button class="btn danger" id="ask-yes">${action}</button></div>`);
      $('#ask-yes', body).onclick = () => { yes = true; close(); };
      return () => resolve(yes);
    });
  });
}

export function micMessage(e) {
  if (e?.kind === 'denied' && window.parent !== window) return 'Aquí no tengo permiso para usar el micrófono. Si estás en la app de Claude, abre este enlace en Chrome o Safari y acepta el micrófono.';
  return {
    denied: 'El navegador no tiene permiso para usar el micrófono. Ábrelo en el candado de la barra de direcciones, permite el micrófono y vuelve a intentarlo.',
    missing: 'No encuentro ningún micrófono en este dispositivo.',
    busy: 'Otra app está usando el micrófono. Ciérrala y vuelve a intentarlo.',
    insecure: 'El micrófono solo funciona en páginas https.',
    unsupported: 'Este navegador no permite usar el micrófono aquí. Abre la página en Chrome o Safari.',
  }[e?.kind] || 'No he podido abrir el micrófono. Vuelve a intentarlo.';
}

export const frame = (fn) => {
  let id = 0;
  const loop = () => { id = requestAnimationFrame(loop); fn(); };
  loop();
  return () => cancelAnimationFrame(id);
};
