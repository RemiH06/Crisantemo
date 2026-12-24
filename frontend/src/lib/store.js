/**
 * Perfil e historial, solo en localStorage de este navegador. Nunca se manda
 * a ningún servidor y nunca incluye audio (ver docs/ETHICS_PRIVACY.md).
 * Guardar es opcional: por default nada se escribe hasta que la persona lo
 * pide.
 */
import { DEFAULT_GOAL, GOALS } from "./voice.js";

const PROFILE_KEY = "crisantemo:profile";
const SESSIONS_KEY = "crisantemo:sessions";
const CONSENT_KEY = "crisantemo:consent";
const MAX_SESSIONS = 1000;
const DEFAULT_PROFILE = { name: "", goal: DEFAULT_GOAL, autosave: false };

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null; // almacenamiento bloqueado o contenido corrupto
  }
}

/** Regresa false si el navegador no dejó guardar (modo privado, cuota). */
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getProfile() {
  const stored = read(PROFILE_KEY) ?? {};
  return {
    name: typeof stored.name === "string" ? stored.name.slice(0, 40) : DEFAULT_PROFILE.name,
    goal: Object.hasOwn(GOALS, stored.goal ?? "") ? stored.goal : DEFAULT_PROFILE.goal,
    autosave: stored.autosave === true,
  };
}

export function updateProfile(changes) {
  return write(PROFILE_KEY, { ...getProfile(), ...changes });
}

/** Versión del aviso de privacidad que la persona ya aceptó, o null. */
export function getConsent() {
  return read(CONSENT_KEY)?.version ?? null;
}

export function saveConsent(version) {
  return write(CONSENT_KEY, { version, at: Date.now() });
}

function isSession(s) {
  return (
    s && typeof s.id === "string" &&
    [s.at, s.score, s.features?.f0_mean_hz, s.features?.f1_mean_hz, s.features?.f2_mean_hz, s.features?.f3_mean_hz].every(Number.isFinite)
  );
}

/** Sesiones de la más vieja a la más nueva. */
export function getSessions() {
  const stored = read(SESSIONS_KEY);
  return Array.isArray(stored) ? stored.filter(isSession) : [];
}

/** Regresa la sesión guardada, o null si no se pudo escribir. */
export function saveSession({ score, features, exercise = null, at = Date.now() }) {
  const session = { id: `${at}-${Math.random().toString(36).slice(2, 8)}`, at, score, features, exercise };
  return write(SESSIONS_KEY, [...getSessions(), session].slice(-MAX_SESSIONS)) ? session : null;
}

export function deleteSession(id) {
  return write(SESSIONS_KEY, getSessions().filter((s) => s.id !== id));
}

/** Borra todo lo que Crisantemo guardó en este navegador, tema incluido. */
export function eraseEverything() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith("crisantemo:"))
      .forEach((key) => localStorage.removeItem(key));
    return true;
  } catch {
    return false;
  }
}

export function sessionsToCsv(sessions) {
  const names = [...new Set(sessions.flatMap((s) => Object.keys(s.features)))];
  const rows = sessions.map((s) =>
    [new Date(s.at).toISOString(), s.score.toFixed(1), s.exercise ?? "", ...names.map((n) => s.features[n] ?? "")].join(","),
  );
  return [["fecha", "percepcion", "ejercicio", ...names].join(","), ...rows].join("\n");
}
