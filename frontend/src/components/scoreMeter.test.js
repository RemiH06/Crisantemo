import { describe, expect, it } from "vitest";
import { renderScoreMeter } from "./scoreMeter.js";

// El HTML ya trae el valor final; animateScoreMeter solo lo recorre desde el
// centro si hay movimiento permitido, así que sin animación no queda mal.
describe("renderScoreMeter", () => {
  it("carries the rounded score in data-target-score and the sr-only text", () => {
    const html = renderScoreMeter(72.4);
    expect(html).toContain('data-target-score="72.4"');
    expect(html).toContain("Percepción: 72 de 100");
  });

  it("clamps a score above 100 down to 100", () => {
    const html = renderScoreMeter(140);
    expect(html).toContain('data-target-score="100"');
    expect(html).toContain("Percepción: 100 de 100");
  });

  it("clamps a negative score up to 0", () => {
    const html = renderScoreMeter(-15);
    expect(html).toContain('data-target-score="0"');
    expect(html).toContain("Percepción: 0 de 100");
  });

  it("shows the final value without waiting for the animation", () => {
    const html = renderScoreMeter(33);
    expect(html).toContain('left:33%');
    expect(html).toContain('<span class="score-meter-number">33</span>');
  });

  it("marks the goal zone only when there is a goal", () => {
    expect(renderScoreMeter(33, "androgina")).toContain("left:35%;width:30%");
    expect(renderScoreMeter(33, "explorar")).not.toContain("score-meter-goal");
  });

  it("shows the range in words and on the track, and omits it when unknown", () => {
    const html = renderScoreMeter(58, "explorar", [25.4, 84.6]);
    expect(html).toContain("entre 25 y 85");
    expect(html).toContain("left:25%;width:60%");
    expect(renderScoreMeter(58)).not.toContain("score-meter-range");
  });
});
