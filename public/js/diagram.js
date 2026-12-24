// Dibujos: diagrama de acorde, mástil horizontal, tablatura y partes de la guitarra.
import { TUNING, mod12, noteName } from './music.js';
import { cnLong, html, icon, nn, nnIn, raw } from './ui.js';
import { state } from './store.js';

const FINGERS = ['', 'índice', 'medio', 'anular', 'meñique'];

export function describe(chord, v) {
  const parts = v.frets.map((f, s) => {
    const n = 6 - s;
    if (f < 0) return `cuerda ${n} no se toca`;
    if (f === 0) return `cuerda ${n} al aire`;
    return `cuerda ${n} traste ${f}${v.fingers[s] ? ` con el ${FINGERS[v.fingers[s]]}` : ''}`;
  });
  return `${cnLong(chord)}: ${parts.join(', ')}.`;
}

/** Diagrama vertical. `states` colorea cada cuerda según lo que se oyó. */
export function chordDiagram(chord, v, { states = null, small = false } = {}) {
  const left = state.settings.lefty;
  const W = 150; const top = 30; const gx = 22; const gy = 27; const rows = 4;
  const x0 = (W - gx * 5) / 2 + 3;
  const X = (s) => x0 + (left ? 5 - s : s) * gx;
  const Y = (r) => top + r * gy;
  const base = v.baseFret;
  const p = [];
  const bottom = Y(rows);
  p.push(`<rect class="wood" x="${x0 - 4}" y="${top}" width="${gx * 5 + 8}" height="${gy * rows}" rx="2"/>`);
  for (let r = 1; r <= rows; r += 1) p.push(`<path class="fret" d="M${x0 - 4} ${Y(r)}h${gx * 5 + 8}"/>`);
  p.push(base === 1 ? `<path class="nut" d="M${x0 - 5} ${top}h${gx * 5 + 10}"/>` : `<text class="base" x="${left ? x0 + gx * 5 + 9 : x0 - 9}" y="${Y(0.5) + 5}" text-anchor="${left ? 'start' : 'end'}">${base}</text>`);
  for (let s = 0; s < 6; s += 1) {
    const st = states?.[s]?.state;
    p.push(`<path class="string ${st ? `s-${st}` : ''}" style="stroke-width:${2.6 - s * 0.3}" d="M${X(s)} ${top}V${bottom}"/>`);
    const f = v.frets[s];
    if (f <= 0) p.push(f < 0 ? `<path class="mute" d="M${X(s) - 4.5} 12l9 9m0-9-9 9"/>` : `<circle class="open ${st ? `s-${st}` : ''}" cx="${X(s)}" cy="16.5" r="5"/>`);
  }
  if (v.barre) {
    const y = Y(v.barre.fret - base + 0.5);
    const a = Math.min(X(v.barre.from), X(v.barre.to)); const b = Math.max(X(v.barre.from), X(v.barre.to));
    p.push(`<rect class="dot" x="${a - 9.5}" y="${y - 9.5}" width="${b - a + 19}" height="19" rx="9.5"/>`);
  }
  v.frets.forEach((f, s) => {
    if (f <= 0) return;
    const y = Y(f - base + 0.5);
    const st = states?.[s]?.state;
    p.push(`<circle class="dot ${st ? `s-${st}` : ''}" cx="${X(s)}" cy="${y}" r="9.5"/>`);
    if (!small && v.fingers[s]) p.push(`<text class="finger" x="${X(s)}" y="${y + 4.6}">${v.fingers[s]}</text>`);
  });
  if (!small) {
    v.midi.forEach((m, s) => { if (m !== null) p.push(`<text class="note" x="${X(s)}" y="${bottom + 16}">${nnIn(chord, mod12(m))}</text>`); });
  }
  return raw(`<svg class="chord-svg${small ? ' small' : ''}" viewBox="0 0 ${W} ${small ? bottom + 4 : bottom + 22}" role="img" aria-label="${describe(chord, v)}">${p.join('')}</svg>`);
}

/**
 * Mástil horizontal con la cuerda 1 arriba, como la tablatura.
 * dots: [{ s (0 = cuerda 6), f, label, cls }]
 */
