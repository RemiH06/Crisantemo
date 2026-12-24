/**
 * Mapa de voz: resonancia de lado a lado, tono de abajo hacia arriba. Existe
 * para que se vea lo que un solo número esconde, que son dos cosas distintas.
 * Las zonas salen de voces reales (REFERENCE_GROUPS en lib/voice.js).
 */
import { REFERENCE_GROUPS, resonanceHz } from "../lib/voice.js";

const W = 640;
const H = 440;
const PAD = { left: 76, right: 16, top: 16, bottom: 52 };
const X = [880, 1200];
const Y = [80, 320].map(Math.log2);
const PITCH_TICKS = [100, 150, 200, 300];

const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));
const scaleX = (hz) => PAD.left + ((clamp(hz, X) - X[0]) / (X[1] - X[0])) * (W - PAD.left - PAD.right);
const scaleY = (hz) => H - PAD.bottom - ((clamp(Math.log2(hz), Y) - Y[0]) / (Y[1] - Y[0])) * (H - PAD.top - PAD.bottom);

function groupShape(g) {
  const cx = scaleX(g.resonance);
  const cy = scaleY(g.f0);
  const rx = scaleX(g.resonance + g.resonanceHz) - cx;
  const ry = cy - scaleY(g.f0 * 2 ** g.f0Octaves);
  return `
    <ellipse class="map-zone map-zone-${g.id}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" />
    <text class="map-zone-label" x="${cx}" y="${g.id === "femenina" ? cy - ry - 10 : cy + ry + 20}" text-anchor="middle">${g.label}</text>`;
}

// Cajas aproximadas de los textos, al tamaño que tienen en un teléfono (el mayor).
const textBox = (text, x, y, anchor) => {
  const width = text.length * 12;
  const left = x - { start: 0, middle: width / 2, end: width }[anchor];
  return { left, right: left + width, top: y - 19, bottom: y + 6 };
};
const overlap = (a, b) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

const ZONES = REFERENCE_GROUPS.map((g) => {
  const [cx, cy] = [scaleX(g.resonance), scaleY(g.f0)];
  const rx = scaleX(g.resonance + g.resonanceHz) - cx;
  const ry = cy - scaleY(g.f0 * 2 ** g.f0Octaves);
  const labelY = g.id === "femenina" ? cy - ry - 10 : cy + ry + 20;
  return { label: textBox(g.label, cx, labelY, "middle"), area: { left: cx - rx, right: cx + rx, top: cy - ry, bottom: cy + ry } };
});

/** Lado donde la etiqueta de un punto estorba menos: a la derecha, a la
 *  izquierda, arriba o abajo. Pisar otro texto o salirse pesa más que pisar una zona. */
export function placeLabel(text, { x, y }, others = []) {
  const options = [
    { x: 16, y: 5, anchor: "start" },
    { x: -16, y: 5, anchor: "end" },
    { x: 0, y: -18, anchor: "middle" },
    { x: 0, y: 34, anchor: "middle" },
  ].map((side) => {
    const box = textBox(text, x + side.x, y + side.y, side.anchor);
    const outside = Math.max(0, PAD.left - box.left) + Math.max(0, box.right - W) + Math.max(0, -box.top) + Math.max(0, box.bottom - (H - PAD.bottom + 14)); // 14: donde empiezan los rótulos del eje
    const dots = others.map((o) => ({ left: o.x - 8, right: o.x + 8, top: o.y - 8, bottom: o.y + 8 }));
    const texts = [...ZONES.map((z) => z.label), ...dots].reduce((sum, b) => sum + overlap(box, b), 0);
    const zones = ZONES.reduce((sum, z) => sum + overlap(box, z.area), 0);
    return { ...side, box, cost: outside * 1e6 + texts * 20 + zones };
  });
  return options.reduce((best, o) => (o.cost < best.cost ? o : best));
}

/** points: [{features, label?, current?}]. El último marcado current va al frente. */
export function renderVoiceMap({ points = [], caption }) {
  const ticks = PITCH_TICKS.map(
    (hz) => `
      <line class="map-grid" x1="${PAD.left}" x2="${W - PAD.right}" y1="${scaleY(hz)}" y2="${scaleY(hz)}" />
      <text class="map-tick" x="${PAD.left - 8}" y="${scaleY(hz) + 4}" text-anchor="end">${hz}</text>`,
  ).join("");
  const placed = points.map((p) => ({ ...p, x: scaleX(resonanceHz(p.features)), y: scaleY(p.features.f0_mean_hz) }));
  const focus = placed.find((p) => p.current);
  const dots = placed
    .map(({ label: text, current, x, y }) => {
      // Si otra toma cae pegada a la actual, su etiqueta taparía el punto.
      const crowded = !current && focus && Math.abs(y - focus.y) < 28 && Math.abs(x - focus.x) < 130;
      const label = crowded ? "" : text;
      const side = placeLabel(text, { x, y }, placed.filter((p) => p.x !== x || p.y !== y));
      return `
        <g class="map-point ${current ? "is-current" : ""}" transform="translate(${x} ${y})">
          <circle r="${current ? 10 : 6}" />
          ${label ? `<text x="${side.x}" y="${side.y}" text-anchor="${side.anchor}">${label}</text>` : ""}
        </g>`;
    })
    .join("");

  return `
    <figure class="voice-map">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${caption}">
        ${ticks}
        ${REFERENCE_GROUPS.map(groupShape).join("")}
        <text class="map-axis" x="${PAD.left}" y="${H - 14}">Resonancia oscura</text>
        <text class="map-axis" x="${W - PAD.right}" y="${H - 14}" text-anchor="end">Resonancia brillante</text>
        <text class="map-axis" x="16" y="${(H - PAD.bottom) / 2}" text-anchor="middle" transform="rotate(-90 16 ${(H - PAD.bottom) / 2})">Tono (Hz)</text>
        <g data-map-points>${dots}</g>
      </svg>
    </figure>`;
}

/** Mueve el punto del modo en vivo sin volver a dibujar el mapa. */
export function moveMapPoint(root, features) {
  const layer = root.querySelector("[data-map-points]");
  if (!layer) return;
  let point = layer.querySelector(".map-point");
  if (!point) {
    layer.innerHTML = `<g class="map-point is-current is-moving"><circle r="10" /></g>`;
    point = layer.firstElementChild;
  }
  point.style.transform = `translate(${scaleX(resonanceHz(features))}px, ${scaleY(features.f0_mean_hz)}px)`;
}
