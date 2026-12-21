import * as THREE from 'three';

const sectorGeometry = ({ rInner, rOuter, phi1, phi2, rSeg, pSeg }) => {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= rSeg; i += 1) {
    const r = rInner + ((rOuter - rInner) * i) / rSeg;
    for (let j = 0; j <= pSeg; j += 1) {
      const p = phi1 + ((phi2 - phi1) * j) / pSeg;
      pos.push(r * Math.cos(p), 0, r * Math.sin(p));
    }
  }
  const row = pSeg + 1;
  for (let i = 0; i < rSeg; i += 1) {
    for (let j = 0; j < pSeg; j += 1) {
      const a = i * row + j;
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
};

const waterVert = `
uniform float uTime;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vH;
const int N = 4;
void main() {
  vec3 p = position;
  vec2 dir[4];
  dir[0] = vec2(1.0, 0.2); dir[1] = vec2(-0.6, 0.9); dir[2] = vec2(0.3, -1.0); dir[3] = vec2(-1.0, -0.4);
  float amp[4]; amp[0] = 0.05; amp[1] = 0.035; amp[2] = 0.025; amp[3] = 0.015;
  float k[4]; k[0] = 1.3; k[1] = 2.1; k[2] = 3.4; k[3] = 5.2;
  float sp[4]; sp[0] = 1.1; sp[1] = 1.5; sp[2] = 2.1; sp[3] = 2.8;
  float h = 0.0; float dx = 0.0; float dz = 0.0;
  for (int i = 0; i < N; i++) {
    vec2 d = normalize(dir[i]);
    float ph = dot(d, p.xz) * k[i] + uTime * sp[i];
    h += amp[i] * sin(ph);
    float c = amp[i] * k[i] * cos(ph);
    dx += c * d.x; dz += c * d.y;
  }
  p.y += h;
  vH = h;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  vNormalW = normalize(vec3(-dx, 1.0, -dz));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const waterFrag = `
uniform float uTime;
uniform vec3 uSun;
uniform vec4 uSector;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vH;
void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.12 + 0.88 * pow(1.0 - ndv, 4.0);
  float r = length(vWorld.xz);
  float phi = atan(vWorld.z, vWorld.x);
  float dEdge = min(r - uSector.x, min((phi - uSector.z) * r, (uSector.w - phi) * r));
  vec3 deep = vec3(0.02, 0.24, 0.36);
  vec3 shallow = vec3(0.12, 0.66, 0.68);
  vec3 col = mix(shallow, deep, smoothstep(0.0, 2.6, dEdge));
  vec3 sky = mix(vec3(0.70, 0.84, 0.95), vec3(0.28, 0.52, 0.86), clamp(N.y * 1.2 - 0.2, 0.0, 1.0));
  col = mix(col, sky, fres * 0.75);
  vec3 L = normalize(uSun);
  vec3 Rf = reflect(-L, N);
  float spec = pow(max(dot(Rf, V), 0.0), 120.0);
  col += vec3(1.0, 0.92, 0.78) * spec * 1.4;
  float foamBand = smoothstep(0.5, 0.0, dEdge);
  float lap = 0.55 + 0.45 * sin(uTime * 2.0 + dEdge * 16.0 + r * 2.5);
  float speck = 0.6 + 0.4 * sin(vWorld.x * 23.0 + uTime) * sin(vWorld.z * 19.0 - uTime * 1.3);
  float foam = foamBand * lap * speck + smoothstep(0.065, 0.1, vH) * 0.35;
  col = mix(col, vec3(0.96, 0.99, 1.0), clamp(foam, 0.0, 1.0));
  float alpha = mix(0.66, 0.94, fres) + foam * 0.2;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}`;

const seabedFrag = `
uniform float uTime;
uniform vec4 uSector;
varying vec3 vWorld;
float caust(vec2 p, float t) {
  float c = 0.0; vec2 q = p;
  for (int i = 0; i < 3; i++) {
    q += vec2(sin(q.y * 1.3 + t * 0.6), cos(q.x * 1.1 - t * 0.5)) * 0.6;
    c += abs(sin(q.x * 2.1) + sin(q.y * 2.1)) * 0.5;
  }
  return pow(1.0 - clamp(c / 3.0, 0.0, 1.0), 3.0);
}
void main() {
  float n = 0.5 + 0.5 * sin(vWorld.x * 3.1) * sin(vWorld.z * 2.7);
  vec3 sand = mix(vec3(0.55, 0.47, 0.32), vec3(0.74, 0.65, 0.46), n);
  float c = caust(vWorld.xz * 0.9, uTime);
  vec3 col = sand * (0.45 + 1.1 * c) + vec3(0.02, 0.1, 0.14);
  float r = length(vWorld.xz);
  float phi = atan(vWorld.z, vWorld.x);
  float dEdge = min(r - uSector.x, min((phi - uSector.z) * r, (uSector.w - phi) * r));
  col = mix(col, vec3(0.03, 0.2, 0.3), smoothstep(0.0, 3.5, dEdge) * 0.55);
  gl_FragColor = vec4(col, 1.0);
}`;

const plainVert = `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export function createWater({ rInner, rOuter, phi1, phi2, y, seabedY, sun }) {
  const group = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 },
    uSun: { value: sun.clone() },
    uSector: { value: new THREE.Vector4(rInner, rOuter, phi1, phi2) },
  };

  const top = new THREE.Mesh(
    sectorGeometry({ rInner, rOuter, phi1, phi2, rSeg: 48, pSeg: 80 }),
    new THREE.ShaderMaterial({ vertexShader: waterVert, fragmentShader: waterFrag, uniforms, transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  top.position.y = y;
  top.renderOrder = 5;
  top.frustumCulled = false;
  top.name = 'water-surface';

  const bed = new THREE.Mesh(
    sectorGeometry({ rInner, rOuter, phi1, phi2, rSeg: 8, pSeg: 8 }),
    new THREE.ShaderMaterial({ vertexShader: plainVert, fragmentShader: seabedFrag, uniforms, side: THREE.DoubleSide })
  );
  bed.position.y = seabedY;
  bed.name = 'seabed';

  const wallPos = [];
  const wallCol = [];
  const wallIdx = [];
  const seg = 64;
  for (let j = 0; j <= seg; j += 1) {
    const p = phi1 + ((phi2 - phi1) * j) / seg;
    const x = rOuter * Math.cos(p);
    const z = rOuter * Math.sin(p);
    wallPos.push(x, y, z, x, seabedY, z);
    wallCol.push(0.2, 0.72, 0.75, 0.45, 0.02, 0.2, 0.32, 0.92);
    if (j < seg) {
      const a = j * 2;
      wallIdx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
  wallGeo.setAttribute('color', new THREE.Float32BufferAttribute(wallCol, 4));
  wallGeo.setIndex(wallIdx);
  const wall = new THREE.Mesh(wallGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  wall.renderOrder = 4;
  wall.name = 'water-wall';

  group.add(bed, wall, top);
  return { group, update: (t) => { uniforms.uTime.value = t; }, uniforms };
}
