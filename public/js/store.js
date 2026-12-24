// Progreso, ajustes y canciones. Todo vive en este dispositivo.
const KEY = 'cejilla.v1';

const EMPTY = {
  settings: { finish: 'cereza', latin: false, lefty: false, latency: null, volume: 0.8, minutes: null },
  steps: {}, // lección -> pasos hechos
  chords: {}, // acorde -> rasgueos limpios
  changes: {}, // par -> mejor marca por minuto
  songs: [],
  recent: [], // cantantes abiertos en el buscador: { dir, name }
  days: {}, // fecha local -> segundos practicados
};

let volatile = false;

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return merge(raw);
  } catch {
    volatile = true;
    return structuredClone(EMPTY);
  }
}

function merge(raw) {
  const base = structuredClone(EMPTY);
  if (!raw || typeof raw !== 'object') return base;
  for (const k of Object.keys(base)) {
    if (Array.isArray(base[k])) { if (Array.isArray(raw[k])) base[k] = raw[k]; } else if (raw[k] && typeof raw[k] === 'object') Object.assign(base[k], raw[k]);
  }
  return base;
}

export const state = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    volatile = false;
  } catch {
    volatile = true;
  }
}

/** true si el navegador no deja guardar (modo privado, sin espacio…). */
export const isVolatile = () => volatile;

export const exportText = () => JSON.stringify(state);

export function importText(text) {
  const raw = JSON.parse(text);
  if (!raw || typeof raw !== 'object' || !raw.steps || !raw.settings) throw new Error('formato');
  Object.assign(state, merge(raw));
  save();
}

export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addPractice(seconds) {
  const k = today();
  state.days[k] = (state.days[k] || 0) + seconds;
  save();
}

export function markStep(lesson, index) {
  const set = new Set(state.steps[lesson] || []);
  set.add(index);
  state.steps[lesson] = [...set];
  save();
}

export const CLEAN_GOAL = 3;
export const CHANGE_GOAL = 20;
export const pairKey = (a, b) => [a, b].sort().join('|');

export function addClean(id) {
  state.chords[id] = (state.chords[id] || 0) + 1;
  save();
}

export function recordChanges(key, perMinute) {
  const best = Math.max(state.changes[key] || 0, perMinute);
  state.changes[key] = best;
  save();
  return best;
}
