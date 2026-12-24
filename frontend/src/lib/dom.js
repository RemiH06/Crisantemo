const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapa texto para meterlo en HTML, también dentro de atributos. */
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

export function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/** Muestra uno de los textos de un contenedor .swap (ver theme.css). */
export function showOnly(container, index) {
  [...container.children].forEach((el, i) => el.classList.toggle("on", i === index));
}

/** Anuncia un cambio de estado a lectores de pantalla (región de index). */
export function announce(message) {
  const region = document.getElementById("app-live-region");
  if (region && message) region.textContent = message;
}
