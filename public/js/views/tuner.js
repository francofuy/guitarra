import { tuner } from '../exercises.js';
import { $, html, mount } from '../ui.js';

export function tunerView(root) {
  mount(root, html`<div class="band page"><h1>Afinador</h1><div id="t"></div></div>`);
  return tuner($('#t', root));
}
