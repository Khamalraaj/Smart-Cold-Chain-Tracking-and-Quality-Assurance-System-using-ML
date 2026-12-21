import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export default function IslandDiorama({ height = 640, bg = '#f4efe9' }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let animId = null;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || height || 640;
    const bgColor = (!bg || bg === 'transparent') ? null : new THREE.Color(typeof bg === 'string' && !bg.startsWith('#') ? '#' + bg : bg);

// ============================================================
// CONFIG
// ============================================================
const LOOP_SECONDS  = 85;
const STOP_SECONDS  = 5.0;
const ISLAND_RADIUS = 42; 
const NODE_COUNT    = 7;
const ROAD_WIDTH    = 4.0;
const TRUCK_SCALE   = 2.8; 

// ============================================================
// RENDERER & GRAPHICS
// ============================================================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(w, h);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25; 
renderer.outputColorSpace = THREE.SRGBColorSpace;
if (bgColor) {
  renderer.setClearColor(0x000000, 0);
} else {
  renderer.setClearColor(0x000000, 0);
}
renderer.domElement.style.background = 'transparent';
renderer.domElement.style.display = 'block';
renderer.domElement.style.outline = 'none';
container.appendChild(renderer.domElement);

// ============================================================
// SCENE / ENV
// ============================================================
const scene = new THREE.Scene();
scene.background = null;

function makeStudioEnv() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#3a4a60'); g.addColorStop(0.45, '#1a1e28'); g.addColorStop(1, '#050508');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(255,210,140,0.14)'; ctx.fillRect(0, 60, 512, 40);
  ctx.fillStyle = 'rgba(140,200,255,0.10)'; ctx.fillRect(0, 180, 512, 30);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();
scene.environment = pmrem.fromEquirectangular(makeStudioEnv()).texture;

// ============================================================
// CAMERA
// ============================================================
const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 1000);
camera.position.set(48, 42, 48); 
camera.lookAt(0, 0, 0);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.5, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 22;
controls.maxDistance = 250; 
controls.maxPolarAngle = Math.PI * 0.49;

// ============================================================
// LIGHTS
// ============================================================
const sunDir = new THREE.Vector3().setFromSphericalCoords(
  1, Math.PI / 2 - THREE.MathUtils.degToRad(42), THREE.MathUtils.degToRad(120)
);
const sun = new THREE.DirectionalLight(0xfff2cc, 4.5); 
sun.position.copy(sunDir).multiplyScalar(100);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 200;
const SH = 62;
sun.shadow.camera.left = -SH; sun.shadow.camera.right = SH;
sun.shadow.camera.top  =  SH; sun.shadow.camera.bottom = -SH;
sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.03;
sun.shadow.radius = 3; sun.shadow.blurSamples = 16;
scene.add(sun, sun.target);

const amb = new THREE.HemisphereLight(0xa8c8e8, 0x5a4a2a, 0.95);
scene.add(amb);

// ============================================================
// NODE METADATA (Restored Full Names)
// ============================================================
const NODES = [
  { key: 'farm',      label: 'N01 · FARM',       color1: '#5cb52a', color2: '#2a6a10', yTop: 5.5 },
  { key: 'warehouse', label: 'N02 · WAREHOUSE',  color1: '#4cd7ff', color2: '#0a5a7a', yTop: 6.5 },
  { key: 'highway',   label: 'N03 · HIGHWAY',    color1: '#ffa040', color2: '#a05010', yTop: 8.5 },
  { key: 'customs',   label: 'N04 · CUSTOMS',    color1: '#ff6030', color2: '#8a2010', yTop: 6.5 },
  { key: 'cryo',      label: 'N05 · CRYO',       color1: '#a8dfff', color2: '#3a7aa0', yTop: 6.5 },
  { key: 'retail',    label: 'N06 · RETAIL',     color1: '#ff9050', color2: '#a04010', yTop: 6.5 },
  { key: 'consumer',  label: 'N07 · CONSUMER',   color1: '#3dff7a', color2: '#0a7a3a', yTop: 6.5 },
];
NODES.forEach((n, i) => { n.t = i / NODE_COUNT; });

// ============================================================
// TEXTURE FACTORY
// ============================================================
const rand = () => Math.random();
function makeCanvas(size, fn) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  fn(c.getContext('2d'), size); return c;
}
function sobelNormal(hc, strength = 2.2) {
  const s = hc.width, src = hc.getContext('2d').getImageData(0, 0, s, s).data;
  const out = document.createElement('canvas'); out.width = out.height = s;
  const img = out.getContext('2d').createImageData(s, s);
  const at = (x, y) => { x = ((x%s)+s)%s; y = ((y%s)+s)%s;
    const i = (y*s+x)*4; return (src[i]+src[i+1]+src[i+2])/765; };
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const tl = at(x-1,y-1), t = at(x,y-1), tr = at(x+1,y-1);
    const l = at(x-1,y), r = at(x+1,y);
    const bl = at(x-1,y+1), b = at(x,y+1), br = at(x+1,y+1);
    const dx = (tr+2*r+br) - (tl+2*l+bl);
    const dy = (bl+2*b+br) - (tl+2*t+tr);
    const nx = -dx*strength, ny = -dy*strength, nz = 1;
    const len = Math.hypot(nx, ny, nz);
    const i = (y*s+x)*4;
    img.data[i]   = (nx/len*0.5+0.5)*255;
    img.data[i+1] = (ny/len*0.5+0.5)*255;
    img.data[i+2] = (nz/len*0.5+0.5)*255;
    img.data[i+3] = 255;
  }
  out.getContext('2d').putImageData(img, 0, 0);
  return out;
}
function bakeAO(ac, strength = 0.55) {
  const s = ac.width, src = ac.getContext('2d').getImageData(0, 0, s, s).data;
  const out = document.createElement('canvas'); out.width = out.height = s;
  const img = out.getContext('2d').createImageData(s, s);
  for (let i = 0; i < src.length; i += 4) {
    const lum = (src[i]*0.3 + src[i+1]*0.59 + src[i+2]*0.11) / 255;
    const ao = Math.pow(lum, 1 + strength * (1 - lum));
    const v = 255 * (0.55 + 0.45 * ao);
    img.data[i] = img.data[i+1] = img.data[i+2] = v; img.data[i+3] = 255;
  }
  out.getContext('2d').putImageData(img, 0, 0);
  return out;
}
function texFrom(c, repeat = 4, srgb = false) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildPBR(size, hfn, cfn, rep = 4, ns = 2.2) {
  const cc = makeCanvas(size, cfn), hc = makeCanvas(size, hfn);
  return { map: texFrom(cc, rep, true), normalMap: texFrom(sobelNormal(hc, ns), rep),
           aoMap: texFrom(bakeAO(cc, 0.5), rep) };
}

const SZ = 1024;

const grassTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#777'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 40000; i++) {
      ctx.strokeStyle = `rgba(${rand()*100|0},${rand()*100|0},${rand()*60|0},0.6)`;
      ctx.lineWidth = 0.8;
      const x = rand()*s, y = rand()*s;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + (rand()-0.5)*4, y - 2 - rand()*4); ctx.stroke();
    }
  },
  (ctx, s) => {
    ctx.fillStyle = '#4a8f2e'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 60000; i++) {
      const g = 100 + rand()*130, r = 30 + rand()*50, b = 20 + rand()*40;
      ctx.fillStyle = `rgba(${r|0},${g|0},${b|0},${0.3 + rand()*0.5})`;
      ctx.beginPath(); ctx.arc(rand()*s, rand()*s, rand()*3, 0, 6.283); ctx.fill();
    }
    for (let i = 0; i < 8000; i++) {
      ctx.fillStyle = `rgba(${180+rand()*60|0},${200+rand()*40|0},${60+rand()*40|0},${rand()*0.5})`;
      ctx.fillRect(rand()*s, rand()*s, 1.5, 1.5);
    }
  }, 4, 1.4);

const soilTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#888'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 30000; i++) {
      const v = rand()*255 | 0; ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath(); ctx.arc(rand()*s, rand()*s, 0.5+rand()*4, 0, 6.283); ctx.fill();
    }
  },
  (ctx, s) => {
    ctx.fillStyle = '#4a3018'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 50000; i++) {
      const t = rand();
      if (t > 0.55) { const g = 45+rand()*55; ctx.fillStyle = `rgba(${g*1.7|0},${g|0},${g*0.5|0},${0.2+rand()*0.4})`; }
      else { const g = rand()*25; ctx.fillStyle = `rgba(${g|0},${g*0.7|0},${g*0.4|0},${0.4+rand()*0.4})`; }
      ctx.beginPath(); ctx.arc(rand()*s, rand()*s, 0.5+rand()*3, 0, 6.283); ctx.fill();
    }
  }, 4, 2.5);

const clayTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#777'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 400; i++) {
      ctx.strokeStyle = 'rgba(220,220,220,0.6)'; ctx.lineWidth = 1 + rand()*2;
      let x = rand()*s, y = rand()*s;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 6; j++) { x += (rand()-0.5)*60; y += (rand()-0.5)*60; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  },
  (ctx, s) => {
    ctx.fillStyle = '#9a4a28'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 20000; i++) {
      const v = rand()*40;
      ctx.fillStyle = `rgba(${90+v|0},${40+v*0.5|0},${20+v*0.3|0},0.3)`;
      ctx.beginPath(); ctx.arc(rand()*s, rand()*s, rand()*4, 0, 6.283); ctx.fill();
    }
  }, 3, 1.8);

const sandstoneTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#888'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 10; i++) { ctx.fillStyle = 'rgba(150,150,150,0.5)'; ctx.fillRect(0, (i/10)*s, s, 4+rand()*8); }
    for (let i = 0; i < 30000; i++) { const v = rand()*255|0; ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand()*s, rand()*s, 1+rand()*2, 1+rand()*2); }
  },
  (ctx, s) => {
    ctx.fillStyle = '#c4a882'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = `rgba(${160+rand()*40|0},${130+rand()*30|0},${90+rand()*20|0},0.5)`;
      ctx.fillRect(0, (i/12)*s, s, 3+rand()*5);
    }
    for (let i = 0; i < 40000; i++) {
      ctx.fillStyle = `rgba(${120+rand()*80|0},${90+rand()*60|0},${60+rand()*40|0},${rand()*0.4})`;
      ctx.fillRect(rand()*s, rand()*s, 1.5, 1.5);
    }
  }, 3, 1.6);

const bedrockTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#777'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 800; i++) {
      const x = rand()*s, y = rand()*s, sz = 8 + rand()*50;
      ctx.fillStyle = rand() > 0.5 ? '#aaa' : '#555';
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { const a = (k/6)*Math.PI*2;
        ctx.lineTo(x + Math.cos(a)*sz*(0.4+rand()*0.6), y + Math.sin(a)*sz*(0.4+rand()*0.6)); }
      ctx.closePath(); ctx.fill();
    }
  },
  (ctx, s) => {
    ctx.fillStyle = '#4a5866'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 600; i++) {
      const x = rand()*s, y = rand()*s, sz = 8 + rand()*40;
      ctx.fillStyle = `rgba(${50+rand()*50|0},${60+rand()*40|0},${75+rand()*40|0},${0.3+rand()*0.5})`;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { const a = (k/6)*Math.PI*2;
        ctx.lineTo(x + Math.cos(a)*sz*(0.4+rand()*0.6), y + Math.sin(a)*sz*(0.4+rand()*0.6)); }
      ctx.closePath(); ctx.fill();
    }
  }, 3, 2.2);

// Improved Asphalt Texture (Reduced aliasing)
const asphaltTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#777'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 20000; i++) {
      const v = rand()*255|0; ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand()*s, rand()*s, 2, 2);
    }
  },
  (ctx, s) => {
    ctx.fillStyle = '#1f2126'; ctx.fillRect(0, 0, s, s); // Darker base
    for (let i = 0; i < 40000; i++) {
      const v = rand();
      ctx.fillStyle = v > 0.7
        ? `rgba(${80+rand()*50|0},${80+rand()*50|0},${85+rand()*50|0},${0.2+rand()*0.3})`
        : `rgba(${25+rand()*20|0},${25+rand()*20|0},${28+rand()*20|0},${0.3+rand()*0.4})`;
      ctx.fillRect(rand()*s, rand()*s, 2+rand()*2, 2+rand()*2);
    }
    
    // Outer Edge Lines
    ctx.fillStyle = '#e0e5eb';
    ctx.fillRect(s * 0.08, 0, s * 0.04, s);
    ctx.fillRect(s * 0.88, 0, s * 0.04, s);

    // Center Dashed Line (50% length for seamless tiling)
    ctx.fillStyle = '#ffcc33';
    ctx.fillRect(s * 0.48, 0, s * 0.04, s * 0.5);
  }, 1, 0.8); // Lower normal strength

const brickTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#333'; ctx.fillRect(0, 0, s, s);
    const bw = s/8, bh = s/22, gap = 3;
    for (let row = 0; row < 22; row++) {
      const offX = (row%2)*bw/2;
      for (let col = -1; col < 9; col++) {
        ctx.fillStyle = '#bbb';
        ctx.fillRect(col*bw + offX + gap/2, row*bh + gap/2, bw-gap, bh-gap);
      }
    }
  },
  (ctx, s) => {
    ctx.fillStyle = '#3a2010'; ctx.fillRect(0, 0, s, s);
    const bw = s/8, bh = s/22, gap = 3;
    for (let row = 0; row < 22; row++) {
      const offX = (row%2)*bw/2;
      for (let col = -1; col < 9; col++) {
        const v = 0.75 + rand()*0.35;
        ctx.fillStyle = `rgb(${160*v|0},${75*v|0},${40*v|0})`;
        const x = col*bw + offX + gap/2, y = row*bh + gap/2;
        ctx.fillRect(x, y, bw-gap, bh-gap);
        for (let k = 0; k < 40; k++) {
          ctx.fillStyle = `rgba(0,0,0,${rand()*0.3})`;
          ctx.fillRect(x + rand()*(bw-gap), y + rand()*(bh-gap), 2, 2);
        }
      }
    }
  }, 3, 2.5);

const concreteTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#888'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = `rgba(${rand()*255|0},${rand()*255|0},${rand()*255|0},0.3)`;
      ctx.beginPath(); ctx.arc(rand()*s, rand()*s, 0.5+rand()*2, 0, 6.283); ctx.fill();
    }
    for (let i = 0; i < 8; i++) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, (i/8)*s, s, 2); }
  },
  (ctx, s) => {
    ctx.fillStyle = '#9a9a95'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 40000; i++) {
      ctx.fillStyle = rand() > 0.5
        ? `rgba(${120+rand()*40|0},${120+rand()*40|0},${118+rand()*40|0},${rand()*0.3})`
        : `rgba(${70+rand()*20|0},${70+rand()*20|0},${68+rand()*20|0},${rand()*0.35})`;
      ctx.beginPath(); ctx.arc(rand()*s, rand()*s, 0.5+rand()*2, 0, 6.283); ctx.fill();
    }
  }, 3, 1.5);

const frostTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#aaa'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1200; i++) {
      const x = rand()*s, y = rand()*s, r = 2+rand()*20;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
  },
  (ctx, s) => {
    ctx.fillStyle = '#c8d4de'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1500; i++) {
      const x = rand()*s, y = rand()*s, r = 3+rand()*25;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(240,250,255,0.55)');
      g.addColorStop(1, 'rgba(240,250,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
  }, 3, 3.0);

const woodTex = buildPBR(SZ,
  (ctx, s) => {
    ctx.fillStyle = '#aaa'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 200; i++) {
      ctx.strokeStyle = `rgba(${rand()*100|0},${rand()*100|0},${rand()*100|0},0.5)`;
      ctx.lineWidth = 0.5+rand()*2;
      let y = rand()*s;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x < s; x += 15) { y += (rand()-0.5)*6; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  },
  (ctx, s) => {
    ctx.fillStyle = '#c89a6a'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      ctx.strokeStyle = `rgba(${100+rand()*40|0},${70+rand()*30|0},${40+rand()*20|0},${0.35+rand()*0.4})`;
      ctx.lineWidth = 0.5+rand()*2;
      let y = rand()*s;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x < s; x += 12) { y += (rand()-0.5)*4; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }, 3, 1.5);

// ============================================================
// MATERIALS
// ============================================================
function stdPBR(t, extra = {}) {
  return new THREE.MeshStandardMaterial({
    map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(1, 1),
    aoMap: t.aoMap, aoMapIntensity: 0.85,
    roughness: extra.roughness ?? 0.75,
    metalness: extra.metalness ?? 0.0,
    envMapIntensity: extra.envMapIntensity ?? 1.0,
    ...extra,
  });
}

