/**
 * El crisantemo de Crisantemo: una flor dibujada en canvas 2D que escucha.
 *
 * Los pétalos van en anillos, de afuera hacia adentro. El nivel de voz entra
 * por el centro y viaja hacia afuera (cada anillo lee el nivel con un poco
 * más de retraso), así que hablar se ve como una onda que abre la flor.
 *
 * `tone` (0 a 1) pone el color sobre la misma escala que el medidor: celeste,
 * blanco, rosa. El color cambia con el score; el tamaño NUNCA, para que
 * ninguna voz se lleve una flor más chica que otra.
 */
import { prefersReducedMotion } from "../lib/dom.js";

const SCALE = [
  { base: [18, 84, 140], mid: [91, 206, 250], tip: [206, 241, 254] },
  { base: [150, 116, 150], mid: [246, 232, 240], tip: [254, 251, 253] },
  { base: [150, 30, 88], mid: [245, 169, 184], tip: [254, 228, 235] },
];
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const LEVEL_HISTORY = 40;

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c) => `rgb(${c.join(",")})`;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function paletteAt(tone) {
  const position = clamp01(tone) * (SCALE.length - 1);
  const i = Math.min(Math.floor(position), SCALE.length - 2);
  const t = position - i;
  const [a, b] = [SCALE[i], SCALE[i + 1]];
  return { base: mix(a.base, b.base, t), mid: mix(a.mid, b.mid, t), tip: mix(a.tip, b.tip, t) };
}

/** Pétalo unitario: nace en el origen y apunta a +x, con la punta en x = 1. */
function petalPath(width, curl) {
  const p = new Path2D();
  p.moveTo(0, 0);
  p.bezierCurveTo(0.3, -width * 0.55, 0.72, -width * 1.15 + curl, 0.95, -width * 0.42 + curl);
  p.quadraticCurveTo(1.03, curl, 0.95, width * 0.42 + curl);
  p.bezierCurveTo(0.72, width * 0.95 + curl, 0.3, width * 0.5, 0, 0);
  return p;
}

function veinPath(curl) {
  const p = new Path2D();
  p.moveTo(0.16, 0);
  p.quadraticCurveTo(0.6, curl * 0.3, 0.88, curl);
  return p;
}

// density menor a 1: menos pétalos y más anchos, para que una flor chica se lea.
function buildRings(count, seed, density = 1) {
  return Array.from({ length: count }, (_, i) => {
    const depth = i / (count - 1); // 0 afuera, 1 centro
    const curl = (i % 2 ? 1 : -1) * (0.03 + 0.05 * depth);
    return {
      depth,
      petals: Math.round((30 - 17 * depth) * density),
      length: 1 - 0.8 * Math.pow(depth, 0.86),
      offset: i * GOLDEN_ANGLE + seed,
      path: petalPath((0.105 + 0.13 * depth) / density, curl),
      line: 0.006 / density ** 2,
      vein: veinPath(curl),
    };
  });
}

// Variación estable por pétalo, para que la flor no se vea calcada.
function jitter(a, b) {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

function ringGradient(ctx, palette, depth, warm) {
  const base = mix(palette.base, [94, 24, 58], 0.25);
  const g = ctx.createLinearGradient(0, 0, 1, 0);
  g.addColorStop(0, rgb(base));
  g.addColorStop(0.2, rgb(mix(palette.base, palette.mid, 0.2 + 0.3 * depth)));
  g.addColorStop(0.5, rgb(mix(palette.base, palette.mid, 0.78 + 0.1 * depth)));
  g.addColorStop(0.72, rgb(palette.mid));
  g.addColorStop(1, rgb(mix(palette.tip, [250, 214, 120], warm)));
  return g;
}

// Cuánto sobresale el pétalo más largo de su anillo (largo × variación + trazo).
const LAYER_MARGIN = 1.1;

/**
 * Pinta cada anillo una sola vez en su propio canvas. Por cuadro solo se giran
 * y escalan estas capas: unos 240 pétalos con degradado se vuelven 11 imágenes.
 */
function renderLayers(rings, radius, paletteFor) {
  return rings.map((ring, r) => {
    const palette = paletteFor(ring.depth);
    const length = radius * ring.length;
    const half = Math.max(1, Math.ceil(length * LAYER_MARGIN));
    const layer = document.createElement("canvas");
    layer.width = layer.height = half * 2;
    const ctx = layer.getContext("2d");
    const fill = ringGradient(ctx, palette, ring.depth, Math.max(0, ring.depth - 0.72) * 2.4);
    for (let i = 0; i < ring.petals; i++) {
      const j = jitter(r + 1, i + 1);
      const l = length * (1 + j * 0.12);
      ctx.setTransform(1, 0, 0, 1, half, half);
      ctx.rotate((i / ring.petals) * Math.PI * 2 + j * 0.09);
      ctx.scale(l, l);
      ctx.fillStyle = fill;
      ctx.fill(ring.path);
      ctx.lineWidth = ring.line;
      ctx.strokeStyle = `rgba(${palette.base.join(",")},0.3)`;
      ctx.stroke(ring.path);
      ctx.strokeStyle = `rgba(${palette.base.join(",")},0.13)`;
      ctx.stroke(ring.vein);
    }
    return layer;
  });
}

/**
 * Compone la flor centrada en el canvas. open: 0 cerrada, 1 abierta.
 * levelAt(depth): nivel de voz que le toca a ese anillo.
 */
function composeFlower(ctx, rings, layers, radius, { open = 1, time = 0, levelAt = () => 0, lean = [0, 0] } = {}) {
  const { width, height } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  rings.forEach((ring, r) => {
    const level = levelAt(ring.depth);
    // El centro abre primero; cada anillo hacia afuera lo sigue.
    const ringOpen = clamp01(open * 1.7 - (1 - ring.depth) * 0.7);
    if (ringOpen <= 0) return;
    const eased = 1 - Math.pow(1 - ringOpen, 3);
    const breath = 1 + 0.012 * Math.sin(time * 0.9 - ring.depth * 3);
    const scale = eased * breath * (0.86 + 0.14 * clamp01(level * 1.4));
    const twist = ring.offset + (1 - eased) * 0.7 + 0.03 * Math.sin(time * 0.4 + r) + level * 0.05 * (r % 2 ? 1 : -1);
    const shift = ring.depth * radius * 0.07;
    ctx.setTransform(1, 0, 0, 1, width / 2 + lean[0] * shift, height / 2 + lean[1] * shift);
    ctx.rotate(twist);
    ctx.scale(scale, scale);
    ctx.drawImage(layers[r], -layers[r].width / 2, -layers[r].height / 2);
  });
}

/** Flor quieta, para el jardín. seed cambia el giro de cada una. */
export function drawStaticFlower(canvas, { tone, seed = 0 }) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const size = canvas.clientWidth || 72;
  canvas.width = canvas.height = Math.round(size * ratio);
  const rings = buildRings(5, seed, 0.5);
  const radius = canvas.width * 0.53;
  composeFlower(canvas.getContext("2d"), rings, renderLayers(rings, radius, () => paletteAt(tone)), radius);
}

