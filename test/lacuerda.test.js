import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { artistDir, guess, HOME, match, paths, rank, readArtist, readSearch, readSong, SAFE } from '../public/js/lacuerda.js';
import { arrange, parseSong, uniqueChords } from '../public/js/song.js';
import { createRelay } from '../relay.js';
import worker from '../cloudflare/puente.js';
import { LACUERDA } from '../public/js/config.js';

// Páginas inventadas con la misma forma que las de LaCuerda.
const item = (i, code, title, href = 'javascript:') => `<li id='r00${i}' lcd='${code}'><a href="${href}">${title}</a></li>`;
const DIRS = ['los_grillos', 'los_grillos', 'ana'];
const FILES = ['la_nina_del_rio', 'solo_tablatura', 'otra'];
const js = (l, back) => (back ? [...l].reverse() : l).map((x) => `'${x}'`).join(',');
const results = (dirsBack, filesBack) => `function lOpen(n,v) { fn=''+hds[${dirsBack ? 'NMAX-n' : 'n'}]+'/'+fns[${filesBack ? 'NMAX-n' : 'n'}]; }
<div class='multipag'><ul>
<li class='sel'>1</li><li onclick="w.location='javascript:sChg(\\'ini\\',50)'">2</li><li class='last'><span>92</span> resultados</li></ul></div>
<table id=s_main><tr><td>
<a href="/los_grillos/">Los Grillos &amp; C&iacute;a</A></TD><td><ul class=b_main>
${item(0, 'RTR-312', 'La ni&ntilde;a <em>del</em> r&#237;o')}
${item(1, 'TB-12', 'Solo tablatura')}
</ul></td></tr>
<tr><td>
<a href="/ana/">Ana</A></TD><td><ul class=b_main>
${item(2, 'R-1', 'Otra')}
</ul></td></tr></table>
<script>
var hds=[${js(DIRS, dirsBack)}];
var fns=[${js(FILES, filesBack)}];
var NMAX=2;
</script>`;

test('lee los resultados de canciones, estén las direcciones en orden o al revés', () => {
  for (const [dirsBack, filesBack] of [[false, false], [false, true], [true, false], [true, true]]) {
    const r = readSearch(results(dirsBack, filesBack));
    assert.deepEqual(r.songs, [
      { dir: 'los_grillos', file: 'la_nina_del_rio', title: 'La niña del río', artist: 'Los Grillos & Cía', versions: [3, 1] },
      { dir: 'los_grillos', file: 'solo_tablatura', title: 'Solo tablatura', artist: 'Los Grillos & Cía', versions: [] },
      { dir: 'ana', file: 'otra', title: 'Otra', artist: 'Ana', versions: [1] },
    ]);
    assert.deepEqual([r.total, r.next, r.artists.length], [92, 50, 0]);
  }
  // Si las direcciones no cuadran con el artista a la vista, no se enseña una canción equivocada.
  assert.deepEqual(readSearch(results(false, false).replace("'ana'", "'eva'")).songs.map((s) => s.dir), ['los_grillos', 'los_grillos']);
});

test('lee los resultados de artistas y una búsqueda sin nada', () => {
  const r = readSearch('<ul id=i_main class=s_blist><li><a class=sb href="/ana/"><b>Ana</b> Mar&iacute;a</a><span>33 canciones</span></li></ul>');
  assert.deepEqual(r.artists, [{ dir: 'ana', name: 'Ana María', songs: 33 }]);
  assert.deepEqual(readSearch('<html></html>'), { artists: [], songs: [], total: 0, next: 0 });
});

test('lista las canciones de un artista con las más populares primero', () => {
  const r = readArtist(`<div class='bTit'><h1>Ana</h1></div><ul id=b_main>
${item(0, 'R-1', 'Uno <em>acordes</em>', 'uno')}
${item(1, 'RR-21', 'Dos <em>acordes</em>', 'dos')}
${item(2, 'R-1', 'Fuera', '../../otra')}</ul><script>popOrder = [1];</script>`, 'ana');
  assert.equal(r.artist, 'Ana');
  assert.deepEqual(r.songs.map((s) => [s.title, s.file, s.versions]), [['Dos', 'dos', [2, 1]], ['Uno', 'uno', [1]]]);
});

test('reconoce la página de un artista cuando la búsqueda lleva a ella', () => {
  const home = `<link rel='canonical' href='https://acordes.lacuerda.net/los_grillos/'><div class='bTit'><h1>Los Grillos</h1></div>`;
  assert.equal(artistDir(home), 'los_grillos');
  assert.equal(artistDir(results(false, false)), '');
  assert.equal(artistDir(home.replace('los_grillos/', '../x/')), '');
});

