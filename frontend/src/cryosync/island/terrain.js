import * as THREE from 'three';
import { fbm } from './textures.js';
import { R, NOTCH, rad, rep, std, plain, mergeStatic } from './util.js';

const TOP_DEPTH = 0.6;
const LAYERS = [
  { name: 'clay', y0: -TOP_DEPTH, y1: -1.7, r0: R, r1: R * 0.94, tex: 'clay', amp: 0.045, repeat: [6, 1] },
  { name: 'sandstone', y0: -1.7, y1: -3.2, r0: R * 0.94, r1: R * 0.8, tex: 'sandstone', amp: 0.06, repeat: [6, 1] },
  { name: 'bedrock', y0: -3.2, y1: -5.8, r0: R * 0.8, r1: R * 0.26, tex: 'bedrock', amp: 0.34, repeat: [5, 2] },
];

export const radiusAtY = (y) => {
  for (const l of LAYERS) {
    if (y <= l.y0 && y >= l.y1) return l.r0 + ((l.r1 - l.r0) * (l.y0 - y)) / (l.y0 - l.y1);
  }
  return y > -TOP_DEPTH ? R : 0;
};

function topShape() {
  const shape = new THREE.Shape();
  const pt = (r, phi) => [r * Math.cos(phi), -r * Math.sin(phi)];
  const start = pt(R, NOTCH.phi2);
  shape.moveTo(start[0], start[1]);
  const total = Math.PI * 2 - (NOTCH.phi2 - NOTCH.phi1);
  const steps = 300;
  for (let i = 1; i <= steps; i += 1) {
    const p = pt(R, NOTCH.phi2 + (total * i) / steps);
    shape.lineTo(p[0], p[1]);
  }
  const a = pt(NOTCH.rInner, NOTCH.phi1);
  shape.lineTo(a[0], a[1]);
  const arcSteps = 40;
  for (let i = 1; i <= arcSteps; i += 1) {
    const p = pt(NOTCH.rInner, NOTCH.phi1 + ((NOTCH.phi2 - NOTCH.phi1) * i) / arcSteps);
    shape.lineTo(p[0], p[1]);
  }
  shape.closePath();
  return shape;
}

