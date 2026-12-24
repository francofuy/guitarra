// De la postura al nombre, del nombre a su explicación, y corrección de posturas. Sin dependencias del navegador.
import { assignFingers, essentials, voicings } from './chords.js';
import { QUALITIES, TUNING, bassName, chordPcs, mod12, noteName, quality } from './music.js';

// De lo más habitual a lo más raro: decide qué nombre se propone primero.
const COMMON = ['', 'm', '5', '7', 'm7', 'maj7', 'sus4', 'sus2', 'add9', '6', 'dim', 'm6', 'dim7', 'm7b5', 'aug', 'madd9', '7sus4', '9', 'm9', 'maj9', '6/9', 'mMaj7', '7#5', '7b5', '7b9', '7#9', '11', 'm11', '13',
  'm6/9', 'add11', 'madd11', '9sus4', '13sus4', 'sus2sus4', 'maj13', 'm13', 'maj7#11', '7#11', '7b13', 'mMaj9', 'maj7#5', 'maj7b5', 'm7#5', '(b5)', 'mMaj7b5', '7sus2', 'maj7sus4', '7b9sus4', 'm9b5', '9b5', '9#5', '9#11', '13b9', '13#11', '13#9',
  'maj9#11', 'maj11', '7b5b9', '7b5#9', '7#5b9', '7#5#9', '7alt', 'mb6', 'add#11', 'mMaj11', 'mMaj13'];
// Entre los raros el orden importa menos que entre los corrientes.
const rarity = (rank) => (rank < 29 ? rank : 29 + (rank - 29) / 3);

const INTERVALS = ['unísono', 'segunda menor', 'segunda mayor', 'tercera menor', 'tercera mayor', 'cuarta', 'tritono', 'quinta', 'sexta menor', 'sexta mayor', 'séptima menor', 'séptima mayor'];

/** Papel de cada nota dentro del acorde, según su distancia a la raíz. */
const ROLES = { 0: 'raíz', 2: 'segunda', 3: 'tercera menor', 4: 'tercera mayor', 5: 'cuarta', 6: 'quinta disminuida', 7: 'quinta', 8: 'quinta aumentada', 9: 'sexta', 10: 'séptima', 11: 'séptima mayor', 13: 'novena bemol', 14: 'novena', 15: 'novena aumentada', 17: 'oncena', 18: 'oncena aumentada', 20: 'trecena bemol', 21: 'trecena' };

export function roles(chord) {
  const { iv } = quality(chord.suffix);
  const role = (i) => (i === 9 && /^dim7/.test(chord.suffix) ? 'séptima disminuida' : i === 20 && /^m(?:Maj)?b6/.test(chord.suffix) ? 'sexta bemol' : ROLES[i]);
  const list = iv.map((i) => ({ pc: mod12(chord.root + i), role: role(i) }));
  if (chord.bass != null && !list.some((n) => n.pc === chord.bass)) list.unshift({ pc: chord.bass, role: 'bajo añadido' });
  return list;
}

/**
 * Lee una postura escrita de la cuerda 6 a la 1: «x32010», «x 3 2 0 1 0», «10-12-12-11-10-10».
 * Devuelve los trastes (-1 = no se toca) o null.
 */
export function parseFrets(text) {
  const s = String(text).trim().toLowerCase();
  const parts = /[\s,./|-]/.test(s) ? s.split(/[\s,./|-]+/).filter(Boolean) : [...s];
  if (parts.length !== 6) return null;
  const frets = parts.map((p) => (/^[xm]$/.test(p) ? -1 : /^o$/.test(p) ? 0 : /^\d{1,2}$/.test(p) ? Number(p) : NaN));
  return frets.every((f) => f >= -1 && f <= 15) ? frets : null;
}

/** «x32010»; con trastes de dos cifras se separan para que se entienda. */
export const fretText = (frets) => frets.map((f) => (f < 0 ? 'x' : f)).join(frets.some((f) => f > 9) ? ' ' : '');

const sound = (frets) => frets.map((f, s) => (f < 0 ? null : TUNING[s] + f));