const materials = {
  grass:     stdPBR(grassTex,     { roughness: 0.70, envMapIntensity: 1.1, emissive: 0x1a3a0a, emissiveIntensity: 0.25 }),
  topsoil:   stdPBR(soilTex,      { roughness: 0.88, envMapIntensity: 0.6 }),
  clay:      stdPBR(clayTex,      { roughness: 0.72 }),
  sandstone: stdPBR(sandstoneTex, { roughness: 0.82 }),
  bedrock:   stdPBR(bedrockTex,   { roughness: 0.78 }),
  asphalt:   stdPBR(asphaltTex,   { roughness: 0.68, envMapIntensity: 1.0, normalScale: new THREE.Vector2(0.5, 0.5) }),
  brick:     stdPBR(brickTex,     { roughness: 0.82 }),
  concrete:  stdPBR(concreteTex,  { roughness: 0.78 }),
  cryo:      stdPBR(frostTex,     { roughness: 0.40, metalness: 0.15, envMapIntensity: 1.3 }),
  wood:      stdPBR(woodTex,      { roughness: 0.82 }),

  bark:   new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.92 }),
  leaf:   new THREE.MeshStandardMaterial({ color: 0x5cb52a, roughness: 0.68, emissive: 0x0d2005, emissiveIntensity: 0.35, side: THREE.DoubleSide }),
  leaf2:  new THREE.MeshStandardMaterial({ color: 0x7bc93c, roughness: 0.65, emissive: 0x102a05, emissiveIntensity: 0.4, side: THREE.DoubleSide }),
  leafDk: new THREE.MeshStandardMaterial({ color: 0x3f8a20, roughness: 0.72, emissive: 0x081a03, emissiveIntensity: 0.3, side: THREE.DoubleSide }),
  
  flowerP: new THREE.MeshStandardMaterial({ color: 0xff7ad4, roughness: 0.55, emissive: 0xff40b0, emissiveIntensity: 0.4 }),
  flowerY: new THREE.MeshStandardMaterial({ color: 0xffe04a, roughness: 0.55, emissive: 0xffb020, emissiveIntensity: 0.35 }),
  flowerW: new THREE.MeshStandardMaterial({ color: 0xfaf8f0, roughness: 0.55 }),

  galv:   new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.4, metalness: 0.95, envMapIntensity: 1.4 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xdadada, roughness: 0.06, metalness: 1.0, envMapIntensity: 1.8 }),
  glass:  new THREE.MeshPhysicalMaterial({ color: 0xdde8ee, roughness: 0.04, metalness: 0, transmission: 0.92, thickness: 0.15, ior: 1.52, envMapIntensity: 1.4 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.94 }),
  alert:  new THREE.MeshStandardMaterial({ color: 0x5a1400, emissive: 0xff6a1a, emissiveIntensity: 2.5, roughness: 0.4 }),
  verify: new THREE.MeshStandardMaterial({ color: 0x0a3a15, emissive: 0x3dff7a, emissiveIntensity: 2.8, roughness: 0.3 }),

  truckBody:  new THREE.MeshStandardMaterial({ color: 0x1f4e79, roughness: 0.45, metalness: 0.25, emissive: 0x0a2a3a, emissiveIntensity: 0.35 }),
  truckDoor:  new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.6, metalness: 0.3 }),

  hashDim:    new THREE.MeshStandardMaterial({ color: 0x2a1800, emissive: 0xffa040, emissiveIntensity: 0.7, roughness: 0.35, metalness: 0.6, transparent: true, opacity: 0.78 }),
  hashSealed: new THREE.MeshStandardMaterial({ color: 0x0a2010, emissive: 0x3dff7a, emissiveIntensity: 2.4, roughness: 0.30, metalness: 0.55 }),
  hashLinkLit:new THREE.MeshStandardMaterial({ color: 0x0a2010, emissive: 0x3dff7a, emissiveIntensity: 1.8, roughness: 0.4, metalness: 0.3, transparent: true, opacity: 0.9 }),
};

