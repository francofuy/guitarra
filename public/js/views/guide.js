import { hush } from '../audio.js';
import { QUALITY_GROUPS } from '../music.js';
import { decoder, diagramParts, letterGrid, signList } from '../learn.js';
import { $, $$, html, icon, mount } from '../ui.js';
import { chordTabs } from './chords.js';

export function guide(root) {
  const groups = Object.entries(QUALITY_GROUPS);
  mount(root, html`<div class="page guia"><header class="cab"><h1>Acordes</h1></header>${chordTabs('guia')}
    <section><h2>La letra es la nota</h2><p>El acorde se llama como su nota principal, la raíz. Tócalas para oírlas.</p><div id="g-l"></div></section>
    <section><h2>Descifra un nombre</h2><p>Letra, sostenido o bemol, tipo y bajo, siempre en ese orden.</p><div id="g-d"></div></section>
    <section><h2>Todos los signos</h2><p>Lo que va detrás de la letra añade o cambia una nota. Aquí todos son Do.</p>${groups.map(([g], i) => html`<details class="modulo" ${i === 0 ? 'open' : ''}><summary><h3>${g}</h3><span>${groups[i][1].length}</span></summary><div data-g="${i}"></div></details>`)}</section>
    <section><h2>El dibujo</h2><p>Es el mástil visto de frente. Pulsa cada parte.</p><div id="g-p"></div></section>
    <section><h2>Seis cifras</h2><p>Una postura también se escribe con una cifra por cuerda, de la 6 a la 1. <b>x32010</b> es Do: la 6 no se toca, la 5 en el traste 3, la 4 en el 2, la 3 al aire, la 2 en el 1 y la 1 al aire.</p></section>
    <section class="siguiente"><h2>Practícalo</h2><div class="opciones textos"><a class="btn big" href="#practicar-arma">${icon('mano')}Arma el acorde</a><a class="btn big quiet" href="#practicar-leer">${icon('duda')}Preguntas para leer</a></div></section></div>`);
  letterGrid($('#g-l', root));
  decoder($('#g-d', root));
  diagramParts($('#g-p', root));
  $$('[data-g]', root).forEach((d) => signList(d, groups[Number(d.dataset.g)][1]));
  return hush;
}
