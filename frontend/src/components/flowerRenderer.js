/**
 * Dibuja el crisantemo en WebGL: cada pétalo es una cinta que nace del centro,
 * se arquea y mete la punta. El navegador limita cuántos contextos WebGL puede
 * haber, así que toda la app comparte uno y copia el resultado al canvas 2D
 * de cada flor.
 */
const SEGMENTS = 16; // a lo largo del pétalo
const COLUMNS = 4; // a lo ancho
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
export const LEVELS = 8;

const VERTEX = `
precision highp float;
attribute vec4 aPetal; // u (0 centro, 1 orilla), ángulo, dos azares
attribute vec2 aGrid;  // s a lo largo, x a lo ancho
uniform float uOpen, uTime, uWidth, uScale;
uniform float uLevels[${LEVELS}];
uniform vec2 uTilt;
varying vec3 vNormal;
varying vec4 vPetal; // s, x, u, azar
varying float vHeight;

float levelAt(float u) {
  float at = u * ${(LEVELS - 1).toFixed(1)}, sum = 0.0;
  for (int i = 0; i < ${LEVELS}; i++) sum += uLevels[i] * max(0.0, 1.0 - abs(at - float(i)));
  return sum;
}

void main() {
  float u = aPetal.x, s = aGrid.x, x = aGrid.y;
  vec2 rnd = aPetal.zw;
  float level = levelAt(u);
  // Los de afuera se sueltan primero, como en la flor de verdad.
  float open = clamp(uOpen * 1.7 - (1.0 - u) * 0.7, 0.0, 1.0);
  open = 1.0 - pow(1.0 - open, 3.0);

  float len = mix(0.34, 0.98, pow(u, 0.8)) * (1.0 + (rnd.x - 0.5) * 0.2) * mix(0.55, 1.0, open);
  float breath = 0.03 * sin(uTime * 0.9 - u * 4.0 + rnd.y * 2.0);
  // Elevación del pétalo: cómo sale, cuánto se arquea y cuánto mete la punta.
  float e0 = mix(1.35, mix(1.15, -0.12, pow(u, 0.75)) + breath - level * 0.3, open);
  float bend = mix(0.9, mix(1.3, 0.1, u), open) - level * 0.35;
  float curl = mix(0.7, mix(0.9, 0.5 + 1.7 * rnd.y * rnd.y, u), open) - level * 0.5;
  float sway = (rnd.x - 0.5) * 0.55 * u;

  vec3 p = vec3(0.09 * sqrt(u), 0.0, 0.16 * (1.0 - u));
  float e = e0, a = 0.0, stepLen = s / 12.0;
  for (int i = 0; i < 12; i++) {
    float t = (float(i) + 0.5) * stepLen;
    e = e0 + bend * t + curl * t * t * t * t;
    a = sway * t * t;
    p += vec3(cos(e) * cos(a), cos(e) * sin(a), sin(e)) * len * stepLen;
  }
  e = e0 + bend * s + curl * s * s * s * s;
  a = sway * s * s;

  float body = mix(0.42, 1.0, smoothstep(0.0, 0.62, s));
  float tip = s < 0.68 ? 1.0 : sqrt(max(0.0, 1.0 - pow((s - 0.68) / 0.32, 2.2)));
  float width = uWidth * mix(0.75, 1.0, u) * (0.88 + 0.24 * rnd.y) * body * tip;
  vec3 side = vec3(-sin(a), cos(a), 0.0);
  vec3 normal = vec3(-sin(e) * cos(a), -sin(e) * sin(a), cos(e));
  float cup = 0.55; // acanalado
  p += side * x * width + normal * cup * width * x * x;
  normal = normalize(normal - side * 2.0 * cup * x);

  float ca = cos(aPetal.y), sa = sin(aPetal.y);
  mat3 around = mat3(ca, sa, 0.0, -sa, ca, 0.0, 0.0, 0.0, 1.0);
  float cx = cos(uTilt.y), sx = sin(uTilt.y), cy = cos(uTilt.x), sy = sin(uTilt.x);
  mat3 view = mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx) * mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
  vHeight = p.z;
  p = view * around * p;
  vNormal = view * around * normal;
  vPetal = vec4(s, x, u, rnd.x);
  float near = 1.0 / (1.0 - p.z * 0.16);
  gl_Position = vec4(p.xy * uScale * near, -p.z * 0.5, 1.0);
}`;

