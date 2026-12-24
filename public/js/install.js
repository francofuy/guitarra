// Botón de instalar: Chrome y Edge avisan con un evento; en iPhone se hace desde Compartir.
let offer = null;
const tell = () => window.dispatchEvent(new Event('cejilla-install'));
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; tell(); });
window.addEventListener('appinstalled', () => { offer = null; tell(); });

export const canInstall = () => Boolean(offer);
export async function install() {
  if (!offer) return;
  offer.prompt();
  await offer.userChoice;
  offer = null;
  tell();
}
/** iPhone o iPad en el navegador, sin instalar todavía. */
export const iosHint = () => /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