// ============================================================
// HELPERS
// ============================================================
function rbox(w, h, d, mat, x = 0, y = 0, z = 0, bevel = 0.02) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, bevel), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (m.geometry.attributes.uv && !m.geometry.attributes.uv2)
    m.geometry.setAttribute('uv2', m.geometry.attributes.uv);
  return m;
}
function rcyl(r, h, mat, x = 0, y = 0, z = 0, seg = 32) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg, 1), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (m.geometry.attributes.uv && !m.geometry.attributes.uv2)
    m.geometry.setAttribute('uv2', m.geometry.attributes.uv);
  return m;
}
function contactShadow(w, d, x, y, z, opacity = 0.55) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0, `rgba(0,0,0,${opacity})`);
  g.addColorStop(0.6, `rgba(0,0,0,${opacity*0.35})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0,0,128,128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.renderOrder = 1;
  return m;
}

// ============================================================
// HUMAN AI & ANIMALS
// ============================================================
const animatedHumans = [];
const animatedCows = [];
const animatedTrees = [];

function createHuman(x, z, parent, color, role, nodeIdx = -1, baseRotation = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = baseRotation;
  g.scale.setScalar(1.85);

  const shirtMat = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x223042, roughness: 0.85 });
  const skinMat  = new THREE.MeshStandardMaterial({ color: 0xd8a078, roughness: 0.8 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.24, 4, 8), shirtMat);
  torso.position.y = 0.48; torso.castShadow = true; g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), skinMat);
  head.position.y = 0.78; head.castShadow = true; g.add(head);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.18, 0.58, 0);
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.20, 4, 6), shirtMat);
  leftArm.position.y = -0.12; leftArm.castShadow = true;
  leftArmPivot.add(leftArm);
  g.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.18, 0.58, 0);
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.20, 4, 6), shirtMat);
  rightArm.position.y = -0.12; rightArm.castShadow = true;
  rightArmPivot.add(rightArm);
  g.add(rightArmPivot);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.07, 0.30, 0);
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 4, 6), pantsMat);
  leftLeg.position.y = -0.14; leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);
  g.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.07, 0.30, 0);
  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 4, 6), pantsMat);
  rightLeg.position.y = -0.14; rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);
  g.add(rightLegPivot);

  parent.add(g);

  animatedHumans.push({
    group: g,
    leftArmPivot, rightArmPivot,
    leftLegPivot, rightLegPivot,
    homeX: x, homeZ: z,
    baseRotation,
    role, nodeIdx,
    phase: rand() * Math.PI * 2,
    speed: 1.0 + rand() * 0.5,
    state: 'idle',
    waitTimer: rand() * 2,
    targetX: x,
    targetZ: z
  });
}

function createCow(x, z, parent, roamRadius = 2.6) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(1.85);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8f8f4, roughness: 0.85 });
  const spotMat  = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.9 });
  const noseMat  = new THREE.MeshStandardMaterial({ color: 0xffb6a8, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.95), whiteMat);
  body.position.y = 0.48; body.castShadow = true; g.add(body);

  const spot1 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.38), spotMat);
  spot1.position.set(0, 0.54, 0.12); g.add(spot1);
  const spot2 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.20, 0.26), spotMat);
  spot2.position.set(0, 0.46, -0.26); g.add(spot2);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.58, 0.44);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.36), whiteMat);
  head.position.set(0, 0.02, 0.16); head.castShadow = true;
  headPivot.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.12), noseMat);
  snout.position.set(0, -0.03, 0.35);
  headPivot.add(snout);
  g.add(headPivot);

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.62, -0.47);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.34), spotMat);
  tail.position.set(0, -0.15, -0.05);
  tail.rotation.x = 0.25;
  tailPivot.add(tail);
  g.add(tailPivot);

  const legGeo = new THREE.CylinderGeometry(0.05, 0.04, 0.38, 8);
  const legPivots = [];
  [[-0.18, -0.32], [0.18, -0.32], [-0.18, 0.32], [0.18, 0.32]].forEach(([lx, lz]) => {
    const lp = new THREE.Group();
    lp.position.set(lx, 0.36, lz);
    const leg = new THREE.Mesh(legGeo, spotMat);
    leg.position.y = -0.18; leg.castShadow = true;
    lp.add(leg);
    g.add(lp);
    legPivots.push(lp);
  });

  const startAngle = rand() * Math.PI * 2;
  g.rotation.y = startAngle;
  parent.add(g);

  animatedCows.push({
    group: g,
    headPivot,
    tailPivot,
    legPivots,
    homeX: x,
    homeZ: z,
    targetX: x + (rand() - 0.5) * roamRadius,
    targetZ: z + (rand() - 0.5) * roamRadius,
    roamRadius,
    state: rand() > 0.45 ? 'walking' : 'grazing',
    timer: 2.0 + rand() * 5.0,
    phase: rand() * Math.PI * 2,
    speed: 0.45 + rand() * 0.35
  });
}

// ============================================================
// ROAD CURVE & ISLAND
// ============================================================
const roadPts = [
  new THREE.Vector3(-16, 0.02, 14), new THREE.Vector3(0, 0.02, 19),
  new THREE.Vector3(16, 0.02, 14),  new THREE.Vector3(22, 0.02, 7),
  new THREE.Vector3(22, 0.02, 0),   new THREE.Vector3(20, 0.02, -7),
  new THREE.Vector3(14, 0.02, -14), new THREE.Vector3(6, 0.02, -19),
  new THREE.Vector3(0, 0.02, -20),  new THREE.Vector3(-6, 0.02, -19),
  new THREE.Vector3(-14, 0.02, -14),new THREE.Vector3(-19, 0.02, -7),
  new THREE.Vector3(-20, 0.02, 0),  new THREE.Vector3(-19, 0.02, 7),
];
const roadCurve = new THREE.CatmullRomCurve3(roadPts, true, 'catmullrom', 0.5);

const island = new THREE.Group();
scene.add(island);

{
  const geo = new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS - 0.03, 0.30, 384, 1);
  geo.setAttribute('uv2', geo.attributes.uv);
  const mesh = new THREE.Mesh(geo, materials.grass);
  mesh.position.y = -0.20;
  mesh.receiveShadow = true; mesh.castShadow = true;
  island.add(mesh);
}
[
  { r: ISLAND_RADIUS - 0.4, h: 2.2,  y: -3.55, mat: materials.bedrock,   n: 0.5 },
  { r: ISLAND_RADIUS - 0.2, h: 1.1,  y: -1.90, mat: materials.sandstone, n: 0.25 },
  { r: ISLAND_RADIUS,       h: 0.75, y: -0.98, mat: materials.clay,      n: 0.15 },
].forEach((s, idx) => {
  const geo = new THREE.CylinderGeometry(s.r, s.r*0.99, s.h, 384, 12, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const angle = Math.atan2(v.z, v.x);
    const rad = Math.hypot(v.x, v.z);
    if (rad > s.r * 0.9) {
      const n = Math.sin(angle*11 + idx*2.7) * s.n * 0.4 + Math.sin(angle*23 + idx*5.3) * s.n * 0.15;
      v.x += Math.cos(angle) * n; v.z += Math.sin(angle) * n;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  geo.setAttribute('uv2', geo.attributes.uv);
  const mesh = new THREE.Mesh(geo, s.mat);
  mesh.position.y = s.y;
  mesh.castShadow = true; mesh.receiveShadow = true;
  island.add(mesh);
});
{
  const inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.025, 1), materials.clay, 200);
  const d = new THREE.Object3D();
  for (let i = 0; i < 200; i++) {
    const a = rand()*Math.PI*2, r = (ISLAND_RADIUS - 4) + rand()*6;
    d.position.set(Math.cos(a)*r, -0.4 - rand()*3.5, Math.sin(a)*r);
    d.rotation.set(rand()*6.28, rand()*6.28, rand()*6.28);
    d.scale.setScalar(0.5 + rand()*2.2);
    d.updateMatrix();
    inst.setMatrixAt(i, d.matrix);
  }
  inst.castShadow = true; island.add(inst);
}
{
  const bladeGeo = new THREE.ConeGeometry(0.015, 0.14, 3);
  const N = 16000;
  const inst = new THREE.InstancedMesh(bladeGeo, materials.grass, N);
  const d = new THREE.Object3D();
  let placed = 0; const R = ISLAND_RADIUS - 0.5;
  while (placed < N) {
    const a = rand()*Math.PI*2, r = Math.sqrt(rand())*R;
    const x = Math.cos(a)*r, z = Math.sin(a)*r;
    d.position.set(x, 0.05, z);
    d.rotation.set((rand()-0.5)*0.25, rand()*6.28, (rand()-0.5)*0.25);
    d.scale.setScalar(0.8 + rand()*1.1);
    d.updateMatrix();
    inst.setMatrixAt(placed++, d.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = true; island.add(inst);
}

// ---- FLOWERS ----
{
  const flowerGeo = new THREE.SphereGeometry(0.06, 6, 6);
  const numFlowers = 400; 
  const instP = new THREE.InstancedMesh(flowerGeo, materials.flowerP, numFlowers);
  const instY = new THREE.InstancedMesh(flowerGeo, materials.flowerY, numFlowers);
  const instW = new THREE.InstancedMesh(flowerGeo, materials.flowerW, numFlowers);
  
  const d = new THREE.Object3D();
  let pCount = 0, yCount = 0, wCount = 0;
  let attempts = 0;
  
  while ((pCount < numFlowers || yCount < numFlowers || wCount < numFlowers) && attempts < 5000) {
    attempts++;
    const a = rand() * Math.PI * 2;
    const r = 2 + Math.sqrt(rand()) * 8; 
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    
    let nearRoad = false;
    for (let t = 0; t < 1; t += 0.05) {
      const rp = roadCurve.getPointAt(t);
      if (Math.hypot(rp.x - x, rp.z - z) < ROAD_WIDTH) { nearRoad = true; break; }
    }
    if (nearRoad) continue;

    d.position.set(x, 0.1 + rand()*0.05, z);
    d.rotation.set(0, rand() * 6.28, 0);
    d.scale.setScalar(0.9 + rand() * 0.9);
    d.updateMatrix();
    
    const type = rand();
    if (type < 0.33 && pCount < numFlowers) instP.setMatrixAt(pCount++, d.matrix);
    else if (type < 0.66 && yCount < numFlowers) instY.setMatrixAt(yCount++, d.matrix);
    else if (wCount < numFlowers) instW.setMatrixAt(wCount++, d.matrix);
  }
  
  instP.count = pCount; instY.count = yCount; instW.count = wCount;
  instP.instanceMatrix.needsUpdate = true; instY.instanceMatrix.needsUpdate = true; instW.instanceMatrix.needsUpdate = true;
  island.add(instP, instY, instW);
}

// ============================================================
// BUILDINGS & WORKERS
// ============================================================
const nodeData = NODES.map((n) => {
  const p = roadCurve.getPointAt(n.t);
  const tan = roadCurve.getTangentAt(n.t);
  const normal = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  if (normal.dot(p) < 0) normal.negate();
  
  let offset = 11.2;
  if (n.key === 'highway') offset = 0;
  const bPos = p.clone().add(normal.multiplyScalar(offset));
  
  const colorMap = { farm: 0xffb855, warehouse: 0xa8c8e8, highway: 0xffa840, customs: 0xff8040, cryo: 0x9cd4ff, retail: 0xff9050, consumer: 0x6cff8a };
  const l = new THREE.PointLight(colorMap[n.key], 8.0, 12.0, 2.0);
  l.position.set(bPos.x, 4.0, bPos.z);
  scene.add(l);
  
  return { ...n, roadPos: p, buildingPos: bPos, tangent: tan, normal: normal };
});

let highwayBarrier = null;

// Trees
function addTree(x, z, scale = 2.4, canopyType = 'round', leafMat = materials.leaf) {
  const tree = new THREE.Group();
  tree.position.set(x, 0.10, z);
  tree.scale.setScalar(scale);
  tree.add(rcyl(0.10, 1.0, materials.bark, 0, 0.5, 0, 10));

  const crownGroup = new THREE.Group();
  if (canopyType === 'round') {
    const main = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), leafMat);
    main.position.y = 1.4; main.castShadow = true; crownGroup.add(main);
    const s1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 1), leafMat);
    s1.position.set(0.32, 1.15, 0.18); s1.castShadow = true; crownGroup.add(s1);
    const s2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.40, 1), leafMat);
    s2.position.set(-0.25, 1.20, -0.22); s2.castShadow = true; crownGroup.add(s2);
  } else {
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.65 - i*0.15, 0.65, 10), leafMat);
      cone.position.y = 1.05 + i*0.42; cone.castShadow = true; crownGroup.add(cone);
    }
  }
  tree.add(crownGroup);
  island.add(tree);
  island.add(contactShadow(1.4*scale, 1.4*scale, x, 0.16, z, 0.55));
  animatedTrees.push({ crown: crownGroup, phase: rand() * Math.PI * 2 });
}

let treesPlaced = 0, treeAttempts = 0;
while (treesPlaced < 220 && treeAttempts < 4000) {
  treeAttempts++;
  const a = rand() * Math.PI * 2;
  const r = Math.sqrt(rand()) * (ISLAND_RADIUS - 3.0);
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;

  let nearRoad = false;
  for (let t = 0; t < 1; t += 0.015) {
    const rp = roadCurve.getPointAt(t);
    if (Math.hypot(rp.x - x, rp.z - z) < ROAD_WIDTH * 1.45) { nearRoad = true; break; }
  }
  if (nearRoad) continue;

  let nearBuilding = false;
  for (const n of nodeData) {
    if (Math.hypot(n.buildingPos.x - x, n.buildingPos.z - z) < 9.5) { nearBuilding = true; break; }
  }
  if (nearBuilding) continue;

  const leafChoice = rand() < 0.5 ? materials.leaf : rand() < 0.5 ? materials.leaf2 : materials.leafDk;
  addTree(x, z, 2.0 + rand()*1.4, rand() > 0.45 ? 'round' : 'conical', leafChoice);
  treesPlaced++;
}

// Build Two-Way Road
function ribbonGeo(curve, width, segs) {
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const nx = -tan.z, nz = tan.x;
    const len = Math.hypot(nx, nz);
    const nX = nx/len, nZ = nz/len;
    positions.push(p.x + nX*width*0.5, p.y, p.z + nZ*width*0.5);
    positions.push(p.x - nX*width*0.5, p.y, p.z - nZ*width*0.5);
    // REDUCED REPEAT COUNT TO 12 TO FIX ALIASING
    uvs.push(0, t*12, 1, t*12);
  }
  for (let i = 0; i < segs; i++) {
    const a = i*2, b = a+1, c = a+2, d = a+3;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.setAttribute('uv2', geo.attributes.uv);
  return geo;
}
const roadBedMesh = new THREE.Mesh(ribbonGeo(roadCurve, ROAD_WIDTH + 0.45, 800), materials.concrete);
roadBedMesh.position.y = -0.008;
roadBedMesh.receiveShadow = true;
island.add(roadBedMesh);

const roadMesh = new THREE.Mesh(ribbonGeo(roadCurve, ROAD_WIDTH, 800), materials.asphalt);
roadMesh.receiveShadow = true;
island.add(roadMesh);

// ============================================================
// BUILDINGS MESHES
// ============================================================
let farmGatePivot = null, warehouseDoorMesh = null, cryoDoorMesh = null;
let customsBarrier = null, alertCaseMesh = null, verifyBadgeMesh = null;
let amberLED = null, greenLED = null;
const cryoFans = [];

// N01 Farm
{
  const idx = 0;
  const farm = new THREE.Group();
  farm.position.copy(nodeData[idx].buildingPos);
  farm.lookAt(nodeData[idx].roadPos);
  island.add(farm);
  
  farm.add(rbox(5.0, 3.0, 4.0, materials.glass, 0, 1.5, 0, 0.05));
  farm.add(rbox(5.2, 0.2, 4.2, materials.galv, 0, 3.1, 0, 0.05));
  farm.add(rbox(5.2, 0.2, 4.2, materials.galv, 0, 0.1, 0, 0.05));
  
  farm.add(rbox(5.0, 0.2, 3.0, materials.topsoil, 0, 0.1, 4.0, 0.05));
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      farm.add(rcyl(0.22, 0.65, materials.grass, -2.0+i*1.0, 0.4, 3.0+j*1.0, 6));
    }
  }

  farmGatePivot = new THREE.Group();
  farmGatePivot.position.set(-2.5, 0.6, 5.6);
  farmGatePivot.add(rbox(2.4, 0.8, 0.12, materials.wood, 1.2, 0, 0, 0.02));
  farm.add(farmGatePivot);
  
  createHuman(-1.6, 4.8, farm, 0xffaa00, 'farmer', 0, Math.PI);
  createHuman(1.8, 4.5, farm, 0xe06622, 'farmer', 0, Math.PI); 
  createCow(3.4, 3.8, farm, 1.6);
  createCow(4.2, 5.2, farm, 1.6);
  
  island.add(contactShadow(11, 11, nodeData[idx].buildingPos.x, 0.02, nodeData[idx].buildingPos.z, 0.4));
}
// N02 Warehouse
{
  const idx = 1;
  const wh = new THREE.Group();
  wh.position.copy(nodeData[idx].buildingPos);
  wh.lookAt(nodeData[idx].roadPos);
  island.add(wh);
  
  wh.add(rbox(6.0, 4.0, 5.0, materials.concrete, 0, 2.0, 0, 0.05));
  wh.add(rbox(6.5, 0.2, 5.5, materials.galv, 0, 4.1, 0, 0.05));
  
  warehouseDoorMesh = rbox(2.2, 2.5, 0.12, materials.galv, 0, 1.25, 2.55, 0.02);
  wh.add(warehouseDoorMesh);
  
  createHuman(2.2, 3.6, wh, 0x4488ff, 'worker', 1, Math.PI);
  createHuman(-2.0, 3.4, wh, 0x22ccff, 'worker', 1, Math.PI);
  
  island.add(contactShadow(12, 12, nodeData[idx].buildingPos.x, 0.02, nodeData[idx].buildingPos.z, 0.5));
}
// N03 Highway (Toll Plaza)
{
  const idx = 2;
  const cp = new THREE.Group();
  cp.position.copy(nodeData[idx].roadPos);
  cp.lookAt(nodeData[idx].roadPos.clone().add(nodeData[idx].tangent));
  island.add(cp);
  
  cp.add(rbox(0.45, 6.2, 0.45, materials.galv, -3.9, 3.1, 0, 0.02));
  cp.add(rbox(0.45, 6.2, 0.45, materials.galv, 3.9, 3.1, 0, 0.02));
  cp.add(rbox(8.8, 0.55, 3.2, materials.concrete, 0, 6.2, 0, 0.05));
  
  cp.add(rbox(1.5, 2.5, 1.5, materials.concrete, 3.1, 1.25, 0, 0.05));
  cp.add(rbox(1.6, 0.2, 1.6, materials.galv, 3.1, 2.6, 0, 0.05));
  
  const pivot = new THREE.Group();
  pivot.position.set(2.3, 1.35, 0); 
  pivot.add(rbox(4.4, 0.22, 0.22, materials.chrome, -2.2, 0, 0, 0.02));
  cp.add(pivot);
  highwayBarrier = pivot;
  
  amberLED = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 1 }));
  amberLED.position.set(3.1, 3.1, 1.0);
  cp.add(amberLED);
  greenLED = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3dff7a, transparent: true, opacity: 0 }));
  greenLED.position.set(3.1, 3.1, 1.0);
  cp.add(greenLED);
  
  createHuman(3.1, 0, cp, 0xffa040, 'toll', 2, Math.PI);
}
// N04 Customs
{
  const idx = 3;
  const c = new THREE.Group();
  c.position.copy(nodeData[idx].buildingPos);
  c.lookAt(nodeData[idx].roadPos);
  island.add(c);
  
  c.add(rbox(5.0, 4.0, 4.0, materials.brick, 0, 2.0, 0, 0.05));
  c.add(rbox(2.0, 3.0, 2.0, materials.concrete, 3.5, 1.5, 0, 0.05));
  
  customsBarrier = rbox(4.2, 0.22, 0.22, materials.chrome, 1.5, 1.3, 3.2, 0.02);
  c.add(customsBarrier);
  
  createHuman(-1.8, 3.5, c, 0xff6030, 'customs', 3, Math.PI);
  
  island.add(contactShadow(15, 15, nodeData[idx].buildingPos.x, 0.02, nodeData[idx].buildingPos.z, 0.5));
}
// N05 Cryo
{
  const idx = 4;
  const c = new THREE.Group();
  c.position.copy(nodeData[idx].buildingPos);
  c.lookAt(nodeData[idx].roadPos);
  island.add(c);
  
  c.add(rbox(6.0, 4.0, 5.0, materials.cryo, 0, 2.0, 0, 0.05));
  cryoDoorMesh = rbox(2.2, 2.5, 0.12, materials.cryo, 0, 1.25, 2.55, 0.02);
  c.add(cryoDoorMesh);
  
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = -1.5 + i*3.0, z = -1.0 + j*2.0;
    c.add(rcyl(1.0, 0.4, materials.galv, x, 4.2, z, 24));
    const fan = rcyl(0.8, 0.1, materials.galv, x, 4.5, z, 8);
    c.add(fan); cryoFans.push(fan);
  }
  
  createHuman(2.2, 3.6, c, 0x88ddff, 'cryotech', 4, Math.PI);
  
  island.add(contactShadow(15, 15, nodeData[idx].buildingPos.x, 0.02, nodeData[idx].buildingPos.z, 0.5));
}
// N06 Retail
{
  const idx = 5;
  const c = new THREE.Group();
  c.position.copy(nodeData[idx].buildingPos);
  c.lookAt(nodeData[idx].roadPos);
  island.add(c);
  
  c.add(rbox(6.0, 3.5, 4.0, materials.brick, 0, 1.75, 0, 0.05));
  c.add(rbox(5.0, 2.0, 0.1, materials.glass, 0, 1.0, 2.05, 0.02));
  c.add(rbox(6.0, 0.2, 2.0, materials.wood, 0, 3.6, 3.0, 0.05));
  
  alertCaseMesh = rbox(1.0, 1.2, 0.4, materials.alert.clone(), 3.0, 0.6, 2.5, 0.05);
  c.add(alertCaseMesh);
  
  createHuman(-1.5, 3.6, c, 0xff9050, 'retail', 5, Math.PI);
  
  island.add(contactShadow(15, 15, nodeData[idx].buildingPos.x, 0.02, nodeData[idx].buildingPos.z, 0.5));
}
// N07 Consumer
{
  const idx = 6;
  const c = new THREE.Group();
  c.position.copy(nodeData[idx].buildingPos);
  c.lookAt(nodeData[idx].roadPos);
  island.add(c);
  
  c.add(rbox(6.0, 4.0, 5.0, materials.concrete, 0, 2.0, 0, 0.05));
  c.add(rbox(5.0, 3.0, 0.1, materials.glass, 0, 1.5, 2.55, 0.02));
  c.add(rbox(8.0, 0.2, 6.0, materials.concrete, 0, 0.1, 5.0, 0.05));
  
  verifyBadgeMesh = rbox(2.0, 2.0, 0.2, materials.verify.clone(), 0, 4.0, 5.0, 0.05);
  c.add(verifyBadgeMesh);
  
  createHuman(2.0, 4.8, c, 0x00ff88, 'customer', 6, Math.PI);
  createHuman(-2.0, 4.6, c, 0xffe04a, 'customer', 6, Math.PI);
  
  island.add(contactShadow(15, 15, nodeData[idx].buildingPos.x, 0.02, nodeData[idx].buildingPos.z, 0.5));
}

// Free-roaming civilians
for (let i = 0; i < 8; i++) {
  const a = rand() * Math.PI * 2;
  const r = 4 + rand() * 8;
  createHuman(Math.cos(a)*r, Math.sin(a)*r, island, 0xcccccc, 'civilian', -1, 0);
}

// Scattered Cows
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2 + rand() * 0.3;
  const r = 4.0 + rand() * 8.5;
  createCow(Math.cos(a) * r, Math.sin(a) * r, island, 3.2);
}

// ============================================================
// HERO TRUCK
// ============================================================
function buildSemiTruck() {
  const g = new THREE.Group();
  g.scale.setScalar(TRUCK_SCALE);
  g.add(rbox(0.36, 0.30, 0.84, materials.truckBody, 0, 0.25, 0, 0.015));
  g.add(rbox(0.32, 0.27, 0.32, materials.chrome, 0, 0.22, 0.58, 0.012));
  g.add(rbox(0.28, 0.15, 0.02, materials.glass, 0, 0.31, 0.74, 0.004));
  g.add(rbox(0.26, 0.12, 0.08, materials.galv, 0, 0.43, -0.45, 0.005));
  const door = rbox(0.32, 0.25, 0.02, materials.truckDoor, 0, 0.25, -0.43, 0.005);
  g.add(door);

  const truckWheels = [];
  [[-0.34,-0.18],[0.34,-0.18],[-0.05,-0.18],[-0.05,0.18],[0.38,-0.18],[0.38,0.18]].forEach(([z, x]) => {
    const w = rcyl(0.085, 0.065, materials.rubber, x, 0.085, z, 16);
    w.rotation.z = Math.PI/2;
    g.add(w);
    truckWheels.push(w);
  });

  const hl1 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }));
  hl1.position.set(-0.11, 0.24, 0.75);
  g.add(hl1);
  const hl2 = hl1.clone(); hl2.position.x = 0.11; g.add(hl2);

  const pt = new THREE.PointLight(0xffe0a0, 2.2, 6, 2);
  pt.position.set(0, 0.35, 0.8);
  g.add(pt);

  return { group: g, door, wheels: truckWheels };
}

const heroTruckObj = buildSemiTruck();
const heroTruck = heroTruckObj.group;
const truckDoor = heroTruckObj.door;
const wheels = heroTruckObj.wheels;
island.add(heroTruck);

// ============================================================
// HASH BLOCKS & FLAGS
// ============================================================
const hashBlocks = nodeData.map(n => {
  const block = rbox(0.55, 0.55, 0.55, materials.hashDim.clone(), n.buildingPos.x, n.yTop ?? 5.5, n.buildingPos.z, 0.04);
  block.userData.sealed = false;
  block.userData.sealTime = 0;
  island.add(block);
  return { node: n, mesh: block };
});
const hashLinks = [];
for (let i = 0; i < nodeData.length; i++) {
  const a = nodeData[i];
  const b = nodeData[(i + 1) % nodeData.length];
  const ctrl = new THREE.CatmullRomCurve3([
    new THREE.Vector3(a.buildingPos.x, a.yTop ?? 5.5, a.buildingPos.z),
    new THREE.Vector3((a.buildingPos.x+b.buildingPos.x)/2 + ((a.buildingPos.z+b.buildingPos.z)/2) * 0.15,
                      Math.max(a.yTop ?? 5.5, b.yTop ?? 5.5) + 0.8,
                      (a.buildingPos.z+b.buildingPos.z)/2 - ((a.buildingPos.x+b.buildingPos.x)/2) * 0.15),
    new THREE.Vector3(b.buildingPos.x, b.yTop ?? 5.5, b.buildingPos.z),
  ]);
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(ctrl, 32, 0.04, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x1a0a00, emissive: 0x6a4a20, emissiveIntensity: 0.3, roughness: 0.4, metalness: 0.3, transparent: true, opacity: 0 })
  );
  island.add(tube);
  hashLinks.push({ mesh: tube, from: i, to: (i + 1) % nodeData.length });
}

function makeFlagTexture(color1, color2, text) {
  const w = 640, h = 240;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 10;
  const pad = 20, rad = 46, x = pad, y = pad;
  const pw = w - pad*2, ph = h - pad*2 - 32, tailW = 40, tailH = 30;
  ctx.beginPath();
  ctx.moveTo(x + rad, y); ctx.lineTo(x + pw - rad, y);
  ctx.quadraticCurveTo(x + pw, y, x + pw, y + rad);
  ctx.lineTo(x + pw, y + ph - rad);
  ctx.quadraticCurveTo(x + pw, y + ph, x + pw - rad, y + ph);
  ctx.lineTo(x + pw/2 + tailW, y + ph); ctx.lineTo(x + pw/2, y + ph + tailH); ctx.lineTo(x + pw/2 - tailW, y + ph);
  ctx.lineTo(x + rad, y + ph);
  ctx.quadraticCurveTo(x, y + ph, x, y + ph - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, y, 0, y + ph);
  grad.addColorStop(0, color1); grad.addColorStop(1, color2);
  ctx.fillStyle = grad; ctx.fill();
  ctx.restore();
  ctx.lineWidth = 9; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.stroke();
  ctx.font = 'bold 68px "Arial Black", "Helvetica Black", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = '#000000';
  ctx.strokeText(text, w/2, y + ph/2);
  ctx.fillStyle = '#ffffff'; ctx.fillText(text, w/2, y + ph/2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

nodeData.forEach(n => {
  const tex = makeFlagTexture(n.color1, n.color2, n.label);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(n.buildingPos.x, (n.yTop ?? 5.5) + 3.0, n.buildingPos.z);
  sprite.scale.set(12.0, 4.5, 1);
  sprite.visible = false;
  sprite.userData.showTime = 0;
  mat.opacity = 0;
  island.add(sprite);
  n.flagSprite = sprite;
});

// ============================================================
// SCHEDULE
// ============================================================
const DRIVE_TOTAL = LOOP_SECONDS - STOP_SECONDS * NODE_COUNT;
const driveTime = DRIVE_TOTAL / NODE_COUNT;
const TIME_OFFSET = 6 * (driveTime + STOP_SECONDS) + driveTime * 0.5;

const segments = [];
let cursor = 0;

for (let k = 0; k < NODE_COUNT; k++) {
  const fromT = nodeData[k].t;
  let toT = nodeData[(k + 1) % NODE_COUNT].t;
  if (k === NODE_COUNT - 1) toT = 1.0;

  segments.push({
    driveStart: cursor, driveEnd: cursor + driveTime,
    fromT: fromT, toT: toT,
    stopStart: cursor + driveTime, stopEnd: cursor + driveTime + STOP_SECONDS,
    nodeIdx: (k + 1) % NODE_COUNT, 
  });
  cursor += driveTime + STOP_SECONDS;
}

function truckStateAt(t) {
  const tt = t % LOOP_SECONDS;
  let seg = segments[segments.length - 1];
  for (const s of segments) { if (tt < s.stopEnd) { seg = s; break; } }
  if (tt < seg.driveEnd) {
    const progress = (tt - seg.driveStart) / (seg.driveEnd - seg.driveStart);
    const eased = progress * progress * (3 - 2 * progress);
    const tParam = seg.fromT + (seg.toT - seg.fromT) * eased;
    return { tParam: tParam % 1.0, state: 'driving', nodeIdx: -1, stopProgress: 0 };
  } else {
    const sp = Math.min(1, Math.max(0, (tt - seg.stopStart) / STOP_SECONDS));
    return { tParam: seg.toT % 1.0, state: 'stopped', nodeIdx: seg.nodeIdx, stopProgress: sp };
  }
}

// ============================================================
// MIST & POST
// ============================================================
function makeMistTexture(r, g, b) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.7)`); grad.addColorStop(0.5, `rgba(${r},${g},${b},0.2)`); grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const mistRegistry = [];
function addNodeMist({ center, radius, color, count, size, opacity, rise }) {
  const tex = makeMistTexture(...color);
  const group = new THREE.Group(); group.position.copy(center); scene.add(group);
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: opacity * (0.6 + rand()*0.4) });
    const s = new THREE.Sprite(mat);
    const a = rand()*Math.PI*2, r = rand()*radius;
    s.position.set(Math.cos(a)*r, rand()*0.6, Math.sin(a)*r);
    s.scale.setScalar(size * (0.6 + rand()*0.8));
    s.userData = { baseY: s.position.y, phase: rand()*6.28, speed: 0.2 + rand()*0.4, rise, baseOpacity: mat.opacity };
    group.add(s); mistRegistry.push(s);
  }
}
addNodeMist({ center: new THREE.Vector3(nodeData[0].buildingPos.x, 1.0, nodeData[0].buildingPos.z), radius: 3.0, color: [255,180,90], count: 15, size: 0.5, opacity: 0.35, rise: 0.5 });
addNodeMist({ center: new THREE.Vector3(nodeData[1].buildingPos.x, 3.0, nodeData[1].buildingPos.z), radius: 2.0, color: [200,210,220], count: 12, size: 0.8, opacity: 0.3, rise: 1.5 });
addNodeMist({ center: new THREE.Vector3(nodeData[4].buildingPos.x, 2.0, nodeData[4].buildingPos.z), radius: 2.5, color: [190,225,255], count: 20, size: 1.0, opacity: 0.4, rise: 2.0 });

