/**
 * Medidor de percepción 0-100. No depende solo del color: el número siempre
 * está escrito, los extremos llevan nombre y el marcador tiene forma propia.
 * El degradado celeste, blanco, rosa es la escala misma, un color por zona.
 */
import { prefersReducedMotion } from "../lib/dom.js";
import { GOALS } from "../lib/voice.js";

/** range: [bajo, alto], dónde caería el score al cambiar de frase. */
export function renderScoreMeter(score, goal = "explorar", range = null) {
  const clamped = Math.max(0, Math.min(100, score));
  const zone = GOALS[goal]?.zone;
  const goalMark = zone
    ? `<div class="score-meter-goal" style="left:${zone[0]}%;width:${zone[1] - zone[0]}%"><span>Tu meta</span></div>`
    : "";
  const [low, high] = (range ?? []).map(Math.round);
  const rangeMark = range ? `<div class="score-meter-range" style="left:${low}%;width:${high - low}%"></div>` : "";
  const rangeNote = range
    ? `<p class="score-meter-note">El número cambia con las palabras. Con otra frase, lo más probable es que cayera entre ${low} y ${high}.</p>`
    : "";
  return `
    <div class="score-meter" data-target-score="${clamped}">
      <div class="score-meter-value" aria-hidden="true">
        <span class="score-meter-number">${clamped.toFixed(0)}</span><span class="score-meter-max">de 100</span>
      </div>
      <span class="sr-only">Percepción: ${clamped.toFixed(0)} de 100, donde 0 es masculina y 100 es femenina.</span>
      <div class="score-meter-track" aria-hidden="true">
        ${goalMark}
        ${rangeMark}
        <div class="score-meter-marker" style="left:${clamped}%"></div>
      </div>
      <div class="score-meter-ends" aria-hidden="true"><span>Masculina</span><span>Andrógina</span><span>Femenina</span></div>
      ${rangeNote}
    </div>
  `;
}

/** Lleva número y marcador del centro (50) a su valor. Sin esto, o con
 *  prefers-reduced-motion, el medidor ya muestra el valor final. */
export function animateScoreMeter(root) {
  const meter = root.querySelector(".score-meter");
  if (!meter || prefersReducedMotion()) return;
  const target = parseFloat(meter.dataset.targetScore);
  const marker = meter.querySelector(".score-meter-marker");
  const number = meter.querySelector(".score-meter-number");
  const start = performance.now();
  (function tick(now) {
    const progress = Math.max(0, Math.min(1, (now - start) / 900));
    const value = 50 + (target - 50) * (1 - Math.pow(1 - progress, 4));
    marker.style.left = `${value}%`;
    number.textContent = value.toFixed(0);
    if (progress < 1 && meter.isConnected) requestAnimationFrame(tick);
  })(start);
}