test('una versión se convierte en texto que la app sabe leer', () => {
  const s = readSong(`<script>oband='Ana O\\'Hara', orola='R&iacute;o', oclb='U:eva;Eva';</script><div id=t_body><PRE>
<em>Intro: </em><A>LA</A> <A>MI7</A>
<div></div><A>LA</A>        <A>FA#m</A>
Baja el r&iacute;o &lt;claro&gt;
<A>RE</A>    <A>MI7</A>
hasta el mar
</PRE></div>`);
  assert.deepEqual([s.title, s.artist, s.by], ['Río', "Ana O'Hara", 'Eva']);
  assert.match(s.text, /Baja el río <claro>/);
  assert.deepEqual(uniqueChords(arrange(parseSong(s.text)).events).map((c) => c.id), ['9:', '4:7', '6:m', '2:']);
  assert.equal(readSong('<html>nada</html>'), null);
});

test('primero van las canciones que más se parecen a lo escrito', () => {
  const s = (title, artist) => ({ title, artist });
  const songs = [s('Cucaracha Blanca', 'Uno'), s('La cucaracha loca', 'Dos'), s('¡La Cucaracha!', 'Populares'), s('Otra', 'La Cucaracha')];
  assert.deepEqual(rank(songs, 'la cucaracha').map((x) => songs.indexOf(x)), [2, 1, 3, 0]);
  assert.equal(match(s('De Música Ligera', 'Soda Stereo'), 'soda stereo música ligera'), 1);
  assert.equal(match(s('Noche tras noche', 'Dover'), 'noche de paz'), 0);
});

test('las direcciones que construye son válidas y las demás se rechazan', () => {
  for (const p of [paths.search('¿Qué será? & cía'), paths.search('a'.repeat(300), 1, 50), paths.artist('ana'), paths.song('ana', 'uno'), paths.song('ana', 'uno', 3)]) assert.match(p, SAFE);
  assert.equal(paths.song('ana', 'uno', 1), 'ana/uno.shtml');
  for (const p of ['', '/', '../etc/', 'https://otra.web/', '//otra.web/', 'ana/../b.shtml', 'ana/uno.php', 'busca.php?exp=a&canc=9&ini=0', 'busca.php?exp=a&canc=0&ini=0&x=1', 'ana/uno.shtml?x', 'ana/uno.shtml\nHost: x']) assert.doesNotMatch(p, SAFE, p);
});

const page = (status, body = '', to = '') => ({ status, ok: status === 200, headers: new Headers(to ? { location: to } : {}), text: async () => body });

test('el puente espera entre consultas, no repite y descarta lo que no debe pedir', async () => {
  const at = [];
  const relay = createRelay({ gap: 60, get: async (url) => { at.push([url, Date.now()]); return page(200, url); } });
  const [a, same, b] = await Promise.all([relay('ana/'), relay('ana/'), relay('eva/')]);
  assert.deepEqual([a.body, same.body, b.body], ['https://acordes.lacuerda.net/ana/', 'https://acordes.lacuerda.net/ana/', 'https://acordes.lacuerda.net/eva/']);
  assert.equal((await relay('ana/')).status, 200);
  assert.equal(at.length, 2, 'lo repetido no vuelve a pedirse');
  assert.ok(at[1][1] - at[0][1] >= 58, `solo ${at[1][1] - at[0][1]} ms`);
  assert.equal((await relay('../secreto')).status, 400);
  assert.equal(at.length, 2);
});

test('el puente avisa de fallos, no los guarda y limita la cola', async () => {
  const replies = [page(302), page(500), page(200, 'bien')];
  const relay = createRelay({ gap: 0, get: async () => { const r = replies.shift(); if (!r) throw new Error('sin red'); return r; } });
  assert.deepEqual([(await relay('ana/')).status, (await relay('ana/')).status, (await relay('ana/')).status, (await relay('eva/')).status], [404, 502, 200, 502]);
  let open;
  const slow = createRelay({ gap: 0, queue: 2, get: () => new Promise((r) => { open = () => r(page(200, 'x')); }) });
  const first = slow('a/');
  const second = slow('b/');
  assert.equal((await slow('c/')).status, 503);
  await new Promise((r) => { setTimeout(r, 5); });
  open();
  assert.equal((await first).status, 200);
  await new Promise((r) => { setTimeout(r, 5); });
  open();
  assert.equal((await second).status, 200);
});

test('el nombre exacto de un artista lleva a su página, y solo dentro de LaCuerda', async () => {
  const asked = [];
  const go = async (path, to) => { asked.length = 0; const relay = createRelay({ gap: 0, get: async (url) => { asked.push(url.replace('https://acordes.lacuerda.net/', '')); return asked.length === 1 ? page(302, '', to) : page(200, 'artista'); } }); return relay(path); };
  const q = paths.search('los grillos');
  for (const to of ['/los_grillos/', 'https://acordes.lacuerda.net/los_grillos/']) { assert.deepEqual(await go(q, to), { status: 200, body: 'artista' }); assert.deepEqual(asked, [q, 'los_grillos/']); }
  for (const to of ['https://otra.example/los_grillos/', '//otra.example/', '/busca.php?exp=x', '/a/b/', '']) { assert.equal((await go(q, to)).status, 404, to); assert.equal(asked.length, 1); }
  assert.equal((await go('ana/no_existe.shtml', '/ana/')).status, 404, 'una canción que falta no se cambia por otra página');
});

