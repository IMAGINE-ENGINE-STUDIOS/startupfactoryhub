/**
 * Point clouds for the 3D models of the public pages. Each model is a flat list of
 * x, y, z, tone. tone 0-1 runs from deep emerald to bright mint, 2 is the gold
 * of the logo's filament, 3-4 marks rocket exhaust, which the renderers move, and
 * 5 marks the video wall, where x and y are the place on the screen (-1 to 1).
 * Points are in random order, so any prefix of a cloud is a thinner whole model.
 */
export type ShapeName =
  | "shares"
  | "screen" | "orb" | "brain" | "city" | "globe" | "growth" | "rocket"
  | "spacecraft" | "chip" | "quantum" | "ticket" | "lock" | "pages" | "trophy" | "network"
  | "cookie" | "summit" | "dish" | "book";

export const EXHAUST_LENGTH = 1.1;
export const EXHAUST_TOP = -0.62;

type Point = [number, number, number, number];
type Rng = () => number;

const mulberry = (seed: number): Rng => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const onSphere = (r: Rng): [number, number, number] => {
  const y = r() * 2 - 1;
  const a = r() * Math.PI * 2;
  const s = Math.sqrt(1 - y * y);
  return [s * Math.cos(a), y, s * Math.sin(a)];
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** The logo: an emerald sphere with a gold filament, held by woven ribbons. */
const orb = (r: Rng): Point => {
  const pick = r();
  if (pick < 0.3) {
    const [x, y, z] = onSphere(r);
    const light = clamp01(x * -0.45 + y * 0.6 + z * 0.55);
    return [x * 0.6, y * 0.6, z * 0.6, 0.1 + light * light * 0.9];
  }
  if (pick < 0.37) {
    const t = r() * 2 - 1;
    const x = t * 0.6;
    const y = Math.sin(t * 2.6) * 0.26 + (r() - 0.5) * 0.025;
    const z = Math.sqrt(Math.max(0, 0.42 - x * x - y * y));
    return [x, y, (r() < 0.7 ? 1 : -1) * z, 2];
  }
  // Ribbon: a closed curve woven around the sphere, with a width across it.
  const t = r() * Math.PI * 2;
  const at = (u: number): [number, number, number] => {
    const lat = 0.95 * Math.sin(3 * u);
    const lon = 2 * u;
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  };
  const p = at(t);
  const q = at(t + 0.01);
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const side = [p[1] * d[2] - p[2] * d[1], p[2] * d[0] - p[0] * d[2], p[0] * d[1] - p[1] * d[0]];
  const len = Math.hypot(side[0], side[1], side[2]);
  const edge = r() < 0.35;
  const across = edge ? (r() < 0.5 ? -1 : 1) : r() * 2 - 1;
  const w = (across * (0.17 + 0.05 * Math.sin(3 * t))) / len;
  const v = [p[0] + side[0] * w, p[1] + side[1] * w, p[2] + side[2] * w];
  const k = (0.98 + 0.07 * Math.cos(3 * t)) / Math.hypot(v[0], v[1], v[2]);
  return [v[0] * k, v[1] * k, v[2] * k, edge ? 0.95 : 0.25 + 0.35 * Math.abs(across)];
};

/** Two folded hemispheres, cerebellum and stem. Points sit on the ridges only. */
const brain = (r: Rng): Point => {
  const pick = r();
  if (pick < 0.1) {
    const [x, y, z] = onSphere(r);
    const band = Math.round(y * 6) / 6;
    return [x * 0.42, -0.42 + band * 0.2, -0.56 + z * 0.3, 0.45];
  }
  if (pick < 0.14) {
    const a = r() * Math.PI * 2;
    const h = r();
    const rad = 0.13 - h * 0.04;
    return [Math.cos(a) * rad, -0.42 - h * 0.5, -0.24 + Math.sin(a) * rad - h * 0.12, 0.3];
  }
  for (;;) {
    const [x, y, z] = onSphere(r);
    const s = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const fold = Math.sin(
      10 * z + 3.4 * Math.sin(6.5 * y + 2 * ax + s) + 2.8 * Math.sin(6 * ax - 5 * y + 5 * z) + 6 * y,
    );
    if (fold < -0.15 && r() > 0.06) continue;
    const bulge = 1 + 0.05 * fold;
    const under = y < 0 ? 0.62 : 0.82;
    const front = z > 0 ? 0.92 : 1;
    const gold = Math.sin(3.1 * z + s) * Math.sin(4.3 * y + 1) > 0.86;
    return [
      s * (0.045 + ax * 0.6 * bulge),
      0.08 + y * under * bulge,
      z * front * bulge,
      gold ? 2 : clamp01(0.2 + fold * 0.7),
    ];
  }
};

/** A small world under construction: ground grid, towers, one selected in gold. */
const buildCity = () => {
  const r = mulberry(11);
  const towers: { x: number; z: number; w: number; h: number; gold: boolean }[] = [];
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      const far = Math.hypot(i, j);
      if (far > 3.7 || (r() < 0.16 && far > 1)) continue;
      const h = 0.14 + Math.pow(r(), 1.6) * 0.75 * (1.25 - far / 4.4) + (far < 1.5 ? 0.3 : 0);
      towers.push({ x: i * 0.27, z: j * 0.27, w: 0.085 + r() * 0.025, h, gold: i === 1 && j === 1 });
    }
  return towers;
};
const towers = buildCity();
const city = (r: Rng): Point => {
  const ground = -0.42;
  if (r() < 0.16) {
    const line = (Math.round(r() * 8) - 4) * 0.27 + 0.135;
    const along = (r() * 2 - 1) * 1.15;
    return r() < 0.5 ? [line, ground, along, 0.15] : [along, ground, line, 0.15];
  }
  let b = towers[Math.floor(r() * towers.length)];
  // Taller towers have more surface, so they get more points.
  while (r() > 0.25 + b.h) b = towers[Math.floor(r() * towers.length)];
  if (r() < 0.05) b = towers.find((t) => t.gold) ?? b;
  const sx = r() < 0.5 ? -1 : 1;
  const sz = r() < 0.5 ? -1 : 1;
  const kind = r();
  if (kind < 0.36) return [b.x + sx * b.w, ground + r() * b.h, b.z + sz * b.w, b.gold ? 2 : 0.85];
  if (kind < 0.58) {
    const y = ground + b.h;
    const u = (r() * 2 - 1) * b.w;
    return r() < 0.5 ? [b.x + u, y, b.z + sz * b.w, b.gold ? 2 : 1] : [b.x + sx * b.w, y, b.z + u, b.gold ? 2 : 1];
  }
  const y = ground + (Math.floor((r() * b.h) / 0.055) + 0.5) * 0.055;
  const u = (r() * 2 - 1) * b.w;
  return r() < 0.5 ? [b.x + u, y, b.z + sz * b.w, 0.35] : [b.x + sx * b.w, y, b.z + u, 0.25];
};

