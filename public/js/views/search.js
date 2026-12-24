// Buscador de canciones: consulta LaCuerda.net y convierte la versión elegida en una lección.
import { LACUERDA } from '../config.js';
import { armTurn, sleeve, turntable } from '../disco.js';
import { SITE, artistDir, flat, guess, paths, rank, readArtist, readSearch, readSong } from '../lacuerda.js';
import { arrange, parseSong, uniqueChords } from '../song.js';
import { addSong } from '../songs.js';
import { save, state } from '../store.js';
import { $, $$, cn, html, icon, mount, on, raw, sheet } from '../ui.js';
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
  if (pages.has(path)) return pages.get(path);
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
      remember(s.dir, s.artist);
      const id = song.saved?.id ?? addSong({ title: s.title, artist: s.artist, text: song.text, beats: 4, source: { url: song.url, by: song.by } }).id;
      close();
      location.hash = `#cancion-${id}`;
    };
    show();
    return null;
  });
}

/** Cantantes para empezar, mientras no haya otros abiertos hace poco. */
const STARTERS = [['soda_stereo', 'Soda Stereo'], ['juanes', 'Juanes'], ['mana', 'Maná'], ['shakira', 'Shakira'], ['luis_miguel', 'Luis Miguel'], ['jarabe_de_palo', 'Jarabe de Palo']].map(([dir, name]) => ({ dir, name }));
function singers() {
  const recent = state.recent.filter((a) => /^[a-z0-9_]{1,90}$/.test(a?.dir) && a.name);
  return [...recent, ...STARTERS.filter((a) => !recent.some((b) => b.dir === a.dir))].slice(0, Math.max(6, recent.length));
}
function remember(dir, name) {
  if (!name) return;
  state.recent = [{ dir, name }, ...state.recent.filter((a) => a?.dir !== dir)].slice(0, 8);
  save();
}

/** La lección que ya se hizo con esta canción, sea cual sea la versión. */
const owned = (s) => state.songs.find((x) => x.source?.url?.startsWith(`${SITE}${s.dir}/${s.file}`) && /^(?:-\d)?\.shtml$/.test(x.source.url.slice(SITE.length + s.dir.length + 1 + s.file.length)));
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const same = (a, b) => a.dir === b.dir && a.file === b.file;
const COVERS = 8;

/**
 * Caja de búsqueda y resultados. Un cantante es un disco: sus canciones son los surcos y la aguja va a la elegida.
 * Una canción que cantan varios es una caja de fundas. `onBusy(true)` mientras hay resultados en pantalla.
 */
