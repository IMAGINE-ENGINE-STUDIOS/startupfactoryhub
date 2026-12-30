/**
 * Draws the About page's 3D models out of Matrix code. Between two models the
 * points let go, become falling code, and settle into the next one.
 *
 * Plain WebGL, no three.js. Where WebGL cannot start (it fails in some
 * browsers with hardware acceleration on) the same models are drawn with fewer
 * characters on a normal 2D canvas, so nobody gets an empty or crashed page.
 */
import { buildSeeds, buildShapes, EXHAUST_LENGTH, SHAPE_NAMES } from "./codeShapes";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/{}[]=+*#%&$?!;:~^|_()ﾊﾐﾋ";
const ATLAS = 8;
const CAMERA = 5;
/** Half the height of the visible world at the model's depth. */
const HALF_H = 1.3;
const RAIN_COLUMNS = 64;

type Pose = { yaw: number; pitch: number; scale: number };
const POSES = [
  { yaw: 0, pitch: 0.12, scale: 1, spin: 0 },
  { yaw: 1.05, pitch: 0.12, scale: 1.02, spin: 0 },
  { yaw: 0.65, pitch: 0.5, scale: 1.08, spin: 0.1 },
  { yaw: 0.95, pitch: 0.35, scale: 0.88, spin: 0 },
  { yaw: -0.4, pitch: 0.2, scale: 0.95, spin: 0 },
  { yaw: 0.3, pitch: 0.08, scale: 0.92, spin: 0.35 },
];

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
uniform vec2 uOffset; uniform float uFit;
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
vec4 shade(float w) {
  vec3 deep = vec3(0.03, 0.50, 0.35), mint = vec3(0.30, 1.0, 0.80), gold = vec3(1.0, 0.68, 0.30);
  if (w > 2.5) { float f = fract(w + uTime * 0.55); return vec4(mix(gold, deep, smoothstep(0.05, 0.6, f)), 1.0 - f); }
  if (w > 1.5) return vec4(gold, 1.0);
  return vec4(mix(deep, mint, w), 0.5 + 0.5 * w);
}
void main() {
  float m = smoothstep(aSeed.x * 0.45, aSeed.x * 0.45 + 0.55, uMix);
  vec3 model = mix(pose(aFrom, uPoseFrom), pose(aTo, uPoseTo), m);
  vec4 col = mix(shade(aFrom.w), shade(aTo.w), m);
  float facing = smoothstep(-0.75, 0.75, model.z);
  col.a *= mix(0.10, 1.0, facing);
  col.rgb = mix(col.rgb, vec3(0.85, 1.0, 0.95), smoothstep(0.7, 1.1, model.z) * step(col.r, 0.9) * 0.35);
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
  vec4 rainCol = vec4(mix(vec3(0.03, 0.55, 0.38), vec3(0.75, 1.0, 0.92), smoothstep(0.93, 1.0, 1.0 - behind)), trail);

  float always = step(0.83, aSeed.w);
  float k = max(sin(3.14159 * m), 1.0 - smoothstep(aSeed.x * 0.5, aSeed.x * 0.5 + 0.5, uReveal));
  k = smoothstep(0.0, 0.8, k);
  rainCol.a *= mix(0.9, 0.6, always);
  k = max(k, always);
  vec3 p = mix(model, rain, k);
  col = mix(col, rainCol, k);

  float persp = ${CAMERA}.0 / (${CAMERA}.0 - p.z);
  gl_Position = vec4(p.x * persp / (${HALF_H.toFixed(1)} * uAspect), p.y * persp / ${HALF_H.toFixed(1)}, 0.0, 1.0);
  gl_PointSize = uPointSize * persp * mix(mix(0.72, 1.12, facing), 1.25, k);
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
  /** Which model is on stage: 1.5 is halfway between model 1 and model 2. */
  progress: number;
  reveal: number;
  yaw: number;
  pitch: number;
  offsetX: number;
  offsetY: number;
  fit: number;
}
interface Renderer {
  resize(width: number, height: number): void;
  draw(state: FrameState): void;
  /** Draw less. False when already at the minimum. */
  lighten(): boolean;
  destroy(): void;
}

