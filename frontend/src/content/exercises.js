/**
 * Ejercicios de práctica. Los pasos vienen adaptados de material clínico
 * público (cada uno enlaza su fuente), no inventados: ver docs/EJERCICIOS.md
 * antes de agregar o cambiar uno.
 *
 * goals: para qué metas se recomienda primero. "explorar" ve todos.
 * watch: qué mirar en el resultado, dicho en palabras.
 */
import { TRACKING_PHRASE } from "./phrases.js";

const LOTHIAN = {
  label: "NHS Lothian, guía de inicio para personas trans y no binarias",
  url: "https://policyonline.nhslothian.scot/wp-content/uploads/2026/02/Voice-and-Communication-Therapy-for-Trans-and-Non-binary-People-Where-to-start.pdf",
};
const LOTHIAN_T = {
  label: "NHS Lothian, testosterona y voz",
  url: "https://policyonline.nhslothian.scot/wp-content/uploads/2026/02/Testosterone-and-voice.pdf",
};
const CAMBRIDGE = {
  label: "Hospitales de la Universidad de Cambridge, ejercicios con popote",
  url: "https://cuh.nhs.uk/patient-information/semi-occluded-vocal-tract-exercises",
};
const REVIEW = {
  label: "Lorimer y Rutter (2025), revisión sistemática",
  url: "https://eprints.whiterose.ac.uk/id/eprint/223460",
};

const ALL = ["femenina", "androgina", "masculina"];

