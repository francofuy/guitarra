// Se comporta como una app instalada: solo en vertical, sin zoom, sin menús al mantener pulsado y sin arrastrar enlaces.
// Lo demás lo hacen el viewport de index.html y touch-action y user-select en app.css. Los campos de texto quedan como siempre.
const stop = (e) => e.preventDefault();
const field = (e) => e.target.closest?.('input,textarea');

// iPhone ignora user-scalable=no: el pellizco se corta aquí.
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, stop, { passive: false });
document.addEventListener('contextmenu', (e) => { if (!field(e)) stop(e); });
document.addEventListener('dragstart', (e) => { if (!field(e)) stop(e); });

// En ordenador: Ctrl o Cmd con la rueda o con +, - y 0.
window.addEventListener('wheel', (e) => { if (e.ctrlKey) stop(e); }, { passive: false });
window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && ['+', '-', '=', '_', '0'].includes(e.key)) stop(e); });

// El manifest ya la fija en vertical al instalarla; esto cubre las que se instalaron antes de que lo dijera. Muchos navegadores se niegan.
try { screen.orientation?.lock?.('portrait')?.catch(() => {}); } catch { /* no se puede: queda el aviso de app.css */ }

// Al tumbar el teléfono la página cambia de ancho: se guarda por dónde ibas para volver al mismo sitio. La misma condición que en app.css.
const tumbado = window.matchMedia('(min-aspect-ratio:13/9) and (max-height:540px) and (pointer:coarse)');
let girado = tumbado.matches;
let y = 0;
window.addEventListener('scroll', () => { if (!girado && !tumbado.matches) y = window.scrollY; }, { passive: true });
tumbado.addEventListener('change', () => {
  if (tumbado.matches) girado = true;
  else requestAnimationFrame(() => { window.scrollTo(0, y); girado = false; });
});
