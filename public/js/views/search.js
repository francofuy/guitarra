// Buscador de canciones: consulta LaCuerda.net y convierte la versión elegida en una lección.
import { LACUERDA } from '../config.js';
import { SITE, artistDir, flat, match, paths, rank, readArtist, readSearch, readSong } from '../lacuerda.js';
import { arrange, parseSong, uniqueChords } from '../song.js';
import { addSong } from '../songs.js';
import { state } from '../store.js';
import { $, cn, html, icon, mount, on, raw, sheet } from '../ui.js';
import { songSheet } from './songs.js';

/** Lo último buscado, para encontrarlo igual al volver de una canción. */
const memo = { q: '', only: 0, view: null };
const pages = new Map();
let free = 0;
// Su web pide 5 s entre consultas. Si la app sale del mismo servidor que el puente, ya se ocupa él; si no, se espera aquí.
const GAP = LACUERDA.startsWith('https:') ? 5000 : 0;

async function load(path) {
  if (pages.has(path)) return pages.get(path);
  const pause = free - Date.now();
  if (pause > 0) await new Promise((r) => { setTimeout(r, pause); });
  free = Date.now() + GAP;
  let r;
  try { r = await fetch(LACUERDA + path, { credentials: 'omit', signal: AbortSignal.timeout?.(45000) }); } catch { throw new Error(navigator.onLine === false ? 'Sin conexión. Las canciones que ya guardaste siguen aquí.' : 'No llego a LaCuerda. Prueba otra vez en un momento.'); }
  if (r.status === 404) throw new Error('Esa página ya no está en LaCuerda.');
  if (!r.ok) throw new Error(r.status === 503 ? 'Hay mucha gente buscando. Prueba otra vez en unos segundos.' : 'LaCuerda no responde. Prueba otra vez en un momento.');
  const text = await r.text();
  pages.set(path, text);
  if (pages.size > 40) pages.delete(pages.keys().next().value);
  return text;
}

const link = (path, text) => html`<a href="${SITE + path}" target="_blank" rel="noopener">${text}</a>`;
export const credit = (s) => html`<p class="hint">Transcripción${s.by ? ` de ${s.by}` : ''} en <a href="${s.url}" target="_blank" rel="noopener">LaCuerda.net</a>, para uso privado.</p>`;

