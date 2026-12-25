import "./styles/theme.css";
import { announce } from "./lib/dom.js";
import { initThemeToggle } from "./theme/themeToggle.js";
import { initInstall } from "./lib/install.js";
import { initQuickExit } from "./lib/quickExit.js";
import { mountHome } from "./views/home.js";
import { mountVoice } from "./views/voice.js";
import { mountLive } from "./views/live.js";
import { mountExercises } from "./views/exercises.js";
import { mountGarden } from "./views/garden.js";
import { mountSettings } from "./views/settings.js";
import { mountPrivacy } from "./views/privacy.js";

/** Cada vista es mount(root, params) y puede regresar una función de limpieza. */
const ROUTES = {
  "": { mount: mountHome, title: "Inicio" },
  voz: { mount: mountVoice, title: "Mi voz" },
  vivo: { mount: mountLive, title: "En vivo" },
  ejercicios: { mount: mountExercises, title: "Ejercicios" },
  jardin: { mount: mountGarden, title: "Mi jardín" },
  ajustes: { mount: mountSettings, title: "Ajustes" },
  privacidad: { mount: mountPrivacy, title: "Aviso de privacidad" },
};

const root = document.getElementById("app-content");
let cleanup = null;
let firstRender = true;

function render() {
  const [path, query] = location.hash.replace(/^#\/?/, "").split("?");
  const name = Object.hasOwn(ROUTES, path) ? path : "";
  const route = ROUTES[name];

  cleanup?.();
  root.replaceChildren();
  root.dataset.view = name || "inicio";
  cleanup = route.mount(root, new URLSearchParams(query)) ?? null;

  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === name) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  if (!firstRender) {
    window.scrollTo(0, 0);
    root.focus({ preventScroll: true });
    announce(route.title);
  }
  firstRender = false;
}

initInstall(); // antes que nada: el navegador ofrece instalar una sola vez
initThemeToggle(document.getElementById("theme-toggle"));
initQuickExit(document.getElementById("quick-exit"));
window.addEventListener("hashchange", render);
render();
