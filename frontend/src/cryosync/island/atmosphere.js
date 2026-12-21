import * as THREE from 'three';
import { softSprite } from './textures.js';

const rand = (a, b) => a + Math.random() * (b - a);

export function createSky(sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uSun: { value: sunDir.clone().normalize() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 uSun; varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -0.4, 1.0);
        vec3 horizon = vec3(0.98, 0.80, 0.66);
        vec3 mid = vec3(0.62, 0.78, 0.93);
        vec3 zenith = vec3(0.16, 0.34, 0.72);
        vec3 below = vec3(0.55, 0.66, 0.82);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, zenith, smoothstep(0.18, 0.85, h));
        col = mix(col, below, smoothstep(0.0, -0.35, vDir.y));
        float s = max(dot(normalize(vDir), normalize(uSun)), 0.0);
        col += vec3(1.0, 0.78, 0.5) * (pow(s, 6.0) * 0.45 + pow(s, 120.0) * 1.2);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), mat);
  dome.name = 'sky';
  dome.renderOrder = -10;
  return dome;
}

function pointCloud({ count, spread, size, color, opacity, additive = false, texture, center = [0, 0, 0], yRange = [0, 1] }) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * spread;
    pos[i * 3] = center[0] + Math.cos(a) * r;
    pos[i * 3 + 1] = center[1] + rand(yRange[0], yRange[1]);
    pos[i * 3 + 2] = center[2] + Math.sin(a) * r;
    seed[i * 3] = Math.random() * 6.28;
    seed[i * 3 + 1] = rand(0.4, 1.2);
    seed[i * 3 + 2] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size, color, map: texture, transparent: true, opacity, depthWrite: false, sizeAttenuation: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return { pts, pos, seed, base: pos.slice(), center, spread, yRange };
}

export function createMist(centers) {
  const tex = softSprite(64);
  const group = new THREE.Group();
  const clouds = centers.map((c) => {
    const m = pointCloud({ count: 70, spread: c.spread, size: c.size ?? 2.4, color: c.color ?? 0xe8f3ff, opacity: c.opacity ?? 0.22, texture: tex, center: c.at, yRange: c.y ?? [0.1, 0.9] });
    group.add(m.pts);
    return m;
  });
  group.name = 'mist';
  return {
    group,
    update(t) {
      clouds.forEach((m) => {
        const p = m.pos;
        for (let i = 0; i < p.length / 3; i += 1) {
          const s = m.seed[i * 3];
          const sp = m.seed[i * 3 + 1];
          p[i * 3] = m.base[i * 3] + Math.sin(t * 0.18 * sp + s) * 0.9;
          p[i * 3 + 2] = m.base[i * 3 + 2] + Math.cos(t * 0.15 * sp + s * 1.7) * 0.9;
          p[i * 3 + 1] = m.base[i * 3 + 1] + Math.sin(t * 0.3 * sp + s) * 0.08;
        }
        m.pts.geometry.attributes.position.needsUpdate = true;
      });
    },
  };
}

export function createDust(radius = 9) {
  const tex = softSprite(32);
  const m = pointCloud({ count: 160, spread: radius, size: 0.085, color: 0xffe6b8, opacity: 0.75, additive: true, texture: tex, yRange: [0.3, 5.5] });
  m.pts.name = 'dust';
  return {
    group: m.pts,
    update(t) {
      const p = m.pos;
      for (let i = 0; i < p.length / 3; i += 1) {
        const s = m.seed[i * 3];
        const sp = m.seed[i * 3 + 1];
        p[i * 3] = m.base[i * 3] + Math.sin(t * 0.22 * sp + s) * 0.6;
        p[i * 3 + 1] = m.base[i * 3 + 1] + Math.sin(t * 0.35 * sp + s * 2) * 0.35;
        p[i * 3 + 2] = m.base[i * 3 + 2] + Math.cos(t * 0.2 * sp + s) * 0.6;
      }
      m.pts.geometry.attributes.position.needsUpdate = true;
    },
  };
}

