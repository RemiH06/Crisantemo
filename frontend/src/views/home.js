import { createFlower } from "../components/flower.js";
import { renderVoiceMap } from "../components/voiceMap.js";
import { announce, escapeHtml, showOnly } from "../lib/dom.js";
import { getProfile } from "../lib/store.js";

// Ejemplos ilustrativos para enseñar a leer el mapa, no grabaciones reales.
const EXAMPLES = [
  {
    button: "Aguda y oscura",
    features: { f0_mean_hz: 225, f1_mean_hz: 470, f2_mean_hz: 1440, f3_mean_hz: 2420 },
    text: "El tono subió, la resonancia no. Es lo que pasa cuando solo se fuerza la voz hacia arriba: suena aguda, pero muchas personas la siguen leyendo como masculina.",
  },
  {
    button: "Grave y brillante",
    features: { f0_mean_hz: 148, f1_mean_hz: 555, f2_mean_hz: 1690, f3_mean_hz: 2830 },
    text: "El tono es grave y la resonancia brillante. Es la prueba de que se puede mover una cosa sin la otra: esta voz suena más clara sin haber subido.",
  },
  {
    button: "En medio",
    features: { f0_mean_hz: 168, f1_mean_hz: 518, f2_mean_hz: 1555, f3_mean_hz: 2590 },
    text: "Ni una zona ni la otra. Para muchas personas no es un punto de paso, es el lugar al que quieren llegar.",
  },
];

export function mountHome(root) {
  const { name } = getProfile();
  root.innerHTML = `
    <section class="hero">
      <canvas class="hero-flower" aria-hidden="true"></canvas>
      <div class="hero-copy">
        <h1>${name ? `${escapeHtml(name)}, tu voz florece a su tiempo` : "Tu voz florece a su tiempo"}</h1>
        <p>Practica la voz que quieres tener. Crisantemo escucha tu tono y tu resonancia, y te dice qué está moviendo cada uno.</p>
        <div class="actions">
          <a class="btn primary" href="#/voz">Grabar mi voz</a>
          <a class="btn" href="#/vivo">Probar en vivo</a>
        </div>
      </div>
    </section>

    <section class="wrap split">
      <div>
        <h2>Subir el tono no es todo</h2>
        <p>El tono es qué tan aguda o grave es tu voz. La resonancia es el espacio donde suena: garganta, boca y labios. Quien te escucha usa las dos, y se entrenan por separado.</p>
        <div class="chips" role="group" aria-label="Ejemplos en el mapa">
          ${EXAMPLES.map((e, i) => `<button class="chip-btn" type="button" data-example="${i}">${e.button}</button>`).join("")}
        </div>
        <div class="example-text swap">${EXAMPLES.map((e) => `<p>${e.text}</p>`).join("")}</div>
      </div>
      <div>
        <div class="example-map"></div>
        <p class="note">Las dos zonas marcan dónde cae la mitad central de 4,925 grabaciones reales en español mexicano (Common Voice, género autodescrito). De lado a lado se enciman bastante: hay voces de todo tipo en cada grupo.</p>
      </div>
    </section>

    <section class="wrap">
      <h2>Un lugar para practicar</h2>
      <ul class="doors">
        <li><a href="#/voz"><strong>Mi voz</strong><span>Graba una toma y compárala con la anterior, de oído y en números.</span></a></li>
        <li><a href="#/vivo"><strong>En vivo</strong><span>Mira cómo se mueve tu voz en el mapa mientras hablas.</span></a></li>
        <li><a href="#/ejercicios"><strong>Ejercicios</strong><span>Siete prácticas cortas, adaptadas de guías clínicas y con su fuente.</span></a></li>
        <li><a href="#/jardin"><strong>Mi jardín</strong><span>Cada sesión que guardas es una flor. Solo existe en tu navegador.</span></a></li>
      </ul>
    </section>

    <section class="band">
      <div class="wrap split">
        <div>
          <h2>Tu voz es tuya</h2>
          <p>No hay cuentas ni publicidad. Tu grabación se analiza en memoria y se olvida: nunca guardamos audio. Si practicas a escondidas, presiona Esc dos veces y la página cambia al instante.</p>
        </div>
        <div>
          <h2>Lo que el número no dice</h2>
          <p>Mide cómo podría percibirse una grabación, no quién eres. Todavía puede fallar con voces muy actuadas o con cambios bruscos de tono, y aprendió de datos con solo dos etiquetas de género. No sustituye a una terapeuta de voz.</p>
        </div>
      </div>
    </section>`;

  const flower = createFlower(root.querySelector(".hero-flower"), { hero: true });
  const map = root.querySelector(".example-map");
  const text = root.querySelector(".example-text");
  const buttons = [...root.querySelectorAll("[data-example]")];

  function show(index) {
    const example = EXAMPLES[index];
    map.innerHTML = renderVoiceMap({
      points: [{ features: example.features, label: example.button, current: true }],
      caption: `Mapa de tono y resonancia con el ejemplo: ${example.button}.`,
    });
    showOnly(text, index);
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === index)));
  }
  buttons.forEach((b, i) => b.addEventListener("click", () => {
    show(i);
    announce(EXAMPLES[i].text);
  }));
  show(0);

  return () => flower.stop();
}
