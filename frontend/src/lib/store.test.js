import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteSession, eraseEverything, getConsent, getProfile, getSessions, saveConsent, saveSession, sessionsToCsv, updateProfile } from "./store.js";

const features = { f0_mean_hz: 180, f1_mean_hz: 500, f2_mean_hz: 1600, f3_mean_hz: 2700 };

beforeEach(() => {
  // Object.keys(localStorage) lista las llaves guardadas, igual que en el navegador.
  const storage = Object.create({
    getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; },
    setItem(k, v) { this[k] = String(v); },
    removeItem(k) { delete this[k]; },
  });
  vi.stubGlobal("localStorage", storage);
});

describe("perfil", () => {
  it("arranca sin meta y sin guardar nada solo", () => {
    expect(getProfile()).toEqual({ name: "", goal: "explorar", autosave: false });
  });
  it("ignora una meta que no existe", () => {
    localStorage.setItem("crisantemo:profile", '{"goal":"toString"}');
    expect(getProfile().goal).toBe("explorar");
  });
});

describe("consentimiento", () => {
  it("empieza sin aceptar y Borrar todo lo retira", () => {
    expect(getConsent()).toBeNull();
    saveConsent("2026-12-24");
    expect(getConsent()).toBe("2026-12-24");
    eraseEverything();
    expect(getConsent()).toBeNull();
  });
});

describe("sesiones", () => {
  it("guarda, borra una y no incluye audio", () => {
    const a = saveSession({ score: 40, features, audioUrl: "blob:x" });
    saveSession({ score: 50, features });
    expect(JSON.stringify(getSessions())).not.toContain("blob:");
    deleteSession(a.id);
    expect(getSessions().map((s) => s.score)).toEqual([50]);
  });
  it("sobrevive a contenido corrupto", () => {
    localStorage.setItem("crisantemo:sessions", "{no es json");
    expect(getSessions()).toEqual([]);
    localStorage.setItem("crisantemo:sessions", '[null,{"id":"x"}]');
    expect(getSessions()).toEqual([]);
  });
  it("avisa cuando el navegador no deja guardar", () => {
    localStorage.setItem = () => { throw new Error("cuota"); };
    expect(saveSession({ score: 1, features })).toBeNull();
  });
  it("borrar todo solo toca lo de Crisantemo", () => {
    localStorage.setItem("otra", "1");
    updateProfile({ name: "Flor" });
    saveSession({ score: 1, features });
    eraseEverything();
    expect(Object.keys(localStorage)).toEqual(["otra"]);
  });
  it("exporta CSV con una fila por sesión", () => {
    saveSession({ score: 61.26, features, at: 0 });
    expect(sessionsToCsv(getSessions()).split("\n")[1]).toBe("1970-01-01T00:00:00.000Z,61.3,,180,500,1600,2700");
  });
});
