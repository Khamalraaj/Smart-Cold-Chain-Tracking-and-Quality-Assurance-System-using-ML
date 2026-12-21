import * as THREE from 'three';

const hash = (x, y, seed) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const smooth = (t) => t * t * (3 - 2 * t);

export function noise(x, y, period, seed = 1) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const w = (n) => ((n % period) + period) % period;
  const a = hash(w(xi), w(yi), seed);
  const b = hash(w(xi + 1), w(yi), seed);
  const c = hash(w(xi), w(yi + 1), seed);
  const d = hash(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export function fbm(u, v, base = 4, octaves = 4, seed = 1) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = base;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * noise(u * p, v * p, p, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function build(size, fn, { repeat = [1, 1], srgb = true } = {}) {
  const color = new Uint8Array(size * size * 4);
  const height = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const out = fn(x / size, y / size, x, y);
      const i = (y * size + x) * 4;
      color[i] = clamp01(out.c[0]) * 255;
      color[i + 1] = clamp01(out.c[1]) * 255;
      color[i + 2] = clamp01(out.c[2]) * 255;
      color[i + 3] = 255;
      const h = clamp01(out.h ?? 0.5) * 255;
      height[i] = h;
      height[i + 1] = h;
      height[i + 2] = h;
      height[i + 3] = 255;
    }
  }
  const make = (data, isColor) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.colorSpace = isColor && srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.flipY = false;
    t.needsUpdate = true;
    return t;
  };
  return { map: make(color, true), bump: make(height, false) };
}

