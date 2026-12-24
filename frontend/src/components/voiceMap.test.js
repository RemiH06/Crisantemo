import { describe, expect, it } from "vitest";
import { placeLabel } from "./voiceMap.js";

describe("placeLabel", () => {
  it("nunca se sale del mapa, esté donde esté el punto", () => {
    for (let x = 76; x <= 624; x += 20) {
      for (let y = 16; y <= 388; y += 12) {
        const { box } = placeLabel("Esta toma", { x, y });
        expect(box.left, `x${x} y${y}`).toBeGreaterThanOrEqual(76);
        expect(box.right, `x${x} y${y}`).toBeLessThanOrEqual(640);
      }
    }
  });

  it("no tapa la otra toma cuando está al lado", () => {
    const point = { x: 220, y: 350 };
    expect(placeLabel("Esta toma", point).anchor).toBe("start");
    expect(placeLabel("Esta toma", point, [{ x: 290, y: 350 }]).anchor).not.toBe("start");
  });
});
