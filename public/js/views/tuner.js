import { tuner } from '../exercises.js';
import { $, html, mount } from '../ui.js';

export function tunerView(root) {
  mount(root, html`<div class="page afinar"><header class="cab"><h1>Afinar</h1></header><div id="t"></div></div>`);
  return tuner($('#t', root));
}
