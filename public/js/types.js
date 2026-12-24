// Los tipos de acorde: qué notas lleva cada uno y cómo se lee lo que va detrás de la letra.
// Un sufijo se descompone en piezas (menor, séptima, b9, add11…), así que se entiende cualquier combinación
// aunque no esté en la lista. Sin dependencias del navegador.

/** Los que se enseñan en la biblioteca y la guía, por grupos y en orden: sufijo -> nombre. */
const LISTED = {
  Básicos: [['', 'mayor'], ['m', 'menor'], ['7', 'séptima'], ['m7', 'menor séptima'], ['maj7', 'mayor séptima'], ['5', 'quinta (power chord)']],
  Suspendidos: [['sus4', 'suspendido 4'], ['sus2', 'suspendido 2'], ['sus2sus4', 'suspendido 2 y 4'], ['7sus4', 'séptima suspendido 4'], ['7sus2', 'séptima suspendido 2'], ['maj7sus4', 'mayor séptima suspendido 4'], ['9sus4', 'novena suspendido 4'], ['13sus4', 'trecena suspendido 4'], ['7b9sus4', 'séptima suspendido 4 con novena bemol']],
  'Con notas añadidas': [['add9', 'novena añadida'], ['madd9', 'menor con novena añadida'], ['add11', 'oncena añadida'], ['madd11', 'menor con oncena añadida'], ['add#11', 'oncena aumentada añadida'], ['6', 'sexta'], ['m6', 'menor sexta'], ['mb6', 'menor con sexta bemol'], ['6/9', 'sexta y novena'], ['m6/9', 'menor con sexta y novena']],
  'Disminuidos y aumentados': [['dim', 'disminuido'], ['dim7', 'disminuido séptima'], ['m7b5', 'semidisminuido'], ['m9b5', 'semidisminuido con novena'], ['mMaj7b5', 'disminuido con séptima mayor'], ['(b5)', 'mayor con quinta disminuida'], ['aug', 'aumentado'], ['maj7#5', 'mayor séptima con quinta aumentada'], ['m7#5', 'menor séptima con quinta aumentada']],
  Extendidos: [['9', 'novena'], ['m9', 'menor novena'], ['maj9', 'mayor novena'], ['11', 'oncena'], ['m11', 'menor oncena'], ['maj11', 'mayor oncena'], ['13', 'trecena'], ['m13', 'menor trecena'], ['maj13', 'mayor trecena'], ['mMaj7', 'menor con séptima mayor'], ['mMaj9', 'menor con séptima mayor y novena'], ['mMaj11', 'menor con séptima mayor y oncena'], ['mMaj13', 'menor con séptima mayor y trecena']],
  Alterados: [['7b5', 'séptima con quinta disminuida'], ['7#5', 'séptima con quinta aumentada'], ['7b9', 'séptima con novena bemol'], ['7#9', 'séptima con novena aumentada'], ['7#11', 'séptima con oncena aumentada'], ['7b13', 'séptima con trecena bemol'], ['7alt', 'séptima alterada'], ['7b5b9', 'séptima con quinta disminuida y novena bemol'], ['7b5#9', 'séptima con quinta disminuida y novena aumentada'], ['7#5b9', 'séptima con quinta aumentada y novena bemol'], ['7#5#9', 'séptima con quinta aumentada y novena aumentada'], ['9b5', 'novena con quinta disminuida'], ['9#5', 'novena con quinta aumentada'], ['9#11', 'novena con oncena aumentada'], ['13b9', 'trecena con novena bemol'], ['13#9', 'trecena con novena aumentada'], ['13#11', 'trecena con oncena aumentada'], ['maj7b5', 'mayor séptima con quinta disminuida'], ['maj7#11', 'mayor séptima con oncena aumentada'], ['maj9#11', 'mayor novena con oncena aumentada']],
};
export const QUALITY_GROUPS = Object.fromEntries(Object.entries(LISTED).map(([g, l]) => [g, l.map(([s]) => s)]));

