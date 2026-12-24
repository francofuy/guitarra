import { identifier } from '../learn.js';
import { $, html, mount } from '../ui.js';
import { chordTabs, practiceSheet } from './chords.js';

export function identifyView(root) {
  mount(root, html`<div class="page"><header class="cab"><h1>Acordes</h1></header>${chordTabs('identificar')}<div id="i"></div></div>`);
  return identifier($('#i', root), { onPractice: practiceSheet });
}