/**
 * Nombra una postura. `results` va del nombre más probable al menos;
 * si no hay ninguno, `near` es el acorde más parecido con lo que sobra y lo que falta.
 */
export function identify(frets) {
  const midi = sound(frets).filter((m) => m !== null).sort((a, b) => a - b);
  const notes = [...new Set(midi.map(mod12))];
  if (!notes.length) return { notes, bass: null, results: [], near: null };
  const bass = notes[0];
  const lowOnly = midi.slice(1).every((m) => mod12(m) !== bass);
  const results = [];
  let near = null;
  COMMON.forEach((suffix, rank) => {
    const { iv, opt } = QUALITIES[suffix];
    for (let root = 0; root < 12; root += 1) {
      const pcs = new Set(iv.map((i) => mod12(root + i)));
      const missing = [...pcs].filter((pc) => !notes.includes(pc));
      const extra = notes.filter((pc) => !pcs.has(pc));
      const optional = (pc) => (pc === mod12(root + 7) && suffix !== '5') || opt.some((i) => pc === mod12(root + i));
      const foreignBass = extra.length === 1 && extra[0] === bass && lowOnly && notes.length > 3;
      if ((!extra.length || foreignBass) && missing.every(optional)) {
        const seventh = iv.includes(10) || iv.includes(11);
        // Una tríada invertida se nombra C/E; una séptima invertida suele tener un nombre mejor.
        let score = rarity(rank) * 0.3;
        if (foreignBass) score += 5.5; else if (root !== bass) score += rank < 2 ? 3 : 7;
        // Sin quinta una séptima sigue siendo ella misma; una tríada o una sexta, casi nunca.
        score += missing.length * (seventh && root === bass ? 1 : 4);
        results.push({ chord: { root, suffix, bass: root === bass ? null : bass, flat: false, latin: false }, missing, score });
      }
      const cost = extra.length * 1.2 + missing.filter((pc) => !optional(pc)).length + (root === bass ? 0 : 0.7) + rarity(rank) * 0.03;
      if (!near || cost < near.cost) near = { cost, chord: { root, suffix, bass: null, flat: false, latin: false }, extra, missing: missing.filter((pc) => !optional(pc)) };
    }
  });
  results.sort((a, b) => a.score - b.score);
  const list = results.filter((r) => r.score <= results[0].score + 6).slice(0, 5);
  return { notes, bass, results: list, near: list.length ? null : near };
}

export const intervalName = (from, to) => INTERVALS[mod12(to - from)];

/** La postura de la biblioteca que más se parece a la que hay puesta. */
export function closest(chord, frets) {
  let best = null;
  voicings(chord, 8).forEach((v, i) => {
    const diffs = v.frets.map((want, s) => ({ s, want, got: frets[s] })).filter((d) => d.want !== d.got);
    if (!best || diffs.length < best.diffs.length) best = { voicing: v, index: i, diffs };
  });
  return best;
}

/**
 * ¿Es esta postura el acorde pedido? Vale cualquier digitación que suene a él, no solo la del curso.
 * why: vacio | nota (hay notas ajenas) | falta (faltan notas) | bajo (la más grave no es la raíz) | mano (no cabe)
 */
export function judgeShape(frets, chord) {
  const target = closest(chord, frets);
  const base = { target, exact: !target.diffs.length };
  const midi = sound(frets).filter((m) => m !== null);
  if (!frets.some((f) => f > 0) && !base.exact) return { ...base, ok: false, why: 'vacio' };
  if (base.exact) return { ...base, ok: true, main: target.index === 0 };
  const pcs = new Set(chordPcs(chord));
  const got = new Set(midi.map(mod12));
  const alien = frets.map((f, s) => (f >= 0 && !pcs.has(mod12(TUNING[s] + f)) ? s : -1)).filter((s) => s >= 0);
  if (alien.length) return { ...base, ok: false, why: 'nota', strings: alien };
  if ([...essentials(chord)].some((pc) => !got.has(pc)) || midi.length < (chord.suffix === '5' ? 2 : 3)) return { ...base, ok: false, why: 'falta', missing: [...essentials(chord)].filter((pc) => !got.has(pc)) };
  if (mod12(Math.min(...midi)) !== (chord.bass ?? chord.root)) return { ...base, ok: false, why: 'bajo', bass: mod12(Math.min(...midi)) };
  if (!assignFingers(frets)) return { ...base, ok: false, why: 'mano' };
  return { ...base, ok: true, main: false };
}