export function roadCurve() {
  const pts = [];
  const outer = 6.5;
  const inner = 3.5;
  for (let phi = 190; phi <= 450; phi += 10) pts.push(new THREE.Vector3(outer * Math.cos(rad(phi)), 0.03, outer * Math.sin(rad(phi))));
  [5.6, 4.6].forEach((r) => pts.push(new THREE.Vector3(r * Math.cos(rad(450)), 0.03, r * Math.sin(rad(450)))));
  for (let phi = 440; phi >= 200; phi -= 10) pts.push(new THREE.Vector3(inner * Math.cos(rad(phi)), 0.03, inner * Math.sin(rad(phi))));
  [4.6, 5.6].forEach((r) => pts.push(new THREE.Vector3(r * Math.cos(rad(190)), 0.03, r * Math.sin(rad(190)))));
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

function ribbon(curve, width, y, samples, tile) {
  const pos = [];
  const uv = [];
  const idx = [];
  const length = curve.getLength();
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const p = curve.getPointAt(t % 1);
    const tan = curve.getTangentAt(t % 1);
    const nx = -tan.z;
    const nz = tan.x;
    pos.push(p.x + nx * width * 0.5, y, p.z + nz * width * 0.5, p.x - nx * width * 0.5, y, p.z - nz * width * 0.5);
    const u = (t * length) / tile;
    uv.push(u, 0, u, 1);
    if (i < samples) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildTerrain(T) {
  const group = new THREE.Group();
  group.name = 'terrain';

  const geo = new THREE.ExtrudeGeometry(topShape(), { depth: TOP_DEPTH, bevelEnabled: false, curveSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -TOP_DEPTH, 0);
  const grass = rep(T.grass, 0.2, 0.2);
  const soilSide = rep(T.soil, 0.5, 1.6);
  const top = new THREE.Mesh(geo, [std(grass, { rough: 0.95, bump: 1.2 }), std(soilSide, { rough: 0.95, bump: 2 })]);
  top.receiveShadow = true;
  top.castShadow = true;
  top.name = 'island-top';
  group.add(top);

  LAYERS.forEach((l, li) => {
    const h = l.y0 - l.y1;
    const g = new THREE.CylinderGeometry(l.r0, l.r1, h, 160, 16, false);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const row = (h / 2 - y) / h;
      if (row > 0.001 && Math.hypot(x, z) > 0.01) {
        const a = Math.atan2(z, x);
        const n = fbm((a / (Math.PI * 2) + 1) % 1, row * 0.6 + li * 0.3, 7, 4, 40 + li) - 0.5;
        const k = 1 + n * l.amp * 2 * Math.pow(row, 0.8);
        p.setX(i, x * k);
        p.setZ(i, z * k);
        if (li === 2) p.setY(i, y - Math.max(0, n) * 0.5 * row);
      }
    }
    g.computeVertexNormals();
    const tex = rep(T[l.tex], l.repeat[0], l.repeat[1]);
    const m = new THREE.Mesh(g, std(tex, { rough: 0.96, bump: 2.6 }));
    m.position.y = (l.y0 + l.y1) / 2;
    m.castShadow = true;
    m.receiveShadow = true;
    m.name = `strata-${l.name}`;
    group.add(m);
  });

  const curve = roadCurve();
  const asphalt = rep(T.asphalt, 1, 1);
  const road = new THREE.Mesh(ribbon(curve, 0.9, 0.035, 520, 3.6), std(asphalt, { rough: 0.86, bump: 1.2 }));
  road.receiveShadow = true;
  road.name = 'road';
  const curbTex = rep(T.concrete, 6, 0.3);
  const curb = new THREE.Mesh(ribbon(curve, 1.12, 0.02, 520, 1.5), std(curbTex, { rough: 0.9 }));
  curb.receiveShadow = true;
  group.add(curb, road);

  const rootsGroup = new THREE.Group();
  const rootMat = plain(0x3b2a1b, { rough: 1 });
  for (let i = 0; i < 26; i += 1) {
    const y = -(0.9 + Math.random() * 4.4);
    const r = radiusAtY(y) * 0.985;
    const a = Math.random() * Math.PI * 2;
    const start = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const len = 0.5 + Math.random() * 1.3;
    const c = new THREE.CatmullRomCurve3([
      start,
      start.clone().add(new THREE.Vector3(Math.cos(a) * 0.12, -len * 0.4, Math.sin(a) * 0.12)),
      start.clone().add(new THREE.Vector3(Math.cos(a) * 0.05 + (Math.random() - 0.5) * 0.25, -len * 0.75, Math.sin(a) * 0.05 + (Math.random() - 0.5) * 0.25)),
      start.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, -len, (Math.random() - 0.5) * 0.4)),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.012 + Math.random() * 0.03, 5, false), rootMat);
    tube.castShadow = true;
    rootsGroup.add(tube);
  }
  mergeStatic(rootsGroup);
  group.add(rootsGroup);

  const pebbleGeo = new THREE.IcosahedronGeometry(1, 0);
  const pebbles = new THREE.InstancedMesh(pebbleGeo, plain(0x8a7b69, { rough: 0.95 }), 70);
  const state = [];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < 70; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = 1 + Math.random() * R * 0.85;
    state.push({ a, r, y: -2 - Math.random() * 9, s: 0.03 + Math.random() * 0.1, sp: 0.15 + Math.random() * 0.5, rot: Math.random() * 6 });
    col.setHSL(0.07 + Math.random() * 0.04, 0.25 + Math.random() * 0.2, 0.25 + Math.random() * 0.25);
    pebbles.setColorAt(i, col);
  }
  pebbles.castShadow = true;
  pebbles.frustumCulled = false;
  group.add(pebbles);

  const chunkTex = rep(T.bedrock, 1, 1);
  const chunks = [];
  [[7.4, -4.6, 3.3, 0.42], [-6.2, -5.8, 4.8, 0.3], [2.4, -7.4, -6.4, 0.36]].forEach(([x, y, z, s]) => {
    const g = new THREE.IcosahedronGeometry(s, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const k = 1 + (fbm((p.getX(i) + 1) * 0.5, (p.getZ(i) + 1) * 0.5, 4, 3, 5) - 0.5) * 0.9;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, std(chunkTex, { rough: 0.95, bump: 2 }));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.userData.base = y;
    chunks.push(m);
    group.add(m);
  });

  const roadPts = curve.getSpacedPoints(160);
  const isFree = (x, z, margin = 0.9) => {
    const r = Math.hypot(x, z);
    if (r > R - 0.7 || r < 2.7) return false;
    const phi = ((Math.atan2(z, x) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (phi > NOTCH.phi1 - 0.12 && phi < NOTCH.phi2 + 0.12 && r > NOTCH.rInner - 0.9) return false;
    return roadPts.every((p) => Math.hypot(p.x - x, p.z - z) > margin);
  };

  const tuftGeo = new THREE.ConeGeometry(0.035, 0.22, 3);
  tuftGeo.translate(0, 0.11, 0);
  const tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 1100);
  tufts.userData.noShadow = true;
  let n = 0;
  let tries = 0;
  while (n < 1100 && tries < 12000) {
    tries += 1;
    const a = Math.random() * Math.PI * 2;
    const r = 2.8 + Math.sqrt(Math.random()) * (R - 3.6);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!isFree(x, z, 1.0)) continue;
    dummy.position.set(x, 0, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
    dummy.scale.setScalar(0.45 + Math.random() * 0.75);
    dummy.updateMatrix();
    tufts.setMatrixAt(n, dummy.matrix);
    col.setHSL(0.24 + Math.random() * 0.07, 0.5 + Math.random() * 0.2, 0.3 + Math.random() * 0.15);
    tufts.setColorAt(n, col);
    n += 1;
  }
  tufts.count = n;
  group.add(tufts);

  const trunkGeo = new THREE.CylinderGeometry(0.05, 0.08, 0.5, 6);
  trunkGeo.translate(0, 0.25, 0);
  const crownGeo = new THREE.IcosahedronGeometry(0.34, 1);
  crownGeo.translate(0, 0.78, 0);
  const trees = new THREE.Group();
  const trunkMat = std(rep(T.wood, 1, 1), { rough: 1 });
  const crownMat = std(rep(T.grass, 1, 1), { rough: 0.9, bump: 3 });
  let placed = 0;
  let guard = 0;
  while (placed < 11 && guard < 4000) {
    guard += 1;
    const a = Math.random() * Math.PI * 2;
    const r = 7.6 + Math.random() * 1.7;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!isFree(x, z, 1.5)) continue;
    const s = 0.6 + Math.random() * 0.6;
    const t = new THREE.Mesh(trunkGeo, trunkMat);
    const c = new THREE.Mesh(crownGeo, crownMat.clone());
    c.material.color.setHSL(0.27 + Math.random() * 0.05, 0.55, 0.45 + Math.random() * 0.15);
    const tree = new THREE.Group();
    tree.add(t, c);
    tree.position.set(x, 0, z);
    tree.scale.setScalar(s);
    tree.rotation.y = Math.random() * 6;
    tree.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    trees.add(tree);
    placed += 1;
  }
  mergeStatic(trees);
  group.add(trees);

  const update = (t, dt) => {
    for (let i = 0; i < state.length; i += 1) {
      const s = state[i];
      s.y -= s.sp * dt;
      if (s.y < -11) s.y = -1.5 - Math.random() * 2;
      const rr = Math.min(s.r, radiusAtY(Math.max(s.y, -5.7)) * 1.02 + 0.2) * (s.y > -5.8 ? 1 : 0.9);
      dummy.position.set(Math.cos(s.a) * rr + Math.sin(t * 0.4 + i) * 0.05, s.y, Math.sin(s.a) * rr);
      dummy.rotation.set(t * 0.6 + s.rot, t * 0.4, 0);
      dummy.scale.setScalar(s.s);
      dummy.updateMatrix();
      pebbles.setMatrixAt(i, dummy.matrix);
    }
    pebbles.instanceMatrix.needsUpdate = true;
    chunks.forEach((c, i) => {
      c.position.y = c.userData.base + Math.sin(t * 0.5 + i * 2) * 0.12;
      c.rotation.y = t * 0.12 + i;
    });
  };

  return { group, curve, update, isFree };
}
