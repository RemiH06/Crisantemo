/** Aviso de privacidad (LFPDPPP, art. 15). Al cambiar lo que dice, subir
 *  PRIVACY_VERSION en components/consent.js para volver a pedir permiso. */
import { PRIVACY_VERSION } from "../components/consent.js";
import { escapeHtml } from "../lib/dom.js";

// Se definen al construir la versión pública (ver docs/PUBLICAR.md).
const RESPONSIBLE = import.meta.env.VITE_PRIVACY_RESPONSIBLE || "";
const CONTACT = import.meta.env.VITE_PRIVACY_CONTACT || "";

export function mountPrivacy(root) {
  const contact = CONTACT ? `Escribe a ${escapeHtml(CONTACT)}.` : "El medio de contacto se publica aquí antes de abrir Crisantemo al público.";
  const updated = new Date(`${PRIVACY_VERSION}T12:00`).toLocaleDateString("es-MX", { dateStyle: "long" });
  root.innerHTML = `
    <section class="wrap">
      <div class="privacy">
        <h1>Aviso de privacidad</h1>
        <p class="lead">En corto: tu voz se analiza en memoria y se olvida. No hay cuentas, publicidad ni rastreadores.</p>

        <h2>Quién responde por tus datos</h2>
        <p>${RESPONSIBLE ? escapeHtml(RESPONSIBLE) : "Esta es una versión de prueba privada. El nombre y domicilio de quien responde por tus datos se publican aquí antes de abrir Crisantemo al público."}</p>

        <h2>Qué datos usamos</h2>
        <ul class="plain">
          <li><strong>Tu voz.</strong> La grabación o el archivo que subes, o el audio en vivo mientras lo tienes encendido. La tratamos como dato sensible, porque puede revelar que estás practicando tu voz.</li>
          <li><strong>Tu dirección IP.</strong> Nuestro servidor la recuerda alrededor de un minuto, en memoria, para que nadie lo sature. No la escribe en ningún registro.</li>
        </ul>

        <h2>Para qué</h2>
        <p>Solo para medir tono y resonancia y darte el resultado que pediste. Analizar tu voz requiere tu consentimiento, por eso te lo pedimos antes de la primera toma. No la usamos para entrenar modelos, ni para identificarte, ni se la damos a nadie más.</p>

        <h2>Por dónde pasa</h2>
        <p>Tu conexión va cifrada y pasa por la red de Cloudflare, el proveedor que conecta esta página con nuestro servidor. Para hacer su trabajo, Cloudflare la descifra y la vuelve a cifrar, así que tu voz atraviesa sus equipos camino al nuestro. También ve tu dirección IP y puede registrar datos técnicos de la conexión según <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">sus políticas</a>. El análisis ocurre en nuestro servidor, no ahí.</p>

        <h2>Cuánto tiempo</h2>
        <p>El audio se borra al terminar el análisis, unos segundos después de recibirlo. El resultado se te manda y tampoco se guarda en el servidor.</p>

        <h2>Lo que se queda en tu navegador</h2>
        <p>Tu nombre, tu meta, tu permiso y las sesiones que guardas en tu jardín viven solo en este navegador, sin audio. No nos llegan. No usamos cookies.</p>

        <h2>Cómo retirar tu permiso o ejercer tus derechos</h2>
        <p>Con Borrar todo, en <a href="#/ajustes">Ajustes</a>, retiras tu permiso y eliminas lo guardado en este navegador. También puedes descargarlo ahí mismo.</p>
        <p>Tienes derecho a acceder a tus datos, corregirlos, cancelarlos y oponerte a su uso. Como no conservamos tu voz ni tus resultados, normalmente no habrá nada tuyo que consultar o borrar en el servidor, pero puedes preguntar. ${contact}</p>

        <h2>Si este aviso cambia</h2>
        <p>Lo verás aquí y te volveremos a pedir permiso antes de analizar otra toma.</p>
        <p class="note">Última actualización: ${updated}.</p>
      </div>
    </section>`;
}
