/**
 * Draws the 3D models of the public pages out of Matrix code. Between
 * two models the points let go, become falling code, and settle into the next.
 * The "screen" model is a wall of characters that plays a video in relief.
 *
 * Plain WebGL, no three.js. Where WebGL cannot start (it fails in some
 * browsers with hardware acceleration on) the same models are drawn with fewer
 * characters on a normal 2D canvas, so nobody gets an empty or crashed page.
 */
import { buildSeeds, buildShapes, EXHAUST_LENGTH, type ShapeName } from "./codeShapes";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/{}[]=+*#%&$?!;:~^|_()ﾊﾐﾋ";
const ATLAS = 8;
const CAMERA = 5;
/** Half the height of the visible world at the model's depth. */
const HALF_H = 1.3;
const RAIN_COLUMNS = 64;

type Pose = { yaw: number; pitch: number; scale: number };
/** Models with spin 0 swing around their front; the others keep turning. */
const POSES: Record<ShapeName, Pose & { spin: number }> = {
  shares: { yaw: -0.55, pitch: 0.42, scale: 0.98, spin: 0 },
  screen: { yaw: 0, pitch: 0, scale: 1, spin: 0 },
  orb: { yaw: 0, pitch: 0.12, scale: 1, spin: 0 },
  brain: { yaw: 1.05, pitch: 0.12, scale: 1.02, spin: 0 },
  city: { yaw: 0.65, pitch: 0.5, scale: 1.08, spin: 0.1 },
  globe: { yaw: 0.95, pitch: 0.35, scale: 0.88, spin: 0 },
  growth: { yaw: -0.4, pitch: 0.2, scale: 0.95, spin: 0 },
  rocket: { yaw: 0.3, pitch: 0.08, scale: 0.92, spin: 0.35 },
  spacecraft: { yaw: -0.5, pitch: 0.55, scale: 0.92, spin: 0 },
  chip: { yaw: 0.7, pitch: 0.75, scale: 0.86, spin: 0.12 },
  quantum: { yaw: 0.2, pitch: 0.22, scale: 1, spin: 0.22 },
  ticket: { yaw: -0.4, pitch: 0.12, scale: 0.92, spin: 0 },
  lock: { yaw: 0.45, pitch: 0.14, scale: 1, spin: 0 },
  pages: { yaw: 0.5, pitch: 0.1, scale: 0.98, spin: 0 },
  trophy: { yaw: 0.3, pitch: 0.16, scale: 1, spin: 0.25 },
  network: { yaw: 0.2, pitch: 0.2, scale: 0.95, spin: 0.12 },
  cookie: { yaw: -0.3, pitch: 0.12, scale: 1.02, spin: 0 },
  summit: { yaw: 0.2, pitch: 0.42, scale: 0.98, spin: 0.14 },
  dish: { yaw: -0.25, pitch: 0.12, scale: 1, spin: 0 },
  book: { yaw: -0.3, pitch: 0.55, scale: 0.92, spin: 0 },
};
const VIDEO_ASPECT = 16 / 9;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const VERTEX = `
precision highp float;
attribute vec4 aFrom; attribute vec4 aTo; attribute vec4 aSeed;
uniform float uTime, uMix, uAspect, uPointSize, uReveal;
uniform vec3 uPoseFrom, uPoseTo;
uniform vec2 uOffset, uTilt; uniform float uFit, uHasVideo, uPush;
uniform vec3 uPointer, uShock; uniform sampler2D uVideo;
varying float vGlyph, vAlpha; varying vec3 vColor;

vec3 pose(vec4 p, vec3 o) {
  vec3 q = p.xyz;
  if (p.w > 2.5) {
    float f = fract(p.w + uTime * 0.55);
    q.xz *= 1.0 + f * 1.5;
    q.y -= f * ${EXHAUST_LENGTH.toFixed(2)};
  }
  float cy = cos(o.x), sy = sin(o.x), cp = cos(o.y), sp = sin(o.y);
  q = vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z);
  q = vec3(q.x, cp * q.y - sp * q.z, sp * q.y + cp * q.z);
  return q * o.z;
}
vec3 footage(vec2 at) {
  if (uHasVideo < 0.5) {
    float wave = sin(at.x * 5.0 + uTime * 0.4) * sin(at.y * 4.0 - uTime * 0.3 + at.x * 2.0);
    return vec3(0.02, 0.34, 0.24) * (0.5 + 0.5 * wave);
  }
  vec2 uv = uAspect > ${VIDEO_ASPECT.toFixed(4)} ? vec2(at.x, at.y * ${VIDEO_ASPECT.toFixed(4)} / uAspect) : vec2(at.x * uAspect / ${VIDEO_ASPECT.toFixed(4)}, at.y);
  return texture2D(uVideo, uv * 0.5 + 0.5).rgb;
}
// Much of the footage is night, so the shadows are lifted.
float light(vec3 c) { return pow(dot(c, vec3(0.3, 0.59, 0.11)), 0.62); }
vec3 wallAt(vec2 at, float lum) {
  vec3 q = vec3(at * vec2(uAspect, 1.0) * ${(1.3 * 1.08).toFixed(3)}, lum * 0.75 - 0.2);
  q.z += q.x * uTilt.x + q.y * uTilt.y;
  return (q - vec3(uOffset, 0.0)) / uFit;
}
vec4 wallShade(vec3 c, float lum) {
  vec3 ramp = mix(vec3(0.34, 0.12, 0.62), vec3(0.04, 0.62, 0.45), smoothstep(0.10, 0.42, lum));
  ramp = mix(ramp, vec3(0.55, 1.0, 0.86), smoothstep(0.35, 1.0, lum));
  return vec4(mix(ramp * 1.15, c * 1.6, 0.3), 0.12 + 0.88 * smoothstep(0.12, 0.62, lum));
}
vec4 shade(float w) {
  vec3 deep = vec3(0.03, 0.50, 0.35), mint = vec3(0.30, 1.0, 0.80), gold = vec3(1.0, 0.68, 0.30);
  if (w > 2.5) { float f = fract(w + uTime * 0.55); return vec4(mix(gold, deep, smoothstep(0.05, 0.6, f)), 1.0 - f); }
  if (w > 1.5) return vec4(gold, 1.0);
  return vec4(mix(deep, mint, w), 0.5 + 0.5 * w);
}
void main() {
  float m = smoothstep(aSeed.x * 0.45, aSeed.x * 0.45 + 0.55, uMix);
  vec3 a, b; vec4 ca, cb;
  if (aFrom.w > 4.5) { vec3 c = footage(aFrom.xy); a = wallAt(aFrom.xy, light(c)); ca = wallShade(c, light(c)); }
  else { a = pose(aFrom, uPoseFrom); ca = shade(aFrom.w); }
  if (aTo.w > 4.5) { vec3 c = footage(aTo.xy); b = wallAt(aTo.xy, light(c)); cb = wallShade(c, light(c)); }
  else { b = pose(aTo, uPoseTo); cb = shade(aTo.w); }
  vec3 model = mix(a, b, m);
  vec4 col = mix(ca, cb, m);
  float wall = mix(step(4.5, aFrom.w), step(4.5, aTo.w), m);
  float facing = mix(smoothstep(-0.75, 0.75, model.z), 1.0, wall);
  col.a *= mix(0.10, 1.0, facing);
  col.rgb = mix(col.rgb, vec3(0.85, 1.0, 0.95), smoothstep(0.7, 1.1, model.z) * step(col.r, 0.9) * 0.35 * (1.0 - wall));
  // Two lights: emerald from the front, neon purple from below on the left.
  float violet = smoothstep(-0.35, 0.55, dot(model, vec3(-0.62, -0.62, -0.30))) * step(max(aFrom.w, aTo.w), 1.5);
  col.rgb = mix(col.rgb, vec3(0.76, 0.28, 1.0) * (0.55 + 0.65 * max(col.g, col.b)), violet);
  model = model * uFit + vec3(uOffset, 0.0);

  float column = floor(aSeed.y * ${RAIN_COLUMNS}.0);
  float r1 = fract(sin(column * 12.9898) * 43758.5453), r2 = fract(sin(column * 78.233) * 12345.678);
  float depth = mix(-2.6, 0.9, r2);
  float spread = (${CAMERA}.0 - depth) / ${CAMERA}.0 * ${HALF_H.toFixed(1)} * 1.05;
  float row = floor(aSeed.z * 46.0) / 46.0;
  vec3 rain = vec3((column + 0.5) / ${RAIN_COLUMNS}.0 * 2.0 - 1.0, row * 2.0 - 1.0, 0.0) * vec3(uAspect, 1.0, 0.0) * spread;
  rain.z = depth;
  float behind = fract(row + uTime * (0.10 + 0.16 * r1) + r1 * 7.0);
  float trail = pow(1.0 - behind, 5.0);
  vec3 rainInk = mix(vec3(0.03, 0.55, 0.38), vec3(0.58, 0.22, 0.92), step(0.68, fract(r1 * 13.7)));
  vec4 rainCol = vec4(mix(rainInk, vec3(0.80, 0.97, 0.95), smoothstep(0.93, 1.0, 1.0 - behind)), trail);

  float always = step(0.83, aSeed.w);
  float k = max(sin(3.14159 * m), 1.0 - smoothstep(aSeed.x * 0.5, aSeed.x * 0.5 + 0.5, uReveal));
  k = smoothstep(0.0, 0.8, k);
  rainCol.a *= mix(0.9, 0.6, always);
  k = max(k, always);
  vec3 p = mix(model, rain, k);
  col = mix(col, rainCol, k);

  float persp = ${CAMERA}.0 / (${CAMERA}.0 - p.z);
  // The pointer pushes characters aside; a click sends a ring through them.
  vec2 away = p.xy * persp - uPointer.xy;
  float near = exp(-dot(away, away) / mix(0.05, 0.11, wall)) * uPointer.z;
  p.xy += normalize(away + 0.0001) * near * mix(uPush, uPush * 0.5, wall);
  p.z += near * 0.25 * uPush;
  col.a *= 1.0 - near * wall * 0.9;
  vec2 fromClick = p.xy * persp - uShock.xy;
  float ring = exp(-pow((length(fromClick) - uShock.z * 2.4) * 5.0, 2.0)) * exp(-uShock.z * 1.5) * step(0.0, uShock.z);
  p.xy += normalize(fromClick + 0.0001) * ring * 0.22;
  col.rgb += ring * vec3(0.35, 0.6, 0.5);
  gl_Position = vec4(p.x * persp / (${HALF_H.toFixed(1)} * uAspect), p.y * persp / ${HALF_H.toFixed(1)}, 0.0, 1.0);
  gl_PointSize = uPointSize * persp * mix(mix(mix(0.72, 1.12, facing), 1.0, wall), 1.25, k);
  vGlyph = mod(floor(aSeed.w * 997.0) + floor(uTime * (0.4 + aSeed.x * 2.2) + aSeed.z * 9.0) * 17.0, 64.0);
  vAlpha = col.a; vColor = col.rgb;
}`;

