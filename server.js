// Sirve la carpeta public/ y el puente a LaCuerda.net que usa el buscador de canciones.
// Sin el puente, cualquier alojamiento estático con https sirve igual de bien.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRelay } from './relay.js';

const ROOT = fileURLToPath(new URL('./public', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

const relay = createRelay();
// Otras webs que pueden usar este puente, separadas por espacios: ORIGENES="https://usuario.github.io"
const FRIENDS = (process.env.ORIGENES || '').split(/\s+/).filter(Boolean);

async function lacuerda(req, res, path) {
  const from = req.headers.origin;
  // El navegador dice desde dónde se pide: el puente es para la app, no para abrirlo suelto ni desde otra web.
  const own = from ? from.replace(/^https?:\/\//, '') === req.headers.host : req.headers['sec-fetch-site'] === 'same-origin';
  const { status, body } = own || FRIENDS.includes(from) ? await relay(path) : { status: 403, body: '' };
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', Vary: 'Origin',
    'Cache-Control': status === 200 ? 'private, max-age=3600' : 'no-store', ...(FRIENDS.includes(from) ? { 'Access-Control-Allow-Origin': from } : {}),
  }).end(body);
}

const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (path.startsWith('/lacuerda/')) { await lacuerda(req, res, req.url.slice('/lacuerda/'.length)); return; }
  // La app que sale de aquí usa este mismo servidor como puente.
  if (path === '/js/config.js') { res.writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }).end("export const LACUERDA = './lacuerda/';\n"); return; }
  const file = normalize(join(ROOT, path.endsWith('/') ? `${path}index.html` : path));
  if (!file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error('no es un archivo');
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': extname(file) === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    });
    if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado');
  }
});
const port = Number(process.env.PORT) || 3000;
server.listen(port, () => console.log(`Cejilla en http://localhost:${port}`));