// 180 x 90 land mask, one bit per 2 degree cell, from Natural Earth (public domain).
const LAND = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHgdoCgAAAAAAAAAAAAAAAAAAAAAAAA4B4wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP3wAAAAAAAAADwCAAAAAAAAAAAAAAB//+IAAAAAAAAAPwg+AAAAAAAAAAADe///+/4AAAP/5/AAQBgAAAAAAH+AA7f///////ewH//+//9AwDgAAAAf/y//f////////Af//+//9BwBAAeAA++P//////////+AH/////wAAAAAAAD5////////////+AP9//3/gHAAAAAAH5j//////////DwABgH///gHkAAAAAGwv////////+AIAAAAA///wD+AAAAGAx/////////4A4AAAAAf//+H/AAAACCD/////////wA4AAAAAP/9/n/wAAAbH//////////8AgAAAAAP/////AAAADf//////////9AAAAAAAB//5/wYAAAB///////////8AAAAAAAD//w/4AAAAB///////////4AAAAAAAD//9P0AAAAB/f4fP//////wAAAAAAAD//9/gAAAAPxnwHP//////BAAAAAAAD///+AAAAAPgT3vn/////+AAAAAAAAD///8AAAAAfADf/n////+ECAAAAAAAB///8AAAAAOCAP/n/////GEAAAAAAAA///4AAAAAH+AA///////AYAAAAAAAAf//wAAAAAP/AA///////BAAAAAAAAAP//gAAAAAf/71///////gAAAAAAAAAD/AAAAAAAf////f/////gAAAAAAAAAF+AQAAAAB///+/n/////AAAAAAAAAAC+AAAAAAB///+fgH///+AAAAAAAAAAAeAAAAAAD////f/D///8AAAAAAAAAAAeEEAAAAD////v+B/j+AAAAAAAAAAAAPMAgAAAD////n8A/B+AAAAAAAAAAAAD8AAAAAD////n4AeB+AgAAAAAAAAAAAPAAAAAD////3gAcAfAgAAAAAAAAAAADAAAAAD////+AAMAXgAAAAAAAAAAAABBwAAAB////8wAMADAAAAAAAAAAAAAAD+AAAB/////gAIAAAAAAAAAAAAAAAAH/gAAA/////gACAAAIAAAAAAAAAAAAH/8AAAIH///AAAAICAAAAAAAAAAAAAH/8AAAAB//+AAAAUOAAAAAAAAAAAAAP/+AAAAB//8AAAAIeAAAAAAAAAAAAAP//AAAAB/94AAAAMcAgAAAAAAAAAAAP//8AAAB//wAAAAGEgOAAAAAAAAAAAf///AAAA//wAAAACAAHgAAAAAAAAAAP///gAAA//wAAAAAAAHwAAAAAAAAAAH///AAAAf/wAAAAAAAAQAAAAAAAAAAH///AAAAf/wAAAAAAAAAAAAAAAAAAAD//+AAAA//wAAAAAABxAAAAAAAAAAAD//8AAAA//wgAAAAAHxAAAAAAAAAAAA//8AAAA//jgAAAAAP7gAAAAAAAAAAAf/8AAAA//DgAAAAAf/gAAAAAAAAAAAf/8AAAAf+DAAAAAD//wAAAAAAAAAAAf/wAAAAf/DAAAAAH//4AAAAAAAAAAAf/AAAAAf+CAAAAAH//8AAAAAAAAAAAf/AAAAAP8AAAAAAH//8AAAAAAAAAAA/+AAAAAP8AAAAAAH//+AAAAAAAAAAA/8AAAAAH4AAAAAAD//8AAAAAAAAAAA/8AAAAAHwAAAAAADwf8AAAAAAAAAAA/wAAAAAAAAAAAAACAH4AAAAAAAAAAB/wAAAAAAAAAAAAAAAD4AAAAAAAAAAB/AAAAAAAAAAAAAAAAAAAGAAAAAAAAB8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAIAAAAAAAAB4AAAAAAAAAAAAAAAAAAAwAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAgABgAAAAAAAAAAAAAAAAAAAAAH/8D//P/nwAAAAAAAAAAAGAAAAACAG//w///f/P/wAAAAAAAAAAMAAAA//+e/4A/+P/+P/8AAAAAEAB/A4AAAH/////gAP8B/4P/gAAAB/wDgAAAAAAAf///A14AAA/AAYAA////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////";
let landBits: string | null = null;
export const isLand = (lat: number, lon: number) => {
  landBits ??= atob(LAND);
  const row = Math.min(89, Math.floor((90 - lat) / 2));
  const col = ((Math.floor((lon + 180) / 2) % 180) + 180) % 180;
  const bit = row * 180 + col;
  return ((landBits.charCodeAt(bit >> 3) >> (7 - (bit & 7))) & 1) === 1;
};
const latLon = (lat: number, lon: number, k = 1): [number, number, number] => {
  const a = (lat * Math.PI) / 180;
  const o = (lon * Math.PI) / 180;
  return [k * Math.cos(a) * Math.sin(o), k * Math.sin(a), k * Math.cos(a) * Math.cos(o)];
};
const ORLANDO = [28.5, -81.4];
const CITIES = [
  [40.7, -74], [37.8, -122.4], [19.4, -99.1], [10.5, -66.9], [-34.6, -58.4], [51.5, -0.1],
  [40.4, -3.7], [6.5, 3.4], [25.2, 55.3], [19.1, 72.9], [35.7, 139.7], [1.35, 103.8],
];
/** Earth, with arcs that leave from Orlando. */
const globe = (r: Rng): Point => {
  const pick = r();
  if (pick < 0.17) {
    const c = CITIES[Math.floor(r() * CITIES.length)];
    const a = latLon(ORLANDO[0], ORLANDO[1]);
    const b = latLon(c[0], c[1]);
    const angle = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
    const t = r();
    const ka = Math.sin((1 - t) * angle) / Math.sin(angle);
    const kb = Math.sin(t * angle) / Math.sin(angle);
    const lift = 1.01 + Math.sin(Math.PI * t) * 0.16 * angle;
    return [
      (a[0] * ka + b[0] * kb) * lift,
      (a[1] * ka + b[1] * kb) * lift,
      (a[2] * ka + b[2] * kb) * lift,
      2,
    ];
  }
  if (pick < 0.27) {
    // Graticule every 30 degrees.
    const free = r() * 360 - 180;
    const step = Math.floor(r() * 12) * 30;
    const p = r() < 0.5 ? latLon(free / 2, step) : latLon(step / 2 - 75, free);
    return [p[0], p[1], p[2], 0.05];
  }
  for (;;) {
    const [x, y, z] = onSphere(r);
    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (Math.atan2(x, z) * 180) / Math.PI;
    if (isLand(lat, lon)) return [x, y, z, 0.55 + 0.4 * r()];
  }
};

