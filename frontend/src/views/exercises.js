import { EXERCISES, exercisesFor, findExercise } from "../content/exercises.js";
import { getProfile } from "../lib/store.js";
import { GOALS } from "../lib/voice.js";

export function mountExercises(root, params) {
  const selected = findExercise(params.get("id"));
  root.innerHTML = selected ? detail(selected) : list(getProfile().goal);
}

function list(goal) {
  const order = exercisesFor(goal);
  const intro = goal === "explorar"
    ? "Prácticas cortas para mover una cosa a la vez."
    : `Prácticas cortas para mover una cosa a la vez. Primero van las que más ayudan a tu meta: ${GOALS[goal].label.toLowerCase()}.`;
  return `
    <section class="wrap">
      <h1>Ejercicios</h1>
      <p class="lead">${intro}</p>
      <ul class="exercise-list">
        ${order
          .map(
            (e) => `
          <li><a href="#/ejercicios?id=${e.id}">
            <strong>${e.title}</strong>
            <span>${e.trains}</span>
            <span class="time">${e.minutes}</span>
          </a></li>`,
          )
          .join("")}
      </ul>
    </section>
    ${careSection()}`;
}

function detail(e) {
  const next = EXERCISES[(EXERCISES.indexOf(e) + 1) % EXERCISES.length];
  return `
    <article class="wrap exercise">
      <a href="#/ejercicios">Todos los ejercicios</a>
      <h1>${e.title}</h1>
      <p class="lead">${e.why}</p>
      <div class="split">
        <ol class="steps">${e.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
        <div>
          <h2>Ahora con palabras</h2>
          <blockquote class="phrase">${e.phrase}</blockquote>
          <div class="actions">
            <a class="btn primary" href="#/voz?ejercicio=${e.id}">Grabar la frase</a>
            <a class="btn" href="#/ejercicios?id=${next.id}">Siguiente ejercicio</a>
          </div>
          <p><strong>Fíjate en:</strong> ${e.watch}</p>
        </div>
      </div>
      <p class="note">${e.minutes}. Si algo duele o aprieta, para. Adaptado de: <a href="${e.source.url}" target="_blank" rel="noopener noreferrer">${e.source.label}</a>.</p>
    </article>`;
}

function careSection() {
  return `
    <section class="band">
      <div class="wrap split">
        <div>
          <h2>Cuida tu voz</h2>
          <ul class="plain">
            <li>Practicar nunca debe doler. Si duele, aprieta o cansa rápido, para.</li>
            <li>Cinco minutos varias veces al día rinden más que una hora seguida.</li>
            <li>Toma agua, y evita gritar o susurrar cuando traigas la voz cansada.</li>
          </ul>
        </div>
        <div>
          <h2>Cuándo pedir ayuda</h2>
          <p>Ve con un médico si la ronquera dura más de tres semanas, si te duele al hablar o tragar, o si sientes una bola en el cuello. Con testosterona es común la ronquera pasajera; si es fuerte y pasa de seis semanas, también consulta.</p>
          <p class="note">Fuentes: <a href="https://www.nidcd.nih.gov/health/hoarseness" target="_blank" rel="noopener noreferrer">NIDCD</a> y <a href="https://policyonline.nhslothian.scot/wp-content/uploads/2026/02/Testosterone-and-voice.pdf" target="_blank" rel="noopener noreferrer">NHS Lothian</a>. La evidencia sobre entrenamiento de voz trans todavía es limitada, sobre todo para voces transmasculinas.</p>
        </div>
      </div>
    </section>`;
}
