/**
 * Salida rápida para quien practica sin que en su casa lo sepan. Reemplaza la
 * página (el botón "atrás" no regresa a esta vista) y, al salir, el navegador
 * suelta el micrófono. No borra el historial del navegador: eso se avisa en
 * Ajustes, para no prometer más de lo que hace.
 */
const NEUTRAL_URL = "https://es.wikipedia.org/wiki/Wikipedia:Portada";
const DOUBLE_PRESS_MS = 600;

export function initQuickExit(button) {
  let lastEscape = -Infinity;

  function leave() {
    document.documentElement.style.visibility = "hidden"; // tapa antes de que cargue la otra
    document.title = "Wikipedia";
    location.replace(NEUTRAL_URL);
  }

  button.addEventListener("click", leave);
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.repeat) return;
    if (event.timeStamp - lastEscape < DOUBLE_PRESS_MS) leave();
    lastEscape = event.timeStamp;
  });
}