export const makeTextures = (size = 256) => {
  const T = {};

  T.grass = build(size, (u, v) => {
    const n = fbm(u, v, 6, 5, 3);
    const fleck = noise(u * 90, v * 90, 90, 9);
    const c = mix(hex(0x2f6b2a), hex(0x7fbf4a), n);
    return { c: mix(c, hex(0x1d4a1d), fleck > 0.82 ? 0.55 : 0), h: n * 0.8 + fleck * 0.2 };
  }, { repeat: [3, 3] });

  T.soil = build(size, (u, v) => {
    const n = fbm(u, v, 8, 5, 5);
    const clod = noise(u * 24, v * 24, 24, 21);
    const c = mix(hex(0x2a1a11), hex(0x5b3a25), n * 0.7 + clod * 0.3);
    const spec = noise(u * 120, v * 120, 120, 4) > 0.93 ? 0.35 : 0;
    return { c: mix(c, hex(0xb9a58a), spec), h: n * 0.6 + clod * 0.4 };
  }, { repeat: [2, 1] });

  T.clay = build(size, (u, v) => {
    const band = 0.5 + 0.5 * Math.sin(v * 30 + fbm(u, v, 4, 3, 6) * 9);
    const n = fbm(u, v, 10, 4, 8);
    return { c: mix(hex(0x8a4a22), hex(0xc77b3f), band * 0.6 + n * 0.4), h: n * 0.5 + band * 0.5 };
  }, { repeat: [5, 1] });

  T.sandstone = build(size, (u, v) => {
    const wob = fbm(u, v, 3, 3, 12) * 0.08;
    const band = 0.5 + 0.5 * Math.sin((v + wob) * 70);
    const n = fbm(u, v, 14, 3, 14);
    return { c: mix(hex(0xb9965f), hex(0xe3cd9b), band * 0.5 + n * 0.5), h: band * 0.5 + n * 0.5 };
  }, { repeat: [5, 1] });

  T.bedrock = build(size, (u, v) => {
    const n = fbm(u, v, 6, 5, 20);
    const ridge = 1 - Math.abs(2 * fbm(u, v, 5, 4, 31) - 1);
    const c = mix(hex(0x3a3b3f), hex(0x8b8c8f), n);
    return { c: mix(c, hex(0x1b1b1d), ridge > 0.88 ? 0.6 : 0), h: n * 0.6 + ridge * 0.4 };
  }, { repeat: [4, 2] });

  T.asphalt = build(size, (u, v) => {
    const n = fbm(u, v, 12, 3, 41);
    const grit = noise(u * 140, v * 140, 140, 7);
    let c = mix(hex(0x232427), hex(0x3d3e42), n * 0.7 + grit * 0.3);
    const dash = (u * 4) % 1 < 0.55;
    const center = Math.abs(v - 0.5) < 0.018 && dash;
    const edge = (Math.abs(v - 0.07) < 0.012 || Math.abs(v - 0.93) < 0.012);
    if (center) c = mix(c, hex(0xe9c94a), 0.9);
    if (edge) c = mix(c, hex(0xe8e8e8), 0.85);
    const scuff = Math.abs(v - 0.32) < 0.05 || Math.abs(v - 0.68) < 0.05;
    return { c: scuff ? mix(c, hex(0x151517), 0.25) : c, h: grit * 0.6 + n * 0.4 };
  }, { repeat: [1, 1] });

  T.concrete = build(size, (u, v) => {
    const n = fbm(u, v, 6, 5, 51);
    const pore = noise(u * 110, v * 110, 110, 3) > 0.9 ? 0.45 : 0;
    const stain = fbm(u, v * 0.4, 3, 3, 61);
    const c = mix(hex(0x9a9ca0), hex(0xc9cacc), n);
    return { c: mix(mix(c, hex(0x6b6d70), stain > 0.62 ? (stain - 0.62) * 2 : 0), hex(0x303033), pore), h: n * 0.7 + (1 - pore) * 0.3 };
  }, { repeat: [1, 1] });

  T.brick = build(size, (u, v) => {
    const rows = 14;
    const cols = 6;
    const row = Math.floor(v * rows);
    const shift = row % 2 ? 0.5 : 0;
    const bu = (u * cols + shift) % 1;
    const bv = (v * rows) % 1;
    const mortar = bu < 0.07 || bu > 0.95 || bv < 0.12 || bv > 0.93;
    const id = Math.floor(u * cols + shift) + row * 31;
    const tint = hash(id, row, 77);
    const n = fbm(u, v, 20, 3, 71);
    const c = mix(hex(0x8f3b2a), hex(0xb85a3a), tint * 0.7 + n * 0.3);
    return { c: mortar ? mix(hex(0xa8a39a), hex(0x77736b), n) : c, h: mortar ? 0.1 : 0.7 + n * 0.3 };
  }, { repeat: [2, 1] });

  T.stone = build(size, (u, v) => {
    const rows = 6;
    const row = Math.floor(v * rows);
    const cols = 3;
    const shift = row % 2 ? 0.5 : 0;
    const bu = (u * cols + shift) % 1;
    const bv = (v * rows) % 1;
    const mortar = bu < 0.04 || bu > 0.97 || bv < 0.05 || bv > 0.96;
    const id = Math.floor(u * cols + shift) + row * 13;
    const n = fbm(u, v, 12, 4, 81);
    const c = mix(hex(0x6e6a63), hex(0xa59f94), hash(id, row, 5) * 0.6 + n * 0.4);
    return { c: mortar ? hex(0x45423d) : c, h: mortar ? 0.05 : 0.6 + n * 0.4 };
  }, { repeat: [1, 1] });

  T.corrugated = build(size, (u, v) => {
    const ridge = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 14);
    const n = fbm(u, v, 6, 4, 91);
    const rust = fbm(u, v, 9, 3, 95) > 0.7 ? 0.5 : 0;
    const c = mix(hex(0x7d8590), hex(0xc3cad2), ridge * 0.6 + n * 0.4);
    return { c: mix(c, hex(0x8a5a3a), rust * (0.3 + n * 0.4)), h: ridge };
  }, { repeat: [1, 1] });

  T.wood = build(size, (u, v) => {
    const plank = Math.floor(v * 6);
    const grain = 0.5 + 0.5 * Math.sin(u * 40 + fbm(u, v, 4, 3, 101) * 14 + plank * 3);
    const edge = (v * 6) % 1;
    const c = mix(hex(0x6b4a2b), hex(0xb08650), grain * 0.6 + hash(plank, 1, 3) * 0.4);
    return { c: edge < 0.06 ? hex(0x2e2012) : c, h: grain * 0.7 + 0.15 };
  }, { repeat: [1, 1] });

  T.frost = build(size, (u, v) => {
    const n = fbm(u, v, 10, 5, 111);
    const crystal = noise(u * 160, v * 160, 160, 13) > 0.94 ? 1 : 0;
    const c = mix(hex(0xcfe6f5), hex(0xffffff), n);
    return { c: mix(c, hex(0xffffff), crystal), h: n * 0.7 + crystal * 0.3 };
  }, { repeat: [2, 2] });

  T.slate = build(size, (u, v) => {
    const seam = (u * 8) % 1;
    const n = fbm(u, v, 8, 4, 121);
    const c = mix(hex(0x6f8497), hex(0x93a9bb), n);
    const edge = seam < 0.03 || seam > 0.975;
    return { c: edge ? hex(0x3d4b58) : c, h: edge ? 0.1 : 0.7 + n * 0.2 };
  }, { repeat: [1, 1] });

  T.ribs = build(size, (u, v) => {
    const rib = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 12);
    const n = fbm(u, v, 8, 4, 131);
    const g = 0.62 + rib * 0.3 - (1 - n) * 0.12;
    const edge = v < 0.03 || v > 0.97 ? 0.5 : 1;
    return { c: [g * edge, g * edge, g * edge], h: rib };
  }, { repeat: [1, 1] });

  T.paver = build(size, (u, v) => {
    const cu = (u * 6) % 1;
    const cv = (v * 6) % 1;
    const gap = cu < 0.05 || cv < 0.05;
    const id = Math.floor(u * 6) + Math.floor(v * 6) * 7;
    const n = fbm(u, v, 14, 3, 141);
    const c = mix(hex(0x9a948a), hex(0xc4bdb0), hash(id, 2, 9) * 0.5 + n * 0.5);
    return { c: gap ? hex(0x5a564f) : c, h: gap ? 0.05 : 0.7 };
  }, { repeat: [1, 1] });

  T.crops = build(size, (u, v) => {
    const rowv = (v * 10) % 1;
    const ridge = Math.sin(rowv * Math.PI);
    const n = fbm(u, v, 12, 3, 151);
    const c = mix(hex(0x3b2616), hex(0x6a4529), n * 0.6 + ridge * 0.4);
    return { c, h: ridge * 0.8 + n * 0.2 };
  }, { repeat: [1, 1] });

  return T;
};

export function softSprite(size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const d = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
      const a = Math.pow(clamp01(1 - d), 1.6);
      const i = (y * size + x) * 4;
      data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = a * 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export function qrTexture(seed = 7) {
  const n = 21;
  const data = new Uint8Array(n * n * 4);
  const finder = (x, y) => {
    const inBox = (ox, oy) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
    const ring = (ox, oy) => {
      const dx = Math.min(x - ox, ox + 6 - x);
      const dy = Math.min(y - oy, oy + 6 - y);
      const m = Math.min(dx, dy);
      return m === 0 || m >= 2;
    };
    if (inBox(0, 0)) return ring(0, 0);
    if (inBox(14, 0)) return ring(14, 0);
    if (inBox(0, 14)) return ring(0, 14);
    return null;
  };
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const f = finder(x, y);
      const on = f === null ? hash(x, y, seed) > 0.5 : f;
      const i = (y * n + x) * 4;
      const v = on ? 20 : 245;
      data[i] = v; data[i + 1] = v; data[i + 2] = v; data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export function textSprite(text, color = '#67e8f9') {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,16,40,0.65)';
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.strokeRect(2, 2, 252, 60);
  g.fillStyle = color;
  g.font = '600 28px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
