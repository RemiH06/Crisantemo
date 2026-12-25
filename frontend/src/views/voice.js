/**
 * Mi voz: grabar o subir una toma, analizarla y ver el resultado. Estados:
 * listo, grabando, analizando, resultado, error.
 */
import { analyzeAudio, AnalyzeError } from "../api/client.js";
import { createLevelMeter } from "../audio/level.js";
import { createRecorder, MicrophoneError } from "../audio/recorder.js";
import { renderFeatureBars } from "../components/featureBars.js";
import { createFlower } from "../components/flower.js";
import { requestConsent } from "../components/consent.js";
import { renderGoalPicker, wireGoalPicker } from "../components/goalPicker.js";
import { animateScoreMeter, renderScoreMeter } from "../components/scoreMeter.js";
import { renderVoiceMap } from "../components/voiceMap.js";
import { findExercise } from "../content/exercises.js";
import { PHRASES } from "../content/phrases.js";
import { announce, escapeHtml, showOnly } from "../lib/dom.js";
import { getProfile, saveSession } from "../lib/store.js";
import { compareTakes, goalMessage, unfamiliarMessage } from "../lib/voice.js";

// El servidor rechaza audios de más de 2 minutos (backend/app/audio/decode.py).
const MAX_RECORDING_SECONDS = 110;

// Una frase más corta, leída una vez, puede no juntar los 2 s de voz que pide
// el servidor (min_voiced_seconds en backend/app/config.py).
const SHORT_PHRASE = 70;

// La toma anterior vive en memoria de la pestaña para poder escucharla junto
// a la nueva. Al cerrar o recargar, desaparece.
let lastTake = null;
let staleUrl = null;