/**
 * Flor viva. getLevel() regresa el nivel de voz de 0 a 1 en cada cuadro.
 * Con prefers-reduced-motion dibuja la flor abierta y solo se repinta cuando
 * cambia el color. Se pausa sola fuera de pantalla. flag pinta de blanco los
 * anillos de afuera: sobre el celeste de la portada, la bandera completa.
 */
export function createFlower(canvas, { tone = 1, getLevel = () => 0, rings: ringCount = 11, followPointer = false, flag = false } = {}) {
  const ctx = canvas.getContext("2d");
  const rings = buildRings(ringCount, 0.2);
  const history = new Array(LEVEL_HISTORY).fill(0);
  const pointer = [0, 0];
  const lean = [0, 0];
  let targetTone = tone;
  let shownTone = tone;
  let start = null;
  let rafId = null;
  let visible = true;

  let layers = null;
  let layersTone = null;

  function paint(options) {
    if (!canvas.width || !canvas.height) return;
    const radius = Math.min(canvas.width, canvas.height) * 0.47;
    if (!layers || Math.abs(shownTone - layersTone) > 0.02) {
      layers = renderLayers(rings, radius, (depth) => paletteAt(flag && depth < 0.35 ? 0.5 : shownTone));
      layersTone = shownTone;
    }
    composeFlower(ctx, rings, layers, radius, options);
  }

  function frame(now) {
    start ??= now;
    const time = (now - start) / 1000;
    history.pop();
    history.unshift(history[0] + (clamp01(getLevel()) - history[0]) * 0.3);
    shownTone += (targetTone - shownTone) * 0.05;
    lean[0] += (pointer[0] - lean[0]) * 0.06;
    lean[1] += (pointer[1] - lean[1]) * 0.06;
    paint({
      open: clamp01(time / 1.8),
      time,
      lean,
      levelAt: (depth) => history[Math.round((1 - depth) * (LEVEL_HISTORY - 1))],
    });
    rafId = requestAnimationFrame(frame);
  }

  function update() {
    cancelAnimationFrame(rafId);
    rafId = null;
    if (prefersReducedMotion()) {
      shownTone = targetTone;
      paint({});
    } else if (visible) {
      rafId = requestAnimationFrame(frame);
    }
  }

  function onPointer(event) {
    const box = canvas.getBoundingClientRect();
    pointer[0] = Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / box.width));
    pointer[1] = Math.max(-1, Math.min(1, (event.clientY - box.top - box.height / 2) / box.height));
  }

  const resizer = new ResizeObserver(() => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    // Tope de 1300 px: más no se nota en pétalos y sí cuesta en gama baja.
    canvas.width = Math.min(1300, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.round(canvas.width * (canvas.clientHeight / Math.max(1, canvas.clientWidth)));
    layers = null; // otro tamaño, otras capas
    if (prefersReducedMotion()) paint({});
  });
  resizer.observe(canvas);
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  watcher.observe(canvas);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  motion.addEventListener("change", update);
  if (followPointer) window.addEventListener("pointermove", onPointer, { passive: true });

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