const BARS = [0.26, 0.42, 0.56, 0.86, 1.2];
/** Rising blocks with a gold curve that ends in an arrow. */
const growth = (r: Rng): Point => {
  const ground = -0.72;
  const pick = r();
  if (pick < 0.12) {
    const line = (Math.round(r() * 6) - 3) * 0.17;
    const along = (r() * 2 - 1) * 1.1;
    return r() < 0.6 ? [along, ground, line, 0.15] : [line * 2.1, ground, (r() * 2 - 1) * 0.52, 0.15];
  }
  if (pick < 0.27) {
    const at = (t: number): [number, number] => [-1.05 + t * 2.05, -0.38 + 1.3 * Math.pow(t, 2.1)];
    const thick = (r() - 0.5) * 0.035;
    if (r() < 0.76) {
      const [x, y] = at(r());
      return [x, y + thick, (r() - 0.5) * 0.05, 2];
    }
    // Arrow head: two strokes back from the tip.
    const [x, y] = at(1);
    const back = r() * 0.24;
    const a = 0.94 + Math.PI + (r() < 0.5 ? 0.55 : -0.55);
    return [x + Math.cos(a) * back, y + Math.sin(a) * back + thick, (r() - 0.5) * 0.05, 2];
  }
  let i = Math.floor(r() * BARS.length);
  while (r() > 0.25 + BARS[i]) i = Math.floor(r() * BARS.length);
  const x = -0.84 + i * 0.42;
  const w = 0.14;
  const sx = r() < 0.5 ? -1 : 1;
  const sz = r() < 0.5 ? -1 : 1;
  const kind = r();
  if (kind < 0.24) return [x + sx * w, ground + r() * BARS[i], sz * w, 0.85];
  if (kind < 0.42) {
    const u = (r() * 2 - 1) * w;
    const y = ground + BARS[i];
    return r() < 0.5 ? [x + u, y, sz * w, 1] : [x + sx * w, y, u, 1];
  }
  const y = ground + r() * BARS[i];
  const u = (r() * 2 - 1) * w;
  return r() < 0.5 ? [x + u, y, sz * w, 0.4] : [x + sx * w, y, u, 0.25];
};

const rocketRadius = (y: number) =>
  y > 0.3 ? 0.27 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 0.3) / 0.75, 1.7))) : 0.27 - 0.05 * Math.pow((0.3 - y) / 0.8, 2);
const rocket = (r: Rng): Point => {
  const pick = r();
  if (pick < 0.27) {
    const a = r() * Math.PI * 2;
    return [Math.cos(a) * 0.15 * Math.sqrt(r()), EXHAUST_TOP, Math.sin(a) * 0.15 * Math.sqrt(r()), 3 + r() * 0.999];
  }
  if (pick < 0.46) {
    const fin = (Math.floor(r() * 4) * Math.PI) / 2 + Math.PI / 4;
    const edge = r() < 0.45;
    const u = edge ? 1 : r();
    const v = r();
    const out = 0.22 + u * 0.32 * (1 - v * 0.95);
    const y = -0.62 + v * 0.5 - u * 0.16 * (1 - v);
    return [Math.cos(fin) * out, y, Math.sin(fin) * out, edge ? 1 : 0.4];
  }
  if (pick < 0.51) {
    // Porthole, front and back.
    const a = r() * Math.PI * 2;
    const x = Math.cos(a) * 0.1;
    const y = 0.28 + Math.sin(a) * 0.1;
    const body = rocketRadius(y) + 0.01;
    return [x, y, (r() < 0.5 ? 1 : -1) * Math.sqrt(Math.max(0, body * body - x * x)), 2];
  }
  const ring = r() < 0.3;
  const y = ring ? [-0.5, -0.12, 0.05, 0.52][Math.floor(r() * 4)] : -0.5 + r() * 1.55;
  const a = r() * Math.PI * 2;
  const rad = rocketRadius(y);
  return [Math.cos(a) * rad, y, Math.sin(a) * rad, ring || y > 0.82 ? 1 : 0.3 + 0.3 * r()];
};