const composer = new EffectComposer(renderer);
composer.setSize(w, h);
const renderPass = new RenderPass(scene, camera);
if (bgColor) {
  renderPass.clearColor = bgColor;
  renderPass.clearAlpha = 1;
}
composer.addPass(renderPass);
composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.65, 0.95));
composer.addPass(new SMAAPass(w, h)); 
if (!bgColor) {
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null }, vignette: { value: 0.15 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float vignette; varying vec2 vUv;
      void main(){ vec4 col = texture2D(tDiffuse, vUv); vec2 c = vUv - 0.5;
        col.rgb *= 1.0 - dot(c, c) * vignette * 2.0; gl_FragColor = col; }`,
  }));
}
composer.addPass(new OutputPass());

// ============================================================
// LOGIC
// ============================================================
const simState = { sealed: new Array(NODE_COUNT).fill(false), sealedCount: 0, lastLoop: -1, activeNode: -1 };

function playHandoff(nodeIdx, progress) {
  const peak = Math.sin(progress * Math.PI);
  switch (nodeIdx) {
    case 0: if (farmGatePivot) farmGatePivot.rotation.y = -peak * (Math.PI / 2); break;
    case 1: if (warehouseDoorMesh) warehouseDoorMesh.position.y = 1.25 + peak * 1.5; break;
    case 2:
      if (highwayBarrier) highwayBarrier.rotation.z = -peak * (Math.PI / 2);
      if (amberLED) amberLED.material.opacity = 1 - peak;
      if (greenLED) greenLED.material.opacity = peak;
      break;
    case 3: if (customsBarrier) customsBarrier.rotation.z = -peak * (Math.PI / 2); break;
    case 4: if (cryoDoorMesh) cryoDoorMesh.position.y = 1.25 + peak * 1.5; break;
    case 5: if (alertCaseMesh) alertCaseMesh.material.emissiveIntensity = 2.5 + peak * 4.0; break;
    case 6: if (verifyBadgeMesh) verifyBadgeMesh.material.emissiveIntensity = 2.0 + peak * 4.0; break;
  }
}
function resetHandoff(nodeIdx) {
  switch (nodeIdx) {
    case 0: if (farmGatePivot) farmGatePivot.rotation.y = 0; break;
    case 1: if (warehouseDoorMesh) warehouseDoorMesh.position.y = 1.25; break;
    case 2:
      if (highwayBarrier) highwayBarrier.rotation.z = 0;
      if (amberLED) amberLED.material.opacity = 1;
      if (greenLED) greenLED.material.opacity = 0;
      break;
    case 3: if (customsBarrier) customsBarrier.rotation.z = 0; break;
    case 4: if (cryoDoorMesh) cryoDoorMesh.position.y = 1.25; break;
    case 5: if (alertCaseMesh) alertCaseMesh.material.emissiveIntensity = 2.5; break;
    case 6: if (verifyBadgeMesh) verifyBadgeMesh.material.emissiveIntensity = 2.0; break;
  }
}

const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
const laneNormal = new THREE.Vector3();
let lastTime = 0;

function animate() {
  const rawElapsed = clock.getElapsedTime();
  const dt = Math.min(0.05, rawElapsed - lastTime);
  lastTime = rawElapsed;
  const elapsed = rawElapsed + TIME_OFFSET;

  const loopNum = Math.floor(rawElapsed / LOOP_SECONDS);
  if (loopNum !== simState.lastLoop) {
    simState.lastLoop = loopNum;
    simState.sealed = new Array(NODE_COUNT).fill(false);
    simState.sealedCount = 0;
    simState.activeNode = -1;
    hashBlocks.forEach(hb => {
      hb.mesh.material = materials.hashDim.clone();
      hb.mesh.userData.sealed = false;
      hb.mesh.scale.setScalar(1);
    });
    hashLinks.forEach(hl => { hl.mesh.material.opacity = 0; });
    for (let i = 0; i < NODE_COUNT; i++) resetHandoff(i);
  }

  // Hero Truck
  const ts = truckStateAt(elapsed);
  const pos = roadCurve.getPointAt(ts.tParam);
  const tan = roadCurve.getTangentAt(ts.tParam);
  laneNormal.set(-tan.z, 0, tan.x).normalize();

  heroTruck.position.copy(pos).addScaledVector(laneNormal, ROAD_WIDTH * 0.24);
  heroTruck.position.y += 0.04;
  tmp.copy(heroTruck.position).add(tan);
  heroTruck.lookAt(tmp);

  if (ts.state === 'driving') wheels.forEach(w => { w.rotation.x -= 0.16; });
  truckDoor.position.y = ts.state === 'stopped' ? 0.25 + Math.sin(ts.stopProgress * Math.PI) * 0.24 : 0.25;

  // Human AI
  for (const h of animatedHumans) {
    const isTruckAtMyNode = (ts.state === 'stopped' && ts.nodeIdx === h.nodeIdx);
    
    if (h.role !== 'civilian') {
      h.group.position.set(h.homeX, 0, h.homeZ);
      h.group.rotation.y = h.baseRotation;
    }

    if (isTruckAtMyNode) {
      h.group.position.y = 0;
      h.leftLegPivot.rotation.x = 0;
      h.rightLegPivot.rotation.x = 0;
      
      if (h.role === 'toll' || h.role === 'customs') {
        h.leftArmPivot.rotation.x = -Math.PI * 0.8 + Math.sin(rawElapsed * 10) * 0.2; 
        h.rightArmPivot.rotation.x = 0;
      } else if (h.role === 'farmer') {
        const bend = Math.max(0, Math.sin(rawElapsed * 4));
        h.leftArmPivot.rotation.x = -bend * 1.5;
        h.rightArmPivot.rotation.x = -bend * 1.5;
      } else {
        h.group.position.y = Math.abs(Math.sin(rawElapsed * 8)) * 0.1;
        h.leftArmPivot.rotation.x = -Math.PI * 0.75 + Math.sin(rawElapsed * 12) * 0.35;
        h.rightArmPivot.rotation.x = -Math.PI * 0.75 - Math.sin(rawElapsed * 12) * 0.35;
      }
      continue;
    }

    h.group.position.y = 0;
    
    if (h.role === 'farmer') {
      h.leftArmPivot.rotation.x = Math.sin(rawElapsed * 2 + h.phase) * 0.3;
      h.rightArmPivot.rotation.x = Math.sin(rawElapsed * 2 + h.phase) * 0.3;
      h.leftLegPivot.rotation.x = 0;
      h.rightLegPivot.rotation.x = 0;
    } 
    else if (h.role === 'worker') {
      h.leftArmPivot.rotation.x = -Math.PI * 0.3;
      h.rightArmPivot.rotation.x = -Math.PI * 0.3;
      h.leftLegPivot.rotation.x = 0;
      h.rightLegPivot.rotation.x = 0;
    }
    else if (h.role === 'toll') {
      h.group.rotation.y = h.baseRotation + Math.sin(rawElapsed * 0.5) * 0.2; 
      h.leftArmPivot.rotation.x = 0;
      h.rightArmPivot.rotation.x = 0;
      h.leftLegPivot.rotation.x = 0;
      h.rightLegPivot.rotation.x = 0;
    }
    else if (h.role === 'customs') {
      h.leftArmPivot.rotation.x = 0;
      h.rightArmPivot.rotation.x = -Math.PI * 0.2; 
      h.leftLegPivot.rotation.x = 0;
      h.rightLegPivot.rotation.x = 0;
    }
    else if (h.role === 'cryotech') {
      h.group.rotation.y = h.baseRotation + Math.sin(rawElapsed * 0.2) * 0.5;
      h.leftArmPivot.rotation.x = -Math.PI * 0.2;
      h.rightArmPivot.rotation.x = -Math.PI * 0.2;
    }
    else if (h.role === 'retail') {
      h.leftArmPivot.rotation.x = 0;
      h.rightArmPivot.rotation.x = 0;
    }
    else if (h.role === 'customer') {
      h.leftArmPivot.rotation.x = -Math.PI * 0.4; 
      h.rightArmPivot.rotation.x = -Math.PI * 0.4;
    }
    else if (h.role === 'civilian') {
      if (h.state === 'idle') {
        h.waitTimer -= dt;
        h.leftArmPivot.rotation.x = Math.sin(rawElapsed * 2 + h.phase) * 0.1;
        h.rightArmPivot.rotation.x = Math.sin(rawElapsed * 2 + h.phase) * 0.1;
        h.leftLegPivot.rotation.x = 0;
        h.rightLegPivot.rotation.x = 0;

        if (h.waitTimer <= 0) {
          h.state = 'walking';
          const angle = rand() * Math.PI * 2;
          const r = 3 + rand() * 10;
          h.targetX = Math.cos(angle) * r;
          h.targetZ = Math.sin(angle) * r;
        }
      } else if (h.state === 'walking') {
        const dx = h.targetX - h.group.position.x;
        const dz = h.targetZ - h.group.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.5) {
          h.state = 'idle';
          h.waitTimer = 1 + rand() * 3;
        } else {
          const move = Math.min(dist, h.speed * dt);
          h.group.position.x += (dx / dist) * move;
          h.group.position.z += (dz / dist) * move;
          h.group.rotation.y = Math.atan2(dx, dz);

          const stride = Math.sin(rawElapsed * 8.0 + h.phase) * 0.55;
          h.leftLegPivot.rotation.x = stride;
          h.rightLegPivot.rotation.x = -stride;
          h.leftArmPivot.rotation.x = -stride * 0.8;
          h.rightArmPivot.rotation.x = stride * 0.8;
        }
      }
    }
  }

  // Trees Wind
  for (const tr of animatedTrees) {
    tr.crown.rotation.z = Math.sin(rawElapsed * 1.6 + tr.phase) * 0.035;
    tr.crown.rotation.x = Math.cos(rawElapsed * 1.3 + tr.phase) * 0.025;
  }

  // Cows
  for (const cow of animatedCows) {
    cow.tailPivot.rotation.z = Math.sin(rawElapsed * 6.0 + cow.phase) * 0.35;
    if (cow.state === 'grazing') {
      cow.headPivot.rotation.x = 0.55 + Math.sin(rawElapsed * 5.5 + cow.phase) * 0.14;
    }
  }

  // Sealing Logic
  if (ts.state === 'stopped') {
    if (simState.activeNode !== -1 && simState.activeNode !== ts.nodeIdx) {
      resetHandoff(simState.activeNode);
    }
    simState.activeNode = ts.nodeIdx;
    playHandoff(ts.nodeIdx, ts.stopProgress);

    if (!simState.sealed[ts.nodeIdx]) {
      simState.sealed[ts.nodeIdx] = true;
      simState.sealedCount++;
      const hb = hashBlocks[ts.nodeIdx];
      hb.mesh.material = materials.hashSealed.clone();
      hb.mesh.userData.sealed = true;
      hb.mesh.userData.sealTime = elapsed;
      const prevIdx = (ts.nodeIdx - 1 + NODE_COUNT) % NODE_COUNT;
      if (simState.sealed[prevIdx]) {
        hashLinks[prevIdx].mesh.material = materials.hashLinkLit.clone();
        hashLinks[prevIdx].mesh.material.opacity = 0.9;
      }
    }
  } else {
    if (simState.activeNode !== -1) {
      resetHandoff(simState.activeNode);
      simState.activeNode = -1;
    }
  }

  hashBlocks.forEach(hb => {
    if (hb.mesh.userData.sealed) {
      const since = elapsed - hb.mesh.userData.sealTime;
      hb.mesh.scale.setScalar(since < 0.6 ? 1 + (1 - since / 0.6) * 0.7 : 1);
      hb.mesh.rotation.y += 0.018;
    }
  });

  // Flags
  nodeData.forEach((node, i) => {
    const sprite = node.flagSprite;
    if (ts.state === 'stopped' && ts.nodeIdx === i) {
      if (!sprite.visible) {
        sprite.visible = true;
        sprite.userData.showTime = elapsed;
        sprite.material.opacity = 0;
      }
      const since = elapsed - sprite.userData.showTime;
      let sc = since < 0.14 ? 1.35 * (since / 0.14) : (since < 0.24 ? 1.35 - 0.35 * ((since - 0.14) / 0.10) : 1.0);
      sprite.scale.set(12.0 * sc, 4.5 * sc, 1);
      sprite.material.opacity = Math.min(1, sprite.material.opacity + 0.15);
      sprite.material.rotation = Math.sin(elapsed * 5) * 0.035;
      sprite.position.y = (node.yTop ?? 5.5) + 3.0 + Math.sin(elapsed * 4) * 0.07;
    } else if (sprite.visible) {
      sprite.material.opacity -= 0.06;
      if (sprite.material.opacity <= 0) { sprite.visible = false; sprite.material.opacity = 0; }
    }
  });

  cryoFans.forEach(f => { f.rotation.y += 0.028 * 14; });
  for (const s of mistRegistry) {
    const u = s.userData;
    const cycle = (elapsed * u.speed + u.phase) % 3.0;
    s.position.y = u.baseY + cycle * u.rise;
    s.material.opacity = u.baseOpacity * Math.max(0, 1.0 - Math.abs(cycle / 3.0 - 0.5) * 2.0);
  }

  controls.update();
  renderer.render(scene, camera);
  animId = requestAnimationFrame(animate);
}

const handleResize = () => {
  if (!container) return;
  const newW = container.clientWidth || window.innerWidth;
  const newH = container.clientHeight || height || 640;
  camera.aspect = newW / newH;
  camera.updateProjectionMatrix();
  renderer.setSize(newW, newH);
  composer.setSize(newW, newH);
};

window.addEventListener('resize', handleResize);
animId = requestAnimationFrame(animate);

return () => {
  if (animId) cancelAnimationFrame(animId);
  window.removeEventListener('resize', handleResize);
  controls.dispose();
  renderer.dispose();
  if (renderer.domElement && renderer.domElement.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement);
  }
};
  }, [height, bg]);

  return (
    <div
      ref={mountRef}
      style={{
        width: '100%',
        height: typeof height === 'number' ? `${height}px` : height,
        position: 'relative',
        background: 'transparent',
        overflow: 'visible',
      }}
    />
  );
}