test('si LaCuerda pide calma, el puente se la da', async () => {
  const at = [];
  const relay = createRelay({ gap: 0, calm: 60, get: async () => { at.push(Date.now()); return at.length === 1 ? page(429) : page(200, 'x'); } });
  assert.equal((await relay('ana/')).status, 503);
  assert.equal((await relay('ana/')).status, 200);
  assert.ok(at[1] - at[0] >= 58);
});

test('la dirección del puente tiene la forma que espera la app', () => {
  assert.match(LACUERDA, /^(?:|https:\/\/acordes\.lacuerda\.net\/|https:\/\/[a-z0-9.-]+\/lacuerda\/)$/);
});

test('el puente de Cloudflare atiende solo a la app y con las mismas direcciones', async (t) => {
  assert.ok(readFileSync(new URL('../cloudflare/puente.js', import.meta.url), 'utf8').includes(`const SAFE = ${SAFE};`), 'SAFE distinto del de lacuerda.js');
  const asked = [];
  let reply = () => new Response('página');
  t.mock.method(globalThis, 'fetch', async (url) => { asked.push(url); return reply(); });
  const app = 'https://francofuy.github.io';
  const call = (path, origin = app, method = 'GET') => worker.fetch(new Request(`https://puente.example${path}`, { method, headers: origin ? { Origin: origin } : {} }));
  const r = await call(`/lacuerda/${paths.search("¿Qué será? 'x' & cía")}`);
  assert.deepEqual([r.status, await r.text(), r.headers.get('access-control-allow-origin')], [200, 'página', app]);
  assert.equal(new URL(asked[0]).searchParams.get('exp'), "¿Qué será? 'x' & cía");
  for (const [path, origin, method, status] of [['/lacuerda/ana/', 'https://otra.example', 'GET', 403], ['/lacuerda/ana/', null, 'GET', 403], ['/lacuerda/ana/', app, 'POST', 405], ['/lacuerda/ana/uno.php', app, 'GET', 400], ['/ana/', app, 'GET', 400], ['/lacuerda//otra.example/', app, 'GET', 400]]) assert.equal((await call(path, origin, method)).status, status, `${method} ${path} ${origin}`);
  assert.equal(asked.length, 1, 'lo rechazado no se pide');
  for (const [got, status] of [[302, 404], [404, 404], [429, 503], [500, 502]]) { reply = () => new Response(null, { status: got }); assert.equal((await call('/lacuerda/ana/')).status, status); }
  assert.ok(readFileSync(new URL('../cloudflare/puente.js', import.meta.url), 'utf8').includes(`const HOME = ${HOME};`), 'HOME distinto del de lacuerda.js');
  const search = `/lacuerda/${paths.search('ana')}`;
  asked.length = 0;
  reply = () => (asked.length === 1 ? new Response(null, { status: 302, headers: { Location: '/ana/' } }) : new Response('artista'));
  const home = await call(search);
  assert.deepEqual([home.status, await home.text(), asked[1]], [200, 'artista', 'https://acordes.lacuerda.net/ana/']);
  reply = () => new Response(null, { status: 302, headers: { Location: 'https://otra.example/ana/' } });
  assert.equal((await call(search)).status, 404);
  reply = () => { throw new Error('sin red'); };
  assert.equal((await call('/lacuerda/ana/')).status, 502);
});

test('distingue la canción de un artista de la que cantan varios', () => {
  const song = (title, artist, n = 1) => ({ title, artist, dir: artist.toLowerCase().replace(/\W/g, '_'), file: title.toLowerCase().replace(/\W/g, '_'), versions: Array.from({ length: n }, (_, i) => i + 1) });
  const found = [song('Otra cosa', 'Uno'), song('Luna llena', 'Uno'), song('Luna llena', 'Dos', 3), song('Luna llena', 'Tres', 0), song('Luna llena de abril', 'Dos', 5)];
  // Primero el título exacto con más versiones; las que solo tienen tablatura no se pueden aprender aquí.
  const many = guess(found, 'luna llena');
  assert.deepEqual(many.hits.map((s) => [s.artist, s.title]), [['Dos', 'Luna llena'], ['Uno', 'Luna llena'], ['Dos', 'Luna llena de abril']]);
  assert.equal(many.one, false);
  for (const q of ['uno luna llena', 'Luna Llena UNO']) {
    const r = guess(found, q);
    assert.deepEqual([r.one, r.hits.length, r.hits[0].artist], [true, 1, 'Uno'], q);
  }
  assert.deepEqual(guess(found, 'nada de esto'), { hits: [], one: false });
});
