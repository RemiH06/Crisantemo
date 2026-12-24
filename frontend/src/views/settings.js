import { renderGoalPicker, wireGoalPicker } from "../components/goalPicker.js";
import { announce, escapeHtml } from "../lib/dom.js";
import { downloadCsv } from "../lib/download.js";
import { eraseEverything, getProfile, getSessions, updateProfile } from "../lib/store.js";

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

      <h2>Tus datos</h2>
      <p>${count === 0 ? "No hay sesiones guardadas." : `Hay ${count} ${count === 1 ? "sesión guardada" : "sesiones guardadas"} en este navegador, sin audio.`} Nada de esto sale de aquí.</p>
      <div class="actions">
        ${count ? `<button class="btn" id="export-btn" type="button">Descargar en CSV</button>` : ""}
        <button class="btn danger" id="erase-btn" type="button">Borrar todo</button>
      </div>
      <p class="alert" id="settings-status" role="status" hidden></p>
    </section>`;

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
}