/** Qué cambia cada tipo de acorde, en una frase, y a qué suena. */
export const MEANING = {
  '': ['mayor', 'Si no hay nada detrás de la letra, el acorde es mayor.', 'Suena abierto y alegre.'],
  m: ['menor', 'La tercera baja un traste.', 'Suena más serio o triste.'],
  5: ['quinta', 'Solo raíz y quinta, sin tercera: ni mayor ni menor. Es el «power chord».', 'Suena directo, muy de rock.'],
  7: ['séptima', 'Al acorde mayor se le añade la séptima menor.', 'Crea tensión y pide seguir a otro acorde.'],
  m7: ['menor séptima', 'Un acorde menor con la séptima menor.', 'Suena menor, pero más suave.'],
  maj7: ['mayor séptima', 'Un acorde mayor con la séptima mayor, medio tono por debajo de la raíz. No es lo mismo que 7.', 'Suena soñador, muy de bossa y jazz.'],
  sus4: ['suspendido 4', 'La cuarta ocupa el sitio de la tercera.', 'Queda en el aire y pide volver al acorde normal.'],
  sus2: ['suspendido 2', 'La segunda ocupa el sitio de la tercera.', 'Suena abierto, ni mayor ni menor.'],
  '7sus4': ['séptima suspendida', 'Una séptima con la cuarta en lugar de la tercera.', 'Tensión suave antes de resolver.'],
  add9: ['novena añadida', 'Al acorde mayor se le suma la novena, sin séptima.', 'Suena mayor, con más brillo.'],
  madd9: ['menor con novena', 'Al acorde menor se le suma la novena, sin séptima.', 'Suena menor y delicado.'],
  6: ['sexta', 'Al acorde mayor se le suma la sexta.', 'Suena alegre y un poco antiguo.'],
  m6: ['menor sexta', 'Al acorde menor se le suma la sexta mayor.', 'Suena misterioso, de tango o jazz.'],
  '6/9': ['sexta y novena', 'Un acorde mayor con sexta y novena. Aquí la barra no indica un bajo.', 'Suena lleno, de final de jazz.'],
  dim: ['disminuido', 'Tercera menor y quinta un traste más baja. También se escribe °.', 'Suena inestable, de suspense.'],
  dim7: ['disminuido séptima', 'Cuatro notas separadas siempre por tres trastes. También se escribe °7.', 'Mucha tensión; sirve de puente entre acordes.'],
  m7b5: ['semidisminuido', 'Un menor séptima con la quinta un traste más baja. También se escribe ø.', 'Tenso y oscuro.'],
  aug: ['aumentado', 'La quinta sube un traste. También se escribe +.', 'Suena extraño, como si flotara.'],
  '7#5': ['séptima con quinta aumentada', 'Una séptima con la quinta un traste más alta.', 'Tensión fuerte.'],
  '7b5': ['séptima con quinta disminuida', 'Una séptima con la quinta un traste más baja.', 'Tensión fuerte, de jazz.'],
  9: ['novena', 'Una séptima con la novena añadida.', 'Suena a funk y blues.'],
  m9: ['menor novena', 'Un menor séptima con la novena añadida.', 'Suave y elegante.'],
  maj9: ['mayor novena', 'Un mayor séptima con la novena añadida.', 'Muy abierto y tranquilo.'],
  mMaj7: ['menor con séptima mayor', 'Un acorde menor con la séptima mayor.', 'Suena a película de espías.'],
  '7b9': ['séptima con novena bemol', 'Una séptima con la novena un traste más baja.', 'Tensión de flamenco y jazz.'],
  '7#9': ['séptima con novena aumentada', 'Una séptima con la novena un traste más alta.', 'El acorde de Jimi Hendrix.'],
  11: ['oncena', 'Una séptima a la que se le suman la novena y la oncena. Suele tocarse sin tercera.', 'Amplio y suspendido.'],
  m11: ['menor oncena', 'Un menor séptima con la oncena añadida.', 'Amplio y suave.'],
  13: ['trecena', 'Una séptima con la trecena, que es la sexta una octava más arriba.', 'Suena a blues y jazz.'],

  sus2sus4: ['suspendido 2 y 4', 'La segunda y la cuarta ocupan juntas el sitio de la tercera.', 'Muy abierto.'],
  '7sus2': ['séptima suspendida 2', 'Una séptima con la segunda en lugar de la tercera.', 'Flota más que una séptima normal.'],
  'maj7sus4': ['mayor séptima suspendida', 'Un mayor séptima con la cuarta en lugar de la tercera.', 'Dulce y sin resolver.'],
  '9sus4': ['novena suspendida', 'Una novena con la cuarta en lugar de la tercera. Tiene las mismas notas que 11.', 'Amplio, de soul y pop.'],
  '13sus4': ['trecena suspendida', 'Una trecena con la cuarta en lugar de la tercera.', 'Lleno, de soul y jazz.'],
  '7b9sus4': ['séptima suspendida con novena bemol', 'Una séptima suspendida con la novena un traste más baja.', 'Oscuro, de aire flamenco.'],
  add11: ['oncena añadida', 'Al acorde mayor se le suma la oncena, que es la cuarta. A diferencia de sus4, conserva la tercera.', 'Suena mayor, con un roce suave.'],
  madd11: ['menor con oncena', 'Al acorde menor se le suma la oncena, sin séptima.', 'Suena menor y abierto.'],
  'add#11': ['oncena aumentada añadida', 'Al acorde mayor se le suma la oncena un traste más alta.', 'Suena mayor y soñador.'],
  mb6: ['menor con sexta bemol', 'Al acorde menor se le suma la sexta un traste más baja.', 'Dramático, de banda sonora.'],
  'm6/9': ['menor con sexta y novena', 'Un menor sexta con la novena. Aquí la barra no indica un bajo.', 'Final menor de jazz.'],
  m9b5: ['semidisminuido con novena', 'Un semidisminuido con la novena añadida.', 'Tenso, pero más suave.'],
  mMaj7b5: ['disminuido con séptima mayor', 'Un disminuido con la séptima mayor.', 'Muy tenso, de suspense.'],
  '(b5)': ['mayor con quinta disminuida', 'Un acorde mayor con la quinta un traste más baja. El paréntesis evita leer el bemol como parte de la raíz.', 'Suena raro e inestable.'],
  'maj7#5': ['mayor séptima con quinta aumentada', 'Un mayor séptima con la quinta un traste más alta.', 'Brillante y extraño.'],
  'm7#5': ['menor séptima con quinta aumentada', 'Un menor séptima con la quinta un traste más alta.', 'Ambiguo, sirve de paso.'],
  maj11: ['mayor oncena', 'Un mayor séptima con novena y oncena.', 'Muy lleno; suele tocarse sin alguna nota.'],
  m13: ['menor trecena', 'Un menor séptima con la trecena añadida.', 'Menor con brillo, de soul y jazz.'],
  maj13: ['mayor trecena', 'Un mayor séptima con la trecena añadida.', 'Lujoso y tranquilo.'],
  mMaj9: ['menor con séptima mayor y novena', 'Un menor con séptima mayor al que se le suma la novena.', 'Misterioso y elegante.'],
  mMaj11: ['menor con séptima mayor y oncena', 'Un menor con séptima mayor al que se le suman la novena y la oncena.', 'Misterioso y muy lleno.'],
  mMaj13: ['menor con séptima mayor y trecena', 'Un menor con séptima mayor al que se le suman la novena y la trecena.', 'Misterioso, de jazz.'],
  '7#11': ['séptima con oncena aumentada', 'Una séptima con la oncena un traste más alta.', 'Tenso y brillante a la vez.'],
  '7b13': ['séptima con trecena bemol', 'Una séptima con la trecena un traste más baja.', 'Pide resolver, sobre todo en un acorde menor.'],
  '7alt': ['séptima alterada', 'Una séptima con la quinta y la novena movidas un traste. Hay varias maneras de tocarlo; aquí suben las dos, como en 7#5#9.', 'La máxima tensión del jazz.'],
  '7b5b9': ['séptima con quinta y novena bemoles', 'Una séptima con la quinta y la novena un traste más bajas.', 'Tensión muy fuerte.'],
  '7b5#9': ['séptima con quinta bemol y novena aumentada', 'La quinta baja un traste y la novena sube otro.', 'Tensión muy fuerte.'],
  '7#5b9': ['séptima con quinta aumentada y novena bemol', 'La quinta sube un traste y la novena baja otro.', 'Tensión muy fuerte.'],
  '7#5#9': ['séptima con quinta y novena aumentadas', 'Una séptima con la quinta y la novena un traste más altas.', 'Tensión muy fuerte.'],
  '9b5': ['novena con quinta disminuida', 'Una novena con la quinta un traste más baja.', 'Tensión de jazz.'],
  '9#5': ['novena con quinta aumentada', 'Una novena con la quinta un traste más alta.', 'Tensión de jazz.'],
  '9#11': ['novena con oncena aumentada', 'Una novena con la oncena un traste más alta.', 'Brillante y tenso.'],
  '13b9': ['trecena con novena bemol', 'Una trecena con la novena un traste más baja.', 'Tensión rica, de jazz.'],
  '13#9': ['trecena con novena aumentada', 'Una trecena con la novena un traste más alta.', 'Tensión de funk y jazz.'],
  '13#11': ['trecena con oncena aumentada', 'Una trecena con la oncena un traste más alta.', 'Muy lleno y brillante.'],
  'maj7b5': ['mayor séptima con quinta disminuida', 'Un mayor séptima con la quinta un traste más baja.', 'Soñador y raro.'],
  'maj7#11': ['mayor séptima con oncena aumentada', 'Un mayor séptima con la oncena un traste más alta.', 'Luminoso, como de película.'],
  'maj9#11': ['mayor novena con oncena aumentada', 'Un mayor novena con la oncena un traste más alta.', 'Luminoso y muy abierto.'],
};