const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function mountVoice(root, params) {
  const exercise = findExercise(params.get("ejercicio"));
  let phraseIndex = Math.floor(Math.random() * PHRASES.length);
  let recorder = null;
  let level = null;
  let timer = null;
  let flower = null;
  let disposed = false;
  let requesting = false;

  function release() {
    clearInterval(timer);
    level?.stop();
    recorder?.cancel();
    flower?.stop();
    level = recorder = flower = null;
  }

  function show(html, { tone = 1, getLevel } = {}) {
    root.innerHTML = html;
    window.scrollTo(0, 0); // cada estado empieza arriba, sin heredar el scroll del anterior
    const canvas = root.querySelector(".stage-flower");
    if (canvas) flower = createFlower(canvas, { tone, getLevel });
  }

  const on = (selector, handler) => root.querySelector(selector)?.addEventListener("click", handler);

  function wireUpload() {
    const input = root.querySelector("#upload-input");
    on("#upload-btn", () => requestConsent(root.querySelector(".actions"), () => input.click()));
    input?.addEventListener("change", () => {
      const file = input.files?.[0];
      if (file) analyze(file, file.name);
    });
  }

  const phrase = () => exercise?.phrase ?? PHRASES[phraseIndex];

  function showReady() {
    release();
    show(`
      <section class="wrap stage">
        <div class="stage-side"><canvas class="stage-flower" aria-hidden="true"></canvas></div>
        <div class="stage-main">
          <h1>${exercise ? exercise.title : "Mi voz"}</h1>
          <p>Lee esto ${exercise && exercise.phrase.length < SHORT_PHRASE ? "dos veces seguidas" : "completo"}, en voz alta y con calma, en un lugar silencioso.</p>
          <blockquote class="phrase swap">${(exercise ? [exercise.phrase] : PHRASES).map((text) => `<span>${text}</span>`).join("")}</blockquote>
          <div class="actions">
            <button class="btn primary" id="record-btn" type="button">Grabar</button>
            ${exercise ? `<a class="btn" href="#/ejercicios?id=${exercise.id}">Ver los pasos</a>` : `<button class="btn" id="phrase-btn" type="button">Otra frase</button>`}
            <button class="btn" id="upload-btn" type="button">Subir un audio</button>
            <input type="file" id="upload-input" accept="audio/*" hidden />
          </div>
          ${renderGoalPicker("¿Qué percepción buscas?")}
        </div>
      </section>`);
    showOnly(root.querySelector(".phrase"), exercise ? 0 : phraseIndex);
    on("#record-btn", () => requestConsent(root.querySelector(".actions"), startRecording));
    on("#phrase-btn", () => {
      phraseIndex = (phraseIndex + 1) % PHRASES.length;
      showOnly(root.querySelector(".phrase"), phraseIndex);
      announce(phrase());
    });
    wireUpload();
    wireGoalPicker(root);
  }

  async function startRecording() {
    if (requesting) return; // doble clic mientras el navegador pide permiso
    requesting = true;
    const button = root.querySelector("#record-btn");
    button.textContent = "Espera"; // corto a propósito: uno largo empuja los demás botones
    announce("Esperando el micrófono.");
    let created;
    try {
      created = await createRecorder();
    } catch (err) {
      if (!(err instanceof MicrophoneError)) throw err;
      if (!disposed) showError(err.message);
      return;
    } finally {
      requesting = false;
    }
    if (disposed) {
      created.cancel(); // cambió de vista antes de dar permiso
      return;
    }
    release();
    recorder = created;
    level = createLevelMeter(recorder.stream);
    recorder.start();
    show(
      `<section class="wrap stage">
        <div class="stage-side"><canvas class="stage-flower" aria-hidden="true"></canvas></div>
        <div class="stage-main">
          <p class="recording-status"><span class="recording-dot" aria-hidden="true"></span>Grabando <span class="time" id="elapsed">0:00</span></p>
          <blockquote class="phrase">${phrase()}</blockquote>
          <div class="actions">
            <button class="btn primary" id="stop-btn" type="button">Terminar y analizar</button>
            <button class="btn" id="cancel-btn" type="button">Cancelar</button>
          </div>
        </div>
      </section>`,
      { getLevel: level.getLevel },
    );
    announce("Grabando.");
    on("#stop-btn", stopRecording);
    on("#cancel-btn", showReady);
    root.querySelector("#stop-btn").focus({ preventScroll: true });

    let seconds = 0;
    timer = setInterval(() => {
      seconds += 1;
      root.querySelector("#elapsed").textContent = formatTime(seconds);
      if (seconds >= MAX_RECORDING_SECONDS) stopRecording();
    }, 1000);
  }

  async function stopRecording() {
    if (!recorder) return;
    const finished = recorder;
    recorder = null; // desde aquí release() ya no debe cancelarla
    clearInterval(timer);
    const blob = await finished.stop();
    if (!disposed) analyze(blob, "grabacion.webm");
  }

  async function analyze(blob, filename) {
    release();
    show(`
      <section class="wrap stage" aria-busy="true">
        <div class="stage-side"><canvas class="stage-flower" aria-hidden="true"></canvas></div>
        <div class="stage-main">
          <h1>Escuchando tu toma</h1>
          <p>Separando tono y resonancia. Tarda unos segundos.</p>
          <div class="skeleton skeleton-meter" aria-hidden="true"></div>
          <div class="skeleton skeleton-line" aria-hidden="true"></div>
        </div>
      </section>`);
    announce("Analizando tu grabación.");
    const { goal } = getProfile();
    try {
      const result = await analyzeAudio(blob, filename, goal);
      if (!disposed) showResult(result, blob, goal);
    } catch (err) {
      if (disposed) return;
      showError(err instanceof AnalyzeError ? err.message : "Algo falló de nuestro lado, intenta de nuevo en un momento.");
    }
  }

  function showResult(result, blob, goal) {
    release();
    const { score, features, feedback } = result;
    const caution = unfamiliarMessage(result.unfamiliar);
    // Un rango angosto aparentaría una seguridad que aquí no hay.
    const range = caution ? undefined : [result.score_low, result.score_high];
    const previous = lastTake;
    lastTake = { score, features, url: URL.createObjectURL(blob) };
    const { autosave } = getProfile();
    const saved = autosave && saveSession({ score, features, exercise: exercise?.id });
    const points = [{ features, label: "Esta toma", current: true }];
    if (previous) points.unshift({ features: previous.features, label: "Anterior" });
    const message = goalMessage(score, goal, range);

    show(
      `<section class="wrap stage">
        <div class="stage-side"><canvas class="stage-flower" aria-hidden="true"></canvas></div>
        <div class="stage-main">
          <h1>Así se percibe esta toma</h1>
          ${renderScoreMeter(score, goal, range)}
          ${caution ? `<p class="alert">${caution}</p>` : ""}
          <p>${message || escapeHtml(feedback.summary)}</p>
          <div class="actions">
            <button class="btn primary" id="again-btn" type="button">Grabar otra</button>
            <span class="save-slot"></span>
          </div>
        </div>
      </section>

      <section class="wrap split">
        <div>
          <h2>Qué la está moviendo</h2>
          <ul class="suggestions">
            ${feedback.suggestions.map((s) => `<li class="suggestion suggestion-${s.kind}">${escapeHtml(s.text)}</li>`).join("")}
          </ul>
          ${exercise ? `<p><strong>En este ejercicio, fíjate en:</strong> ${exercise.watch}</p>` : `<p><a href="#/ejercicios">Buscar un ejercicio para esto</a></p>`}
        </div>
        <div>${renderVoiceMap({ points, caption: `Mapa de tono y resonancia de esta toma${previous ? " y la anterior" : ""}.` })}</div>
      </section>

      <section class="wrap">
        <h2>${previous ? "Escucha el cambio" : "Escúchate"}</h2>
        <div class="takes">
          ${previous ? `<figure><figcaption>Toma anterior</figcaption><audio controls src="${previous.url}"></audio></figure>` : ""}
          <figure><figcaption>Esta toma</figcaption><audio controls src="${lastTake.url}"></audio></figure>
        </div>
        ${
          previous
            ? `<dl class="deltas">${compareTakes(previous, lastTake)
                .map((d) => `<div><dt>${d.label}</dt><dd>${d.value}<span>${d.note}</span></dd></div>`)
                .join("")}</dl>`
            : `<p class="note">Graba otra y aquí podrás compararlas. El audio se queda en esta pestaña y desaparece al cerrarla.</p>`
        }
        <details>
          <summary>Ver las 12 medidas completas</summary>
          ${renderFeatureBars(features)}
        </details>
      </section>`,
      { tone: score / 100 },
    );
    animateScoreMeter(root);
    announce(`Resultado listo: ${Math.round(score)} de 100${range ? `, con otra frase entre ${Math.round(range[0])} y ${Math.round(range[1])}` : ""}. ${caution} ${message}`);
    on("#again-btn", showReady);
    wireSave(root.querySelector(".save-slot"), { score, features }, Boolean(saved));
    // La grabación de hace dos tomas ya no se puede escuchar desde ningún lado.
    if (staleUrl) URL.revokeObjectURL(staleUrl);
    staleUrl = previous?.url ?? null;
  }

  function wireSave(slot, take, alreadySaved) {
    const confirmSaved = () => {
      slot.innerHTML = `<a class="btn" href="#/jardin">Guardada, ver mi jardín</a>`;
    };
    if (alreadySaved) {
      confirmSaved();
      return;
    }
    slot.innerHTML = `<button class="btn" type="button">Guardar en mi jardín</button>`;
    slot.firstElementChild.addEventListener("click", () => {
      if (saveSession({ ...take, exercise: exercise?.id })) {
        confirmSaved();
        slot.firstElementChild.focus();
        announce("Guardada en tu jardín.");
      } else {
        slot.textContent = "Tu navegador no dejó guardar. Suele pasar en ventanas privadas.";
        announce(slot.textContent);
      }
    });
  }

  function showError(message) {
    release();
    show(`
      <section class="wrap stage">
        <div class="stage-side"><canvas class="stage-flower" aria-hidden="true"></canvas></div>
        <div class="stage-main">
          <h1>No pudimos escuchar esa toma</h1>
          <p>${escapeHtml(message)}</p>
          <div class="actions">
            <button class="btn primary" id="retry-btn" type="button">Intentar de nuevo</button>
            <button class="btn" id="upload-btn" type="button">Subir un audio</button>
            <input type="file" id="upload-input" accept="audio/*" hidden />
          </div>
        </div>
      </section>`, { tone: 0.5 });
    announce(message);
    on("#retry-btn", showReady);
    wireUpload();
  }

  showReady();
  return () => {
    disposed = true;
    release();
  };
}