const NOZZLE = -0.24;
/** A crew capsule on its service module, with four solar wings, as in the hero video. */
const spacecraft = (r: Rng): Point => {
  // Built upright, then leaned over so that it flies up and across.
  const lean = (x: number, y: number, z: number, w: number): Point => {
    const c = Math.cos(0.75);
    const s = Math.sin(0.75);
    return [c * x + s * (y - 0.2), -s * x + c * (y - 0.2), z, w];
  };
  const pick = r();
  if (pick < 0.13) {
    const a = r() * Math.PI * 2;
    const k = 0.13 * Math.sqrt(r());
    return [...exhaustAt(Math.cos(a) * k, Math.sin(a) * k), 3 + r() * 0.999] as Point;
  }
  if (pick < 0.55) {
    // Wings: three panels each, with bright edges and rows of cells.
    const wing = (Math.floor(r() * 4) * Math.PI) / 2 + Math.PI / 4;
    const panel = Math.floor(r() * 3);
    let u = r();
    let v = r() * 2 - 1;
    const kind = r();
    if (kind < 0.24) u = r() < 0.5 ? 0 : 1;
    else if (kind < 0.46) v = r() < 0.5 ? -1 : 1;
    else if (kind < 0.8) u = Math.round(u * 6) / 6;
    const out = 0.46 + panel * 0.3 + u * 0.27;
    const across = v * 0.15;
    return lean(
      Math.cos(wing) * out - Math.sin(wing) * across,
      0.14,
      Math.sin(wing) * out + Math.cos(wing) * across,
      kind < 0.46 ? 1 : 0.35,
    );
  }
  if (pick < 0.58) {
    const wing = (Math.floor(r() * 4) * Math.PI) / 2 + Math.PI / 4;
    const out = 0.3 + r() * 0.17;
    return lean(Math.cos(wing) * out, 0.14, Math.sin(wing) * out, 0.9);
  }
  const a = r() * Math.PI * 2;
  if (pick < 0.63) {
    const y = NOZZLE + r() * 0.2;
    const k = 0.17 - (y - NOZZLE) * 0.4;
    return lean(Math.cos(a) * k, y, Math.sin(a) * k, 0.8);
  }
  if (pick < 0.68) {
    const y = [0.42, 0.47][Math.floor(r() * 2)];
    return lean(Math.cos(a) * 0.345, y, Math.sin(a) * 0.345, 2);
  }
  if (pick < 0.8) {
    const seam = r() < 0.35;
    const y = seam ? [-0.04, 0.4][Math.floor(r() * 2)] : -0.04 + r() * 0.44;
    return lean(Math.cos(a) * 0.3, y, Math.sin(a) * 0.3, seam ? 1 : 0.35);
  }
  if (pick < 0.84) {
    const y = 0.88 + r() * 0.1;
    return lean(Math.cos(a) * 0.1, y, Math.sin(a) * 0.1, 1);
  }
  const h = r();
  const window = Math.abs(Math.sin(a * 2)) > 0.93 && h > 0.35 && h < 0.6;
  const k = 0.345 - h * 0.235;
  return lean(Math.cos(a) * k, 0.47 + h * 0.41, Math.sin(a) * k, window ? 2 : 0.55 + 0.35 * r());
};
/** Exhaust moves straight down in the renderers, so the plume starts at the nozzle. */
const exhaustAt = (x: number, z: number): [number, number, number] => {
  const y = NOZZLE - 0.2;
  return [Math.cos(0.75) * x + Math.sin(0.75) * y, Math.cos(0.75) * y - Math.sin(0.75) * x, z];
};

/** A processor pulled apart: board, routed traces, die, and the lid above it. */
const buildTraces = () => {
  const r = mulberry(23);
  const traces: { points: [number, number][]; gold: boolean }[] = [];
  for (let side = 0; side < 4; side++)
    for (let i = 0; i < 11; i++) {
      const start = (i - 5) * 0.058;
      const end = (i - 5) * 0.165;
      const bend = 0.44 + Math.abs(i - 5) * 0.045;
      const run: [number, number][] = [[0.36, start], [bend, start], [bend + Math.abs(end - start) * 0.9, end], [0.96, end]];
      const turn = (side * Math.PI) / 2;
      traces.push({
        points: run.map(([x, z]) => [x * Math.cos(turn) - z * Math.sin(turn), x * Math.sin(turn) + z * Math.cos(turn)]),
        gold: r() < 0.24,
      });
    }
  return traces;
};
const traces = buildTraces();
const squareEdge = (r: Rng, half: number): [number, number] => {
  const u = (r() * 2 - 1) * half;
  const e = r() < 0.5 ? -half : half;
  return r() < 0.5 ? [u, e] : [e, u];
};
const chip = (r: Rng): Point => {
  const pick = r();
  if (pick < 0.36) {
    const trace = traces[Math.floor(r() * traces.length)];
    const leg = Math.floor(r() * 3);
    const [a, b] = [trace.points[leg], trace.points[leg + 1]];
    const t = r();
    return [a[0] + (b[0] - a[0]) * t, -0.3, a[1] + (b[1] - a[1]) * t, trace.gold ? 2 : 0.7];
  }
  if (pick < 0.44) {
    const trace = traces[Math.floor(r() * traces.length)];
    const [x, z] = trace.points[3];
    const a = r() * Math.PI * 2;
    return [x + Math.cos(a) * 0.028, -0.3, z + Math.sin(a) * 0.028, trace.gold ? 2 : 1];
  }
  if (pick < 0.54) {
    const [x, z] = squareEdge(r, 1.04);
    return [x, -0.3 - r() * 0.07, z, 0.8];
  }
  if (pick < 0.76) {
    // The die, with its blocks of cores.
    if (r() < 0.3) {
      const [x, z] = squareEdge(r, 0.34);
      return [x, -0.24 + (r() < 0.5 ? 0 : r()) * 0.12, z, 1];
    }
    const cx = (Math.floor(r() * 4) - 1.5) * 0.155;
    const cz = (Math.floor(r() * 4) - 1.5) * 0.155;
    const core = Math.abs(cx) < 0.1 && Math.abs(cz) < 0.1;
    return [cx + (r() - 0.5) * 0.125, -0.12, cz + (r() - 0.5) * 0.125, core ? 2 : 0.6];
  }
  if (pick < 0.8) {
    // Posts that show where the lid goes.
    return [(r() < 0.5 ? -1 : 1) * 0.42, -0.24 + Math.floor(r() * 14) * 0.05, (r() < 0.5 ? -1 : 1) * 0.42, 0.25];
  }
  if (r() < 0.6) {
    const [x, z] = squareEdge(r, r() < 0.7 ? 0.5 : 0.4);
    return [x, 0.44 + r() * 0.05, z, 1];
  }
  return [(r() * 2 - 1) * 0.5, 0.49, (Math.round(r() * 14) / 7 - 1) * 0.5, 0.35];
};