/** Descompone un nombre en sus partes: letra, alteración, tipo y bajo. */
export function explain(chord, latin = false) {
  const root = noteName(chord.root, { flat: chord.flat || null, latin });
  const es = noteName(chord.root, { flat: chord.flat || null, latin: true });
  const letter = root.replace(/[#b]$/, '');
  const plain = es.replace(/[#b]$/, '');
  const parts = [{ sign: letter, name: 'La raíz', text: `${plain}. Es la nota principal y da nombre al acorde.` }];
  if (letter !== root) parts.push(root.endsWith('#') ? { sign: '#', name: 'Sostenido', text: `Sube la nota un traste: ${plain} sostenido.` } : { sign: 'b', name: 'Bemol', text: `Baja la nota un traste: ${plain} bemol.` });
  // Un tipo que no está en la lista se explica como el más parecido de la lista y lo que se le suma.
  const { base = chord.suffix, mods = [] } = quality(chord.suffix);
  const [name, text, feel] = MEANING[base];
  const upper = (t) => t[0].toUpperCase() + t.slice(1);
  if (base || !mods.length) parts.push({ sign: base, name: upper(name), text: mods.length ? text : `${text} ${feel}` });
  mods.forEach((m) => parts.push({ sign: m.sign, name: upper(m.name), text: m.text }));
  if (chord.bass != null) parts.push({ sign: `/${bassName(chord, latin)}`, name: 'Otro bajo', text: `La nota más grave es ${bassName(chord, true)} en lugar de ${es}.` });
  return parts;
}
