// Puente a LaCuerda.net para Cloudflare Workers (el plan gratuito basta). Se publica con wrangler.jsonc y no necesita nada más.
// Solo deja pasar páginas de búsqueda, artista y canción, y solo a la app. Los 5 s entre consultas los guarda la app.

// Webs que pueden usarlo, sin barra final.
const ORIGENES = ['https://francofuy.github.io'];

const SITE = 'https://acordes.lacuerda.net/';
const SAFE = /^(?:busca\.php\?exp=[^&#\s]{1,480}&canc=[012]&ini=\d{1,4}|[a-z0-9_]{1,90}\/(?:[a-z0-9_]{1,160}(?:-[1-9])?\.shtml)?)$/;
// El nombre exacto de un artista no da resultados: LaCuerda manda a su página, y se sigue.
const HOME = /^(?:https:\/\/acordes\.lacuerda\.net)?\/([a-z0-9_]{1,90}\/)$/;

async function ask(path) {
  try {
    const page = (p) => fetch(SITE + p, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
    let r = await page(path);
    const home = r.status >= 300 && r.status < 400 && path.startsWith('busca') && HOME.exec(r.headers.get('location') ?? '');
    if (home) r = await page(home[1]);
    if (r.status === 200) return [200, r.body];
    // Si pide calma, se dice. Una canción que no existe redirige a la búsqueda.
    if (r.status === 403 || r.status === 429) return [503];
    return [r.status >= 300 && r.status < 500 ? 404 : 502];
  } catch {
    return [502];
  }
}

export default {
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/') return new Response('El puente funciona.', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
    const from = req.headers.get('Origin');
    const friend = ORIGENES.includes(from);
    const path = url.pathname.replace('/lacuerda/', '') + url.search;
    const [status, body = ''] = req.method !== 'GET' ? [405] : !friend ? [403] : !url.pathname.startsWith('/lacuerda/') || !SAFE.test(path) ? [400] : await ask(path);
    return new Response(body, {
      status,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', Vary: 'Origin',
        'Cache-Control': status === 200 ? 'private, max-age=3600' : 'no-store', ...(friend ? { 'Access-Control-Allow-Origin': from } : {}),
      },
    });
  },
};
