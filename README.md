# Cejilla

App web instalable (PWA) para aprender guitarra desde cero. Escucha por el micrófono y dice qué corregir.

- **Curso**: 26 lecciones en 7 módulos, de cómo coger la guitarra a tocar canciones.
- **Acordes**: 29 tipos en las 12 notas, con varias posiciones, diagrama, mástil y sonido.
- **Ejercicios que escuchan**: acorde completo, cuerda por cuerda, cambios en un minuto, ritmo, notas y melodías, acordes de memoria y afinador.
- **Canciones**: pega una letra con acordes y se convierte en diagramas, un plan de práctica y un reproductor que te espera o te sigue a tempo.

Sin dependencias ni compilación. El sonido se analiza en el dispositivo; no se graba ni se envía. El progreso se guarda en el navegador.

## Usarla en local

```bash
npm start
```

Abre http://localhost:3000. Hace falta Node 20 o posterior.

## Pruebas

```bash
npm test
```

## Publicarla

Sube la carpeta `public/` a cualquier alojamiento estático con **https** (sin https el navegador no deja usar el micrófono), o ejecuta `npm start` en un servidor; usa la variable `PORT`. Si cambias archivos, sube `VERSION` en `public/sw.js` para que los móviles descarguen la versión nueva.

Tipografías Gabarito y Figtree, con licencia SIL Open Font License (`public/fonts/`).