/** Lo que hace cada pieza cuando se combina: distancia a la raíz, nombre y explicación. */
const MODS = {
  b5: [6, 'quinta disminuida', 'La quinta baja un traste.'],
  '#5': [8, 'quinta aumentada', 'La quinta sube un traste.'],
  b9: [13, 'novena bemol', 'Lleva la novena un traste más baja.'],
  '#9': [15, 'novena aumentada', 'Lleva la novena un traste más alta.'],
  '#11': [18, 'oncena aumentada', 'Lleva la oncena un traste más alta.'],
  b13: [20, 'trecena bemol', 'Lleva la trecena un traste más baja.'],
  b6: [20, 'sexta bemol', 'Lleva la sexta un traste más baja.'],
  sus2: [2, 'segunda suspendida', 'La segunda ocupa el sitio de la tercera.'],
  sus4: [5, 'cuarta suspendida', 'La cuarta ocupa el sitio de la tercera.'],
  add3: [4, 'tercera añadida', 'Se conserva la tercera.'],
  add9: [14, 'novena añadida', 'Se suma la novena.'],
  addb9: [13, 'novena bemol añadida', 'Se suma la novena, un traste más baja.'],
  'add#9': [15, 'novena aumentada añadida', 'Se suma la novena, un traste más alta.'],
  add11: [17, 'oncena añadida', 'Se suma la oncena, que es la cuarta una octava más arriba.'],
  'add#11': [18, 'oncena aumentada añadida', 'Se suma la oncena, un traste más alta.'],
  addb13: [20, 'trecena bemol añadida', 'Se suma la trecena, un traste más baja.'],
  no3: [null, 'sin tercera', 'Se quita la tercera, así que no es mayor ni menor.'],
  no5: [null, 'sin quinta', 'Se quita la quinta.'],
};
const ORDER = Object.keys(MODS);

/** De las piezas a las notas. `opt` son las que se pueden callar sin que deje de ser ese acorde. */
function notes({ minor, dim, aug, maj, num, alt, mods }) {
  const has = (m) => mods.has(m);
  const n = num === '6/9' ? 69 : Number(num) || 0;
  const sus = has('sus2') || has('sus4');
  const iv = [0];
  if (!sus && !has('no3') && n !== 5 && (n !== 11 || minor || maj || mods.size)) iv.push(minor || dim ? 3 : 4);
  if (has('sus2')) iv.push(2);
  if (has('sus4')) iv.push(5);
  if (dim || has('b5')) iv.push(6);
  if (aug || alt || has('#5')) iv.push(8);
  const fifth = !dim && !aug && !alt && !has('b5') && !has('#5') && !has('no5');
  if (fifth) iv.push(7);
  if (n === 6 || n === 69) iv.push(9);
  const seventh = n >= 7 && n <= 13;
  if (seventh) iv.push(dim && !maj ? 9 : maj ? 11 : 10);
  if (alt) iv.push(15);
  if ((n >= 9 && n <= 13 && !has('b9') && !has('#9')) || n === 69) iv.push(14);
  if (n === 11 && !has('#11')) iv.push(17);
  if (n === 13 && !has('b13')) iv.push(21);
  for (const m of mods) if (!['b5', '#5', 'sus2', 'sus4', 'no3', 'no5'].includes(m)) iv.push(MODS[m][0]);
  const seen = new Set();
  const clean = iv.sort((a, b) => a - b).filter((i) => !seen.has(i % 12) && seen.add(i % 12));
  const opt = [];
  // Sin séptima, la quinta es lo que distingue la sexta bemol o la oncena aumentada de otro acorde.
  if (clean.includes(7) && clean.length > 3 && (seventh || !clean.some((i) => i === 18 || i === 20))) opt.push(7);
  if ((n === 11 || n === 13) && clean.includes(14)) opt.push(14);
  return { iv: clean, opt };
}

