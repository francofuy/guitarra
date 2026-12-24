import { hush, playVoicing } from '../audio.js';
import { mainVoicing } from '../chords.js';
import { chordDiagram } from '../diagram.js';
import { PATTERNS } from '../data/sequences.js';
import { changesDrill, rhythmDrill } from '../exercises.js';
import { chordId } from '../music.js';
import { addSong, allSongs, getSong, patchSong, prepare, removeSong } from '../songs.js';
import { arrange, changesOf, parseSong, suggestCapo, uniqueChords } from '../song.js';
import { CHANGE_GOAL, CLEAN_GOAL, pairKey, state } from '../store.js';
import { $, $$, ask, big, cn, html, icon, lens, mount, nn, raw, sheet, toast } from '../ui.js';
import { practiceSheet } from './chords.js';
import { credit, searchBox } from './search.js';

const known = (id) => (state.chords[id] || 0) >= CLEAN_GOAL;

/** Letra con los acordes encima. Agrupa por palabras para que nunca se corte una a la mitad. */
export function songSheet(lines) {
  return lines.map((l) => {
    if (l.kind === 'blank') return html`<div class="gap-line"></div>`;
    if (l.kind === 'section') return html`<h3>${l.name}</h3>`;
    if (l.kind === 'tab') return html`<pre>${l.text}</pre>`;
    const words = [[]];
    for (const p of l.parts) {
      const bits = p.text.match(/\s*\S+\s*|\s+/g) || [''];
      // Si hay letra de sobra antes del acorde siguiente, el nombre puede montarse sobre ella sin abrir huecos.
      // Uno largo sobre una palabra corta no: al final del renglón se saldría.
      const size = p.chord ? cn(p.chord).length : 0;
      const over = size > 0 && p.text.trim().length > size * 1.25 && (size < 6 || bits[0].trim().length + 2 >= size);
      bits.forEach((b, i) => {
        words.at(-1).push({ text: b, chord: i === 0 && p.chord ? p : null, over });
        if (/\s$/.test(b) || b === '') words.push([]);
      });
    }
    const bare = !l.parts.some((p) => p.chord);
    return html`<p class="${bare ? 'bare' : ''}">${words.filter((w) => w.length).map((w) => html`<span class="w">${w.map((f) => html`<span class="f ${f.over ? 'over' : ''}">${f.chord ? html`<button class="ch" data-e="${f.chord.event}">${cn(f.chord.chord)}</button>` : bare ? '' : html`<span class="ch none"></span>`}<span>${f.text || raw('&nbsp;')}</span></span>`)}</span>`)}</p>`;
  });
}

export function songList(root) {
  const row = (s) => {
    const { events, key } = prepare(s);
    const u = uniqueChords(events);
    const ok = u.filter((c) => known(c.id)).length;
    return html`<li><a href="#cancion-${s.id}"><span class="t"><b>${s.title}</b><span>${s.artist || (key ? `En ${nn(key.root)}${key.minor ? ' menor' : ''}` : '')}</span></span>
      <span class="chips">${u.slice(0, 6).map((c) => html`<i class="${known(c.id) ? 'on' : ''}">${cn(c.chord)}</i>`)}${u.length > 6 ? html`<i>+${u.length - 6}</i>` : ''}</span><span class="m">${ok} de ${u.length} acordes</span></a></li>`;
  };
  mount(root, html`<div class="page"><header class="cab"><h1>Canciones</h1><a class="btn" href="#nueva">${icon('mas')}Pegar</a></header>
    <div id="buscador"></div><div id="mias">${state.songs.length ? html`<h2>Tus canciones</h2>` : ''}
    ${state.songs.length ? html`<ul class="songs pantalla lista">${state.songs.map(row)}</ul>` : html`<a class="empty crema" href="#nueva"><b>O pega una letra con acordes</b><span>Vale la de cualquier página. La convierto en diagramas, un plan de práctica y un reproductor que te escucha.</span></a>`}
    <h2>Para empezar</h2><ul class="songs pantalla lista">${allSongs().filter((s) => s.demo).map(row)}</ul></div></div>`);
  return searchBox($('#buscador', root), { onBusy: (on) => { $('#mias', root).hidden = on; $('.page', root).classList.toggle('buscando', on); } });
}

const EXAMPLE = `[Verso]
G              D
Escribe la letra debajo
     Em             C
y los acordes encima`;

// Lo que se está pegando sobrevive a una recarga o a salir sin querer.
const DRAFT = 'cejilla.borrador';
const draft = {
  read() { try { return JSON.parse(localStorage.getItem(DRAFT)) || {}; } catch { return {}; } },
  write(v) { try { if (v?.text) localStorage.setItem(DRAFT, JSON.stringify(v)); else localStorage.removeItem(DRAFT); } catch { /* sin almacenamiento */ } },
};

