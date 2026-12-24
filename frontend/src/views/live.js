/** En vivo: la flor, el mapa y la línea se mueven mientras la persona habla. */
import { LiveStreamError, startLiveStream } from "../audio/liveStream.js";
import { createFlower } from "../components/flower.js";
import { renderGoalPicker, wireGoalPicker } from "../components/goalPicker.js";
import { requestConsent } from "../components/consent.js";
import { createLiveGraph } from "../components/liveGraph.js";
import { moveMapPoint, renderVoiceMap } from "../components/voiceMap.js";
import { announce, escapeHtml } from "../lib/dom.js";

const REST_REMINDER_MS = 5 * 60 * 1000;

export function mountLive(root) {
  let stopStream = null;
  let graph = null;
  let flower = null;
  let reminder = null;
  let level = 0;
  // Cambia en cada inicio, paro o salida: una conexión que termina de abrir
  // con un número viejo ya no le interesa a nadie y se cierra sola.
  let attempt = 0;

  function release() {
    attempt += 1;
    clearTimeout(reminder);
    stopStream?.();
    graph?.stop();
    flower?.stop();
    stopStream = graph = flower = null;
    level = 0;
  }

  function showReady(error = "") {
    release();
    root.innerHTML = `
      <section class="wrap stage">
        <div class="stage-side"><canvas class="stage-flower" aria-hidden="true"></canvas></div>
        <div class="stage-main">
          <h1>En vivo</h1>
          <p>Habla, lee o canta y mira hacia dónde se mueve tu voz. Prueba cambiar solo una cosa a la vez: el tono, o el espacio de tu boca.</p>
          ${error ? `<p class="alert" role="alert">${escapeHtml(error)}</p>` : ""}
          <div class="actions"><button class="btn primary" id="start-btn" type="button">Empezar a escuchar</button></div>
          ${renderGoalPicker("¿Qué percepción buscas?")}
          <p class="note">El audio se analiza en el momento y no se guarda.</p>
        </div>
      </section>`;
    window.scrollTo(0, 0);
    flower = createFlower(root.querySelector(".stage-flower"));
    root.querySelector("#start-btn").addEventListener("click", () => requestConsent(root.querySelector(".actions"), start));
    wireGoalPicker(root);
  }

  async function start() {
    release();
    const mine = attempt;
    root.innerHTML = `
      <section class="wrap live">
        <div class="live-head">
          <canvas class="live-flower" aria-hidden="true"></canvas>
          <p class="live-score"><span id="live-value">Escuchando</span><small id="live-hint">Necesita unos segundos de voz</small></p>
          <button class="btn primary" id="stop-btn" type="button">Detener</button>
        </div>
        <p class="alert" id="rest-note" role="status" hidden>Llevas cinco minutos. Poco y seguido funciona mejor que mucho de golpe: toma agua y descansa la voz.</p>
        <div class="live-panels">
          ${renderVoiceMap({ caption: "Mapa de tono y resonancia con tu voz en este momento." })}
          <div>
            <h2>Percepción en este rato</h2>
            <canvas id="live-graph" class="live-graph" aria-hidden="true"></canvas>
            <div class="score-meter-ends live-ends"><span>Abajo, masculina</span><span>Arriba, femenina</span></div>
          </div>
        </div>
      </section>`;
    window.scrollTo(0, 0);
    flower = createFlower(root.querySelector(".live-flower"), { tone: 0.5, getLevel: () => level });
    graph = createLiveGraph(root.querySelector("#live-graph"));
    root.querySelector("#stop-btn").addEventListener("click", () => showReady());
    announce("Modo en vivo iniciado.");

    try {
      const stop = await startLiveStream({
        onLevel: (value) => { level = value; },
        onUpdate: (data) => {
          if (mine !== attempt) return;
          graph.push(data.score_smoothed);
          flower.setTone(data.score_smoothed / 100);
          moveMapPoint(root, data.features);
          root.querySelector("#live-value").textContent = Math.round(data.score_smoothed);
          root.querySelector("#live-hint").textContent = `de 100, con ${Math.round(data.features.f0_mean_hz)} Hz de tono`;
        },
        onError: (err) => {
          if (mine === attempt) showReady(err.message);
        },
      });
      if (mine !== attempt) {
        stop();
        return;
      }
      stopStream = stop;
      reminder = setTimeout(() => { root.querySelector("#rest-note").hidden = false; }, REST_REMINDER_MS);
    } catch (err) {
      if (!(err instanceof LiveStreamError)) throw err;
      if (mine === attempt) showReady(err.message);
    }
  }

  showReady();
  return release;
}