export function neck({ dots = [], from = 0, to = 5, mutes = [], barre = null, label = '' }) {
  const left = state.settings.lefty;
  const H = 210; const padY = 24; const gy = (H - padY * 2) / 5;
  const nutW = 46; const fw = 100; const n = to - from;
  const W = nutW + fw * n + 24;
  const flip = (x) => (left ? W - x : x);
  const Y = (s) => H - padY - s * gy;
  const fx = (f) => nutW + (f - from) * fw;
  const p = [`<rect class="wood" x="${Math.min(flip(nutW), flip(W))}" y="6" width="${W - nutW}" height="${H - 12}"/>`];
  if (from === 0) p.push(`<rect class="nutbar" x="${flip(nutW) - 5}" y="6" width="10" height="${H - 12}" rx="2"/>`);
  for (let f = from + 1; f <= to; f += 1) {
    p.push(`<rect class="fretbar" x="${flip(fx(f)) - 2.5}" y="6" width="5" height="${H - 12}"/>`);
    const mid = flip(fx(f) - fw / 2);
    if ([3, 5, 7, 9].includes(f)) p.push(`<circle class="inlay" cx="${mid}" cy="${H / 2}" r="8.5"/>`);
    if (f === 12) p.push(`<circle class="inlay" cx="${mid}" cy="${H / 2 - gy}" r="8.5"/><circle class="inlay" cx="${mid}" cy="${H / 2 + gy}" r="8.5"/>`);
  }
  for (let s = 0; s < 6; s += 1) {
    p.push(`<path class="nstring" data-s="${s}" style="stroke-width:${4.6 - s * 0.6}" d="M0 ${Y(s)}H${W}"/>`);
  }
  if (barre) p.push(`<rect class="ndot" x="${flip(fx(barre.fret) - fw / 2) - 17}" y="${Y(barre.to) - 17}" width="34" height="${Y(barre.from) - Y(barre.to) + 34}" rx="17"/>`);
  for (const s of mutes) p.push(`<path class="nmute" d="M${flip(20) - 7} ${Y(s) - 7}l14 14m0-14-14 14"/>`);
  for (const d of dots) {
    const x = d.f === 0 ? flip(20) : flip(fx(d.f) - fw / 2);
    p.push(`<g class="ndot-g ${d.cls || ''}"><circle class="${d.f === 0 ? 'nopen' : 'ndot'}" cx="${x}" cy="${Y(d.s)}" r="${d.f === 0 ? 10 : 17}"/>${d.label && d.f !== 0 ? `<text class="nfinger" x="${x}" y="${Y(d.s) + 7}">${d.label}</text>` : ''}</g>`);
  }
  return raw(`<svg class="neck" viewBox="0 0 ${W} ${H}" preserveAspectRatio="${left ? 'xMaxYMid' : 'xMinYMid'} meet" role="img" aria-label="${label}">${p.join('')}</svg>`);
}

export function chordNeck(chord, v, opts = {}) {
  const start = v.baseFret === 1 ? 0 : v.baseFret - 1;
  return neck({
    from: start,
    to: Math.max(start + 5, opts.to || 0),
    mutes: v.frets.map((f, s) => (f < 0 ? s : -1)).filter((s) => s >= 0),
    barre: v.barre,
    dots: v.frets.map((f, s) => ({ s, f, label: v.fingers[s] || '' })).filter((d) => d.f >= 0),
    label: describe(chord, v),
  });
}

/** Tablatura de una secuencia de notas; la actual se resalta y las hechas se atenúan. */
export function tab(seq, at = -1) {
  const step = 34; const gy = 17; const top = 12; const W = 30 + seq.length * step;
  const p = [];
  for (let s = 0; s < 6; s += 1) {
    const y = top + s * gy;
    p.push(`<path class="tline" d="M22 ${y}H${W}"/><text class="tname" x="8" y="${y + 5}">${s + 1}</text>`);
  }
  seq.forEach((n, i) => {
    const x = 40 + i * step; const y = top + (5 - n.s) * gy;
    p.push(`<g class="tnote ${i === at ? 'now' : i < at ? 'done' : ''}" data-i="${i}"><rect x="${x - 11}" y="${y - 10}" width="22" height="20" rx="6"/><text x="${x}" y="${y + 5.5}">${n.f}</text></g>`);
  });
  return raw(`<div class="tab scroll" tabindex="0" role="img" aria-label="Tablatura de ${seq.length} notas"><svg width="${W}" height="${top * 2 + gy * 5}" viewBox="0 0 ${W} ${top * 2 + gy * 5}">${p.join('')}</svg></div>`);
}

