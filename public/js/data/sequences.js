// Melodías y ejercicios de notas. s: 0 = cuerda 6 … 5 = cuerda 1; f: traste; d: dedo.
const n = (s, f, d = 0) => ({ s, f, d });
const phraseA = [n(5, 0), n(5, 0), n(5, 1, 1), n(5, 3, 3), n(5, 3, 3), n(5, 1, 1), n(5, 0), n(4, 3, 3), n(4, 1, 1), n(4, 1, 1), n(4, 3, 3), n(5, 0)];

export const SEQUENCES = {
  aire: { name: 'Cuerdas al aire', kind: 'Técnica', notes: [0, 1, 2, 3, 4, 5].map((s) => n(s, 0)) },
  aireMezcla: { name: 'Cuerdas salteadas', kind: 'Técnica', notes: [0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 5, 0].map((s) => n(s, 0)) },
  pisar: { name: 'Primeras notas pisadas', kind: 'Técnica', notes: [n(5, 0), n(5, 1, 1), n(5, 3, 3), n(5, 1, 1), n(5, 0), n(4, 0), n(4, 1, 1), n(4, 3, 3), n(4, 1, 1), n(4, 0)] },
  arana: { name: 'La araña (1-2-3-4)', kind: 'Técnica', notes: [0, 1, 2, 3, 4, 5].flatMap((s) => [1, 2, 3, 4].map((f) => n(s, f, f))) },
  himno: {
    name: 'Himno a la alegría (Beethoven)', kind: 'Melodía',
    notes: [...phraseA, n(5, 0), n(4, 3, 3), n(4, 3, 3), ...phraseA, n(4, 3, 3), n(4, 1, 1), n(4, 1, 1)],
  },
  estrellita: {
    name: 'Estrellita, ¿dónde estás?', kind: 'Melodía',
    notes: [n(4, 1, 1), n(4, 1, 1), n(5, 3, 3), n(5, 3, 3), n(5, 5, 4), n(5, 5, 4), n(5, 3, 3), n(5, 1, 1), n(5, 1, 1), n(5, 0), n(5, 0), n(4, 3, 3), n(4, 3, 3), n(4, 1, 1)],
  },
  doMayor: { name: 'Escala de Do mayor', kind: 'Escala', notes: [n(1, 3, 3), n(2, 0), n(2, 2, 2), n(2, 3, 3), n(3, 0), n(3, 2, 2), n(4, 0), n(4, 1, 1), n(4, 0), n(3, 2, 2), n(3, 0), n(2, 3, 3), n(2, 2, 2), n(2, 0), n(1, 3, 3)] },
  pentatonica: {
    name: 'Pentatónica menor de La', kind: 'Escala',
    notes: [n(0, 5, 1), n(0, 8, 4), n(1, 5, 1), n(1, 7, 3), n(2, 5, 1), n(2, 7, 3), n(3, 5, 1), n(3, 7, 3), n(4, 5, 1), n(4, 8, 4), n(5, 5, 1), n(5, 8, 4)],
  },
  arpegioDo: { name: 'Arpegio de Do', kind: 'Arpegio', notes: [n(1, 3, 3), n(3, 0), n(4, 1, 1), n(5, 0), n(4, 1, 1), n(3, 0), n(1, 3, 3), n(3, 0), n(4, 1, 1), n(5, 0), n(4, 1, 1), n(3, 0)] },
  arpegioLam: { name: 'Arpegio de La menor', kind: 'Arpegio', notes: [n(1, 0), n(3, 2, 3), n(4, 1, 1), n(5, 0), n(4, 1, 1), n(3, 2, 3), n(1, 0), n(3, 2, 3), n(4, 1, 1), n(5, 0), n(4, 1, 1), n(3, 2, 3)] },
};

// Cada letra es una corchea: D abajo, U arriba, - sin golpe.
export const PATTERNS = {
  negras: { name: 'Cuatro abajo', slots: 'D-D-D-D-', beats: 4 },
  corcheas: { name: 'Abajo y arriba', slots: 'DUDUDUDU', beats: 4 },
  suave: { name: 'Balada', slots: 'D---D-DU', beats: 4 },
  popular: { name: 'El comodín del pop', slots: 'D-DU-UDU', beats: 4 },
  rock: { name: 'Rock sencillo', slots: 'D-D-DUDU', beats: 4 },
  vals: { name: 'Vals', slots: 'D-D-D-', beats: 3 },
  valsLleno: { name: 'Vals con vuelta', slots: 'D-DUDU', beats: 3 },
};
export const defaultPattern = (beats) => (beats === 3 ? 'vals' : 'popular');
