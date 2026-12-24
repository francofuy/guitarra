// Se comporta como una app instalada: sin zoom, sin menús al mantener pulsado y sin arrastrar enlaces.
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
