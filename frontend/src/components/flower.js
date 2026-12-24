/**
 * El crisantemo de Crisantemo: una flor que escucha.
 *
 * El nivel de voz entra por el centro y viaja hacia afuera (cada pétalo lee el
 * nivel con un poco más de retraso), así que hablar se ve como una onda que
 * afloja los pétalos. El dibujo está en flowerRenderer.js.
 *
 * `tone` (0 a 1) pone el color sobre la misma escala que el medidor: celeste,
 * blanco, rosa. El color cambia con el score; el tamaño NUNCA, para que
 * ninguna voz se lleve una flor más chica que otra.
 */
import { prefersReducedMotion } from "../lib/dom.js";
import { LEVELS, renderFlower } from "./flowerRenderer.js";

// Cada parada: sombra entre pétalos, cuerpo y luz.
const SCALE = [
  [[14, 74, 138], [82, 190, 240], [196, 238, 254]],
  [[132, 102, 152], [226, 208, 230], [251, 241, 248]],
  [[158, 30, 90], [241, 146, 168], [254, 220, 228]],
];
// Blanco con sombra celeste: el de la portada, donde el fondo es ese celeste.
const FLAG_WHITE = [[74, 138, 186], [222, 236, 246], [254, 252, 253]];
const LEVEL_HISTORY = 40;
const RESTING_TILT = [-0.2, -0.42];
const LARGE = { petals: 340, width: 0.05 };
const SMALL = { petals: 90, width: 0.1 }; // menos y más anchos, para leerse en chico
const STILL = new Array(LEVELS).fill(0);

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function paletteAt(tone) {
  const position = clamp01(tone) * (SCALE.length - 1);
  const i = Math.min(Math.floor(position), SCALE.length - 2);
  return SCALE[i].map((color, c) => color.map((v, k) => v + (SCALE[i + 1][c][k] - v) * (position - i)));
}

/** Flor quieta, para el jardín. seed cambia la inclinación de cada una. */
export function drawStaticFlower(canvas, { tone, seed = 0 }) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round((canvas.clientWidth || 72) * ratio);
  const palette = paletteAt(tone);
  renderFlower(canvas, {
    ...(canvas.clientWidth > 150 ? LARGE : SMALL),
    inner: palette, outer: palette, open: 1, time: seed, levels: STILL,
    tilt: [Math.sin(seed * 7) * 0.4, -0.3 + Math.cos(seed * 5) * 0.2],
  });
}

/**
 * Flor viva. getLevel() regresa el nivel de voz de 0 a 1 en cada cuadro.
 * Con prefers-reduced-motion dibuja la flor abierta y solo se repinta cuando
 * cambia el color. Se pausa sola fuera de pantalla.
 * hero es la de la portada: se abre al entrar, respira, sigue al cursor y
 * lleva blancos los pétalos de afuera (sobre el celeste, la bandera completa).
 * Las demás aparecen ya abiertas y solo se mueven con la voz, para no
 * distraer mientras alguien practica.
 */
export function createFlower(canvas, { tone = 1, getLevel = () => 0, hero = false } = {}) {
  const history = new Array(LEVEL_HISTORY).fill(0);
  const pointer = [0, 0];
  const lean = [0, 0];
  let targetTone = tone;
  let shownTone = tone;
  let start = null;
  let rafId = null;
  let visible = true;
  let stale = true; // falta repintar aunque nada se mueva

  function paint({ open = 1, time = 0, levels = STILL } = {}) {
    const inner = paletteAt(shownTone);
    renderFlower(canvas, {
      ...LARGE, inner, outer: hero ? FLAG_WHITE : inner, open, time, levels,
      tilt: [RESTING_TILT[0] + lean[0] * 0.35, RESTING_TILT[1] + lean[1] * 0.35],
    });
  }

  function frame(now) {
    start ??= now;
    const time = (now - start) / 1000;
    history.pop();
    history.unshift(history[0] + (clamp01(getLevel()) - history[0]) * 0.3);
    shownTone += (targetTone - shownTone) * 0.05;
    lean[0] += (pointer[0] - lean[0]) * 0.06;
    lean[1] += (pointer[1] - lean[1]) * 0.06;
    const moving = Math.max(...history) > 0.002 || Math.abs(targetTone - shownTone) > 0.002;
    if (hero || moving || stale) paint({
      open: hero ? clamp01(time / 2.2) : 1,
      time: hero ? time : 0,
      levels: STILL.map((_, i) => history[Math.round((i / (LEVELS - 1)) * (LEVEL_HISTORY - 1))]),
    });
    stale = moving; // un cuadro más al detenerse, ya en reposo
    rafId = requestAnimationFrame(frame);
  }

  function update() {
    cancelAnimationFrame(rafId);
    rafId = null;
    if (prefersReducedMotion()) {
      shownTone = targetTone;
      paint();
    } else if (visible) {
      rafId = requestAnimationFrame(frame);
    }
  }

  function onPointer(event) {
    if (event.pointerType !== "mouse") return; // con el dedo se movería al desplazar la página
    const box = canvas.getBoundingClientRect();
    pointer[0] = Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / box.width));
    pointer[1] = Math.max(-1, Math.min(1, (event.clientY - box.top - box.height / 2) / box.height));
  }

  const resizer = new ResizeObserver(() => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    // Tope de 1300 px: más no se nota en pétalos y sí cuesta en gama baja.
    canvas.width = Math.min(1300, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.round(canvas.width * (canvas.clientHeight / Math.max(1, canvas.clientWidth)));
    stale = true;
    if (prefersReducedMotion()) paint();
  });
  resizer.observe(canvas);
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  watcher.observe(canvas);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  motion.addEventListener("change", update);
  if (hero) window.addEventListener("pointermove", onPointer, { passive: true });

  return {
    setTone(next) {
      targetTone = clamp01(next);
      if (prefersReducedMotion()) update();
    },
    stop() {
      cancelAnimationFrame(rafId);
      resizer.disconnect();
      watcher.disconnect();
      motion.removeEventListener("change", update);
      window.removeEventListener("pointermove", onPointer);
    },
  };
}
