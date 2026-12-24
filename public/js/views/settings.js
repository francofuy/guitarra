import { calibrate, latency, playVoicing } from '../audio.js';
import { exportText, importText, isVolatile, save, state } from '../store.js';
import { $, ask, html, icon, micMessage, mount, raw, toast } from '../ui.js';

const toggle = (id, label, hint, on) => html`<label class="toggle" for="${id}"><span><b>${label}</b>${hint}</span><input type="checkbox" role="switch" id="${id}" ${on ? raw('checked') : ''}></label>`;

export function settings(root) {
  const s = state.settings;
  mount(root, html`<div class="band page narrow"><h1>Ajustes</h1>
    ${isVolatile() ? html`<p class="warn">Este navegador no me deja guardar datos. Tu progreso se perderá al cerrar.</p>` : ''}
    ${toggle('latin', 'Nombres Do, Re, Mi', 'Muestra Lam en vez de Am.', s.latin)}
    ${toggle('lefty', 'Soy zurdo o zurda', 'Da la vuelta a todos los diagramas.', s.lefty)}
    <div class="setting"><span><b>Volumen de la app</b>Guitarra de ejemplo.</span><input type="range" id="vol" min="0" max="1" step="0.05" value="${s.volume}" aria-label="Volumen"></div>
    <div class="setting"><span><b>Retardo del micrófono</b><span id="lat"></span></span><button class="btn quiet" id="cal">Medir</button></div>
    <p class="hint">Sube el volumen, quita los auriculares y deja el móvil en silencio unos segundos. Sonarán seis clics. Hazlo una vez por dispositivo para que los ejercicios de ritmo te puntúen bien.</p>
    <h2>Copia de seguridad</h2><p class="hint">Tu progreso y tus canciones se guardan solo en este dispositivo. Copia este texto para llevarlos a otro.</p>
    <textarea id="data" rows="4" aria-label="Datos de copia de seguridad" placeholder="Pega aquí una copia para restaurarla"></textarea>
    <div class="row"><button class="btn quiet" id="copy">Copiar mis datos</button><button class="btn quiet" id="restore">Restaurar</button><button class="btn danger" id="wipe">${icon('borrar')}Borrar todo</button></div>
    <h2>Privacidad</h2><p class="hint">El sonido del micrófono se analiza aquí mismo y no se graba ni se envía a ningún sitio.</p></div>`);
  const lat = () => { $('#lat', root).textContent = s.latency === null ? 'Sin medir: uso un valor aproximado.' : `Medido: ${Math.round(latency() * 1000)} ms.`; };
  lat();
  $('#latin', root).onchange = (e) => { s.latin = e.target.checked; save(); };
  $('#lefty', root).onchange = (e) => { s.lefty = e.target.checked; save(); };
  $('#vol', root).onchange = (e) => { s.volume = Number(e.target.value); save(); playVoicing([40, 47, 52, 55, 59, 64]); };
  $('#cal', root).onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      const r = await calibrate((i, n) => { b.textContent = `${i} de ${n}`; });
      if (r === null) toast('No he oído bien los clics. Sube el volumen y prueba en silencio.');
      else toast(`Listo: ${Math.round(r * 1000)} ms.`);
    } catch (err) { toast(micMessage(err)); }
    b.disabled = false;
    b.textContent = 'Medir';
    lat();
  };
  $('#copy', root).onclick = async () => {
    const t = exportText();
    $('#data', root).value = t;
    try { await navigator.clipboard.writeText(t); toast('Copiado.'); } catch { $('#data', root).select(); toast('Selecciona el texto y cópialo.'); }
  };
  $('#restore', root).onclick = () => {
    try { importText($('#data', root).value); toast('Datos restaurados.'); settings(root); } catch { toast('Ese texto no es una copia de Cejilla.'); }
  };
  $('#wipe', root).onclick = async () => {
    if (!await ask('Borrar todo', 'Se borrarán tu progreso, tus marcas y tus canciones de este dispositivo. No se puede deshacer.', 'Borrar todo')) return;
    importText(JSON.stringify({ steps: {}, settings: {}, chords: {}, changes: {}, songs: [], days: {} }));
    location.reload();
  };
  return () => {};
}
