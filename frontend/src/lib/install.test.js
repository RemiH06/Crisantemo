import { describe, expect, it } from "vitest";
import { installState } from "./install.js";

const state = (changes) => installState({ standalone: false, canPrompt: false, isIos: false, ...changes });

describe("installState", () => {
  it("ya instalada manda sobre todo lo demás", () => {
    expect(state({ standalone: true, canPrompt: true, isIos: true })).toBe("installed");
  });
  it("solo ofrece botón si el navegador lo permite", () => {
    expect(state({ canPrompt: true })).toBe("prompt");
    expect(state({ isIos: true })).toBe("ios");
    expect(state()).toBe("manual");
  });
});