/** Previsualiza una canción, deja cambiar de versión y la convierte en lección. */
function openSong(s) {
  sheet(s.title, (el, close) => {
    let n = s.versions[0];
    let song = null;
    mount(el, html`<p class="quien">${s.artist}</p>${s.versions.length > 1 ? html`<div class="versiones" role="group" aria-label="Versiones">${s.versions.map((v, i) => html`<button class="btn quiet" data-n="${v}">Versión ${i + 1}</button>`)}</div>` : ''}
      <div id="sg" class="crema" aria-live="polite"></div><button class="btn big" id="learn" disabled>Aprender esta canción</button><div id="sg-c"></div>`);
    const show = async () => {
      const mine = n;
      const url = SITE + paths.song(s.dir, s.file, n);
      song = null;
      $('#learn', el).disabled = true;
      el.querySelectorAll('[data-n]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n)));
      mount($('#sg-c', el), '');
      mount($('#sg', el), html`<p class="found cargando">Trayendo la canción…</p>`);
      try {
        const got = readSong(await load(paths.song(s.dir, s.file, n)));
        if (mine !== n || !el.isConnected) return;
        const { lines, events } = arrange(parseSong(got?.text || ''));
        if (!events.length) { mount($('#sg', el), html`<p class="found">Esta versión no trae acordes que pueda leer.</p><p>${link(paths.song(s.dir, s.file, n), 'Verla en LaCuerda')}</p>`); return; }
        const u = uniqueChords(events);
        const saved = state.songs.find((x) => x.source?.url === url);
        song = { ...got, url, saved };
        mount($('#sg', el), html`<p class="found"><b>${u.length} ${u.length === 1 ? 'acorde' : 'acordes'}</b></p><div class="chips">${u.map((c) => html`<i>${cn(c.chord)}</i>`)}</div><div class="sheet-music muestra">${songSheet(lines)}</div>`);
        mount($('#sg-c', el), credit({ by: got.by, url }));
        $('#learn', el).textContent = saved ? 'Ya la tienes: abrir' : 'Aprender esta canción';
        $('#learn', el).disabled = false;
      } catch (e) {
        if (mine === n && el.isConnected) mount($('#sg', el), html`<p class="found">${e.message}</p><button class="btn quiet" id="sg-r">Reintentar</button>`);
      }
    };
    on(el, 'click', '[data-n]', (b) => { n = Number(b.dataset.n); show(); });
    on(el, 'click', '#sg-r', show);
    $('#learn', el).onclick = () => {
      if (!song) return;
      const id = song.saved?.id ?? addSong({ title: s.title, artist: s.artist, text: song.text, beats: 4, source: { url: song.url, by: song.by } }).id;
      close();
      location.hash = `#cancion-${id}`;
    };
    show();
    return null;
  });
}

/** Caja de búsqueda y resultados. `onBusy(true)` mientras hay resultados en pantalla. */
export function searchBox(el, { onBusy }) {
  mount(el, html`<form class="busca" role="search"><label class="oculto" for="bq">Busca una canción o un artista</label>${icon('buscar')}<input id="bq" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" placeholder="Canción o artista" value="${memo.q}"><button type="button" class="icon-btn" id="bx" aria-label="Quitar la búsqueda" ${memo.q ? '' : raw('hidden')}>${icon('cerrar')}</button></form><div id="br" aria-live="polite"></div>`);
  const out = $('#br', el);
  const input = $('#bq', el);
  let turn = 0;

  const row = (s, i, one) => (s.versions.length
    ? html`<li><button data-i="${i}"><span class="t"><b>${s.title}</b>${one ? '' : html`<span>${s.artist}</span>`}</span><span class="m">${s.versions.length > 1 ? `${s.versions.length} versiones` : ''}</span></button></li>`
    : html`<li><a href="${SITE + s.dir}/${s.file}" target="_blank" rel="noopener"><span class="t"><b>${s.title}</b>${one ? '' : html`<span>${s.artist}</span>`}</span><span class="m">Sin acordes, solo tablatura</span></a></li>`);

  const paint = () => {
    const v = memo.view;
    onBusy(Boolean(v));
    $('#bx', el).hidden = !v && !input.value;
    if (!v) { mount(out, ''); return; }
    const again = v.artists?.length && v.songs?.length ? null : v.artists?.length ? ['1', 'Buscar solo en canciones'] : v.only ? ['0', 'Buscar en todo'] : ['2', 'Buscar solo en artistas'];
    const swap = again ? html`<button class="btn quiet" data-only="${again[0]}">${again[1]}</button>` : '';
    if (v.kind === 'wait') mount(out, html`<p class="found cargando">${v.text}</p>`);
    else if (v.kind === 'error') mount(out, html`<p class="found">${v.text}</p><div class="row"><button class="btn" id="b-r">Reintentar</button><a class="btn quiet" href="${SITE + paths.search(memo.q)}" target="_blank" rel="noopener">Abrir en LaCuerda</a></div><p class="hint">Si la abres allí, puedes copiar la letra con acordes y <a href="#nueva">pegarla aquí</a>.</p>`);
    else if (v.kind === 'closed') mount(out, html`<div class="empty crema"><b>Búscala en LaCuerda</b><span>Se abre en otra pestaña. Copia la letra con acordes, vuelve y pégala: la convierto en una lección.</span><a class="btn" href="${SITE + paths.search(memo.q)}" target="_blank" rel="noopener">${icon('buscar')}Abrir en LaCuerda</a><a class="btn quiet" href="#nueva">${icon('mas')}Pegar la canción</a></div>`);
    else if (v.kind === 'artist') {
      mount(out, html`${v.back ? html`<div class="cab con-atras"><button class="icon-btn" id="b-b" aria-label="Volver a los resultados">${icon('atras')}</button><h2>${v.artist}</h2></div>` : html`<h2>${v.artist}</h2>`}${v.songs.length > 12 ? html`<label class="field" for="b-f">Filtrar sus ${v.songs.length} canciones<input id="b-f" type="text" autocomplete="off" spellcheck="false"></label>` : ''}<ul class="songs pantalla lista" id="b-l"></ul>${v.back ? '' : html`<div class="row"><button class="btn quiet" data-only="1">Buscar canciones que se llamen así</button></div>`}`);
      const list = (t = '') => { const key = flat(t); mount($('#b-l', out), v.songs.map((s, i) => [s, i]).filter(([s]) => flat(s.title).includes(key)).map(([s, i]) => row(s, i, true))); };
      list();
      if ($('#b-f', out)) $('#b-f', out).oninput = (e) => list(e.target.value);
    } else if (!v.songs.length && !v.artists.length) mount(out, html`<p class="found">No encuentro «${memo.q}» en LaCuerda.</p><p class="hint">Revisa cómo está escrito o busca solo parte del título. También puedes <a href="#nueva">pegar la letra con acordes</a>.</p><div class="row">${swap}</div>`);
    else {
      mount(out, html`${v.songs.length ? html`<h2>Canciones</h2>${v.songs.some((s) => match(s, memo.q)) ? '' : html`<p class="hint">Ninguna coincide del todo. Prueba a añadir el artista, por ejemplo «noche de paz villancicos».</p>`}<ul class="songs pantalla lista">${v.songs.map((s, i) => row(s, i))}</ul>${v.next ? html`<div class="row"><button class="btn quiet" id="b-m">Más canciones</button></div>` : ''}` : ''}
        ${v.artists.length ? html`<h2>Artistas</h2><ul class="songs pantalla lista">${v.artists.map((a) => html`<li><button data-a="${a.dir}"><span class="t"><b>${a.name}</b></span><span class="m">${a.songs} ${a.songs === 1 ? 'canción' : 'canciones'}</span></button></li>`)}</ul>` : ''}${swap ? html`<div class="row">${swap}</div>` : ''}`);
    }
  };

  const run = async (job, text) => {
    turn += 1;
    const mine = turn;
    memo.view = { kind: 'wait', text };
    paint();
    let next;
    try { next = await job(); } catch (e) { next = { kind: 'error', text: e.message, job, wait: text }; }
    if (mine !== turn) return;
    memo.view = next;
    if (el.isConnected) paint();
  };
  const find = (only = 0) => run(async () => {
    const page = await load(paths.search(memo.q, only));
    const dir = artistDir(page);
    if (dir) return { kind: 'artist', ...readArtist(page, dir), back: null };
    const r = readSearch(page);
    // La búsqueda general contesta solo con artistas en cuanto alguno se parece: «noche de paz» da «Grupo La Noche».
    // Si ninguno lleva todo lo escrito, seguramente se buscaba una canción.
    const words = flat(memo.q).split(' ');
    if (!only && r.artists.length && !r.artists.some((a) => words.every((x) => flat(a.name).includes(x)))) {
      const t = readSearch(await load(paths.search(memo.q, 1)));
      return { kind: 'songs', artists: r.artists, songs: rank(t.songs, memo.q), next: t.next, only: t.songs.length ? 1 : 0 };
    }
    return { kind: 'songs', artists: r.artists, songs: rank(r.songs, memo.q), next: r.next, only };
  }, `Buscando «${memo.q}»…`);
  const clear = () => { turn += 1; memo.q = ''; memo.view = null; input.value = ''; paint(); };

  $('form', el).onsubmit = (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) { clear(); return; }
    input.blur();
    memo.q = q;
    if (LACUERDA) find(); else { memo.view = { kind: 'closed' }; paint(); }
  };
  input.oninput = () => { $('#bx', el).hidden = !memo.view && !input.value; };
  $('#bx', el).onclick = () => { clear(); input.focus(); };
  on(out, 'click', '[data-only]', (b) => find(Number(b.dataset.only)));
  on(out, 'click', '[data-i]', (b) => openSong(memo.view.songs[Number(b.dataset.i)]));
  on(out, 'click', '#b-r', () => run(memo.view.job, memo.view.wait));
  on(out, 'click', '#b-b', () => { memo.view = memo.view.back; paint(); });
  on(out, 'click', '#b-m', async (b) => {
    const v = memo.view;
    b.disabled = true;
    b.textContent = 'Buscando más…';
    try {
      const r = readSearch(await load(paths.search(memo.q, v.only, v.next)));
      v.songs.push(...rank(r.songs, memo.q).filter((s) => !v.songs.some((x) => x.dir === s.dir && x.file === s.file)));
      v.next = r.next > v.next ? r.next : 0;
      if (memo.view === v && el.isConnected) paint();
    } catch (e) { b.disabled = false; b.textContent = 'Reintentar'; }
  });
  on(out, 'click', '[data-a]', (b) => {
    const back = memo.view;
    run(async () => ({ kind: 'artist', ...readArtist(await load(paths.artist(b.dataset.a)), b.dataset.a), back }), 'Trayendo sus canciones…');
  });
  // Al volver de una canción siguen aquí los resultados; una búsqueda a medias se repite.
  if (memo.view?.kind === 'wait') memo.view = null;
  paint();
}