const poseAt = (index: number, s: FrameState): Pose => {
  const p = POSES[index];
  // Models with a front swing around it; the others keep turning.
  const own = p.spin ? s.time * p.spin : Math.sin(s.time * 0.35) * 0.45;
  return { yaw: p.yaw + own + s.yaw, pitch: p.pitch + s.pitch, scale: p.scale };
};
const segment = (progress: number) => {
  const from = Math.min(SHAPE_NAMES.length - 2, Math.max(0, Math.floor(progress)));
  return { from, t: Math.min(1, Math.max(0, progress - from)) };
};

const createWebGL = (canvas: HTMLCanvasElement, small: boolean): Renderer | null => {
  const options = { alpha: true, antialias: false, depth: false, premultipliedAlpha: true };
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl", options) as WebGLRenderingContext | null;
  } catch {
    return null;
  }
  if (!gl) return null;
  const g = gl;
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
  const shapes = buildShapes(count);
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
  };

  const texture = g.createTexture();
  const paintAtlas = () => {
    g.bindTexture(g.TEXTURE_2D, texture);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, drawGlyphs(64, "#fff"));
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.generateMipmap(g.TEXTURE_2D);
  };
  paintAtlas();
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
  let bound = -1;
  return {
    resize,
    draw(s) {
      const { from, t } = segment(s.progress);
      if (bound !== from) {
        bind("aFrom", buffers[from]);
        bind("aTo", buffers[from + 1]);
        bound = from;
      }
      const a = poseAt(from, s);
      const b = poseAt(from + 1, s);
      g.uniform1f(at.time, s.time);
      g.uniform1f(at.mix, t);
      g.uniform1f(at.reveal, s.reveal);
      g.uniform1f(at.aspect, width / height);
      g.uniform1f(at.size, Math.max(6.5, height * s.fit * (small ? 0.0125 : 0.0108)) * dpr);
      g.uniform3f(at.from, a.yaw, a.pitch, a.scale);
      g.uniform3f(at.to, b.yaw, b.pitch, b.scale);
      g.uniform2f(at.offset, s.offsetX, s.offsetY);
      g.uniform1f(at.fit, s.fit);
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
      g.deleteProgram(program);
    },
  };
};

/** The same picture with fewer characters, on a 2D canvas. */
const create2D = (canvas: HTMLCanvasElement, small: boolean): Renderer | null => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let count = small ? 2200 : 5000;
  const shapes = buildShapes(count);
  const seeds = buildSeeds(count);
  const cell = 32;
  const inks = ["#0a8a62", "#2fd9a6", "#8dffe0", "#ffad4d"].map((c) => drawGlyphs(cell, c));
  let width = 1;
  let height = 1;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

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
      const { from, t } = segment(s.progress);
      const poseA = poseAt(from, s);
      const poseB = poseAt(from + 1, s);
      const aspect = width / height;
      const base = Math.max(9, height * s.fit * 0.0155);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < count; i++) {
        const n = i * 4;
        const [s0, s1, s2, s3] = [seeds[n], seeds[n + 1], seeds[n + 2], seeds[n + 3]];
        const m = smooth(s0 * 0.45, s0 * 0.45 + 0.55, t);
        const a = place(shapes[from], n, poseA, s.time);
        const b = m > 0 ? place(shapes[from + 1], n, poseB, s.time) : a;
        const z0 = mix(a.z, b.z, m);
        const facing = smooth(-0.75, 0.75, z0);
        let x = mix(a.x, b.x, m) * s.fit + s.offsetX;
        let y = mix(a.y, b.y, m) * s.fit + s.offsetY;
        let z = z0 * s.fit;
        let alpha = mix(a.alpha, b.alpha, m) * mix(0.08, 1, facing);
        let ink = m < 0.5 ? a.ink : b.ink;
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
          if (k > 0.5) ink = behind < 0.05 ? 2 : 1;
        }
        if (alpha < 0.03) continue;
        const persp = CAMERA / (CAMERA - z);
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
  destroy(): void;
}