const FRAGMENT = `
precision highp float;
uniform vec3 uInner[3], uOuter[3]; // sombra, cuerpo, luz
varying vec3 vNormal;
varying vec4 vPetal;
varying float vHeight;

void main() {
  float s = vPetal.x, x = vPetal.y, u = vPetal.z;
  vec3 n = normalize(vNormal);
  // Voltea la normal del revés poco a poco: de golpe deja bordes dentados.
  float face = smoothstep(-0.35, 0.35, n.z);
  n = normalize(vec3(n.xy * (face * 2.0 - 1.0), abs(n.z) + 0.08));
  float light = 0.5 + 0.5 * dot(n, normalize(vec3(-0.5, 0.62, 0.6)));
  // Entre pétalos llega menos luz: oscurece la base y lo que queda hundido.
  float depth = smoothstep(0.02, 0.8, s) * mix(0.72, 1.0, smoothstep(-0.1, 0.45, vHeight));
  float grooves = 0.05 * sin(x * 13.0 + vPetal.w * 6.0) * (1.0 - s * 0.7);
  float shade = light * mix(0.22, 1.0, depth) + grooves + (vPetal.w - 0.5) * 0.08;
  shade += 0.05 * (1.0 - face); // el revés del pétalo es más pálido
  float outer = smoothstep(0.3, 0.62, u + (vPetal.w - 0.5) * 0.16);
  vec3 dark = mix(uInner[0], uOuter[0], outer);
  vec3 body = mix(uInner[1], uOuter[1], outer);
  vec3 lit = mix(uInner[2], uOuter[2], outer);
  vec3 color = mix(dark, body, smoothstep(0.08, 0.62, shade));
  color = mix(color, lit, smoothstep(0.58, 0.98, shade));
  gl_FragColor = vec4(color, 1.0);
}`;

// Azar estable: la misma flor sale igual cada vez.
function hash(i, salt) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function buildMesh(count) {
  const vertices = [];
  const indices = [];
  for (let i = 0; i < count; i++) {
    const petal = [(i + 0.5) / count, i * GOLDEN_ANGLE, hash(i + 1, 1), hash(i + 1, 2)];
    const first = i * (SEGMENTS + 1) * (COLUMNS + 1);
    for (let r = 0; r <= SEGMENTS; r++) {
      // Más cortes cerca de la punta, que es donde está la curva.
      const s = 1 - (1 - r / SEGMENTS) ** 1.6;
      for (let c = 0; c <= COLUMNS; c++) {
        vertices.push(...petal, s, (c / COLUMNS) * 2 - 1);
        if (r === SEGMENTS || c === COLUMNS) continue;
        const v = first + r * (COLUMNS + 1) + c;
        const below = v + COLUMNS + 1;
        indices.push(v, v + 1, below, v + 1, below + 1, below);
      }
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

function createRenderer() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { antialias: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("La flor no se pudo dibujar en WebGL:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const uniform = Object.fromEntries(
    ["uOpen", "uTime", "uWidth", "uScale", "uLevels", "uTilt", "uInner", "uOuter"].map((n) => [n, gl.getUniformLocation(program, n)]),
  );
  const meshes = new Map();

  function useMesh(count) {
    if (!meshes.has(count)) {
      const { vertices, indices } = buildMesh(count);
      const mesh = { vertices: gl.createBuffer(), indices: gl.createBuffer(), size: indices.length };
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertices);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      meshes.set(count, mesh);
    }
    const mesh = meshes.get(count);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
    for (const [name, size, offset] of [["aPetal", 4, 0], ["aGrid", 2, 16]]) {
      const at = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 24, offset);
    }
    return mesh.size;
  }

  // Si el sistema suelta la GPU, el siguiente cuadro arma todo de nuevo.
  canvas.addEventListener("webglcontextlost", () => { renderer = undefined; }, { once: true });

  return function render(target, { petals, width, inner, outer, open, time, levels, tilt }) {
    const size = Math.min(target.width, target.height);
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const count = useMesh(petals);
    gl.uniform1f(uniform.uOpen, open);
    gl.uniform1f(uniform.uTime, time);
    gl.uniform1f(uniform.uWidth, width);
    gl.uniform1f(uniform.uScale, 0.88);
    gl.uniform1fv(uniform.uLevels, levels);
    gl.uniform2fv(uniform.uTilt, tilt);
    gl.uniform3fv(uniform.uInner, inner.flat().map((v) => v / 255));
    gl.uniform3fv(uniform.uOuter, outer.flat().map((v) => v / 255));
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    const ctx = target.getContext("2d");
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(canvas, (target.width - size) / 2, (target.height - size) / 2);
  };
}

/** Sin WebGL: una flor de trazos, para que el color del score se siga viendo. */
function renderStrokes(target, { inner, outer, open }) {
  const ctx = target.getContext("2d");
  const size = Math.min(target.width, target.height);
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.save();
  ctx.translate(target.width / 2, target.height / 2);
  ctx.lineCap = "round";
  ctx.lineWidth = size * 0.035;
  for (let i = 90; i > 0; i--) {
    const u = i / 90;
    const reach = size * 0.45 * open * Math.sqrt(u);
    ctx.strokeStyle = `rgb(${(u > 0.45 ? outer : inner)[i % 3 ? 1 : 2].join(",")})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(i * GOLDEN_ANGLE) * reach, Math.sin(i * GOLDEN_ANGLE) * reach);
    ctx.stroke();
  }
  ctx.restore();
}

let renderer;
export function renderFlower(target, options) {
  if (!target.width || !target.height) return;
  if (renderer === undefined) renderer = createRenderer();
  (renderer ?? renderStrokes)(target, options);
}