const COUNT = (i) => (i % 2 ? 'y' : String(i / 2 + 1));
/** Patrón de rasgueo: flechas con su cuenta. La última línea de cada hueco la usa el ejercicio de ritmo. */
export function patternSlots(p) {
  const slots = [...p.slots];
  return html`<div class="slots" style="--n:${slots.length}" role="img" aria-label="${p.name}: ${slots.map((c) => ({ D: 'abajo', U: 'arriba', '-': 'silencio' })[c]).join(', ')}">
      ${slots.map((c, i) => html`<div class="slot ${c === '-' ? 'rest' : ''} ${i % 2 ? '' : 'beat'}" data-i="${i}">${c === 'D' ? icon('abajo') : c === 'U' ? icon('arriba') : html`<span class="gap"></span>`}<small>${COUNT(i)}</small><em></em></div>`)}
    </div>`;
}

export const openName = (s) => noteName(mod12(TUNING[s]), { latin: state.settings.latin });

export function guitarParts() {
  const strings = [0, 1, 2, 3, 4, 5].map((s) => `<path d="M92 ${121 + s * 4.6}H640" stroke="#f3dccf" stroke-width="${0.9 + s * 0.22}"/>`).join('');
  const frets = Array.from({ length: 14 }, (_, i) => { const x = 160 + 300 * (1 - 0.944 ** (i * 1.35)) * 1.12; return `<path d="M${x.toFixed(1)} 117v32" stroke="#d8c7bf" stroke-width="2"/>`; }).join('');
  const pegs = [0, 1, 2].map((i) => `<rect x="${66 + i * 26}" y="98" width="9" height="16" rx="4" fill="#d8c7bf"/><rect x="${66 + i * 26}" y="152" width="9" height="16" rx="4" fill="#d8c7bf"/>`).join('');
  const label = (x, y, tx, ty, t, anchor = 'middle') => `<path class="lead" d="M${x} ${y}L${tx} ${ty}"/><text class="part" x="${tx}" y="${ty < y ? ty - 7 : ty + 18}" text-anchor="${anchor}">${t}</text>`;
  return raw(`<svg class="guitar" viewBox="0 0 760 270" role="img" aria-label="Guitarra acústica con sus partes: clavijas, cejuela, trastes, mástil, boca, puente y cuerpo.">
<path fill="#c4502f" d="M430 133c0-52 26-76 66-76 30 0 40 14 66 14 34 0 44-44 104-44 54 0 82 50 82 106s-28 106-82 106c-60 0-70-44-104-44-26 0-36 14-66 14-40 0-66-24-66-76Z"/>
<path fill="#e88a5a" d="M438 133c0-46 24-67 59-67 28 0 39 14 65 14 38 0 48-44 103-44 48 0 74 46 74 97s-26 97-74 97c-55 0-65-44-103-44-26 0-37 14-65 14-35 0-59-21-59-67Z"/>
<circle cx="536" cy="133" r="37" fill="#5a1026"/><circle cx="536" cy="133" r="31" fill="#230710"/>
<path fill="#3a1518" d="M160 115h350v36H160z"/><path fill="#7a2a22" d="M50 108h92l20 7v36l-20 7H50q-8-25 0-50Z"/>
${pegs}${frets}<rect x="157" y="114" width="6" height="38" fill="#fff3ea"/>${strings}
<rect x="634" y="98" width="16" height="70" rx="4" fill="#3a1518"/><rect x="630" y="112" width="4" height="42" fill="#fff3ea"/>
${label(84, 100, 84, 46, 'Clavijas')}${label(160, 152, 160, 206, 'Cejuela')}${label(262, 117, 262, 46, 'Trastes')}${label(350, 151, 350, 206, 'Mástil')}${label(536, 104, 500, 34, 'Boca')}${label(642, 168, 642, 250, 'Puente')}</svg>`);
}
