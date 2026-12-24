/** Mi jardín: el historial local. Cada sesión guardada es una flor. */
import { drawStaticFlower } from "../components/flower.js";
import { renderTrend } from "../components/trend.js";
import { findExercise } from "../content/exercises.js";
import { announce } from "../lib/dom.js";
import { downloadCsv } from "../lib/download.js";
import { deleteSession, getProfile, getSessions } from "../lib/store.js";
import { GOALS, resonanceHz } from "../lib/voice.js";

const METRICS = {
  percepcion: { label: "Percepción", unit: "puntos", domain: [0, 100], value: (s) => s.score },
  tono: { label: "Tono", unit: "Hz", domain: [100, 250], value: (s) => s.features.f0_mean_hz },
  resonancia: { label: "Resonancia", unit: "Hz", domain: [920, 1160], value: (s) => resonanceHz(s.features) },
};

const fullDate = (at) =>
  new Date(at).toLocaleString("es-MX", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });

export function mountGarden(root) {
  let metric = "percepcion";
  let selectedId = null;

  function render() {
    const sessions = getSessions();
    if (sessions.length === 0) {
      root.innerHTML = `
        <section class="wrap empty">
          <canvas class="empty-flower" aria-hidden="true"></canvas>
          <h1>Aquí va a crecer tu jardín</h1>
          <p>Cada toma que guardes se vuelve una flor. Se quedan solo en este navegador y sin audio: nada más la fecha y las medidas.</p>
          <a class="btn primary" href="#/voz">Grabar la primera</a>
        </section>`;
      drawStaticFlower(root.querySelector(".empty-flower"), { tone: 0.5 });
      return;
    }

    root.innerHTML = `
      <section class="wrap">
        <h1>Mi jardín</h1>
        <p class="lead">${sessions.length} ${sessions.length === 1 ? "sesión" : "sesiones"}. El color de cada flor es cómo se percibió esa toma; todas miden lo mismo.</p>
        <ul class="garden">
          ${sessions
            .map(
              (s) => `<li><button type="button" data-id="${s.id}" aria-label="${fullDate(s.at)}, percepción ${Math.round(s.score)} de 100"><canvas aria-hidden="true"></canvas></button></li>`,
            )
            .join("")}
        </ul>
        <div class="session-detail" aria-live="polite"></div>
      </section>
      <section class="wrap">
        <h2>Cómo va cambiando</h2>
        <div class="chips" role="group" aria-label="Medida">
          ${Object.entries(METRICS).map(([id, m]) => `<button class="chip-btn" type="button" data-metric="${id}">${m.label}</button>`).join("")}
        </div>
        <div class="trend-slot"></div>
        <p class="note">Una voz cambia con el sueño, el ánimo y la hora del día. Mira la línea completa, no una sola toma.</p>
        <div class="actions"><button class="btn" id="export-btn" type="button">Descargar en CSV</button><a class="btn" href="#/ajustes">Borrar mis datos</a></div>
      </section>`;

    root.querySelectorAll("[data-id]").forEach((button, i) => {
      drawStaticFlower(button.firstElementChild, { tone: sessions[i].score / 100, seed: (sessions[i].at % 997) / 100 });
      button.addEventListener("click", () => {
        selectedId = sessions[i].id;
        showDetail(sessions[i]);
      });
    });
    root.querySelectorAll("[data-metric]").forEach((button) =>
      button.addEventListener("click", () => {
        metric = button.dataset.metric;
        showTrend(sessions);
      }),
    );
    root.querySelector("#export-btn").addEventListener("click", () => downloadCsv(sessions));
    showDetail(sessions.find((s) => s.id === selectedId) ?? sessions.at(-1));
    showTrend(sessions);
  }

  function showTrend(sessions) {
    const m = METRICS[metric];
    root.querySelectorAll("[data-metric]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.metric === metric)));
    root.querySelector(".trend-slot").innerHTML = renderTrend({
      values: sessions.map(m.value),
      dates: sessions.map((s) => s.at),
      domain: m.domain,
      zone: metric === "percepcion" ? GOALS[getProfile().goal].zone : null,
      unit: m.unit,
      label: m.label,
    });
  }

  function showDetail(session) {
    root.querySelectorAll("[data-id]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === session.id)));
    const exercise = findExercise(session.exercise);
    const slot = root.querySelector(".session-detail");
    slot.innerHTML = `
      <p class="session-when"><strong>${fullDate(session.at)}</strong>${exercise ? exercise.title : ""}</p>
      <dl class="deltas">${Object.values(METRICS)
        .map((m) => `<div><dt>${m.label}</dt><dd>${Math.round(m.value(session))}<span>${m.unit}</span></dd></div>`)
        .join("")}</dl>
      <button class="btn" type="button">Quitar esta flor</button>`;
    slot.querySelector("button").addEventListener("click", (event) => {
      // Segundo clic confirma: sin esto, un toque borra algo irrecuperable.
      const button = event.currentTarget;
      if (!button.dataset.armed) {
        button.dataset.armed = "true";
        button.textContent = "Confirmar, no se puede deshacer";
        return;
      }
      deleteSession(session.id);
      selectedId = null;
      render();
      root.focus({ preventScroll: true });
      announce("Flor quitada.");
    });
  }

  render();
}