const PLATES = [
  { y: 0.92, k: 0.74 }, { y: 0.56, k: 0.64 }, { y: 0.22, k: 0.52 }, { y: -0.08, k: 0.42 }, { y: -0.34, k: 0.32 },
];
/** The golden chandelier that cools a quantum computer, with its chip at the bottom. */
const quantum = (r: Rng): Point => {
  const pick = r();
  const a = r() * Math.PI * 2;
  if (pick < 0.36) {
    const plate = PLATES[Math.floor(r() * PLATES.length)];
    if (r() < 0.62) return [Math.cos(a) * plate.k, plate.y - r() * 0.035, Math.sin(a) * plate.k, 2];
    const k = plate.k * Math.sqrt(r());
    return [Math.cos(a) * k, plate.y, Math.sin(a) * k, 0.3];
  }
  if (pick < 0.62) {
    // Rods between plates.
    const i = Math.floor(r() * (PLATES.length - 1));
    const rods = 9 - i;
    const turn = (Math.floor(r() * rods) / rods) * Math.PI * 2 + i * 0.4;
    const k = PLATES[i + 1].k * 0.86;
    const y = PLATES[i + 1].y + r() * (PLATES[i].y - PLATES[i + 1].y);
    return [Math.cos(turn) * k, y, Math.sin(turn) * k, 0.85];
  }
  if (pick < 0.8) {
    // Coiled signal lines.
    const i = Math.floor(r() * (PLATES.length - 1));
    const line = (Math.floor(r() * 5) / 5) * Math.PI * 2 + i;
    const t = r();
    const k = PLATES[i + 1].k * 0.5 + Math.cos(t * Math.PI * 8) * 0.05;
    const turn = line + Math.sin(t * Math.PI * 8) * 0.12;
    return [Math.cos(turn) * k, PLATES[i].y + t * (PLATES[i + 1].y - PLATES[i].y), Math.sin(turn) * k, 2];
  }
  if (pick < 0.93) {
    const seam = r() < 0.4;
    const y = seam ? [-0.42, -0.62, -0.88][Math.floor(r() * 3)] : -0.42 - r() * 0.46;
    return [Math.cos(a) * 0.17, y, Math.sin(a) * 0.17, seam ? 1 : 0.5];
  }
  const k = 0.17 * Math.sqrt(r());
  return [Math.cos(a) * k, -0.88, Math.sin(a) * k, 1];
};

/** An admission ticket: rounded ends bitten out, a perforated stub, a gold star. */
const ticket = (r: Rng): Point => {
  const W = 1.12;
  const H = 0.56;
  const stub = 0.46;
  const lean = (x: number, y: number, z: number, w: number): Point => {
    const c = Math.cos(0.22);
    const s = Math.sin(0.22);
    return [c * x - s * y, s * x + c * y, z, w];
  };
  const face = r() < 0.5 ? -0.05 : 0.05;
  const pick = r();
  if (pick < 0.34) {
    // Outline, with a half-circle bite in the middle of each short side.
    const z = (r() * 2 - 1) * 0.05;
    if (r() < 0.62) return lean((r() * 2 - 1) * W, r() < 0.5 ? -H : H, z, 1);
    const side = r() < 0.5 ? -1 : 1;
    const y = (r() * 2 - 1) * H;
    const bite = Math.abs(y) < 0.16 ? Math.sqrt(0.0256 - y * y) : 0;
    return lean(side * (W - bite), y, z, 1);
  }
  if (pick < 0.42) return lean(stub, (Math.floor(r() * 13) / 6.5 - 0.92) * H + r() * 0.04, face, 2);
  if (pick < 0.6) {
    // Five-pointed star on the main part.
    const k = Math.floor(r() * 10);
    const corner = (i: number): [number, number] => {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const q = i % 2 ? 0.14 : 0.34;
      return [Math.cos(a) * q - 0.62, Math.sin(a) * q];
    };
    const a = corner(k);
    const b = corner(k + 1);
    const t = r();
    return lean(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, face + (r() - 0.5) * 0.03, 2);
  }
  if (pick < 0.78) {
    // Lines of print.
    const row = Math.floor(r() * 5);
    return lean(-0.16 + r() * [0.5, 0.42, 0.5, 0.3, 0.46][row], 0.34 - row * 0.17, face, row === 0 ? 1 : 0.55);
  }
  // Bar code on the stub.
  const bar = Math.floor(r() * 9);
  return lean(0.6 + bar * 0.045 + (bar % 3 === 0 ? r() * 0.022 : 0), (r() * 2 - 1) * 0.36, face, 0.8);
};

