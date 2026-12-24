// De la postura al nombre, del nombre a su explicación, y corrección de posturas. Sin dependencias del navegador.
import { assignFingers, essentials, voicings } from './chords.js';
import { QUALITIES, TUNING, chordPcs, mod12, noteName } from './music.js';

// De lo más habitual a lo más raro: decide qué nombre se propone primero.
const COMMON = ['', 'm', '5', '7', 'm7', 'maj7', 'sus4', 'sus2', 'add9', '6', 'dim', 'm6', 'dim7', 'm7b5', 'aug', 'madd9', '7sus4', '9', 'm9', 'maj9', '6/9', 'mMaj7', '7#5', '7b5', '7b9', '7#9', '11', 'm11', '13'];

const INTERVALS = ['unísono', 'segunda menor', 'segunda mayor', 'tercera menor', 'tercera mayor', 'cuarta', 'tritono', 'quinta', 'sexta menor', 'sexta mayor', 'séptima menor', 'séptima mayor'];

/** Papel de cada nota dentro del acorde, según su distancia a la raíz. */
const ROLES = { 0: 'raíz', 2: 'segunda', 3: 'tercera menor', 4: 'tercera mayor', 5: 'cuarta', 6: 'quinta disminuida', 7: 'quinta', 8: 'quinta aumentada', 9: 'sexta', 10: 'séptima', 11: 'séptima mayor', 13: 'novena bemol', 14: 'novena', 15: 'novena aumentada', 17: 'oncena', 21: 'trecena' };

export function roles(chord) {
  const { iv } = QUALITIES[chord.suffix];
  const list = iv.map((i) => ({ pc: mod12(chord.root + i), role: chord.suffix === 'dim7' && i === 9 ? 'séptima disminuida' : ROLES[i] }));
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
    const { iv } = QUALITIES[suffix];
    for (let root = 0; root < 12; root += 1) {
      const pcs = new Set(iv.map((i) => mod12(root + i)));
      const missing = [...pcs].filter((pc) => !notes.includes(pc));
      const extra = notes.filter((pc) => !pcs.has(pc));
      const optional = (pc) => (pc === mod12(root + 7) && suffix !== '5') || (suffix === '11' && pc === mod12(root + 14));
      const foreignBass = extra.length === 1 && extra[0] === bass && lowOnly && notes.length > 3;
      if ((!extra.length || foreignBass) && missing.every(optional)) {
        const seventh = iv.includes(10) || iv.includes(11);
        // Una tríada invertida se nombra C/E; una séptima invertida suele tener un nombre mejor.
        let score = rank * 0.3;
        if (foreignBass) score += 5.5; else if (root !== bass) score += rank < 2 ? 3 : 7;
        // Sin quinta una séptima sigue siendo ella misma; una tríada o una sexta, casi nunca.
        score += missing.length * (seventh && root === bass ? 1 : 4);
        results.push({ chord: { root, suffix, bass: root === bass ? null : bass, flat: false, latin: false }, missing, score });
      }
      const cost = extra.length * 1.2 + missing.filter((pc) => !optional(pc)).length + (root === bass ? 0 : 0.7) + rank * 0.03;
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
};

/** Descompone un nombre en sus partes: letra, alteración, tipo y bajo. */
export function explain(chord, latin = false) {
  const root = noteName(chord.root, { flat: chord.flat || null, latin });
  const es = noteName(chord.root, { flat: chord.flat || null, latin: true });
  const letter = root.replace(/[#b]$/, '');
  const plain = es.replace(/[#b]$/, '');
  const parts = [{ sign: letter, name: 'La raíz', text: `${plain}. Es la nota principal y da nombre al acorde.` }];
  if (letter !== root) parts.push(root.endsWith('#') ? { sign: '#', name: 'Sostenido', text: `Sube la nota un traste: ${plain} sostenido.` } : { sign: 'b', name: 'Bemol', text: `Baja la nota un traste: ${plain} bemol.` });
  const [name, text, feel] = MEANING[chord.suffix];
  parts.push({ sign: chord.suffix, name: name[0].toUpperCase() + name.slice(1), text: `${text} ${feel}` });
  if (chord.bass != null) parts.push({ sign: `/${noteName(chord.bass, { latin })}`, name: 'Otro bajo', text: `La nota más grave es ${noteName(chord.bass, { latin: true })} en lugar de ${es}.` });
  return parts;
}