export function songEditor(root, id) {
  const old = id ? getSong(id) : null;
  if (id && (!old || old.demo)) { location.hash = '#canciones'; return () => {}; }
  const seed = old || draft.read();
  mount(root, html`<div class="page"><header class="cab con-atras"><a class="icon-btn" href="${old ? `#cancion-${id}` : '#canciones'}" aria-label="Volver">${icon('atras')}</a><h1>${old ? 'Editar canción' : 'Pegar canción'}</h1></header>
    <div class="editor"><div class="crema">
      <label class="field" for="text">Letra y acordes<textarea id="text" rows="14" spellcheck="false" placeholder="${EXAMPLE}">${seed.text || ''}</textarea></label>
      <p class="hint">Vale con los acordes encima de la letra, entre corchetes <code>[Am]</code> o entre paréntesis, en inglés (Am) o en español (Lam).</p></div>
      <div><div class="row fields"><label class="field" for="title">Título<input id="title" type="text" value="${seed.title || ''}" autocomplete="off"></label><label class="field" for="artist">Artista<input id="artist" type="text" value="${seed.artist || ''}" autocomplete="off"></label></div>
      <label class="field" for="beats">Compás<select id="beats"><option value="4">4 por compás (casi todo)</option><option value="3" ${seed.beats === 3 ? raw('selected') : ''}>3 por compás (vals, ranchera)</option></select></label>
      <div id="preview" class="crema" aria-live="polite"></div>
      <button class="btn big" id="save" disabled>${old ? 'Guardar cambios' : 'Crear la lección'}</button></div></div></div>`);
  let count = 0;
  let timer = 0;
  const look = () => {
    const parsed = parseSong($('#text', root).value);
    const { events } = arrange(parsed);
    const u = uniqueChords(events);
    count = events.length;
    if (!old && parsed.title && !$('#title', root).value) $('#title', root).value = parsed.title;
    if (!old && parsed.artist && !$('#artist', root).value) $('#artist', root).value = parsed.artist;
    $('#save', root).disabled = !count;
    mount($('#preview', root), count
      ? html`<p class="found"><b>${u.length} ${u.length === 1 ? 'acorde' : 'acordes'}</b>${count} cambios de posición${parsed.capo ? `, cejilla en el ${parsed.capo}` : ''}</p><div class="chips">${u.map((c) => html`<i>${cn(c.chord)}</i>`)}</div>`
      : html`<p class="found">${$('#text', root).value.trim() ? 'No encuentro acordes en ese texto. Comprueba que estén encima de la letra o entre corchetes.' : 'Aquí aparecerán los acordes que encuentre.'}</p>`);
  };
  $('#text', root).oninput = () => { clearTimeout(timer); timer = setTimeout(look, 180); };
  const values = () => ({ title: $('#title', root).value.trim(), artist: $('#artist', root).value.trim(), text: $('#text', root).value, beats: Number($('#beats', root).value) });
  if (!old) root.addEventListener('input', () => draft.write(values()));
  $('#save', root).onclick = () => {
    const data = values();
    if (old) {
      const patch = { ...data, title: data.title || 'Sin título' };
      if (data.beats !== old.beats) Object.assign(patch, { per: data.beats, pattern: data.beats === 3 ? 'vals' : 'popular' });
      if (prepare(old).events.length !== count) patch.durations = {};
      patchSong(id, patch);
      location.hash = `#cancion-${id}`;
    } else {
      location.hash = `#cancion-${addSong(data).id}`;
      draft.write(null);
    }
  };
  look();
  return () => clearTimeout(timer);
}

