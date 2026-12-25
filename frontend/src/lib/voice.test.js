import { describe, expect, it } from "vitest";
import { cautionMessage, compareTakes, goalMessage, isInGoal, resonanceHz } from "./voice.js";

const features = (f0, scale = 1) => ({
  f0_mean_hz: f0, f1_mean_hz: 500 * scale, f2_mean_hz: 1500 * scale, f3_mean_hz: 2500 * scale,
});

describe("resonanceHz", () => {
  it("recupera el espaciado de un tubo ideal", () => {
    expect(resonanceHz(features(100))).toBeCloseTo(1000);
  });
  it("no depende del tono", () => {
    expect(resonanceHz(features(100))).toBe(resonanceHz(features(250)));
  });
});

describe("metas", () => {
  it("respeta los bordes de cada zona", () => {
    expect(isInGoal(65, "femenina")).toBe(true);
    expect(isInGoal(64.9, "femenina")).toBe(false);
    expect(isInGoal(20, "masculina")).toBe(true);
    expect(isInGoal(50, "explorar")).toBeNull();
  });
  it("dice la distancia y no la redondea a cero", () => {
    expect(goalMessage(64.9, "femenina")).toContain("a 1 punto de");
    expect(goalMessage(80, "androgina")).toContain("a 15 puntos");
    expect(goalMessage(80, "explorar")).toBe("");
  });
  it("avisa cuando la meta queda dentro de lo que se mueve el número", () => {
    expect(goalMessage(56, "femenina", [24, 84])).toContain("con otra frase podría caer dentro");
    expect(goalMessage(10, "femenina", [3, 31])).not.toContain("con otra frase");
  });
});

describe("compareTakes", () => {
  it("separa un cambio de resonancia de uno de tono", () => {
    const [pitch, resonance] = compareTakes(
      { score: 40, features: features(150) },
      { score: 60, features: features(150, 1.1) },
    );
    expect(pitch.note).toBe("casi igual");
    expect(pitch.value).toBe("0.0 semitonos");
    expect(resonance.note).toBe("más brillante");
    expect(resonance.value).toBe("+100 Hz");
  });
  it("no anuncia como cambio lo que se mueve una misma voz", () => {
    const notes = compareTakes(
      { score: 50, features: features(150) },
      { score: 62, features: features(150 * 2 ** (1.3 / 12), 1.04) },
    ).map((d) => d.note);
    expect(notes).toEqual(["casi igual", "casi igual", "casi igual"]);
  });
});

describe("cautionMessage", () => {
  it("nombra lo que el modelo no conoce y calla si conoce todo", () => {
    expect(cautionMessage({ unfamiliar: [], noisy: false })).toBe("");
    expect(cautionMessage({})).toBe("");
    expect(cautionMessage({ unfamiliar: ["tono", "claridad"] })).toContain("por su tono y claridad");
  });

  it("con ruido de fondo habla solo del ruido", () => {
    const message = cautionMessage({ unfamiliar: ["claridad"], noisy: true });
    expect(message).toContain("ruido de fondo");
    expect(message).not.toContain("modelo");
  });
});