export const EXERCISES = [
  {
    id: "calentar",
    title: "Despertar la voz",
    minutes: "1 a 2 min",
    trains: "Calentamiento",
    goals: ALL,
    why: "Antes de pedirle algo a la voz, hay que moverla sin exigirle. También sirve si llevas un rato sin hablar.",
    steps: [
      "Suelta hombros, cuello y mandíbula. Respira lento y deja que se mueva la panza.",
      "Haz «mmmm» en un tono cómodo, sin subir ni bajar.",
      "Ahora deslízalo despacio hacia arriba y hacia abajo, como una sirena.",
      "Repite con «brrrr» (labios que vibran) o con «zzzz». Nunca vayas más allá de lo cómodo.",
    ],
    phrase: "Hoy caminé sin prisa, escuché la lluvia y me acordé de una canción que creía olvidada.",
    watch: "Nada en particular. Graba tu voz de hoy para tener con qué comparar.",
    source: LOTHIAN,
  },
  {
    id: "popote",
    title: "Burbujas con popote",
    minutes: "5 min",
    trains: "Soltar tensión",
    goals: ALL,
    why: "La presión del agua ayuda a que las cuerdas vocales se junten con menos esfuerzo. Descarga la garganta y da resistencia.",
    steps: [
      "Llena medio vaso con agua al tiempo y mete un popote sin que toque el fondo.",
      "Sopla burbujas suaves y parejas. Las mejillas deben temblar un poco.",
      "Agrega un «uuu» mientras soplas, hasta donde sea cómodo. Diez veces.",
      "Desliza el «uuu» de grave a agudo y de regreso. Diez veces, sin tensar el cuello.",
      "Quita el popote y busca la misma sensación de vibración al frente de la cara.",
    ],
    phrase: "Una luna suave alumbra la última duna.",
    watch: "La claridad de la voz (HNR). Si hay menos tensión, suele salir más limpia.",
    source: CAMBRIDGE,
  },
  {
    id: "espacio",
    title: "Un tono, muchos espacios",
    minutes: "3 min",
    trains: "Resonancia",
    goals: ALL,
    why: "Es el ejercicio que enseña la idea central: el tono y la resonancia se mueven por separado.",
    steps: [
      "Haz «mmmm» en un tono cómodo y no lo muevas.",
      "Sin cambiar el tono, mueve la boca como si masticaras.",
      "Ahora agrega una sonrisa: el sonido se aclara. Quítala.",
      "Agrega el inicio de un bostezo: el sonido se oscurece. Quítalo.",
      "Quédate con el espacio que más te guste y di la frase desde ahí.",
    ],
    phrase: "Mi mamá me mima y yo camino a mi manera.",
    watch: "En el mapa, que el punto se mueva de lado sin subir ni bajar.",
    source: LOTHIAN,
  },
  {
    id: "brillante",
    title: "Voz al frente",
    minutes: "3 a 5 min",
    trains: "Resonancia brillante",
    goals: ["femenina", "androgina"],
    why: "Labios un poco abiertos hacia los lados y lengua adelantada acortan el espacio donde resuena la voz. En un estudio con 10 mujeres trans, cinco semanas de este trabajo subieron sus formantes.",
    steps: [
      "Parte de tu tono de siempre. Aquí no se trata de subirlo.",
      "Di «iii» y nota dónde quedan la lengua y las comisuras.",
      "Conserva esa lengua adelantada y di «mi, me, ma». La «a» es la que más cuesta.",
      "Lee la frase con una sonrisa leve, sin apretar la mandíbula.",
    ],
    phrase: "Si me dices que sí, vine desde aquí con mil y un jazmines.",
    watch: "Que la resonancia suba aunque el tono se quede igual.",
    source: REVIEW,
  },
  {
    id: "oscura",
    title: "Voz con espacio",
    minutes: "3 a 5 min",
    trains: "Resonancia oscura",
    goals: ["masculina", "androgina"],
    why: "La tensión encoge el espacio donde resuena la voz. Soltarla da una resonancia más oscura sin empujar el tono hacia abajo.",
    steps: [
      "Abre la boca como para morder una manzana grande y saca el aire en silencio, como empañando un espejo.",
      "Nota la garganta abierta. Suelta cuello y mandíbula.",
      "Haz «aaa» en tu tono de siempre, con ese mismo espacio.",
      "Lee la frase sin prisa, con pausas para respirar.",
    ],
    phrase: "Ahora la casa grande guarda la calma de la montaña.",
    watch: "Que la resonancia baje aunque el tono se quede igual.",
    source: LOTHIAN_T,
  },
  {
    id: "enfasis",
    title: "Dar énfasis de dos maneras",
    minutes: "3 min",
    trains: "Entonación",
    goals: ALL,
    why: "Marcar palabras subiendo el tono suele leerse como más femenino; marcarlas con volumen y pausas, como menos. Son herramientas, no reglas.",
    steps: [
      "Elige la palabra más importante de la frase.",
      "Dila subiendo el tono en esa palabra.",
      "Dila otra vez, ahora con más volumen y una pausa antes, sin subir el tono.",
      "Graba la versión que quieras hacer tuya.",
    ],
    phrase: "Yo nunca dije que quería ir. Dije que quería que me invitaran.",
    watch: "La variación de tono, en el desglose completo.",
    source: LOTHIAN,
  },
  {
    id: "seguimiento",
    title: "Lectura del mes",
    minutes: "1 min",
    trains: "Seguimiento",
    goals: ALL,
    why: "Leer siempre lo mismo, de la misma manera, es lo que permite comparar un mes con otro. Muy útil si estás tomando testosterona.",
    steps: [
      "Busca el mismo lugar silencioso y la misma distancia al micrófono.",
      "Lee con tu voz de hoy, sin actuarla.",
      "Guarda el resultado en tu jardín y vuelve en un mes.",
    ],
    phrase: TRACKING_PHRASE,
    watch: "La línea de tu jardín, no una sola toma.",
    source: LOTHIAN_T,
  },
];

export function findExercise(id) {
  return EXERCISES.find((e) => e.id === id) ?? null;
}

/** Primero los que van con la meta, sin esconder ninguno. */
export function exercisesFor(goal) {
  if (goal === "explorar") return EXERCISES;
  const fits = (e) => e.goals.includes(goal);
  return [...EXERCISES.filter(fits), ...EXERCISES.filter((e) => !fits(e))];
}