/** A padlock: body, shackle and a gold keyhole. */
const lock = (r: Rng): Point => {
  const pick = r();
  if (pick < 0.3) {
    const t = r();
    const a = r() * Math.PI * 2;
    const tube = 0.085;
    const legs = t < 0.4;
    const ring = Math.floor(r() * 26) / 26;
    if (legs) {
      const side = t < 0.2 ? -1 : 1;
      return [side * 0.4 + Math.cos(a) * tube, 0.02 + ring * 0.4, Math.sin(a) * tube, 0.55 + 0.45 * Math.cos(a - 0.9)];
    }
    const u = ring * Math.PI;
    const k = 0.4 + Math.cos(a) * tube;
    return [Math.cos(u) * k, 0.42 + Math.sin(u) * k, Math.sin(a) * tube, 0.55 + 0.45 * Math.cos(a - 0.9)];
  }
  const face = r() < 0.5 ? -0.22 : 0.22;
  if (pick < 0.44) {
    const y = r();
    if (y < 0.55) {
      const a = r() * Math.PI * 2;
      const k = 0.115 * (r() < 0.6 ? 1 : Math.sqrt(r()));
      return [Math.cos(a) * k, -0.34 + Math.sin(a) * k, face * 1.03, 2];
    }
    const d = r();
    return [(r() < 0.5 ? -1 : 1) * (0.035 + d * 0.03), -0.42 - d * 0.22, face * 1.03, 2];
  }
  if (pick < 0.62) {
    const x = r() < 0.5 ? -0.62 : 0.62;
    const y = r() < 0.5 ? 0.02 : -0.86;
    const e = r();
    if (e < 0.4) return [(r() * 2 - 1) * 0.62, y, face, 1];
    if (e < 0.8) return [x, -0.42 + (r() * 2 - 1) * 0.44, face, 1];
    return [x, y, (r() * 2 - 1) * 0.22, 1];
  }
  const row = -0.86 + Math.floor(r() * 15) * 0.0629;
  return r() < 0.75
    ? [(r() * 2 - 1) * 0.62, row, face, 0.3]
    : [r() < 0.5 ? -0.62 : 0.62, row, (r() * 2 - 1) * 0.22, 0.2];
};

/** Four written pages, one behind the other, with a gold mark on the first. */
const pages = (r: Rng): Point => {
  const n = Math.floor(Math.pow(r(), 1.5) * 4);
  const cx = n * 0.17 - 0.24;
  const cy = n * 0.1 - 0.15;
  const z = 0.4 - n * 0.27;
  const w = 0.6;
  const h = 0.82;
  const pick = r();
  if (pick < 0.34) {
    const u = r() * 2 - 1;
    return r() < 0.45
      ? [cx + u * w, cy + (r() < 0.5 ? -h : h), z, 1]
      : [cx + (r() < 0.5 ? -w : w), cy + u * h, z, 1];
  }
  if (n === 0 && pick < 0.46) {
    const a = r() * Math.PI * 2;
    const k = r() < 0.5 ? 0.13 : 0.09;
    return [cx + 0.34 + Math.cos(a) * k, cy - 0.58 + Math.sin(a) * k, z + 0.01, 2];
  }
  const row = Math.floor(r() * 11);
  const long = [0.55, 1, 0.94, 1, 0.7, 0, 1, 0.9, 1, 0.5, 0.42][row];
  if (long === 0) return [cx + (r() * 2 - 1) * w, cy + h, z, 0.8];
  return [cx - 0.46 + r() * 0.92 * long, cy + 0.62 - row * 0.125, z, row === 0 ? 0.95 : 0.4];
};

/** A winner's cup on its stand, turned on a lathe. */
const cupRadius = (y: number) => {
  if (y > 0.05) return 0.2 + 0.36 * Math.pow((y - 0.05) / 0.85, 0.45);
  if (y > -0.45) return 0.07 + 0.13 * Math.pow(Math.max(0, (y + 0.1) / 0.15), 2) * (y > -0.1 ? 1 : 0);
  return 0.07 + ((-0.45 - y) / 0.13) * 0.24;
};
const trophy = (r: Rng): Point => {
  const pick = r();
  const a = r() * Math.PI * 2;
  if (pick < 0.2) {
    const side = r() < 0.5 ? -1 : 1;
    const u = r() * Math.PI - Math.PI / 2;
    const k = 0.045;
    return [side * (0.5 + Math.cos(u) * 0.3 + Math.cos(a) * k), 0.52 + Math.sin(u) * 0.26, Math.sin(a) * k, 1];
  }
  if (pick < 0.3) return [Math.cos(a) * 0.56, 0.9 - r() * 0.03, Math.sin(a) * 0.56, 2];
  if (pick < 0.44) {
    const top = r() < 0.4;
    const x = (r() * 2 - 1) * 0.42;
    const z = r() < 0.5 ? -0.42 : 0.42;
    const y = top ? (r() < 0.5 ? -0.6 : -0.92) : -0.6 - r() * 0.32;
    return r() < 0.5 ? [x, y, z, top ? 1 : 0.35] : [z, y, x, top ? 1 : 0.35];
  }
  const y = -0.58 + Math.floor(r() * 30) * (1.48 / 29);
  const k = cupRadius(y);
  return [Math.cos(a) * k, y, Math.sin(a) * k, y < 0.05 ? 0.8 : 0.35 + 0.4 * r()];
};

