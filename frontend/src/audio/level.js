/** Nivel de voz de 0 a 1 a partir de un stream de micrófono. Solo mueve la
 *  flor: no es análisis acústico ni entra al score. */

/** Una voz hablada normal ronda 0.03 a 0.15 de RMS; se estira a 0-1. */
export function levelFromSamples(samples) {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.min(1, Math.sqrt(sum / samples.length) * 7);
}

export function createLevelMeter(stream) {
  const audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioContext.createMediaStreamSource(stream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  return {
    getLevel() {
      analyser.getFloatTimeDomainData(samples);
      return levelFromSamples(samples);
    },
    stop() {
      source.disconnect();
      audioContext.close().catch(() => {});
    },
  };
}
