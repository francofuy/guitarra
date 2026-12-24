// Por dónde se consulta LaCuerda.net. Su servidor no deja que otra web lo lea desde el navegador, así que hace falta una de estas dos:
//  - la dirección del puente (cloudflare/puente.js o server.js), terminada en «/lacuerda/». Si server.js sirve también la app, lo rellena solo;
//  - «https://acordes.lacuerda.net/», si su autor autoriza esta web con la cabecera Access-Control-Allow-Origin.
// Vacío: el buscador abre LaCuerda en otra pestaña para copiar y pegar.
export const LACUERDA = 'https://guitarra.francoferme-cel2.workers.dev/lacuerda/';