export function searchBox(el, { onBusy }) {
  mount(el, html`<form class="busca" role="search"><label class="oculto" for="bq">Busca un cantante, una canción o los dos</label>${icon('buscar')}<input id="bq" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" placeholder="Cantante, canción o los dos" value="${memo.q}"><button type="button" class="icon-btn" id="bx" aria-label="Quitar la búsqueda" ${memo.q ? '' : raw('hidden')}>${icon('cerrar')}</button></form><p class="oculto" role="status" id="b-s"></p><div id="br"></div>`);
  const out = $('#br', el);
  const input = $('#bq', el);
  let turn = 0;
  let trip = 0;
  let eye = null;

  const tell = (text) => { $('#b-s', el).textContent = text; };
  const chosen = (v = memo.view) => v.songs[v.k];
  const versionsOf = (s) => (s.versions.length > 1 ? html`<button class="enlace" data-v>${s.versions.length} versiones</button>` : '');
  /** Fila sin disco: abre la canción en el tocadiscos. `from` dice de qué lista sale. */
  const row = (s, i, from) => (s.versions.length
    ? html`<li><button data-i="${i}" data-from="${from}"><span class="t"><b>${s.title}</b><span>${s.artist}</span></span><span class="m">${s.versions.length > 1 ? `${s.versions.length} versiones` : ''}</span></button></li>`
    : html`<li><a href="${SITE + s.dir}/${s.file}" target="_blank" rel="noopener"><span class="t"><b>${s.title}</b><span>${s.artist}</span></span><span class="m">Solo tablatura</span></a></li>`);
  /** Surco del disco puesto: se elige aquí y se aprende con el botón del disco. */
  const track = (s, i, on) => (s.versions.length
    ? html`<li><button class="surco" data-k="${i}" aria-pressed="${on}"><i class="lp-led"></i><b>${s.title}</b><span class="m">${s.versions.length > 1 ? `${s.versions.length} versiones` : ''}</span></button>${versionsOf(s)}</li>`
    : html`<li><a class="surco" href="${SITE + s.dir}/${s.file}" target="_blank" rel="noopener"><i class="lp-led sin"></i><b>${s.title}</b><span class="m">Solo tablatura</span></a></li>`);
  const artistsRow = (list, grid = false) => html`<div class="cantantes ${grid ? 'rejilla' : ''}">${list.map((a) => sleeve(a.name, a.dir, html`data-a="${a.dir}"`, a.songs ? count(a.songs, 'canción', 'canciones') : ''))}</div>`;
  const backBtn = (v) => (v.back ? html`<button class="icon-btn" id="b-b" aria-label="Volver a los resultados">${icon('atras')}</button>` : '');
  const sift = (v) => (v.full && v.songs.length > 12 ? html`<button class="icon-btn" id="b-lupa" aria-expanded="false" aria-controls="b-f" aria-label="Filtrar sus canciones">${icon('buscar')}</button>` : '');
  const source = (dir = '') => html`<p class="hint">Acordes de <a href="${SITE}${dir ? paths.artist(dir) : ''}" target="_blank" rel="noopener">LaCuerda.net</a>.</p>`;

  /** Título y línea de debajo, que cambian con la canción elegida. */
  const heading = (v) => (v.kind === 'disc' && v.named ? v.artist : chosen(v).title);
  const under = (v) => {
    const s = chosen(v);
    if (v.kind === 'covers') return html`${s.artist}, ${v.k + 1} de ${v.songs.length}${s.versions.length > 1 ? html`, ${versionsOf(s)}` : ''}`;
    if (v.named) return count(v.songs.filter((x) => x.versions.length).length, 'canción con acordes', 'canciones con acordes');
    return html`${s.artist}${s.versions.length > 1 ? html`, ${versionsOf(s)}` : ''}`;
  };

  /** Lleva la aguja, los títulos y los botones a la canción elegida, sin volver a dibujar la pantalla. */
  const point = () => {
    const v = memo.view;
    const s = chosen(v);
    const text = heading(v);
    trip += 1;
    delete out.dataset.trae;
    const name = $('.nombre', out);
    name.textContent = text;
    name.dataset.l = text.length > 22 ? 'l' : text.length > 14 ? 'm' : 's';
    mount($('#b-t', out), under(v));
    const verb = owned(s) ? 'Abrir' : 'Aprender';
    const go = $('#b-go', out);
    go.setAttribute('aria-label', `${verb} ${s.title}`);
    $('.txt', go).textContent = v.kind === 'covers' ? `${verb} esta` : verb;
    if (v.kind === 'covers') {
      $$('.fundas .funda', out).forEach((b, i) => b.setAttribute('aria-pressed', String(i === v.k)));
      $('#b-de', out).textContent = `Más de ${s.artist}`;
    }
    else {
      $$('[data-k]', out).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.k) === v.k)));
      const tracks = v.songs.filter((x) => x.versions.length);
      $('.plato', out).style.setProperty('--g', `${armTurn(tracks.length > 1 ? tracks.indexOf(s) / (tracks.length - 1) : 0).toFixed(1)}deg`);
      mount($('.mini p', out), html`<b>${s.title}</b><span>${s.artist}</span>`);
      $('.mini .btn', out).textContent = verb;
    }
  };
  const pick = (k) => { if (memo.view.k === k) return; memo.view.k = k; point(); };

  /** Trae la primera versión de la canción elegida y abre su lección. El disco gira mientras llega. */
  const learn = async () => {
    const s = chosen();
    const old = owned(s);
    if (old) { location.hash = `#cancion-${old.id}`; return; }
    if (out.dataset.trae) return;
    trip += 1;
    const mine = trip;
    const note = (t) => { $('#b-t', out).textContent = t; if ($('.mini span', out)) $('.mini span', out).textContent = t; tell(t); };
    out.dataset.trae = 'on';
    note('Trayendo los acordes…');
    try {
      const path = paths.song(s.dir, s.file, s.versions[0]);
      const got = readSong(await load(path));
      if (mine !== trip || !el.isConnected) return;
      delete out.dataset.trae;
      // Si la primera versión no se deja leer, se elige otra a mano.
      if (!arrange(parseSong(got?.text || '')).events.length) { point(); openSong(s); return; }
      remember(s.dir, s.artist);
      location.hash = `#cancion-${addSong({ title: s.title, artist: s.artist, text: got.text, beats: 4, source: { url: SITE + path, by: got.by } }).id}`;
    } catch (e) {
      if (mine !== trip || !el.isConnected) return;
      delete out.dataset.trae;
      note(e.message);
    }
  };

  const paintDisc = (v) => {
    mount(out, html`${turntable('b-go', 'Aprender')}
      <div class="rotulo">${backBtn(v)}<div><h2 class="nombre"></h2><p id="b-t"></p></div>${v.named ? sift(v) : ''}</div>
      ${v.typed ? html`<button class="enlace" data-only="1">¿Era el nombre de una canción?</button>` : ''}<div id="b-low"></div>
      <div class="mini pantalla" hidden><i class="lp"></i><p></p><button class="btn">Aprender</button></div>`);
    v.tried = false;
    low(v);
    // Con el disco fuera de la vista, la canción elegida y su botón siguen a mano abajo.
    eye = new IntersectionObserver(([x]) => { $('.mini', out).hidden = x.isIntersecting; }, { rootMargin: '-70px 0px -90px' });
    // La aguja sale de su reposo y baja al surco.
    $('.plato', out).getBoundingClientRect();
    point();
    eye.observe($('.plato .aro', out));
    if (lacks(v)) fill(v);
  };
  /** Al disco le faltan canciones: la búsqueda solo trajo unas pocas de este cantante. */
  const lacks = (v) => !v.full && !v.tried && v.songs.length < 8;
  /** Lo que va debajo del disco: la lista de canciones y otros que cantan la misma. */
  const low = (v) => {
    const many = v.songs.length > 1;
    const wait = lacks(v);
    mount($('#b-low', out), html`${(many || wait) && !v.named ? html`<div class="rotulo"><div><h2>Canciones de ${v.artist}</h2></div>${sift(v)}</div>` : ''}
      ${v.full ? html`<input id="b-f" type="text" hidden autocomplete="off" spellcheck="false" aria-label="Filtrar sus canciones" placeholder="Filtrar sus canciones">` : ''}
      ${many ? html`<ul class="songs pantalla lista surcos" id="b-l"></ul>` : ''}${wait ? html`<p class="found cargando">Trayendo las demás…</p>` : ''}
      ${v.others?.length ? html`<h2>También la cantan</h2><ul class="songs pantalla lista">${v.others.map((s, i) => row(s, i, 'others'))}</ul>` : ''}
      <div class="row">${v.full || wait ? '' : html`<button class="btn quiet" data-a="${v.dir}">Todas las canciones de ${v.artist}</button>`}${v.all ? html`<button class="btn quiet" id="b-all">Ver todos los resultados</button>` : ''}</div>${source(v.dir)}`);
    if (!many) return;
    const list = (t = '') => {
      const key = flat(t);
      const some = v.songs.map((s, i) => [s, i]).filter(([s]) => flat(s.title).includes(key));
      mount($('#b-l', out), some.length ? some.map(([s, i]) => track(s, i, i === v.k)) : html`<li class="surco">Ninguna se llama así.</li>`);
    };
    list();
    if (v.full) $('#b-f', out).oninput = (e) => list(e.target.value);
  };
  /** Completa el disco con la lista del cantante, sin quitarle el turno a la canción si se pide mientras tanto. */
  const fill = async (v) => {
    const here = () => memo.view === v && el.isConnected && !v.full;
    const path = paths.artist(v.dir);
    if (!pages.has(path)) await new Promise((r) => { setTimeout(r, Math.max(0, free - Date.now())); });
    if (!here()) return;
    try {
      if (out.dataset.trae) throw new Error('ocupado');
      const { songs } = readArtist(await load(path), v.dir);
      if (!here()) return;
      const now = chosen(v);
      const k = songs.findIndex((s) => same(s, now));
      Object.assign(v, k < 0 ? { songs: [now, ...songs], k: 0 } : { songs, k }, { full: true });
      remember(v.dir, v.artist);
      const busy = out.dataset.trae;
      low(v);
      if (!busy) point();
    } catch {
      if (here()) { v.tried = true; low(v); }
    }
  };

  const paintCovers = (v) => {
    mount(out, html`<div class="fundas" role="group" aria-label="Quién la canta">${v.songs.map((s, i) => sleeve(s.artist, s.dir, html`data-k="${i}"`))}</div>
      <div class="rotulo centro">${backBtn(v)}<div><h2 class="nombre"></h2><p id="b-t"></p></div></div>
      <button class="btn big" id="b-go">${icon('play')}<span class="txt"></span></button><div class="row center"><button class="btn quiet" id="b-de"></button>${v.only && !v.artists.length ? html`<button class="btn quiet" data-only="0">Buscar en todo</button>` : ''}</div>
      ${v.rest.length ? html`<h2>Otras canciones</h2><ul class="songs pantalla lista">${v.rest.map((s, i) => row(s, i, 'rest'))}</ul>` : ''}${v.next ? html`<div class="row"><button class="btn quiet" id="b-m">Más resultados</button></div>` : ''}
      ${v.artists.length ? html`<h2>Cantantes</h2>${artistsRow(v.artists)}` : ''}${source()}`);
    const rail = $('.fundas', out);
    const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
    rail.scrollLeft = v.k * step;
    rail.onscroll = () => pick(Math.max(0, Math.min(v.songs.length - 1, Math.round(rail.scrollLeft / step))));
    on(rail, 'click', '[data-k]', (b) => rail.scrollTo({ left: Number(b.dataset.k) * step, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }));
    point();
  };

  const paint = () => {
    const v = memo.view;
    eye?.disconnect();
    trip += 1;
    delete out.dataset.trae;
    onBusy(Boolean(v));
    $('#bx', el).hidden = !v && !input.value;
    if (!v) { mount(out, LACUERDA ? html`<h2>Cantantes</h2>${artistsRow(singers())}` : ''); tell(''); return; }
    if (v.kind === 'wait') { mount(out, html`${turntable()}<p class="found cargando">${v.text}</p>`); tell(v.text); }
    else if (v.kind === 'error') { mount(out, html`${v.back ? html`<div class="rotulo">${backBtn(v)}</div>` : ''}<p class="found">${v.text}</p><div class="row"><button class="btn" id="b-r">Reintentar</button><a class="btn quiet" href="${SITE + paths.search(memo.q)}" target="_blank" rel="noopener">Abrir en LaCuerda</a></div><p class="hint">Si la abres allí, puedes copiar la letra con acordes y <a href="#nueva">pegarla aquí</a>.</p>`); tell(v.text); }
    else if (v.kind === 'closed') mount(out, html`<div class="empty crema"><b>Búscala en LaCuerda</b><span>Se abre en otra pestaña. Copia la letra con acordes, vuelve y pégala: la convierto en una lección.</span><a class="btn" href="${SITE + paths.search(memo.q)}" target="_blank" rel="noopener">${icon('buscar')}Abrir en LaCuerda</a><a class="btn quiet" href="#nueva">${icon('mas')}Pegar la canción</a></div>`);
    else if (v.kind === 'disc') { paintDisc(v); tell(`${heading(v)}. ${count(v.songs.length, 'canción', 'canciones')}.`); }
    else if (v.kind === 'covers') { paintCovers(v); tell(`${heading(v)}, en ${count(v.songs.length, 'versión', 'versiones')}.`); }
    else {
      const again = v.artists.length && v.songs.length ? null : v.artists.length ? ['1', 'Buscar solo en canciones'] : v.only ? ['0', 'Buscar en todo'] : ['2', 'Buscar solo en cantantes'];
      const swap = again ? html`<div class="row"><button class="btn quiet" data-only="${again[0]}">${again[1]}</button></div>` : '';
      const none = !v.songs.length && !v.artists.length;
      if (none) mount(out, html`<p class="found">No encuentro «${memo.q}» en LaCuerda.</p><p class="hint">Revisa cómo está escrito o busca solo parte del título. También puedes <a href="#nueva">pegar la letra con acordes</a>.</p>${swap}`);
      else {
        mount(out, html`${v.back ? html`<div class="rotulo">${backBtn(v)}<div><h2>Todos los resultados</h2></div></div>` : ''}${v.artists.length ? html`${v.songs.length ? html`<h2>Cantantes</h2>` : html`<h2>Cantantes que se llaman así</h2>`}${artistsRow(v.artists, !v.songs.length)}` : ''}
          ${v.songs.length ? html`${v.back ? '' : html`<h2>Canciones</h2><p class="hint">Ninguna coincide del todo. Prueba a añadir el cantante, por ejemplo «noche de paz villancicos».</p>`}<ul class="songs pantalla lista">${v.songs.map((s, i) => row(s, i, 'songs'))}</ul>${v.next ? html`<div class="row"><button class="btn quiet" id="b-m">Más resultados</button></div>` : ''}` : ''}${swap}${source()}`);
      }
      tell(none ? `No encuentro «${memo.q}».` : [v.songs.length ? count(v.songs.length, 'canción', 'canciones') : '', v.artists.length ? count(v.artists.length, 'cantante', 'cantantes') : ''].filter(Boolean).join(' y '));
    }
  };

  /** Cambia de pantalla; al volver a una anterior queda donde estaba. */
  const go = (view) => {
    if (memo.view) memo.view.y = window.scrollY;
    memo.view = view;
    if (!el.isConnected) return;
    paint();
    window.scrollTo(0, view?.y || 0);
  };
  const run = async (job, text, back = null) => {
    turn += 1;
    const mine = turn;
    go({ kind: 'wait', text });
    let next;
    try { next = await job(); } catch (e) { next = { kind: 'error', text: e.message, job, wait: text, back }; }
    if (mine === turn) go(next);
  };

  /** Pone en el tocadiscos lo que se sabe de un artista sin pedir nada más: la canción `s` y las suyas entre `songs`. */
  const disc = (s, songs, extra) => {
    const his = [s, ...songs.filter((x) => x.dir === s.dir && x.versions.length && !same(x, s))];
    const others = songs.filter((x) => x.dir !== s.dir && flat(x.title) === flat(s.title));
    return { kind: 'disc', dir: s.dir, artist: s.artist, songs: his, k: 0, others, ...extra };
  };
  const wholeDisc = (page, dir, extra) => {
    const a = readArtist(page, dir);
    const k = a.songs.findIndex((s) => s.versions.length);
    // Un artista que solo tiene tablaturas no tiene nada que poner: se enseña como lista.
    if (k < 0) return { kind: 'list', artists: [], songs: a.songs, next: 0, only: 1, back: extra.back };
    remember(dir, a.artist);
    return { kind: 'disc', dir, ...a, k, full: true, named: true, ...extra };
  };
  const sorted = (r, artists, only) => {
    const songs = rank(r.songs, memo.q);
    const { hits, one } = guess(songs, memo.q);
    const list = { kind: 'list', artists, songs, next: r.next, only };
    if (!hits.length) return list;
    if (one) return disc(hits[0], [...hits, ...songs.filter((s) => !hits.includes(s))], { all: songs.some((s) => s.dir !== hits[0].dir) ? list : null });
    const top = hits.slice(0, COVERS);
    return { ...list, kind: 'covers', songs: top, rest: songs.filter((s) => !top.includes(s)), k: 0 };
  };
  const find = (only = 0) => run(async () => {
    const page = await load(paths.search(memo.q, only));
    const dir = artistDir(page);
    if (dir) return wholeDisc(page, dir, { back: null, typed: true });
    const r = readSearch(page);
    // La búsqueda general contesta solo con artistas en cuanto alguno se parece: «noche de paz» da «Grupo La Noche».
    // Si ninguno lleva todo lo escrito, seguramente se buscaba una canción.
    const words = flat(memo.q).split(' ');
    if (!only && r.artists.length && !r.artists.some((a) => words.every((x) => flat(a.name).includes(x)))) {
      const t = readSearch(await load(paths.search(memo.q, 1)));
      return sorted(t, r.artists, t.songs.length ? 1 : 0);
    }
    return sorted(r, r.artists, only);
  }, `Buscando «${memo.q}»…`);
  const openArtist = (dir, back) => run(async () => wholeDisc(await load(paths.artist(dir)), dir, { back }), 'Trayendo sus canciones…', back);
  const clear = () => { turn += 1; memo.q = ''; input.value = ''; go(null); };

  $('form', el).onsubmit = (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) { clear(); return; }
    input.blur();
    memo.q = q;
    if (LACUERDA) find(); else go({ kind: 'closed' });
  };
  input.oninput = () => { $('#bx', el).hidden = !memo.view && !input.value; };
  $('#bx', el).onclick = () => { clear(); input.focus(); };
  on(out, 'click', '[data-only]', (b) => find(Number(b.dataset.only)));
  on(out, 'click', '#b-go,.mini .btn', learn);
  on(out, 'click', '.surco[data-k]', (b) => pick(Number(b.dataset.k)));
  on(out, 'click', '[data-v]', () => openSong(chosen()));
  on(out, 'click', '[data-i]', (b) => {
    const v = memo.view;
    const from = v[b.dataset.from];
    go(disc(from[Number(b.dataset.i)], [...new Set([...from, ...v.songs])], { back: v }));
  });
  on(out, 'click', '#b-lupa', (b) => {
    const field = $('#b-f', out);
    field.hidden = !field.hidden;
    b.setAttribute('aria-expanded', String(!field.hidden));
    if (field.hidden) { field.value = ''; field.oninput({ target: field }); } else { field.focus({ preventScroll: true }); field.scrollIntoView({ block: 'start' }); }
  });
  on(out, 'click', '#b-r', () => run(memo.view.job, memo.view.wait, memo.view.back));
  on(out, 'click', '#b-b', () => { turn += 1; go(memo.view.back); });
  on(out, 'click', '#b-all', () => go({ ...memo.view.all, back: memo.view }));
  on(out, 'click', '#b-de', () => openArtist(chosen().dir, memo.view));
  on(out, 'click', '#b-m', async (b) => {
    const v = memo.view;
    const into = v.rest || v.songs;
    b.disabled = true;
    b.textContent = 'Buscando más…';
    try {
      const r = readSearch(await load(paths.search(memo.q, v.only, v.next)));
      into.push(...rank(r.songs, memo.q).filter((s) => ![...into, ...v.songs].some((x) => same(x, s))));
      v.next = r.next > v.next ? r.next : 0;
      if (memo.view === v && el.isConnected) paint();
    } catch { b.disabled = false; b.textContent = 'Reintentar'; }
  });
  on(out, 'click', '[data-a]', (b) => {
    if (!memo.view) { memo.q = $('b', b).firstChild.textContent; input.value = memo.q; }
    openArtist(b.dataset.a, memo.view);
  });
  // Al volver de una canción siguen aquí los resultados; una búsqueda a medias se repite.
  if (memo.view?.kind === 'wait') memo.view = null;
  paint();
  return () => { eye?.disconnect(); trip += 1; };
}
