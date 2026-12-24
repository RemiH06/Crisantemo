import { describe, expect, it } from "vitest";
import { EXERCISES, exercisesFor } from "./exercises.js";
import { GOALS } from "../lib/voice.js";

describe("ejercicios", () => {
  it("todos citan una fuente y traen pasos y frase", () => {
    for (const e of EXERCISES) {
      expect(e.source.url).toMatch(/^https:\/\//);
      expect(e.steps.length).toBeGreaterThan(2);
      expect(e.phrase).toBeTruthy();
    }
  });
  it("ninguna meta esconde ejercicios", () => {
    for (const goal of Object.keys(GOALS)) expect(exercisesFor(goal)).toHaveLength(EXERCISES.length);
    expect(exercisesFor("masculina").at(-1).id).toBe("brillante");
  });
});