/**
 * Runs the stage. `root` holds the page chapters: every descendant with a
 * data-shape attribute owns the model of the same position.
 */
export const startCodeField = (stage: HTMLElement, root: HTMLElement, playing: boolean): CodeField => {
  const chapters = Array.from(root.querySelectorAll<HTMLElement>("[data-shape]"));
  let small = stage.clientWidth < 768;
  let canvas: HTMLCanvasElement;
  let renderer: Renderer | null = null;

  const mount = (make: typeof createWebGL) => {
    renderer?.destroy();
    canvas?.remove();
    canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full";
    stage.prepend(canvas);
    renderer = make(canvas, small);
    if (renderer) renderer.resize(stage.clientWidth, stage.clientHeight);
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
  let visible = true;
  let slow = 0;
  let yaw = 0;
  let pitch = 0;
  let spin = 0;
  let drag: { id: number; x: number; y: number } | null = null;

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
    if (!renderer) return;
    const gap = last ? now - last : 16;
    const dt = Math.min(0.05, gap / 1000);
    last = now;
    const target = targetProgress();
    if (progress < 0) progress = target;
    if (playing) {
      time += dt;
      reveal = Math.min(1, reveal + dt / 1.9);
      progress += (target - progress) * Math.min(1, dt * 7);
      yaw += spin;
      spin *= Math.pow(0.04, dt);
      if (!drag) pitch *= Math.pow(0.35, dt);
      // Too slow for a while: draw less instead of making the page lag.
      slow = gap > 34 && gap < 1000 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 40) {
        renderer.lighten();
        slow = 0;
      }
    } else {
      // Paused or reduced motion: whole models only, no falling code.
      progress = Math.round(target);
      reveal = 1;
    }
    const aspect = stage.clientWidth / stage.clientHeight;
    const wide = stage.clientWidth >= 1024;
    // The model sits beside the text, and in the middle for the last chapter.
    const centred = smooth(SHAPE_NAMES.length - 1.8, SHAPE_NAMES.length - 1, progress);
    const rtl = document.documentElement.dir === "rtl" ? -1 : 1;
    renderer.draw({
      time,
      progress,
      reveal,
      yaw,
      pitch,
      offsetX: wide ? rtl * mix(aspect * HALF_H * 0.44, 0, centred) : 0,
      offsetY: wide ? mix(-0.06, 0.1, centred) : 0.5,
      fit: wide ? Math.min(0.94, aspect * 0.56) : Math.min(0.62, aspect * 1.08),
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
    small = stage.clientWidth < 768;
    renderer?.resize(stage.clientWidth, stage.clientHeight);
    wake();
  });
  resize.observe(stage);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && !document.hidden;
    wake();
  });
  seen.observe(root);
  const onVisibility = () => {
    visible = !document.hidden && root.getBoundingClientRect().bottom > 0;
    wake();
  };

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || (e.target as Element).closest("a, button, [data-copy]")) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (e.pointerType === "mouse") e.preventDefault();
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = (e.clientX - drag.x) * 0.006;
    yaw += dx;
    spin = playing ? dx * 0.6 : 0;
    pitch = Math.max(-0.9, Math.min(0.9, pitch + (e.clientY - drag.y) * 0.004));
    drag.x = e.clientX;
    drag.y = e.clientY;
    wake();
  };
  const onUp = () => {
    drag = null;
  };
  root.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("scroll", wake, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  wake();

  return {
    setPlaying(next) {
      playing = next;
      wake();
    },
    destroy() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      root.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", onVisibility);
      renderer?.destroy();
      canvas.remove();
    },
  };
};
