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
  curso: '<path d="M4 19V6a2 2 0 0 1 2-2h13v13H6a2 2 0 0 0-2 2Zm0 0a2 2 0 0 0 2 2h13"/>',
  acordes: '<path d="M5 4h14M5 4v16M9.7 4v16M14.3 4v16M19 4v16M5 9.3h14M5 14.6h14"/><circle cx="9.7" cy="12" r="1.9" fill="currentColor"/><circle cx="14.3" cy="6.7" r="1.9" fill="currentColor"/>',
  practicar: '<path d="M8 21h8M7 21 10 3h4l3 18M8.2 14h7.6M12 14l5-8"/>',
  canciones: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  afinar: '<path d="M8 3v7a4 4 0 0 0 8 0V3M12 14v7"/>',
  ajustes: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  play: '<path d="M7 4.5v15l12-7.5Z" fill="currentColor"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/>',
  sonar: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5ZM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  atras: '<path d="M15 5 8 12l7 7"/>',
  sigue: '<path d="m9 5 7 7-7 7"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  cerrar: '<path d="m6 6 12 12M18 6 6 18"/>',
  borrar: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
  abajo: '<path d="M12 4v15M6 13l6 6 6-6"/>',
  arriba: '<path d="M12 20V5M6 11l6-6 6 6"/>',
};
export const icon = (name) => raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`);

const nameOpts = () => ({ latin: state.settings.latin });
/** Nombre del acorde según el ajuste (Am o Lam). */
export const cn = (c) => chordName(c, nameOpts());
export const cnLong = (c) => chordLongName(c);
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