export function createSteam(origin, { count = 36, height = 3.2, color = 0xf4f7fb } = {}) {
  const tex = softSprite(64);
  const m = pointCloud({ count, spread: 0.12, size: 0.7, color, opacity: 0.3, texture: tex, center: origin, yRange: [0, 0.2] });
  m.pts.name = 'steam';
  return {
    group: m.pts,
    update(t) {
      const p = m.pos;
      for (let i = 0; i < p.length / 3; i += 1) {
        const life = (t * 0.18 * m.seed[i * 3 + 1] + m.seed[i * 3 + 2]) % 1;
        p[i * 3] = origin[0] + Math.sin(life * 6 + m.seed[i * 3]) * 0.22 * life + life * 0.7;
        p[i * 3 + 1] = origin[1] + life * height;
        p[i * 3 + 2] = origin[2] + Math.cos(life * 5 + m.seed[i * 3]) * 0.22 * life;
      }
      m.pts.geometry.attributes.position.needsUpdate = true;
    },
  };
}

export function createClouds() {
  const tex = softSprite(128);
  const group = new THREE.Group();
  const sprites = [];
  for (let i = 0; i < 26; i += 1) {
    const mat = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color().setHSL(0.6, 0.15, rand(0.9, 1.0)), transparent: true, opacity: rand(0.25, 0.55), depthWrite: false, fog: false });
    const s = new THREE.Sprite(mat);
    const a = Math.random() * Math.PI * 2;
    const r = rand(6, 60);
    s.position.set(Math.cos(a) * r, rand(-16, -9), Math.sin(a) * r);
    const sc = rand(14, 30);
    s.scale.set(sc, sc * 0.45, 1);
    s.userData = { r, a, speed: rand(0.004, 0.012), y: s.position.y };
    group.add(s);
    sprites.push(s);
  }
  group.name = 'clouds';
  return {
    group,
    update(t) {
      sprites.forEach((s) => {
        const a = s.userData.a + t * s.userData.speed;
        s.position.x = Math.cos(a) * s.userData.r;
        s.position.z = Math.sin(a) * s.userData.r;
      });
    },
  };
}

export function createBirds() {
  const group = new THREE.Group();
  const birds = [];
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.42, 0, -0.1, 0.1, 0, 0.12], 3));
  wingGeo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color: 0x2a3140, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 6; i += 1) {
    const b = new THREE.Group();
    const l = new THREE.Mesh(wingGeo, mat);
    const r = new THREE.Mesh(wingGeo, mat);
    r.scale.x = -1;
    b.add(l, r);
    b.userData = { radius: rand(20, 30), phase: rand(0, 6.28), speed: rand(0.05, 0.09), y: rand(5, 10), flap: rand(6, 9), l, r };
    group.add(b);
    birds.push(b);
  }
  group.name = 'birds';
  return {
    group,
    update(t) {
      birds.forEach((b) => {
        const u = b.userData;
        const a = u.phase + t * u.speed;
        b.position.set(Math.cos(a) * u.radius, u.y + Math.sin(t * 0.5 + u.phase) * 0.6, Math.sin(a) * u.radius);
        b.rotation.y = -a;
        const f = Math.sin(t * u.flap + u.phase) * 0.6;
        u.l.rotation.z = f;
        u.r.rotation.z = -f;
      });
    },
  };
}

export function createGodRays(sunDir) {
  const group = new THREE.Group();
  const mats = [];
  const dir = sunDir.clone().normalize();
  for (let i = 0; i < 6; i += 1) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uTime: { value: 0 }, uPhase: { value: i * 1.3 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform float uTime; uniform float uPhase; varying vec2 vUv;
        void main(){
          float fall = pow(1.0 - vUv.y, 1.5);
          float flick = 0.7 + 0.3 * sin(uTime * 0.5 + uPhase);
          gl_FragColor = vec4(1.0, 0.86, 0.62, fall * 0.018 * flick);
        }`,
    });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.2 + i * 0.05, 1.3 + i * 0.25, 34, 20, 1, true), mat);
    const target = new THREE.Vector3(Math.cos(i * 1.1) * 7, 0, Math.sin(i * 1.1) * 7);
    const apex = target.clone().add(dir.clone().multiplyScalar(34));
    cone.position.copy(target.clone().add(apex).multiplyScalar(0.5));
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    cone.renderOrder = 8;
    group.add(cone);
    mats.push(mat);
  }
  group.name = 'god-rays';
  return { group, update: (t) => mats.forEach((m) => { m.uniforms.uTime.value = t; }) };
}
