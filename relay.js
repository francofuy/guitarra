// Puente a LaCuerda.net: pide solo páginas de búsqueda, artista y canción, de una en una y sin prisa.
import { HOME, SAFE, SITE } from './public/js/lacuerda.js';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/**
 * gap: su robots.txt pide 5 s entre consultas. ttl: lo ya pedido se guarda un rato para no repetirlo.
 * Devuelve (path) => { status, body }.
 */
export function createRelay({ gap = 5000, calm = 60e3, ttl = 3600e3, keep = 200, queue = 5, get = fetch } = {}) {
  const cache = new Map();
  const pending = new Map();
  let waiting = 0;
  let last = Promise.resolve();
  let free = 0;

  const ask = async (path) => {
    const pause = free - Date.now();
    if (pause > 0) await wait(pause);
    let rest = gap;
    try {
      const page = (p) => get(SITE + p, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
      let r = await page(path);
      const home = r.status >= 300 && r.status < 400 && path.startsWith('busca') && HOME.exec(r.headers.get('location') ?? '');
      if (home) r = await page(home[1]);
      // Si pide calma, se le da un minuto. Una canción que no existe redirige a la búsqueda.
      if (r.status === 403 || r.status === 429) { rest = calm; return { status: 503, body: '' }; }
      if (r.status >= 300 && r.status < 500) return { status: 404, body: '' };
      const body = r.ok ? await r.text() : '';
      return body && body.length < 2e6 ? { status: 200, body } : { status: 502, body: '' };
    } catch {
      return { status: 502, body: '' };
    } finally {
      free = Date.now() + rest;
    }
  };

  return async (path) => {
    if (!SAFE.test(path)) return { status: 400, body: '' };
    const hit = cache.get(path);
    if (hit && hit.until > Date.now()) return { status: 200, body: hit.body };
    if (pending.has(path)) return pending.get(path);
    if (waiting >= queue) return { status: 503, body: '' };
    waiting += 1;
    const job = last.then(() => ask(path)).then((r) => {
      if (r.status === 200) {
        cache.delete(path);
        cache.set(path, { body: r.body, until: Date.now() + ttl });
        if (cache.size > keep) cache.delete(cache.keys().next().value);
      }
      return r;
    }).finally(() => { waiting -= 1; pending.delete(path); });
    last = job;
    pending.set(path, job);
    return job;
  };
}
