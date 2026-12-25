/**
 * Instalar Crisantemo como app. Es opcional y vive solo en Ajustes: un ícono
 * en la pantalla de inicio puede exponer a quien practica a escondidas, así
 * que se frena el aviso automático del navegador y nunca se insiste.
 */
let deferred = null;
let notify = null;

export function initInstall() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event;
    notify?.();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify?.();
  });
}

/** "installed", "prompt" (hay botón), "ios" o "manual" (se hace desde el menú). */
export function installState({ standalone, canPrompt, isIos }) {
  if (standalone) return "installed";
  if (canPrompt) return "prompt";
  return isIos ? "ios" : "manual";
}

export function currentInstallState() {
  return installState({
    standalone: window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true,
    canPrompt: deferred !== null,
    isIos: "standalone" in navigator, // solo existe en Safari de iPhone y iPad
  });
}

/** Avisa cuando el navegador ofrece o termina la instalación. Regresa la limpieza. */
export function onInstallChange(callback) {
  notify = callback;
  return () => { notify = null; };
}

/** Abre el diálogo del navegador. Solo se puede usar una vez por ofrecimiento. */
export async function promptInstall() {
  const event = deferred;
  deferred = null;
  await event?.prompt();
  await event?.userChoice;
  notify?.();
}