const HEAD = /^(?:(maj|Maj|MAJ|may|M|Δ|\^|[Mm]a(?=\d))|(min|Min|MIN|menor|mi(?=\d)|m|-(?!5))|(dim|Dim|DIM|°|o(?=$|\d|M|maj|\^))|(ø|Ø)|(aug|Aug|AUG|\+(?!5|9|11|13)))/;
const MAJ = /^\/?(?:maj|Maj|MAJ|M|Δ|\^|[Mm]a(?=\d))/;
const NUM = /^(?:6\/9|69|67|7|9|11|13|6|5)/;
const TOKEN = /^\/?(?:(?<sus>sus(?:2\/?4|2sus4|4|2)?)|(?:add|Add)(?<addSign>[b#+-]?)(?<add>2|3|4|6|9|10|11|13)|(?:no|omit)(?<no>3|5)(?:rd|th|ª|a)?|(?<alt>alt)|(?<aug>aug)|(?<sign>[b#+-])(?<n>4|5|6|9|10|11|13))/;
// «7/9», «7/13», «7/9-»: cada barra trae otra nota.
const SLASHED = /^\/(?<n>4|5|6|9|11|13)(?<sign>[+-]?)(?=\/|$)/;
const NATURAL = { 2: 'add9', 3: 'add3', 4: 'add11', 9: 'add9', 10: 'add#9', 11: 'add11' };

/** Lee un sufijo pieza a pieza. Devuelve null en cuanto algo no es de un acorde. */
function read(text) {
  let s = text;
  const p = { minor: false, dim: false, aug: false, maj: false, num: '', alt: false, mods: new Set() };
  const eat = (re) => { const m = re.exec(s); if (m) s = s.slice(m[0].length); return m; };
  const head = eat(HEAD);
  let word = '';
  if (head) {
    if (head[1]) word = head[1];
    if (head[2]) p.minor = true;
    if (head[3]) p.dim = true;
    if (head[4]) { p.minor = true; p.num = '7'; p.mods.add('b5'); }
    if (head[5]) p.aug = true;
    if (!head[1] && eat(MAJ)) { p.maj = true; p.num = '7'; }
  }
  const num = eat(NUM);
  if (num) {
    p.num = { 69: '6/9', 67: '13' }[num[0]] || num[0];
    if (word) p.maj = true;
    if (Number(p.num) >= 7 && /^(?:M|maj)(?!\w)/.test(s)) { p.maj = true; s = s.replace(/^(?:M|maj)/, ''); }
  } else if (word === 'Δ' || word === '^' || (word && word !== 'M' && /^[b#+]/.test(s))) { p.maj = true; p.num = '7'; }
  if (p.maj && ['5', '6', '6/9'].includes(p.num)) p.maj = false;

  while (s) {
    const slashed = eat(SLASHED)?.groups;
    if (slashed) {
      const { n, sign } = slashed;
      if (sign) { if (!mod(sign, n)) return null; } else if (n === '4') p.mods.add('sus4');
      else if (n === '5') return null;
      else if (n !== '6' && Number(p.num) >= 7) p.num = String(Math.max(Number(p.num), Number(n)));
      else mod('', n);
      continue;
    }
    const g = eat(TOKEN)?.groups;
    if (!g) return null;
    if (g.sus) { if (/2/.test(g.sus)) p.mods.add('sus2'); if (/4|^sus$/.test(g.sus)) p.mods.add('sus4'); } else if (g.no) p.mods.add(`no${g.no}`);
    else if (g.alt) p.alt = true;
    else if (g.aug) p.mods.add('#5');
    else if (!mod(g.sign ?? g.addSign, g.n ?? g.add, Boolean(g.sign))) return null;
  }
  return settle(p);

  function mod(sign, n, bare = false) {
    const up = sign === '#' || sign === '+';
    const down = sign === 'b' || sign === '-';
    const rich = Number(p.num) >= 7;
    if (!sign) {
      if (n === '6' || n === '13') { p.num = rich ? '13' : p.num === '6/9' ? '6/9' : '6'; return true; }
      if (n === '9' && p.num === '6') { p.num = '6/9'; return true; }
      if ((n === '9' || n === '2') && rich) { if (Number(p.num) === 7) p.num = '9'; return true; }
      if (n === '11' && rich && (p.minor || p.maj || word) && Number(p.num) < 11) { p.num = '11'; return true; }
      p.mods.add(NATURAL[n]);
      return true;
    }
    if (n === '5') { p.mods.add(up ? '#5' : 'b5'); return true; }
    if (n === '4' || n === '11') { if (down) return false; p.mods.add(rich || p.num.startsWith('6') ? '#11' : 'add#11'); return true; }
    if (n === '10') { if (up) return false; p.mods.add(rich ? '#9' : 'add#9'); return true; }
    if (n === '6' || n === '13') { if (up) return false; p.mods.add(rich ? 'b13' : p.minor && bare ? 'b6' : 'addb13'); return true; }
    if (n === '9') { const k = up ? '#9' : 'b9'; p.mods.add(rich || p.num.startsWith('6') ? k : `add${k}`); return true; }
    return false;
  }
}

/** Deja una sola escritura para cada acorde: «+7», «7(#5)» y «7aug» son 7#5. */
function settle(p) {
  const { mods } = p;
  if (p.alt) { if (mods.size || p.minor || p.dim || p.aug || p.maj || !['', '7'].includes(p.num)) return null; return { ...p, num: '7', key: '7alt' }; }
  if (mods.has('no3') && !p.num && mods.size === 1) return { ...p, minor: false, num: '5', mods: new Set(), key: '5' };
  if (p.num === '5' && (p.minor || p.dim || p.aug || [...mods].some((m) => !m.startsWith('add')))) return null;
  if (p.dim && p.num && p.num !== '7') return null;
  if (p.dim && p.maj) { p.dim = false; p.minor = true; mods.add('b5'); }
  if (p.minor && !p.num && mods.has('b5')) { mods.delete('b5'); p.minor = false; p.dim = true; }
  if (p.aug && (p.num || mods.size)) { p.aug = false; mods.add('#5'); }
  if (!p.minor && !p.dim && !p.num && mods.has('#5') && mods.size === 1) { p.aug = true; mods.clear(); }
  if (p.minor && (mods.has('sus2') || mods.has('sus4'))) p.minor = false;
  if (p.num === '11' && !p.maj && mods.has('sus4')) mods.delete('sus4');
  const list = ORDER.filter((m) => mods.has(m));
  const pick = (re) => list.filter((m) => re.test(m));
  // b5 suelto va entre paréntesis: «Cb5» se leería como Do bemol 5.
  const bare = !p.minor && !p.dim && !p.num;
  const alts = pick(/^[b#]/).join('');
  const key = `${p.dim ? 'dim' : p.aug ? 'aug' : p.minor ? 'm' : ''}${p.maj ? (p.minor ? 'Maj' : 'maj') : ''}${p.num}${bare && alts ? `(${alts})` : alts}${pick(/^sus/).join('')}${pick(/^add/).join('')}${pick(/^no/).join('')}`;
  return { ...p, mods: new Set(list), key };
}

const build = (key, name) => ({ ...notes(read(key.replace(/[()]/g, ''))), name });
/** Tipos de la lista: sufijo -> { iv: distancias a la raíz, opt: las que se pueden omitir, name }. */
export const QUALITIES = Object.fromEntries(Object.values(LISTED).flat().map(([key, name]) => [key, build(key, name)]));

const join = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a.at(-1)}`);
const extra = new Map();
/** Cualquier tipo, esté o no en la lista. Los de fuera llevan además `base` y `mods` para poder explicarlos. */
export function quality(key) {
  if (Object.hasOwn(QUALITIES, key)) return QUALITIES[key];
  if (!extra.has(key)) {
    const p = read(key.replace(/[()]/g, ''));
    if (!p) throw new Error(`Tipo de acorde desconocido: ${key}`);
    // La base es el tipo de la lista con el nombre más simple al que solo hay que sumarle piezas.
    const all = [...p.mods];
    let base = null;
    let rest = all;
    const cost = (k, left) => (QUALITIES[k].name.includes(' con ') ? 10 : 0) + left.length + (left.some((m) => m.startsWith('sus')) ? 0.5 : 0);
    for (let bits = (1 << all.length) - 1; bits >= 0; bits -= 1) {
      const keep = all.filter((_, i) => bits & (1 << i));
      const k = settle({ ...p, mods: new Set(keep) })?.key;
      const left = all.filter((m) => !keep.includes(m));
      if (k !== undefined && k !== key && Object.hasOwn(QUALITIES, k) && (base === null || cost(k, left) < cost(base, rest))) { base = k; rest = left; }
    }
    extra.set(key, { ...notes(p), name: `${QUALITIES[base].name} con ${join(rest.map((m) => MODS[m][1]))}`.replace(/con (sin \w+)$/, '$1'), base, mods: rest.map((m) => ({ sign: m, name: MODS[m][1], text: MODS[m][2] })) });
  }
  return extra.get(key);
}

// Escrituras que no siguen la regla general o que en los cancioneros en español significan otra cosa.
const ALIASES = { M: '', maj: '', Maj: '', MAJ: '', mayor: '', may: '', 4: 'sus4', 2: 'sus2', '7+': 'maj7', '5+': 'aug', '7-5': '7b5', '7/5+': '7#5', '7/5-': '7b5', '6/7': '13', b9sus: '7b9sus4', b9sus4: '7b9sus4', h: 'm7b5', h7: 'm7b5', '7m': 'm7' };

/** Sufijo escrito de cualquier manera -> sufijo canónico, o null si no es de un acorde. */
export function normSuffix(raw) {
  const s = raw.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/º/g, '°').replace(/\s+/g, '');
  const bare = s.replace(/[(),]/g, '');
  // «7(13)» y «7(b9,13)»: el paréntesis o la coma separan dos números.
  const apart = s.replace(/[(,](?=\d)/g, '/').replace(/[(),]/g, '');
  for (const t of [bare, apart, bare.startsWith('M') ? '' : bare.toLowerCase()]) {
    if (!t && bare) continue;
    if (Object.hasOwn(ALIASES, t)) return ALIASES[t];
    const p = read(t);
    if (p) return p.key;
  }
  return null;
}
