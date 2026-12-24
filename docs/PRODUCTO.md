# Crisantemo como producto

**Objetivo:** que una persona trans pueda practicar sola, en privado, la voz que quiere tener, y entender qué está cambiando. Sirve si después de dos tomas puede decir cuál de las dos cosas movió, el tono o la resonancia.

**Para quién:** mujeres trans, hombres trans y personas no binarias. La meta la elige cada quien; el producto no supone que más femenino es mejor.

## Iteración 1 (versión 0.2.0)

| ID | Requisito | Se verifica con |
|---|---|---|
| RF-01 | Elegir meta: explorar, femenina, andrógina o masculina. Cambia zona del medidor, consejos y orden de ejercicios; nunca el score | `backend/tests/test_feedback.py`, `lib/voice.test.js` |
| RF-02 | Ver tono y resonancia por separado en un mapa con zonas de voces reales | `components/voiceMap.js`, `REFERENCE_GROUPS` |
| RF-03 | Comparar la toma nueva con la anterior, de oído y en números | `compareTakes` en `lib/voice.test.js` |
| RF-04 | Siete ejercicios con pasos, frase y fuente | `content/exercises.test.js`, `docs/EJERCICIOS.md` |
| RF-05 | Historial opcional, con exportar y borrar | `lib/store.test.js` |
| RF-06 | Salir de la página al instante con un botón o Esc dos veces | `lib/quickExit.js` |
| RNF-01 | El historial nunca incluye audio ni sale del navegador | `lib/store.test.js` |
| RNF-02 | Contraste AA, texto de 12 px o más y sin scroll lateral a 360, 390, 844 y 1400 px | Auditoría en Chrome |
| RNF-03 | Con `prefers-reduced-motion` nada se mueve solo | `components/flower.js`, `theme.css` |

**Fuera de alcance:** cuentas, sincronización, comunidad, pagos, app móvil.

## Siguiente, en orden

1. Revisión de los textos por una terapeuta de voz y prueba con 3 a 5 personas trans con metas distintas.
2. Medir cuánto varía una misma persona entre tomas (`training/data/known_voices/`) para calibrar los umbrales de "casi igual", que hoy son estimados.
3. Publicar: HTTPS (el micrófono lo exige fuera de localhost), aviso de privacidad, límite de peticiones por IP y build estático en vez del servidor de desarrollo de Vite.
4. Instalable como PWA.

## Riesgos

| Riesgo | Qué lo dispara | Qué se hace |
|---|---|---|
| El modelo falla con voz actuada y desanima a alguien | Tono forzado sin resonancia | Aviso en portada; el mapa muestra las dos medidas aunque el score se equivoque |
| Alguien se lastima practicando | Forzar tono | Avisos de parar, recordatorio a los 5 minutos en vivo, ejercicios que no piden subir el tono |
| Alguien descubre que la persona practica | Dispositivo compartido | Guardado opcional, salida rápida, borrar todo, y decir claro que el historial del navegador no se borra |
