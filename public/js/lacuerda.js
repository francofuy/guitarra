// Lee las páginas de LaCuerda.net, con permiso de su autor. Solo se pide lo que la persona busca o abre.
// Sin DOM: el texto de la página se trata siempre como datos y se puede probar fuera del navegador.

export const SITE = 'https://acordes.lacuerda.net/';

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', iquest: '¿', iexcl: '¡' };
const decode = (t) => t.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));?/gi, (all, d, h, n) => (d || h ? String.fromCodePoint(Math.min(0x10ffff, parseInt(d || h, d ? 10 : 16))) : NAMED[n.toLowerCase()] ?? all));
const plain = (h) => decode(h.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
/** Valor de `nombre='…'` o de una lista `nombre=['a','b']` en un script de la página. */
const jsText = (html, name) => decode((new RegExp(`\\b${name}='((?:[^'\\\\]|\\\\.)*)'`).exec(html)?.[1] ?? '').replace(/\\(.)/g, '$1'));
const jsList = (html, name) => [...(new RegExp(`\\b${name}\\s*=\\s*\\[([^\\]]*)\\]`).exec(html)?.[1] ?? '').matchAll(/'([^']*)'|(\d+)/g)].map((m) => m[1] ?? m[2]);

/** Direcciones, siempre relativas a SITE. */
export const paths = {
  search: (q, only = 0, from = 0) => `busca.php?exp=${encodeURIComponent(q.trim().slice(0, 80)).replace(/%20/g, '+')}&canc=${only}&ini=${from}`,
  artist: (dir) => `${dir}/`,
  song: (dir, file, n = 1) => `${dir}/${file}${n > 1 ? `-${n}` : ''}.shtml`,
};
export const SAFE = /^(?:busca\.php\?exp=[^&#\s]{1,480}&canc=[012]&ini=\d{1,4}|[a-z0-9_]{1,90}\/(?:[a-z0-9_]{1,160}(?:-[1-9])?\.shtml)?)$/;

/** Al buscar el nombre exacto de un artista no hay resultados: LaCuerda manda a su página. Aquí, a cuál. */
export const HOME = /^(?:https:\/\/acordes\.lacuerda\.net)?\/([a-z0-9_]{1,90}\/)$/;

/**
 * «RTR-312»: qué es cada versión (R letra y acordes, T tablatura…) y en qué orden las ofrece la página.
 * Solo interesan las que traen letra y acordes.
 */
function versions(code) {
  const [kinds, order = ''] = code.split('-');
  return [...order].map(Number).filter((n) => kinds[n - 1] === 'R');
}

const ITEM = /<li id='r(\d+)' lcd='([A-Z]+-\d+)'>\s*<a href="([^"]*)">([\s\S]*?)<\/a>/gi;

/** Resultados de una búsqueda: canciones o, si lo escrito se parece más a un nombre, artistas. */
export function readSearch(html) {
  const total = Number(/<li class='last'><span>(\d+)/.exec(html)?.[1] ?? 0);
  const next = Number(/<li class='sel'>\d+<\/li><li onclick="[^"]*'ini\\?',(\d+)/.exec(html)?.[1] ?? 0);
  const artists = [...html.matchAll(/<li><a class=sb href="\/([a-z0-9_]+)\/">([\s\S]*?)<\/a><span>(\d+)/gi)].map((m) => ({ dir: m[1], name: plain(m[2]), songs: Number(m[3]) }));
  // Cada lista viene unas veces en orden y otras al revés, y la página lo dice en su propia función: hds[n]+'/'+fns[NMAX-n].
  const list = (name) => { const l = jsList(html, name); return new RegExp(`\\b${name}\\[\\s*NMAX\\s*-\\s*n\\s*\\]`).test(html) ? l.reverse() : l; };
  const dirs = list('hds');
  const files = list('fns');
  const songs = [];
  for (const block of html.split(/<tr>/i).slice(1)) {
    const [, home, name] = /<a href="\/([^"/]*)\/">([\s\S]*?)<\/a>/i.exec(block) || [];
    const artist = plain(name ?? '');
    for (const m of block.matchAll(ITEM)) {
      const i = Number(m[1]);
      // Si el artista de la fila no es el de la lista, la página cambió: mejor no enseñarla que abrir otra canción.
      if (home && dirs[i] === home && files[i]) songs.push({ dir: home, file: files[i], title: plain(m[4]), artist, versions: versions(m[2]) });
    }
  }
  return { artists, songs, total, next };
}

/** Texto sin tildes, mayúsculas ni signos, para comparar. */
export const flat = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Cuánto se parece una canción a lo escrito: 2 si es el título exacto, 1 si entre título y artista están todas las palabras. */
export function match(song, q) {
  const wanted = flat(q);
  if (flat(song.title) === wanted) return 2;
  const has = ` ${flat(`${song.title} ${song.artist}`)} `;
  return wanted.split(' ').every((w) => has.includes(` ${w} `)) ? 1 : 0;
}
/** Las que más se parecen primero; a igual parecido, el orden de LaCuerda. */
export const rank = (songs, q) => [2, 1, 0].flatMap((n) => songs.filter((s) => match(s, q) === n));

/**
 * Qué se buscaba, a partir de los resultados: `hits`, las canciones con acordes que llevan todo lo escrito, y `one`,
 * si todas son del mismo artista. «juanes la camisa negra» es una canción de uno; «rayando el sol», una que cantan varios.
 */
export function guess(songs, q) {
  const fit = songs.filter((s) => s.versions.length && match(s, q));
  // LaCuerda no dice cuál es la conocida. La que más gente ha transcrito, contando todas las del mismo artista, suele serlo.
  const fame = (s) => fit.reduce((n, x) => n + (x.dir === s.dir ? x.versions.length : 0), 0);
  const hits = [2, 1].flatMap((n) => fit.filter((s) => match(s, q) === n).sort((a, b) => fame(b) - fame(a)));
  return { hits, one: hits.length > 0 && hits.every((s) => s.dir === hits[0].dir) };
}

/** Si la página es la de un artista, su dirección; si no, ''. */
export const artistDir = (html) => (/<div class='bTit'>/.test(html) && /<link rel='canonical' href='https:\/\/acordes\.lacuerda\.net\/([a-z0-9_]{1,90})\/'/.exec(html)?.[1]) || '';

/** Todas las canciones de un artista, las más populares primero. */
export function readArtist(html, dir) {
  const artist = plain(/<div class='bTit'>\s*<h1>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? '');
  const all = [...html.matchAll(ITEM)].map((m) => ({ dir, file: m[3], title: plain(m[4].replace(/<em>[\s\S]*?<\/em>/gi, '')), artist, versions: versions(m[2]) })).filter((s) => /^[a-z0-9_]+$/.test(s.file));
  const top = jsList(html, 'popOrder').map((i) => all[Number(i)]).filter(Boolean);
  return { artist, songs: [...new Set([...top, ...all])] };
}

/** Una versión: letra con los acordes encima, tal como la escribió quien la transcribió. */
export function readSong(html) {
  const body = /<div id=t_body>\s*<pre>([\s\S]*?)<\/pre>/i.exec(html)?.[1];
  if (!body) return null;
  return {
    title: jsText(html, 'orola'),
    artist: jsText(html, 'oband'),
    by: jsText(html, 'oclb').split(';').at(-1).replace(/^\w:/, ''),
    text: decode(body.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')).replace(/\r/g, '').replace(/^\n+|\s+$/g, ''),
  };
}