const FRAGMENT = `
precision mediump float;
uniform sampler2D uAtlas;
varying float vGlyph, vAlpha; varying vec3 vColor;
void main() {
  vec2 cell = vec2(mod(vGlyph, 8.0), floor(vGlyph / 8.0));
  float a = texture2D(uAtlas, (cell + gl_PointCoord) / 8.0).a * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor * a, a * 0.55);
}`;

const drawGlyphs = (size: number, color: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * ATLAS;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.font = `700 ${Math.round(size * 0.86)}px 'JetBrains Mono', ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  for (let i = 0; i < 64; i++)
    ctx.fillText(GLYPHS[i % GLYPHS.length], ((i % ATLAS) + 0.5) * size, (Math.floor(i / ATLAS) + 0.54) * size);
  return canvas;
};

export interface FrameState {
  time: number;
  /** The model on stage, the one it is turning into, and how far along it is. */
  from: number;
  to: number;
  t: number;
  reveal: number;
  yaw: number;
  pitch: number;
  offsetX: number;
  offsetY: number;
  fit: number;
  /** Pointer and click in world units; strength 0 or age -1 when there is none. */
  pointer: [number, number, number];
  shock: [number, number, number];
  tilt: [number, number];
}
interface Renderer {
  resize(width: number, height: number): void;
  draw(state: FrameState): void;
  /** Draw less. False when already at the minimum. */
  lighten(): boolean;
  destroy(): void;
}

const poseAt = (name: ShapeName, s: FrameState): Pose => {
  const p = POSES[name];
  const own = p.spin ? s.time * p.spin : Math.sin(s.time * 0.35) * 0.45;
  return { yaw: p.yaw + own + s.yaw, pitch: p.pitch + s.pitch, scale: p.scale };
};

interface Scene {
  shapes: readonly ShapeName[];
  small: boolean;
  aspect: number;
  video?: HTMLVideoElement | null;
}

const createWebGL = (canvas: HTMLCanvasElement, scene: Scene): Renderer | null => {
  const { shapes: names, small, video } = scene;
  const options = { alpha: true, antialias: false, depth: false, premultipliedAlpha: true };
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl", options) as WebGLRenderingContext | null;
  } catch {
    return null;
  }
  if (!gl) return null;
  const g = gl;
  // The video wall reads the picture in the vertex shader; a few old phones can't.
  if (video && !g.getParameter(g.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) return null;
  const program = g.createProgram();
  if (!program) return null;
  for (const [type, source] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = g.createShader(type);
    if (!shader) return null;
    g.shaderSource(shader, source);
    g.compileShader(shader);
    g.attachShader(program, shader);
  }
  g.linkProgram(program);
  if (!g.getProgramParameter(program, g.LINK_STATUS)) {
    console.warn("About 3D: shader failed, using the 2D version", g.getProgramInfoLog(program));
    return null;
  }
  g.useProgram(program);

  let count = small ? 9000 : 19000;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = 1;
  let height = 1;
  const shapes = buildShapes(count, names, scene.aspect);
  const buffers = [...shapes, buildSeeds(count)].map((data) => {
    const buffer = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
    return buffer;
  });
  const bind = (name: string, buffer: WebGLBuffer | null) => {
    const at = g.getAttribLocation(program, name);
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    g.enableVertexAttribArray(at);
    g.vertexAttribPointer(at, 4, g.FLOAT, false, 0, 0);
  };
  bind("aSeed", buffers[buffers.length - 1]);
  const u = (name: string) => g.getUniformLocation(program, name);
  const at = {
    time: u("uTime"), mix: u("uMix"), aspect: u("uAspect"), size: u("uPointSize"), reveal: u("uReveal"),
    from: u("uPoseFrom"), to: u("uPoseTo"), offset: u("uOffset"), fit: u("uFit"),
    tilt: u("uTilt"), pointer: u("uPointer"), push: u("uPush"), shock: u("uShock"), hasVideo: u("uHasVideo"),
  };

  const texture = g.createTexture();
  const paintAtlas = () => {
    g.bindTexture(g.TEXTURE_2D, texture);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, drawGlyphs(64, "#fff"));
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.generateMipmap(g.TEXTURE_2D);
  };
  paintAtlas();
  g.uniform1i(u("uAtlas"), 0);
  g.uniform1i(u("uVideo"), 1);
  const picture = g.createTexture();
  g.activeTexture(g.TEXTURE1);
  g.bindTexture(g.TEXTURE_2D, picture);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  for (const [key, value] of [
    [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR],
    [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
  ]) g.texParameteri(g.TEXTURE_2D, key, value);
  g.activeTexture(g.TEXTURE0);
  let shown = -1;
  let hasVideo = 0;
  const updatePicture = () => {
    if (!video || video.readyState < 2 || video.currentTime === shown) return;
    shown = video.currentTime;
    try {
      g.activeTexture(g.TEXTURE1);
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, video);
      hasVideo = 1;
    } catch {
      hasVideo = 0;
    }
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
    g.activeTexture(g.TEXTURE0);
  };
  let alive = true;
  document.fonts?.load("700 48px 'JetBrains Mono'").then(() => alive && paintAtlas()).catch(() => undefined);

  g.enable(g.BLEND);
  g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  g.clearColor(0, 0, 0, 0);

  const resize = (w: number, h: number) => {
    width = w;
    height = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g.viewport(0, 0, canvas.width, canvas.height);
  };
  let bound = "";
  return {
    resize,
    draw(s) {
      const pair = `${s.from}-${s.to}`;
      if (bound !== pair) {
        bind("aFrom", buffers[s.from]);
        bind("aTo", buffers[s.to]);
        bound = pair;
      }
      if (names[s.from] === "screen" || names[s.to] === "screen") updatePicture();
      const a = poseAt(names[s.from], s);
      const b = poseAt(names[s.to], s);
      g.uniform1f(at.time, s.time);
      g.uniform1f(at.mix, s.t);
      g.uniform1f(at.reveal, s.reveal);
      g.uniform1f(at.aspect, width / height);
      g.uniform1f(at.size, Math.max(6.5, height * s.fit * (small ? 0.0125 : 0.0108)) * dpr);
      g.uniform3f(at.from, a.yaw, a.pitch, a.scale);
      g.uniform3f(at.to, b.yaw, b.pitch, b.scale);
      g.uniform2f(at.offset, s.offsetX, s.offsetY);
      g.uniform1f(at.fit, s.fit);
      g.uniform2f(at.tilt, s.tilt[0], s.tilt[1]);
      g.uniform3f(at.pointer, ...s.pointer);
      g.uniform1f(at.push, 0.2);
      g.uniform3f(at.shock, ...s.shock);
      g.uniform1f(at.hasVideo, hasVideo);
      g.clear(g.COLOR_BUFFER_BIT);
      g.drawArrays(g.POINTS, 0, count);
    },
    lighten() {
      if (dpr > 1) dpr = 1;
      else if (count > 5000) count = Math.round(count * 0.6);
      else return false;
      resize(width, height);
      return true;
    },
    destroy() {
      alive = false;
      buffers.forEach((b) => g.deleteBuffer(b));
      g.deleteTexture(texture);
      g.deleteTexture(picture);
      g.deleteProgram(program);
    },
  };
};

/** The same picture with fewer characters, on a 2D canvas. */
const create2D = (canvas: HTMLCanvasElement, scene: Scene): Renderer | null => {
  const { shapes: names, small, video } = scene;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let count = small ? 2200 : 5000;
  const shapes = buildShapes(count, names, scene.aspect);
  const seeds = buildSeeds(count);
  const cell = 32;
  const inks = ["#0a8a62", "#2fd9a6", "#8dffe0", "#ffad4d", "#7a35b8", "#c266ff"].map((c) => drawGlyphs(cell, c));
  let width = 1;
  let height = 1;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  // A small copy of the current video frame, read as brightness.
  const grid = document.createElement("canvas");
  grid.width = 96;
  grid.height = 54;
  const gridCtx = video ? grid.getContext("2d", { willReadFrequently: true }) : null;
  let frameLight: Uint8ClampedArray | null = null;
  let sampled = -1;
  const samplePicture = () => {
    if (!gridCtx || !video || video.readyState < 2 || Math.abs(video.currentTime - sampled) < 0.07) return;
    sampled = video.currentTime;
    try {
      gridCtx.drawImage(video, 0, 0, 96, 54);
      frameLight = gridCtx.getImageData(0, 0, 96, 54).data;
    } catch {
      frameLight = null;
    }
  };
  const placeWall = (data: Float32Array, n: number, s: FrameState) => {
    const x = data[n];
    const y = data[n + 1];
    const aspect = width / height;
    const u = aspect > VIDEO_ASPECT ? x : (x * aspect) / VIDEO_ASPECT;
    const v = aspect > VIDEO_ASPECT ? (y * VIDEO_ASPECT) / aspect : y;
    let light = 0.15 + 0.15 * Math.sin(x * 5 + s.time * 0.4) * Math.sin(y * 4 - s.time * 0.3);
    if (frameLight) {
      const px = Math.min(95, Math.max(0, Math.floor((u * 0.5 + 0.5) * 96)));
      const py = Math.min(53, Math.max(0, Math.floor((0.5 - v * 0.5) * 54)));
      const i = (py * 96 + px) * 4;
      light = Math.pow((frameLight[i] * 0.3 + frameLight[i + 1] * 0.59 + frameLight[i + 2] * 0.11) / 255, 0.62);
    }
    const wx = x * aspect * HALF_H * 1.08;
    const wy = y * HALF_H * 1.08;
    return {
      x: (wx - s.offsetX) / s.fit,
      y: (wy - s.offsetY) / s.fit,
      z: (light * 0.75 - 0.2 + wx * s.tilt[0] + wy * s.tilt[1]) / s.fit,
      ink: light > 0.6 ? 2 : light > 0.25 ? 1 : 0,
      alpha: 0.12 + 0.88 * smooth(0.12, 0.62, light),
    };
  };

  const place = (data: Float32Array, n: number, o: Pose, time: number) => {
    let x = data[n];
    let y = data[n + 1];
    let z = data[n + 2];
    const w = data[n + 3];
    let ink = w > 1.5 ? 3 : w > 0.75 ? 2 : w > 0.3 ? 1 : 0;
    let alpha = w > 1.5 ? 1 : 0.5 + 0.5 * w;
    if (w > 2.5) {
      const f = (w + time * 0.55) % 1;
      x *= 1 + f * 1.5;
      z *= 1 + f * 1.5;
      y -= f * EXHAUST_LENGTH;
      ink = f < 0.4 ? 3 : 1;
      alpha = 1 - f;
    }
    const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch);
    const x1 = cy * x + sy * z;
    const z1 = -sy * x + cy * z;
    return { x: x1 * o.scale, y: (cp * y - sp * z1) * o.scale, z: (sp * y + cp * z1) * o.scale, ink, alpha };
  };

  return {
    resize(w, h) {
      width = w;
      height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    },
    draw(s) {
      const { from, to, t } = s;
      const poseA = poseAt(names[from], s);
      const poseB = poseAt(names[to], s);
      const wallA = names[from] === "screen";
      const wallB = names[to] === "screen";
      if (wallA || wallB) samplePicture();
      const aspect = width / height;
      const base = Math.max(9, height * s.fit * 0.0155);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < count; i++) {
        const n = i * 4;
        const [s0, s1, s2, s3] = [seeds[n], seeds[n + 1], seeds[n + 2], seeds[n + 3]];
        const m = smooth(s0 * 0.45, s0 * 0.45 + 0.55, t);
        const a = wallA ? placeWall(shapes[from], n, s) : place(shapes[from], n, poseA, s.time);
        const b = m <= 0 ? a : wallB ? placeWall(shapes[to], n, s) : place(shapes[to], n, poseB, s.time);
        const wall = mix(wallA ? 1 : 0, wallB ? 1 : 0, m);
        const z0 = mix(a.z, b.z, m);
        const facing = mix(smooth(-0.75, 0.75, z0), 1, wall);
        let x = mix(a.x, b.x, m) * s.fit + s.offsetX;
        let y = mix(a.y, b.y, m) * s.fit + s.offsetY;
        let z = z0 * s.fit;
        let alpha = mix(a.alpha, b.alpha, m) * mix(0.08, 1, facing);
        let ink = m < 0.5 ? a.ink : b.ink;
        // The purple light, as in the WebGL version.
        if (ink < 3 && wall < 0.5) {
          const violet = smooth(-0.35, 0.55, -0.62 * mix(a.x, b.x, m) - 0.62 * mix(a.y, b.y, m) - 0.3 * z0);
          if (violet > 0.15 + s2 * 0.6) ink = ink > 0 ? 5 : 4;
        }
        const always = s3 > 0.83;
        const arriving = 1 - smooth(s0 * 0.5, s0 * 0.5 + 0.5, s.reveal);
        const k = always ? 1 : smooth(0, 0.8, Math.max(Math.sin(Math.PI * m), arriving));
        if (k > 0) {
          const column = Math.floor(s1 * RAIN_COLUMNS);
          const speed = (column * 0.618) % 1;
          const row = Math.floor(s2 * 46) / 46;
          const behind = (row + s.time * (0.1 + 0.16 * speed) + speed * 7) % 1;
          x = mix(x, ((column + 0.5) / RAIN_COLUMNS * 2 - 1) * aspect * HALF_H, k);
          y = mix(y, (row * 2 - 1) * HALF_H, k);
          z = mix(z, 0, k);
          alpha = mix(alpha, Math.pow(1 - behind, 5) * (always ? 0.6 : 0.9), k);
          if (k > 0.5) ink = behind < 0.05 ? 2 : (speed * 13.7) % 1 > 0.68 ? 5 : 1;
        }
        if (alpha < 0.03) continue;
        const persp = CAMERA / (CAMERA - z);
        if (s.pointer[2] > 0) {
          const dx = x * persp - s.pointer[0];
          const dy = y * persp - s.pointer[1];
          const d2 = dx * dx + dy * dy;
          const near = Math.exp(-d2 / mix(0.05, 0.11, wall)) * s.pointer[2];
          const d = Math.sqrt(d2) + 0.0001;
          x += (dx / d) * near * 0.2;
          y += (dy / d) * near * 0.2;
          alpha *= 1 - near * wall * 0.9;
        }
        const size = base * persp;
        const glyph = (Math.floor(s3 * 997) + Math.floor(s.time * (0.4 + s0 * 2.2) + s2 * 9) * 17) % 64;
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(
          inks[ink], (glyph % ATLAS) * cell, Math.floor(glyph / ATLAS) * cell, cell, cell,
          width / 2 + (x * persp * height) / (2 * HALF_H) - size / 2,
          height / 2 - (y * persp * height) / (2 * HALF_H) - size / 2, size, size,
        );
      }
    },
    lighten() {
      if (count <= 900) return false;
      count = Math.round(count * 0.65);
      return true;
    },
    destroy: () => undefined,
  };
};

export interface CodeField {
  setPlaying(playing: boolean): void;
  /** Turn into the model at this position. Only for fields without chapters. */
  select(index: number): void;
  destroy(): void;
}

export interface CodeFieldOptions {
  shapes: readonly ShapeName[];
  playing: boolean;
  /** Footage for the "screen" model. */
  video?: HTMLVideoElement | null;
  /** Layer over the footage; --lens-x and --lens-y follow the pointer. */
  veil?: HTMLElement | null;
}

/**
 * Runs a stage. In `root`, every element with a data-shape attribute is a
 * chapter that owns the model of the same position, and scrolling moves
 * between them. Without chapters the model fills the stage and select() changes it.
 */
export const startCodeField = (stage: HTMLElement, root: HTMLElement, options: CodeFieldOptions): CodeField => {
  const { shapes, video, veil } = options;
  let playing = options.playing;
  const chapters = Array.from(root.querySelectorAll<HTMLElement>("[data-shape]"));
  let canvas: HTMLCanvasElement;
  let renderer: Renderer | null = null;

  const mount = (make: typeof createWebGL) => {
    renderer?.destroy();
    canvas?.remove();
    canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full";
    stage.append(canvas);
    renderer = make(canvas, {
      shapes,
      small: stage.clientWidth < 768,
      aspect: stage.clientWidth / Math.max(1, stage.clientHeight),
      video,
    });
    renderer?.resize(stage.clientWidth, stage.clientHeight);
    return renderer !== null;
  };
  const onLost = (event: Event) => {
    event.preventDefault();
    mount(create2D);
    wake();
  };
  if (mount(createWebGL)) canvas!.addEventListener("webglcontextlost", onLost);
  else mount(create2D);

  let frame = 0;
  let last = 0;
  let time = 4;
  let reveal = playing ? 0 : 1;
  let progress = -1;
  let change = { from: 0, to: 0, t: 0 };
  let visible = true;
  let slow = 0;
  let yaw = 0;
  let pitch = 0;
  let spin = 0;
  let drag: { id: number; x: number; y: number; moved: number } | null = null;
  // Pointer and click, in world units, and how strongly the pointer pushes.
  let pointer = { x: 0, y: 0, on: false };
  let push = 0;
  let lens = { x: 0.5, y: 0.5 };
  let tilt: [number, number] = [0, 0];
  let shock: [number, number, number] = [0, 0, -1];

  const syncVideo = () => {
    if (!video) return;
    const wanted = playing && visible && (progress < 0 || (shapes[0] === "screen" && progress < 1));
    if (wanted && video.paused) video.play().catch(() => undefined);
    if (!wanted && !video.paused) video.pause();
  };

  const targetProgress = () => {
    const middle = window.innerHeight / 2;
    const centres = chapters.map((c) => {
      const box = c.getBoundingClientRect();
      return box.top + box.height / 2;
    });
    if (middle <= centres[0]) return 0;
    for (let i = 0; i < centres.length - 1; i++) {
      if (middle < centres[i + 1]) {
        const t = (middle - centres[i]) / (centres[i + 1] - centres[i]);
        return i + smooth(0.24, 0.76, t);
      }
    }
    return centres.length - 1;
  };

  const tick = (now: number) => {
    frame = 0;
    if (!renderer || !stage.clientHeight) return;
    const gap = last ? now - last : 16;
    const dt = Math.min(0.05, gap / 1000);
    last = now;
    if (playing) {
      time += dt;
      reveal = Math.min(1, reveal + dt / 1.9);
      yaw += spin;
      spin *= Math.pow(0.04, dt);
      if (!drag) pitch *= Math.pow(0.35, dt);
      push += ((pointer.on ? 1 : 0) - push) * Math.min(1, dt * 6);
      if (shock[2] >= 0) shock[2] = shock[2] > 3 ? -1 : shock[2] + dt;
      // Too slow for a while: draw less instead of making the page lag.
      slow = gap > 34 && gap < 1000 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 40) {
        renderer.lighten();
        slow = 0;
      }
    } else {
      // Paused or reduced motion: whole models only, no falling code.
      reveal = 1;
      push = 0;
      shock[2] = -1;
    }
    if (chapters.length) {
      const target = targetProgress();
      if (!playing) progress = Math.round(target);
      else progress = progress < 0 ? target : progress + (target - progress) * Math.min(1, dt * 7);
      const from = Math.min(shapes.length - 2, Math.max(0, Math.floor(progress)));
      change = { from, to: from + 1, t: Math.min(1, Math.max(0, progress - from)) };
    } else if (change.t < 1) {
      change.t = playing ? Math.min(1, change.t + dt / 1.15) : 1;
    }
    syncVideo();

    const { from, to, t } = change;
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const aspect = width / height;
    if (video) {
      const share = mix(shapes[from] === "screen" ? 1 : 0, shapes[to] === "screen" ? 1 : 0, smooth(0, 0.6, t));
      video.style.opacity = String(share);
      if (veil) {
        // With no mouse over the page, the clear spot wanders by itself.
        const aimX = pointer.on ? pointer.x / (2 * HALF_H * aspect) + 0.5 : 0.68 + Math.sin(time * 0.31) * 0.16;
        const aimY = pointer.on ? 0.5 - pointer.y / (2 * HALF_H) : 0.44 + Math.sin(time * 0.43) * 0.16;
        const ease = Math.min(1, dt * (pointer.on ? 9 : 1.6));
        lens = { x: mix(lens.x, aimX, ease), y: mix(lens.y, aimY, ease) };
        veil.style.setProperty("--lens-x", `${lens.x * 100}%`);
        veil.style.setProperty("--lens-y", `${lens.y * 100}%`);
        veil.style.opacity = String(share);
      }
      const wantTilt = pointer.on ? [pointer.x * 0.07, pointer.y * 0.07] : [Math.sin(time * 0.3) * 0.06, 0];
      tilt = [mix(tilt[0], wantTilt[0], Math.min(1, dt * 3)), mix(tilt[1], wantTilt[1], Math.min(1, dt * 3))];
    }

    const wide = width >= 1024;
    const solo = !chapters.length;
    // The model sits beside the text; the rocket stands in the middle.
    const centred = mix(shapes[from] === "rocket" ? 1 : 0, shapes[to] === "rocket" ? 1 : 0, smooth(0.2, 1, t));
    const rtl = document.documentElement.dir === "rtl" ? -1 : 1;
    const lensWorld: [number, number, number] = [pointer.x, pointer.y, push];
    renderer.draw({
      time,
      from,
      to,
      t,
      reveal,
      yaw,
      pitch,
      offsetX: wide && !solo ? rtl * mix(aspect * HALF_H * 0.44, 0, centred) : 0,
      offsetY: solo ? 0 : wide ? mix(-0.06, 0.1, centred) : 0.5,
      fit: solo
        ? Math.min(1.02, aspect * 1.02)
        : wide
          ? Math.min(0.94, aspect * 0.56)
          : Math.min(0.62, aspect * 1.08),
      pointer: lensWorld,
      shock,
      tilt,
    });
    if (playing && visible) frame = requestAnimationFrame(tick);
  };
  function wake() {
    if (!frame && visible) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  const resize = new ResizeObserver(() => {
    renderer?.resize(stage.clientWidth, stage.clientHeight);
    wake();
  });
  resize.observe(stage);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && !document.hidden;
    syncVideo();
    wake();
  });
  seen.observe(root);
  const onVisibility = () => {
    const box = root.getBoundingClientRect();
    visible = !document.hidden && box.bottom > 0 && box.top < window.innerHeight;
    syncVideo();
    wake();
  };

  const toWorld = (e: PointerEvent) => {
    const box = stage.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width - 0.5) * 2 * HALF_H * (box.width / box.height),
      y: (0.5 - (e.clientY - box.top) / box.height) * 2 * HALF_H,
    };
  };
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || (e.target as Element).closest("a, button, [data-copy]")) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    if (e.pointerType === "mouse") e.preventDefault();
  };
  const onHover = (e: PointerEvent) => {
    if (e.pointerType === "mouse") pointer = { ...toWorld(e), on: true };
  };
  const onLeave = () => {
    pointer.on = false;
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = (e.clientX - drag.x) * 0.006;
    yaw += dx;
    spin = playing ? dx * 0.6 : 0;
    pitch = Math.max(-0.9, Math.min(0.9, pitch + (e.clientY - drag.y) * 0.004));
    drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
    drag.x = e.clientX;
    drag.y = e.clientY;
    wake();
  };
  const onUp = (e: PointerEvent) => {
    if (drag && drag.id === e.pointerId && drag.moved < 6 && e.type === "pointerup" && playing) {
      const at = toWorld(e);
      shock = [at.x, at.y, 0];
    }
    drag = null;
  };
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointermove", onHover);
  root.addEventListener("pointerleave", onLeave);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("scroll", wake, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  video?.addEventListener("loadeddata", wake);
  wake();

  return {
    setPlaying(next) {
      playing = next;
      syncVideo();
      wake();
    },
    select(index) {
      const now = change.t > 0.5 ? change.to : change.from;
      if (index === change.to) return;
      change = { from: now, to: index, t: 0 };
      wake();
    },
    destroy() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onHover);
      root.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", onVisibility);
      video?.removeEventListener("loadeddata", wake);
      renderer?.destroy();
      canvas.remove();
    },
  };
};