/** People as nodes on a sphere, tied to their neighbours; a few shine gold. */
const buildNetwork = () => {
  const count = 34;
  const nodes = Array.from({ length: count }, (_, i): [number, number, number] => {
    const y = 1 - ((i + 0.5) / count) * 2;
    const s = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    return [Math.cos(a) * s, y, Math.sin(a) * s];
  });
  const links: [number, number][] = [];
  nodes.forEach((p, i) => {
    nodes
      .map((q, j) => ({ j, d: Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }))
      .filter(({ j }) => j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4)
      .forEach(({ j }) => i < j && links.push([i, j]));
    if (i % 7 === 0) links.push([i, (i + 13) % count]);
  });
  return { nodes, links };
};
const net = buildNetwork();
const network = (r: Rng): Point => {
  if (r() < 0.46) {
    const i = Math.floor(r() * net.nodes.length);
    const [x, y, z] = net.nodes[i];
    const [dx, dy, dz] = onSphere(r);
    const k = i % 5 === 0 ? 0.105 : 0.065;
    return [x + dx * k, y + dy * k, z + dz * k, i % 5 === 0 ? 2 : 0.6 + 0.4 * r()];
  }
  const [i, j] = net.links[Math.floor(r() * net.links.length)];
  const [a, b] = [net.nodes[i], net.nodes[j]];
  const t = Math.floor(r() * 24) / 24;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0.35];
};

/** A cookie with a bite out of its edge and chips of gold. */
const CHIPS = [[-0.42, 0.36], [-0.02, 0.5], [-0.12, 0.02], [0.36, -0.04], [-0.58, -0.2], [-0.2, -0.5], [0.3, -0.5], [0.62, -0.34]];
const BITES = [[0.38, 0.86, 0.26], [0.72, 0.62, 0.36], [0.92, 0.18, 0.24]];
const bitten = (x: number, y: number) => BITES.some(([bx, by, br]) => Math.hypot(x - bx, y - by) < br - 0.001);
const cookie = (r: Rng): Point => {
  const thick = 0.15;
  for (;;) {
    const pick = r();
    const face = r() < 0.75 ? 1 : -1;
    if (pick < 0.24) {
      const [cx, cy] = CHIPS[Math.floor(r() * CHIPS.length)];
      const [dx, dy, dz] = onSphere(r);
      return [cx + dx * 0.095, cy + dy * 0.095, face * (thick + Math.abs(dz) * 0.06), 2];
    }
    if (pick < 0.44) {
      // Crust: the round edge and the edge of each bite.
      const a = r() * Math.PI * 2;
      const n = Math.floor(r() * 6);
      const [bx, by, br] = BITES[n] ?? [0, 0, 0.92 + 0.015 * Math.sin(a * 9)];
      const x = bx + Math.cos(a) * br;
      const y = by + Math.sin(a) * br;
      if (n < 3 && Math.hypot(x, y) > 0.92) continue;
      if (bitten(x, y)) continue;
      return [x, y, (Math.floor(r() * 5) / 2 - 1) * thick, 1];
    }
    const k = 0.92 * Math.sqrt(r());
    const a = r() * Math.PI * 2;
    const x = Math.cos(a) * k;
    const y = Math.sin(a) * k;
    if (bitten(x, y)) continue;
    const crumb = Math.sin(x * 13 + 2) * Math.sin(y * 11 + x * 5);
    return [x, y, face * (thick * (1.25 - 0.3 * k * k) + crumb * 0.015), clamp01(0.22 + crumb * 0.35)];
  }
};

/** A mountain drawn as a relief map; the founder's path climbs it to the flag. */
const slope = (u: number, a: number) => (1 - u) * (1 + 0.17 * Math.sin(3 * a + 1 + u) + 0.09 * Math.sin(5 * a - 4 * u));
const climb = (u: number) => -0.78 + 1.36 * Math.pow(u, 0.82);
const summit = (r: Rng): Point => {
  const pick = r();
  if (pick < 0.2) {
    const u = r();
    const a = u * Math.PI * 4.6 + 0.6;
    const k = slope(u, a) * 1.02 + 0.015;
    return [Math.cos(a) * k, climb(u) + 0.02 + (r() - 0.5) * 0.03, Math.sin(a) * k, 2];
  }
  if (pick < 0.28) {
    const h = r();
    if (r() < 0.3) return [0, 0.58 + h * 0.42, 0, 1];
    const w = r();
    return [w * 0.36, 0.86 + (r() * 2 - 1) * 0.13 * (1 - w), 0.03 * Math.sin(w * 7), 2];
  }
  const u = Math.floor(Math.pow(r(), 1.35) * 17) / 17;
  const a = r() * Math.PI * 2;
  const k = slope(u, a);
  return [Math.cos(a) * k, climb(u), Math.sin(a) * k, 0.2 + 0.75 * u];
};

/** A dish on its stand, sending waves of gold. */
const dish = (r: Rng): Point => {
  const aim = (x: number, y: number, z: number, w: number): Point => {
    const c = Math.cos(0.75);
    const s = Math.sin(0.75);
    // The bowl opens along +y before it leans toward the sky.
    return [c * x + s * y - 0.22, -s * x + c * y - 0.12, z, w];
  };
  const pick = r();
  const a = r() * Math.PI * 2;
  if (pick < 0.46) {
    const spoke = r() < 0.35;
    const k = spoke ? r() * 0.8 : (Math.floor(r() * 9) + 1) * (0.8 / 9);
    const b = spoke ? (Math.floor(r() * 16) / 16) * Math.PI * 2 : a;
    return aim(Math.cos(b) * k, k * k * 0.55 - 0.1, Math.sin(b) * k, spoke ? 0.3 : 0.35 + k * 0.6);
  }
  if (pick < 0.54) return aim(Math.cos(a) * 0.8, 0.252, Math.sin(a) * 0.8, 1);
  if (pick < 0.62) {
    const t = r();
    const b = (Math.floor(r() * 3) / 3) * Math.PI * 2;
    return aim(Math.cos(b) * 0.72 * (1 - t), 0.2 + t * 0.32, Math.sin(b) * 0.72 * (1 - t), 0.8);
  }
  if (pick < 0.66) {
    const [x, y, z] = onSphere(r);
    return aim(x * 0.06, 0.54 + y * 0.06, z * 0.06, 2);
  }
  if (pick < 0.84) {
    const ring = Math.floor(r() * 3);
    const out = 0.24 + ring * 0.17;
    const open = 0.75 * Math.sqrt(r() < 0.55 ? 1 : r());
    return aim(Math.cos(a) * Math.sin(open) * out, 0.54 + Math.cos(open) * out, Math.sin(a) * Math.sin(open) * out, 2);
  }
  const t = Math.floor(r() * 9) / 8;
  const b = r() < 0.6 ? (Math.floor(r() * 4) / 4 + 0.125) * Math.PI * 2 : a;
  const up = r() < 0.6 && b !== a ? r() : t;
  const k = 0.44 - up * 0.36;
  return [-0.25 + Math.cos(b) * k, -0.95 + up * 0.7, Math.sin(b) * k, 0.45];
};