export function songView(root, id) {
  if (!getSong(id)) { location.hash = '#canciones'; return () => {}; }
  let suggested;
  const paint = () => {
    const s = getSong(id);
    const { lines, events, key, capo, parsed } = prepare(s);
    const u = uniqueChords(events);
    const moves = changesOf(events).slice(0, 6);
    suggested = suggestCapo(parsed, { tone: s.tone || 0, easy: Boolean(s.easy) });
    if (suggested === capo) suggested = null;
    const chordsOk = u.every((c) => known(c.id));
    const mark = (m) => state.changes[pairKey(chordId(m.pair[0]), chordId(m.pair[1]))] || 0;
    const movesOk = moves.every((m) => mark(m) >= CHANGE_GOAL);
    const best = s.best || {};
    const step = (ok, title, body) => html`<li class="${ok ? 'done' : ''}"><span class="tick">${ok ? icon('ok') : ''}</span><div><h3>${title}</h3>${body}</div></li>`;
    mount(root, html`<div class="page song"><header class="cab con-atras"><a class="icon-btn" href="#canciones" aria-label="Volver a canciones">${icon('atras')}</a><div><h1>${s.title}</h1><p>${[s.artist, key ? `Posturas en ${nn(key.root)} ${key.minor ? 'menor' : 'mayor'}` : '', capo ? `Cejilla en el traste ${capo}` : ''].filter(Boolean).join('. ')}</p></div></header>
      <div class="mandos solo">${lens('play-song', 'Tocar', { ic: 'play', size: 118, href: `#tocar-${id}` })}</div>
      <div class="tweaks crema">
        <div class="stepper" role="group" aria-label="Tono"><span>Tono</span><button data-tone="-1" aria-label="Bajar medio tono">${icon('menos')}</button><output>${(s.tone || 0) > 0 ? '+' : ''}${s.tone || 0}</output><button data-tone="1" aria-label="Subir medio tono">${icon('mas')}</button></div>
        <div class="stepper" role="group" aria-label="Cejilla"><span>Cejilla</span><button data-capo="-1" aria-label="Quitar un traste">${icon('menos')}</button><output>${capo || 'no'}</output><button data-capo="1" aria-label="Añadir un traste">${icon('mas')}</button></div>
        <label class="toggle inline" for="easy"><span>Versión fácil</span><input type="checkbox" role="switch" id="easy" ${s.easy ? raw('checked') : ''}></label>
        ${suggested !== null ? html`<button class="btn quiet" id="use-capo">${suggested ? `Más fácil con cejilla en el ${suggested}` : 'Más fácil sin cejilla'}</button>` : ''}
      </div>
      <h2>Tu plan para aprenderla</h2>
      <ol class="plan">
        ${step(chordsOk, `Apréndete ${u.length === 1 ? 'el acorde' : `los ${u.length} acordes`}`, html`<div class="cards">${u.map((c, i) => html`<button class="chord-card crema ${known(c.id) ? 'done' : ''}" data-c="${i}">${big(cn(c.chord))}${chordDiagram(c.chord, mainVoicing(c.chord))}<span>${known(c.id) ? 'Dominado' : `${Math.min(CLEAN_GOAL, state.chords[c.id] || 0)} de ${CLEAN_GOAL} limpios`}</span></button>`)}</div>`)}
        ${moves.length ? step(movesOk, `Practica los cambios hasta ${CHANGE_GOAL} por minuto`, html`<div class="marks crema">${moves.map((m, i) => html`<button data-m="${i}"><span>${cn(m.pair[0])} – ${cn(m.pair[1])}</span><i style="--p:${Math.min(1, mark(m) / CHANGE_GOAL)}"></i><b>${mark(m) || '–'}</b></button>`)}</div>`) : ''}
        ${step(Boolean(best.rhythm), 'Coge el ritmo', html`<div class="row fields"><label class="field" for="pat">Rasgueo<select id="pat">${Object.entries(PATTERNS).filter(([, p]) => p.beats === s.beats).map(([k, p]) => html`<option value="${k}" ${k === s.pattern ? raw('selected') : ''}>${p.name}</option>`)}</select></label>
          <label class="field short" for="bpm">Pulsos por minuto<input id="bpm" type="number" inputmode="numeric" min="40" max="220" value="${s.bpm}"></label>
          <button class="btn quiet" id="tap">Marcar el pulso</button><button class="btn quiet" id="rh">Practicar el ritmo</button></div><p class="hint">Las páginas de acordes no dicen el tempo ni el rasgueo. Pon la canción y toca «Marcar el pulso» al compás. El rasgueo es una propuesta que suena bien, no siempre el original.</p>`)}
        ${step(Boolean(best.wait), 'Tócala sin prisa', html`<p>En modo «Me espera», la canción avanza cuando oye el acorde correcto. <a href="#tocar-${id}">Abrir</a></p>`)}
        ${step((best.tempo || 0) >= 80, 'Tócala a tempo', html`<p>Empieza al 60 % de velocidad y sube. ${best.tempo ? `Tu mejor resultado a velocidad completa: ${best.tempo} %.` : 'El paso se completa con un 80 % de acordes a velocidad completa.'}</p>`)}
      </ol>
      <h2>Letra y acordes</h2><p class="hint">Toca un acorde para ver su postura y cuánto dura.</p>
      <div class="sheet-music crema">${songSheet(lines)}</div>${s.source ? credit(s.source) : ''}
      ${s.demo ? '' : html`<div class="row"><a class="btn quiet" href="#editar-${id}">${icon('editar')}Editar</a><button class="btn danger" id="del">${icon('borrar')}Borrar</button></div>`}</div>`);

    root.view = { s, events, u, moves, capo };
    $('#easy', root).onchange = (e) => { patchSong(id, { easy: e.target.checked }); paint(); };
    $('#pat', root).onchange = (e) => patchSong(id, { pattern: e.target.value });
    $('#bpm', root).onchange = (e) => { const v = Math.max(40, Math.min(220, Number(e.target.value) || 80)); e.target.value = v; patchSong(id, { bpm: v }); };
    let taps = [];
    $('#tap', root).onclick = () => {
      const t = performance.now();
      if (taps.length && t - taps.at(-1) > 2000) taps = [];
      taps.push(t);
      if (taps.length < 4) { toast(`Sigue: ${4 - taps.length} más`); return; }
      const v = Math.round(60000 / ((taps.at(-1) - taps[0]) / (taps.length - 1)));
      if (v >= 40 && v <= 220) { $('#bpm', root).value = v; patchSong(id, { bpm: v }); }
    };
    $('#rh', root).onclick = () => { const x = getSong(id); sheet('Ritmo', (b) => rhythmDrill(b, { pattern: x.pattern, bpm: x.bpm, chord: events[0].chord, onDone: (r) => { if (r.passed) patchSong(id, { best: { ...getSong(id).best, rhythm: true } }); } })); };
    if ($('#use-capo', root)) $('#use-capo', root).onclick = () => { patchSong(id, { capo: suggested }); paint(); };
    if ($('#del', root)) $('#del', root).onclick = async () => { if (await ask('Borrar canción', `Se borrará «${s.title}» de este dispositivo.`, 'Borrar')) { removeSong(id); location.hash = '#canciones'; } };
  };
  const refresh = () => { if (!$('dialog') && getSong(id)) paint(); };
  const click = (e) => {
    const { s, events, u, moves, capo } = root.view;
    const t = e.target.closest('[data-tone],[data-capo],[data-c],[data-m],[data-e]');
    if (!t) return;
    if (t.dataset.tone) { const v = (s.tone || 0) + Number(t.dataset.tone); patchSong(id, { tone: v > 11 || v < -11 ? 0 : v }); paint(); }
    if (t.dataset.capo) { patchSong(id, { capo: Math.max(0, Math.min(11, capo + Number(t.dataset.capo))) }); paint(); }
    if (t.dataset.c) { const c = u[Number(t.dataset.c)].chord; practiceSheet(c, mainVoicing(c), capo); }
    if (t.dataset.m) sheet('Cambio de acorde', (b) => changesDrill(b, { pair: moves[Number(t.dataset.m)].pair, capo }));
    if (t.dataset.e) chordSheet(id, Number(t.dataset.e), events, capo);
  };
  root.addEventListener('click', click);
  // Al cerrar un ejercicio se repinta el plan con lo conseguido.
  const watch = new MutationObserver((list) => { if (list.some((m) => [...m.removedNodes].some((n) => n.nodeName === 'DIALOG'))) refresh(); });
  watch.observe(document.body, { childList: true });
  paint();
  return () => { watch.disconnect(); root.removeEventListener('click', click); hush(); };
}

function chordSheet(id, i, events, capo) {
  const e = events[i];
  const v = mainVoicing(e.chord);
  sheet(cn(e.chord), (body) => {
    const paint = () => {
      const s = getSong(id);
      const beats = s.durations?.[i] ?? s.per ?? s.beats;
      mount(body, html`<div class="center crema">${chordDiagram(e.chord, v)}</div>
        <div class="setting"><span><b>Dura</b>Las páginas de acordes no lo dicen: ajústalo si al tocar a tempo no coincide.</span><div class="stepper" role="group" aria-label="Pulsos"><button data-b="-1" aria-label="Menos">${icon('menos')}</button><output>${beats} ${beats === 1 ? 'pulso' : 'pulsos'}</output><button data-b="1" aria-label="Más">${icon('mas')}</button></div></div>
        <div class="row"><button class="btn quiet" id="h">${icon('sonar')}Escuchar</button><button class="btn quiet" id="all">Poner esta duración a todos</button></div>`);
      $('#h', body).onclick = () => playVoicing(v.midi.map((m) => (m === null ? null : m + capo)), { arpeggio: true });
      $('#all', body).onclick = () => { patchSong(id, { per: beats, durations: {} }); toast(`Todos duran ${beats}.`); paint(); };
      $$('[data-b]', body).forEach((b) => { b.onclick = () => { patchSong(id, { durations: { ...getSong(id).durations, [i]: Math.max(1, Math.min(32, beats + Number(b.dataset.b))) } }); paint(); }; });
    };
    paint();
    return hush;
  });
}
