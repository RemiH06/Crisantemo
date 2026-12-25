import { renderGoalPicker, wireGoalPicker } from "../components/goalPicker.js";
import { announce, escapeHtml } from "../lib/dom.js";
import { downloadCsv } from "../lib/download.js";
import { currentInstallState, onInstallChange, promptInstall } from "../lib/install.js";
import { eraseEverything, getProfile, getSessions, updateProfile } from "../lib/store.js";

const INSTALL_STEPS = {
  prompt: `<div class="actions"><button class="btn" id="install-btn" type="button">Instalar</button></div>`,
  ios: `<p>En Safari, toca Compartir y luego «Agregar a inicio». La app guarda sus datos aparte: el jardín que ya tengas en Safari no se pasa.</p>`,
  manual: `<p>Busca «Instalar» o «Agregar a la pantalla de inicio» en el menú de tu navegador. No todos lo ofrecen.</p>`,
};

function installHtml(state) {
  if (state === "installed") {
    return `<p>Ya la estás usando como app. El botón Salir cambia de página, pero Crisantemo sigue en la lista de apps abiertas: ciérrala también ahí.</p>
    <p>Quitarla de tu teléfono puede dejar tus datos guardados: si no quieres que queden, usa antes Borrar todo.</p>`;
  }
  return `
    <p>Se abre desde un ícono y a pantalla completa. Es el mismo sitio y también necesita internet.</p>
    <p class="alert">Antes de instalarla: el ícono y el nombre Crisantemo quedan a la vista de quien use este dispositivo, también en la lista de apps abiertas. Tu navegador puede avisarle a su fabricante o mostrarla en otros dispositivos con tu misma cuenta.</p>
    ${INSTALL_STEPS[state]}`;
}

export function mountSettings(root) {
  const profile = getProfile();
  const count = getSessions().length;
  root.innerHTML = `
    <section class="wrap settings">
      <h1>Ajustes</h1>
      <div class="field">
        <label for="name-input">¿Cómo te llamamos?</label>
        <input id="name-input" type="text" maxlength="40" autocomplete="off" value="${escapeHtml(profile.name)}" />
        <p class="note">Opcional. Se queda en este navegador.</p>
      </div>
      ${renderGoalPicker("¿Qué percepción buscas?")}
      <p class="note">Cambia la zona marcada en tus resultados, los consejos y el orden de los ejercicios. El número se calcula igual para todas las metas.</p>
      <label class="check"><input type="checkbox" id="autosave" ${profile.autosave ? "checked" : ""} /><span>Guardar cada toma en mi jardín sin preguntar</span></label>

      <h2>Si compartes este dispositivo</h2>
      <p>Presiona Esc dos veces, o el botón Salir de arriba, para cambiar de página al instante. Eso no borra el historial del navegador: para no dejar rastro, usa una ventana privada.</p>

      <h2>Tenerla como app</h2>
      <div id="install-slot"></div>

      <h2>Tus datos</h2>
      <p>${count === 0 ? "No hay sesiones guardadas." : `Hay ${count} ${count === 1 ? "sesión guardada" : "sesiones guardadas"} en este navegador, sin audio.`} Nada de esto sale de aquí.</p>
      <div class="actions">
        ${count ? `<button class="btn" id="export-btn" type="button">Descargar en CSV</button>` : ""}
        <button class="btn danger" id="erase-btn" type="button">Borrar todo</button>
      </div>
      <p class="alert" id="settings-status" role="status" hidden></p>
    </section>`;

  const slot = root.querySelector("#install-slot");
  const showInstall = () => {
    slot.innerHTML = installHtml(currentInstallState());
    slot.querySelector("#install-btn")?.addEventListener("click", promptInstall);
  };
  showInstall();

  const status = root.querySelector("#settings-status");
  const save = (changes) => {
    const ok = updateProfile(changes);
    status.hidden = ok;
    if (!ok) status.textContent = "Tu navegador no dejó guardar el cambio. Suele pasar en ventanas privadas.";
  };
  root.querySelector("#name-input").addEventListener("change", (e) => save({ name: e.target.value.trim() }));
  root.querySelector("#autosave").addEventListener("change", (e) => save({ autosave: e.target.checked }));
  wireGoalPicker(root);
  root.querySelector("#export-btn")?.addEventListener("click", () => downloadCsv(getSessions()));
  root.querySelector("#erase-btn").addEventListener("click", (event) => {
    const button = event.currentTarget;
    if (!button.dataset.armed) {
      button.dataset.armed = "true";
      button.textContent = "Confirmar, no se puede deshacer";
      return;
    }
    const ok = eraseEverything();
    mountSettings(root);
    announce(ok ? "Se borró todo." : "No se pudo borrar.");
  });
  return onInstallChange(showInstall);
}
