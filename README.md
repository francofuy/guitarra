# Cejilla

App web instalable (PWA) para aprender guitarra desde cero. Escucha por el micrófono y dice qué corregir.

- **Curso**: 31 lecciones en 7 módulos, de cómo coger la guitarra a tocar canciones. Incluye cómo leer nombres, diagramas y cifras de acordes.
- **Acordes**: 67 tipos en las 12 notas (804 acordes), con varias posiciones, diagrama, mástil y sonido. Escribiéndolos se entiende además cualquier otra combinación (`7b9#11`, `sus4add9`, `7no3`…) y cualquier bajo.
- **¿Qué acorde es?**: pon los dedos en el mástil de la pantalla o escribe la postura (`x32010`) y dice qué acorde es y por qué.
- **Cómo se leen**: guía de letras, signos y diagramas, y un descifrador que explica cualquier nombre por partes.
- **Arma el acorde**: dice un nombre y lo colocas en la pantalla o en tu guitarra.
- **Ejercicios que escuchan**: acorde completo, cuerda por cuerda, cambios en un minuto, ritmo, notas y melodías, acordes de memoria y afinador.
- **Canciones**: búscala en [LaCuerda.net](https://acordes.lacuerda.net/) o pega una letra con acordes, y se convierte en diagramas, un plan de práctica y un reproductor que te espera o te sigue a tempo.

Sin dependencias ni compilación. El sonido se analiza en el dispositivo; no se graba ni se envía. El progreso se guarda en el navegador. Lo único que sale es el texto que se escribe en el buscador de canciones.

## Usarla en local

```bash
npm start
```

Abre http://localhost:3000. Hace falta Node 20 o posterior.

## Diseño

Pensado para el teléfono, con dos acabados (cereza y celeste, en Ajustes). Cada material tiene un oficio: el cristal se pulsa, el cromo se ajusta, la pantalla negra dice lo que la app oye y la crema se lee.

## Pruebas

```bash
npm test
```

## Publicarla

**GitHub Pages.** Cada cambio en `main` pasa las pruebas y publica la app (`.github/workflows/publicar.yml`). Solo hay que activarlo una vez: Settings → Pages → Source: «GitHub Actions». Después, Actions → Publicar → «Run workflow» lanza la primera publicación.

**Otro alojamiento.** Sube la carpeta `public/` a cualquier servidor estático con **https** (sin https el navegador no deja usar el micrófono), o ejecuta `npm start`; el puerto se cambia con `PORT`. En ese caso, al cambiar archivos sube también `VERSION` en `public/sw.js` para que los móviles descarguen la versión nueva.

## Buscador de canciones

Usa LaCuerda.net con permiso de su autor. Pide solo lo que se busca o se abre (la canción y, cuando se pone un disco, la lista de ese cantante), espera 5 segundos entre consultas (lo que indica su `robots.txt`), no copia su catálogo y muestra siempre quién hizo la transcripción y el enlace a la página original.

LaCuerda no deja que otra web la lea desde el navegador, así que hace falta una de estas tres cosas:

- **El puente de este repositorio** (`relay.js`, dentro de `npm start`). Si ese servidor también sirve la app, no hay que configurar nada. Si la app está en otro sitio, como GitHub Pages, arranca el servidor con `ORIGENES=https://usuario.github.io` y escribe su dirección en `public/js/config.js`: `https://mi-servidor.example/lacuerda/`.
- **El mismo puente en Cloudflare Workers** (`cloudflare/puente.js`), que tiene plan gratuito. En su panel: Workers & Pages → Create application → GitHub → este repositorio, con el nombre `guitarra` → Save and Deploy; el resto lo dice `wrangler.jsonc`. En `ORIGENES`, dentro del archivo, va la dirección de la app, y en `public/js/config.js`, la del puente: `https://guitarra.cuenta.workers.dev/lacuerda/`.
- **Que LaCuerda autorice la web** con la cabecera `Access-Control-Allow-Origin`. Entonces no hace falta servidor: en `public/js/config.js` va `https://acordes.lacuerda.net/`.

Sin ninguna de ellas, el buscador abre LaCuerda en otra pestaña para copiar la canción y pegarla.

Tipografías Archivo e Inter, con licencia SIL Open Font License (`public/fonts/`).
