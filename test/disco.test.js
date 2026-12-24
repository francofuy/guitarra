import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARM, REST, armTurn, cover, groove, sleeve } from '../public/js/disco.js';

const tip = (deg) => { const a = (deg * Math.PI) / 180; return Math.hypot(ARM.x - ARM.length * Math.sin(a), ARM.y + ARM.length * Math.cos(a)); };

test('la aguja cae en el surco de la canción elegida y en reposo queda fuera del disco', () => {
  for (const t of [0, 0.25, 0.5, 1]) assert.ok(Math.abs(tip(armTurn(t)) - groove(t)) < 1e-9, `surco ${t}`);
  assert.ok(armTurn(1) > armTurn(0));
  assert.ok(tip(REST) > 1.1);
});

test('el brazo dibujado en la hoja de estilos usa el mismo eje', () => {
  const css = readFileSync(new URL('../public/css/app.css', import.meta.url), 'utf8');
  const rule = /\.brazo\{([^}]*)\}/.exec(css)[1];
  assert.ok(rule.includes(`var(--r)*${ARM.x}`));
  // El centro del disco está a 1.08 radios del borde de arriba.
  assert.ok(rule.includes(`top:calc(var(--r)*${(1.08 + ARM.y).toFixed(3).replace(/^0/, '')})`));
});

test('cada artista tiene siempre la misma funda y su nombre se escribe como texto', () => {
  assert.deepEqual(cover('soda_stereo'), cover('soda_stereo'));
  const first = ['soda_stereo', 'juanes', 'mana', 'shakira', 'luis_miguel', 'jarabe_de_palo'].map((d) => JSON.stringify(cover(d)));
  assert.equal(new Set(first).size, 6);
  assert.match(String(sleeve('<b>Dúo</b>', 'duo', '')), /&#60;b&#62;Dúo/);
});
