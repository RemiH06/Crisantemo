/**
 * Lógica pura sobre las medidas de una voz: resonancia en un solo número,
 * metas y comparación entre tomas. Sin DOM.
 */

/** Zonas del score por meta. Los cortes 35/65 son los de _score_band en
 *  backend/app/scoring/feedback.py; si cambian allá, cambian aquí. */
export const GOALS = {
  explorar: { label: "Solo explorar", zone: null },
  femenina: { label: "Femenina", zone: [65, 100] },
  androgina: { label: "Andrógina", zone: [35, 65] },
  masculina: { label: "Masculina", zone: [0, 35] },
};
export const DEFAULT_GOAL = "explorar";

/**
 * Resonancia como espaciado promedio entre formantes (Hz). En un tubo
 * cerrado de un lado, el formante n cae en (n - 0.5) × espaciado, así que
 * cada formante da una estimación y se promedian. Más alto = tracto vocal
 * que suena más corto = voz más brillante.
 *
 * Es una ayuda visual, NO lo que usa el modelo (que ve las 12 features). Se
 * eligió porque separa las voces reales del dataset mejor que cualquier
 * formante suelto: AUC 0.77 contra 0.69 de F2 y 0.74 de F3.
 */
export function resonanceHz({ f1_mean_hz, f2_mean_hz, f3_mean_hz }) {
  return (f1_mean_hz / 0.5 + f2_mean_hz / 1.5 + f3_mean_hz / 2.5) / 3;
}

/**
 * Dónde cae aproximadamente la mitad central de las voces reales con las que
 * se entrenó (Common Voice 26.0 es-MX, sin sintéticos; género autodescrito
 * por quien donó su voz). Centro = mediana; semiejes = elipse del 50 % con
 * desviación robusta (IQR / 1.349). Calculado el 2026-12-24 sobre
 * training/data/processed/features_*.parquet.
 */
export const REFERENCE_GROUPS = [
  { id: "masculina", label: "voces masculinas", n: 2443, f0: 133.9, resonance: 998, f0Octaves: 0.205, resonanceHz: 65 },
  { id: "femenina", label: "voces femeninas", n: 2482, f0: 211, resonance: 1071.9, f0Octaves: 0.211, resonanceHz: 72 },
];

export function semitonesBetween(fromHz, toHz) {
  return 12 * Math.log2(toHz / fromHz);
}

export function isInGoal(score, goal) {
  const zone = GOALS[goal]?.zone;
  return zone ? score >= zone[0] && score <= zone[1] : null;
}

/** Mensaje corto sobre la meta. Describe distancia, nunca aprueba o reprueba.
 *  range es [bajo, alto], lo que el score se mueve de una frase a otra. */
export function goalMessage(score, goal, range = [score, score]) {
  const inside = isInGoal(score, goal);
  if (inside === null) return "";
  const name = GOALS[goal].label.toLowerCase();
  if (inside) return `Esta toma cae dentro de la zona ${name} que elegiste.`;
  const [low, high] = GOALS[goal].zone;
  const distance = Math.max(1, Math.round(score < low ? low - score : score - high));
  const reaches = range[0] <= high && range[1] >= low;
  return `Esta toma queda a ${distance} ${distance === 1 ? "punto" : "puntos"} de la zona ${name} que elegiste${reaches ? ", y con otra frase podría caer dentro" : ""}.`;
}

/** Por qué tomar el número con reserva, o "" si no hace falta. Recibe la
 *  respuesta de la API. El ruido va primero y solo: también puede ser lo que
 *  volvió rara la toma. Si no hay ruido, la falla es del modelo, y así se dice. */
export function cautionMessage({ noisy = false, unfamiliar: groups = [] }) {
  if (noisy) {
    return "Se oye ruido de fondo, y eso puede mover bastante este número. Si puedes, repite la toma en un lugar más callado o con el micrófono más cerca.";
  }
  if (groups.length === 0) return "";
  const list = new Intl.ListFormat("es-MX", { type: "conjunction" }).format(groups);
  return `Toma este número con reserva: el modelo conoce pocas grabaciones como esta, por su ${list}. No es un problema de tu voz, es algo que al modelo le falta escuchar.`;
}

// Por debajo de esto, dos tomas se describen como casi iguales. Tres de cada
// cuatro pares de pedazos de una misma toma difieren menos (121 voces reales,
// docs/TRAINING_REPRODUCTION.md, 4.17): un cambio mayor ya no parece azar.
const SAME_SEMITONES = 2;
const SAME_RESONANCE_HZ = 60;
const SAME_SCORE = 18;

function describe(delta, threshold, up, down) {
  if (Math.abs(delta) < threshold) return "casi igual";
  return delta > 0 ? up : down;
}

function signed(value, digits = 0) {
  const text = Math.abs(value).toFixed(digits);
  if (Number(text) === 0) return text;
  return `${value > 0 ? "+" : "−"}${text}`;
}

/** Compara dos tomas {score, features}. */
export function compareTakes(previous, current) {
  const pitch = semitonesBetween(previous.features.f0_mean_hz, current.features.f0_mean_hz);
  const resonance = resonanceHz(current.features) - resonanceHz(previous.features);
  const score = current.score - previous.score;
  return [
    { label: "Tono", value: `${signed(pitch, 1)} semitonos`, note: describe(pitch, SAME_SEMITONES, "más agudo", "más grave") },
    { label: "Resonancia", value: `${signed(resonance)} Hz`, note: describe(resonance, SAME_RESONANCE_HZ, "más brillante", "más oscura") },
    { label: "Percepción", value: `${signed(score)} puntos`, note: describe(score, SAME_SCORE, "más femenina", "más masculina") },
  ];
}
