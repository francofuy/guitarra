import { audio } from './audio.js';
import { state } from './store.js';
import { $, $$, html, icon, mount } from './ui.js';
import { chords } from './views/chords.js';
import { home } from './views/home.js';
import { lesson } from './views/lesson.js';
import { player } from './views/player.js';
import { practice } from './views/practice.js';
import { settings } from './views/settings.js';
import { songEditor, songList, songView } from './views/songs.js';
import { tunerView } from './views/tuner.js';

const NAV = [['curso', 'Curso'], ['acordes', 'Acordes'], ['practicar', 'Practicar'], ['canciones', 'Canciones'], ['afinador', 'Afinador', 'afinar']];
const ROUTES = [
  [/^leccion-(\d+)$/, lesson, 'curso', 'Lección'],
  [/^acordes$/, chords, 'acordes', 'Acordes'],
  [/^practicar(?:-(\w+))?$/, practice, 'practicar', 'Practicar'],
  [/^canciones$/, songList, 'canciones', 'Canciones'],
  [/^nueva$/, (r) => songEditor(r, null), 'canciones', 'Pegar canción'],
  [/^editar-([\w-]+)$/, songEditor, 'canciones', 'Editar canción'],
  [/^cancion-([\w-]+)$/, songView, 'canciones', 'Canción'],
  [/^tocar-([\w-]+)$/, player, 'canciones', 'Tocar'],
  [/^afinador$/, tunerView, 'afinador', 'Afinador'],
  [/^ajustes$/, settings, 'ajustes', 'Ajustes'],
];

mount($('#nav'), html`${NAV.map(([k, t, i]) => html`<a href="#${k}" data-k="${k}">${icon(i || k)}<span>${t}</span></a>`)}`);
mount($('#gear'), icon('ajustes'));

let cleanup = null;
function route() {
  $$('dialog').forEach((d) => d.close());
  cleanup?.();
  const old = $('#view');
  // Un nodo nuevo por vista: así no quedan escuchadores de la anterior.
  const view = document.createElement('div');
  view.id = 'view';
  old.replaceWith(view);
  const hash = location.hash.slice(1);
  const [re, fn, tab, title] = ROUTES.find(([r]) => r.test(hash)) || [/^/, home, 'curso', 'Curso'];
  document.title = tab === 'curso' && fn === home ? 'Cejilla' : `${title} · Cejilla`;
  document.body.dataset.view = fn === player ? 'player' : fn === lesson ? 'lesson' : 'tab';
  $$('#nav a').forEach((a) => { if (a.dataset.k === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  window.scrollTo(0, 0);
  cleanup = fn(view, re.exec(hash)?.[1]) || null;
}
window.addEventListener('hashchange', route);
route();

// Los móviles solo dejan sonar tras un toque: se prepara el audio en el primero.
window.addEventListener('pointerdown', () => { audio().catch(() => {}); }, { once: true });

if (navigator.storage?.persist && state.songs.length) navigator.storage.persist().catch(() => {});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* en marcos incrustados no se permite */ });
}

let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  $('#install').hidden = false;
});
$('#install').onclick = async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  $('#install').hidden = true;
};
window.addEventListener('appinstalled', () => { $('#install').hidden = true; });
