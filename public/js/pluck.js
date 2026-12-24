// Cuerda pulsada por modelado físico (Karplus-Strong). Da el sonido a la app sin descargar muestras.

/** Una cuerda sonando `seconds` segundos. Devuelve muestras mono entre -1 y 1. */
export function pluck(freq, sampleRate, seconds, { bright = 0.55, position = 0.18, random = Math.random } = {}) {
  const n = Math.floor(sampleRate * seconds);
  const out = new Float32Array(n);
  // El filtro promedia dos muestras (medio periodo de muestra de retardo) y el resto lo afina el paso-todo.
  const damp = 0.5 - 0.18 * bright;
  const period = sampleRate / freq - damp;
  let size = Math.floor(period - 0.2);
  const frac = period - size;
  const ap = (1 - frac) / (1 + frac);
  size = Math.max(2, size);
  const line = new Float32Array(size);
  let last = 0;
  const cut = 0.35 + 0.5 * bright;
  for (let i = 0; i < size; i += 1) {
    last += cut * (random() * 2 - 1 - last);
    line[i] = last;
  }
  // La púa anula los armónicos que tienen un nodo justo donde toca.
  const comb = Math.max(1, Math.round(size * position));
  const excited = Float32Array.from(line, (v, i) => v - line[(i - comb + size) % size]);
  const mean = excited.reduce((s, v) => s + v, 0) / size;
  for (let i = 0; i < size; i += 1) line[i] = excited[i] - mean;

  const t60 = Math.min(7, 5.5 * (110 / freq) ** 0.45);
  const loss = 10 ** (-3 / (t60 * freq));
  let prev = 0;
  let apIn = 0;
  let apOut = 0;
  for (let i = 0, k = 0; i < n; i += 1) {
    const x = line[k];
    out[i] = x;
    const low = loss * ((1 - damp) * x + damp * prev);
    prev = x;
    apOut = ap * low + apIn - ap * apOut;
    apIn = low;
    line[k] = apOut;
    k = k + 1 === size ? 0 : k + 1;
  }
  let peak = 1e-6;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const fade = Math.min(n, Math.floor(sampleRate * 0.08));
  for (let i = 0; i < n; i += 1) {
    const end = n - i < fade ? (n - i) / fade : 1;
    out[i] = (out[i] / peak) * end;
  }
  return out;
}