/** An open book with its lines of text and a gold ribbon. */
const book = (r: Rng): Point => {
  const H = 0.68;
  const leaf = (x: number, y: number, layer: number, w: number): Point => {
    const k = Math.abs(x);
    const rise = 0.34 * Math.sin(Math.min(1, k / 1.05) * 2.5) * Math.exp(-k * 0.35) - layer * 0.035 * Math.min(1, k * 4);
    return [x * (1 - layer * 0.004), y, rise - 0.12, w];
  };
  const side = r() < 0.5 ? -1 : 1;
  const pick = r();
  if (pick < 0.12) return leaf(0.12 + (r() - 0.5) * 0.05, H * 1.16 - r() * H * 2.36, -0.4, 2);
  if (pick < 0.42) {
    // Edges of the stacked leaves.
    const layer = Math.floor(r() * 7);
    const tone = layer === 0 ? 1 : 0.5;
    if (r() < 0.45) return leaf(side * 1.02, (r() * 2 - 1) * H, layer, tone);
    return leaf(side * r() * 1.02, r() < 0.5 ? -H : H, layer, tone);
  }
  if (pick < 0.47) return leaf(0, (r() * 2 - 1) * H, 0, 0.9);
  const row = Math.floor(r() * 13);
  const y = H * 0.82 - row * 0.092;
  // The right page opens with a drawing, the left one with a title.
  if (side > 0 && row < 5) {
    const a = r() * Math.PI * 2;
    const k = 0.045 + Math.floor(r() * 4) * 0.055;
    return leaf(0.58 + Math.cos(a) * k, 0.36 + Math.sin(a) * k, 0, k > 0.2 ? 2 : 0.8);
  }
  const long = row === 0 ? 0.5 : row % 5 === 4 ? 0.55 : 1;
  return leaf(side > 0 ? 0.2 + r() * 0.7 * long : -0.9 + r() * 0.72 * long, y, 0, row === 0 ? 1 : 0.45);
};

/**
 * A company in 100 blocks, 5 x 5 x 4. The gold one has left the corner nearest
 * to the viewer. Most characters outline the three sides in view, one square
 * per block, so the blocks can be told apart also in the 2D version.
 */
const shares = (r: Rng): Point => {
  const step = 0.34;
  const half = 0.128;
  const end = () => (r() < 0.5 ? -half : half);
  const free = () => (r() * 2 - 1) * half;
  const place = (at: number[], p: number[], out: number, tone: number): Point => [
    (at[0] - 2) * step + p[0] + out,
    (at[1] - 2) * step + p[1] + out,
    (at[2] - 1.5) * step + p[2] + out,
    tone,
  ];
  const turn = (p: number[], by: number) => [p[(3 - by) % 3], p[(4 - by) % 3], p[(5 - by) % 3]];
  if (r() < 0.06) return place([4, 4, 3], turn([end(), end(), free()], Math.floor(r() * 3)), 0.24, 2);
  const at = [Math.floor(r() * 5), Math.floor(r() * 5), Math.floor(r() * 4)];
  const front = r() < 0.86;
  const side = Math.floor(r() * 3);
  if (front) at[side] = side === 2 ? 3 : 4;
  if (at[0] === 4 && at[1] === 4 && at[2] === 3) return shares(r);
  if (!front) return place(at, turn([end(), end(), free()], side), 0, 0.15);
  const border = r() < 0.9;
  const p = turn([half, border ? end() : free(), free()], side);
  // The free side of the border runs along either of the two directions.
  if (border && r() < 0.5) {
    const [u, v] = [(side + 1) % 3, (side + 2) % 3];
    [p[u], p[v]] = [p[v], p[u]];
  }
  return place(at, p, 0, border ? [0.55, 1, 0.75][side] : 0.2);
};

const MAKERS: Record<Exclude<ShapeName, "screen">, (r: Rng) => Point> = {
  orb, brain, city, globe, growth, rocket, spacecraft, chip, quantum, shares, ticket, lock, pages, trophy, network,
  cookie, summit, dish, book,
};

/** An even grid of cells over the whole stage, in random order. */
const screen = (count: number, aspect: number): Float32Array => {
  const r = mulberry(5);
  const cols = Math.max(1, Math.round(Math.sqrt(count * aspect * 1.1)));
  const rows = Math.max(1, Math.ceil(count / cols));
  const cells = Array.from({ length: cols * rows }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const out = new Float32Array(count * 4);
  for (let n = 0; n < count; n++) {
    const cell = cells[n];
    out.set([((cell % cols) + 0.5) / cols * 2 - 1, (Math.floor(cell / cols) + 0.5) / rows * 2 - 1, 0, 5], n * 4);
  }
  return out;
};

export const buildShapes = (count: number, names: readonly ShapeName[], aspect: number): Float32Array[] =>
  names.map((name, i) => {
    if (name === "screen") return screen(count, aspect);
    const make = MAKERS[name];
    const r = mulberry(100 + i);
    const out = new Float32Array(count * 4);
    for (let n = 0; n < count; n++) out.set(make(r), n * 4);
    return out;
  });

/** Four random numbers per point: morph delay, rain column, rain height, depth. */
export const buildSeeds = (count: number): Float32Array => {
  const r = mulberry(7);
  return Float32Array.from({ length: count * 4 }, r);
};
