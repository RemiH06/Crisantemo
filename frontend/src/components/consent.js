/**
 * Consentimiento antes del primer audio. La voz de alguien que practica es un
 * dato sensible, así que se pide de forma expresa y antes de tocar el
 * micrófono. Se pregunta una vez por versión del aviso.
 */
import { announce } from "../lib/dom.js";
import { getConsent, saveConsent } from "../lib/store.js";

// Cambiar esta fecha al modificar views/privacy.js vuelve a preguntar.
export const PRIVACY_VERSION = "2026-12-24";

// Si el navegador no deja guardar, la respuesta vale mientras dure la pestaña.
let accepted = null;

/** Llama a next() si ya hay consentimiento; si no, lo pide debajo de anchor. */
export function requestConsent(anchor, next) {
  if (accepted === PRIVACY_VERSION || getConsent() === PRIVACY_VERSION) {
    next();
    return;
  }
  if (anchor.parentElement.querySelector(".consent")) return;
  anchor.insertAdjacentHTML(
    "afterend",
    `<div class="alert consent" role="group" aria-labelledby="consent-text">
      <p id="consent-text">Para darte un resultado, tu voz viaja cifrada a nuestro servidor a través de Cloudflare, se analiza en memoria y se olvida. No guardamos el audio. Tu voz es un dato sensible y tú decides. Los detalles están en el <a href="#/privacidad">aviso de privacidad</a>.</p>
      <div class="actions">
        <button class="btn primary" type="button">Acepto que analicen mi voz</button>
        <button class="btn" type="button">Ahora no</button>
      </div>
    </div>`,
  );
  const panel = anchor.nextElementSibling;
  const [yes, no] = panel.querySelectorAll("button");
  yes.addEventListener("click", () => {
    if (!saveConsent(PRIVACY_VERSION)) accepted = PRIVACY_VERSION;
    panel.remove();
    next();
  });
  no.addEventListener("click", () => {
    panel.remove();
    anchor.querySelector("button")?.focus();
  });
  announce("Antes de empezar, necesitamos tu permiso para analizar tu voz.");
  yes.focus({ preventScroll: true });
  panel.scrollIntoView({ block: "nearest" });
}
