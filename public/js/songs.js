// Repertorio: canciones de ejemplo y las que pega el usuario.
import { DEMO_SONGS } from './data/songs.js';
import { defaultPattern } from './data/sequences.js';
import { arrange, parseSong } from './song.js';
import { save, state } from './store.js';

export function allSongs() {
  return [...state.songs, ...DEMO_SONGS.map((d) => ({ ...d, ...(state.settings.demos?.[d.id] || {}) }))];
}
export const getSong = (id) => allSongs().find((s) => s.id === id);

/** Guarda ajustes de una canción (tono, cejilla, tempo…), sea propia o de ejemplo. */
export function patchSong(id, patch) {
  const own = state.songs.find((s) => s.id === id);
  if (own) Object.assign(own, patch);
  else {
    state.settings.demos ??= {};
    state.settings.demos[id] = { ...state.settings.demos[id], ...patch };
  }
  save();
}

export function addSong({ title, artist, text, beats, source }) {
  const parsed = parseSong(text);
  const song = {
    id: `s${Date.now().toString(36)}`,
    title: title || parsed.title || 'Sin título',
    artist: artist || parsed.artist || '',
    text, beats, per: beats, bpm: parsed.bpm || 80, pattern: defaultPattern(beats),
    // De dónde salió: { url, by }, para dar crédito a quien la transcribió.
    ...(source ? { source } : {}),
  };
  state.songs.unshift(song);
  save();
  return song;
}

export function removeSong(id) {
  state.songs = state.songs.filter((s) => s.id !== id);
  save();
}

/** Canción lista para tocar: acordes con el tono y la cejilla elegidos y su duración en pulsos. */
export function prepare(song) {
  const parsed = parseSong(song.text);
  const capo = song.capo ?? parsed.capo;
  const arranged = arrange(parsed, { tone: song.tone || 0, capo, easy: Boolean(song.easy) });
  arranged.events.forEach((e, i) => { e.beats = song.durations?.[i] ?? song.per ?? song.beats; });
  return { ...arranged, parsed, capo };
}
