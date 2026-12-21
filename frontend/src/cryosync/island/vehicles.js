import * as THREE from 'three';
import { std, plain, box, cyl, rep, mergeStatic } from './util.js';

const tint = (set, color, rough = 0.5, metal = 0.15) => std(set, { color, rough, metal, bump: 0.8 });

export function makeTruck(T, { cab = 0xc62828, trailer = 0xf4f6f8 } = {}) {
  const g = new THREE.Group();
  const ribsSet = rep(T.ribs, 3, 1);
  const trailerMat = tint(ribsSet, trailer, 0.55, 0.1);
  const cabMat = std(null, { color: cab, rough: 0.28, metal: 0.35 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.14 });
  const dark = plain(0x1a1c20, { rough: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x12202c, metalness: 0.6, roughness: 0.08 });

  g.add(box(0.92, 0.44, 0.36, trailerMat, -0.28, 0.1, 0));
  g.add(box(0.12, 0.2, 0.26, tint(null, 0xcfd6dd, 0.5, 0.4), 0.2, 0.54, 0));
  g.add(box(0.07, 0.1, 0.2, dark, 0.2, 0.6, 0));
  g.add(box(0.34, 0.3, 0.34, cabMat, 0.5, 0.06, 0));
  g.add(box(0.2, 0.14, 0.3, cabMat, 0.46, 0.34, 0));
  g.add(box(0.02, 0.1, 0.27, glassMat, 0.57, 0.36, 0));
  g.add(box(0.025, 0.2, 0.28, chrome, 0.68, 0.1, 0));
  for (let i = 0; i < 4; i += 1) g.add(box(0.012, 0.18, 0.012, dark, 0.7, 0.11, -0.1 + i * 0.07));
  g.add(box(0.05, 0.06, 0.34, chrome, 0.7, 0.06, 0));
  [-0.12, 0.12].forEach((z) => g.add(box(0.025, 0.05, 0.05, new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe08a, emissiveIntensity: 1.4 }), 0.69, 0.2, z)));
  g.add(box(0.025, 0.04, 0.34, new THREE.MeshStandardMaterial({ color: 0x7a0f0f, emissive: 0xff2020, emissiveIntensity: 0.9 }), -0.75, 0.12, 0));

  const wheels = [];
  const tyre = std(rep(T.ribs, 2, 1), { color: 0x151515, rough: 0.95, bump: 2 });
  [0.52, 0.0, -0.25, -0.5].forEach((x) => {
    [-0.19, 0.19].forEach((z) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 18), tyre);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.075, z);
      w.castShadow = true;
      w.userData.keep = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.075, 10), chrome);
      hub.rotation.x = Math.PI / 2;
      hub.position.copy(w.position);
      g.add(w, hub);
      wheels.push(w);
    });
  });
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeStatic(g);
  g.scale.setScalar(0.95);
  g.userData.wheels = wheels;
  return g;
}

export function makeForklift() {
  const g = new THREE.Group();
  const yellow = plain(0xf0b400, { rough: 0.45, metal: 0.2 });
  const dark = plain(0x222428, { rough: 0.8 });
  g.add(box(0.34, 0.16, 0.2, yellow, 0, 0.04, 0));
  g.add(box(0.14, 0.18, 0.18, yellow, -0.06, 0.2, 0));
  g.add(box(0.02, 0.3, 0.02, dark, 0.2, 0.04, -0.06));
  g.add(box(0.02, 0.3, 0.02, dark, 0.2, 0.04, 0.06));
  g.add(box(0.12, 0.015, 0.16, dark, 0.26, 0.05, 0));
  [[-0.1, 0.1], [0.12, 0.1], [-0.1, -0.1], [0.12, -0.1]].forEach(([x, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 10), dark);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.04, z);
    g.add(w);
  });
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}

export function makeContainer(T, color, w = 0.8, h = 0.32, d = 0.32) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tint(rep(T.ribs, 4, 1), color, 0.6, 0.1));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makeCrane(T) {
  const g = new THREE.Group();
  const yellow = plain(0xf2b705, { rough: 0.45, metal: 0.25 });
  const dark = plain(0x30333a, { rough: 0.7, metal: 0.4 });
  const H = 2.3;
  [-0.5, 0.5].forEach((x) => [-0.6, 0.6].forEach((z) => g.add(box(0.1, H, 0.1, yellow, x, 0, z))));
  [-0.6, 0.6].forEach((z) => g.add(box(1.1, 0.08, 0.08, yellow, 0, 1.0, z)));
  [-0.5, 0.5].forEach((x) => g.add(box(0.08, 0.08, 1.3, yellow, x, 1.45, 0)));
  g.add(box(4.1, 0.14, 0.2, yellow, 1.45, H, -0.4));
  g.add(box(4.1, 0.14, 0.2, yellow, 1.45, H, 0.4));
  g.add(box(0.16, 0.14, 1.0, yellow, 3.45, H, 0));
  g.add(box(0.5, 0.3, 0.45, plain(0xffffff, { rough: 0.5 }), -0.35, H + 0.14, 0));
  g.add(box(0.5, 0.08, 0.46, dark, -0.35, H, 0));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff7a00, emissive: 0xff5a00, emissiveIntensity: 2 }));
  beacon.position.set(-0.35, H + 0.5, 0);
  beacon.userData.keep = true;
  g.add(beacon);

  const trolley = new THREE.Group();
  trolley.add(box(0.3, 0.1, 0.9, dark, 0, -0.02, 0));
  const hang = new THREE.Group();
  const container = makeContainer(T, 0xd9531e);
  container.position.y = -0.16;
  hang.add(container);
  hang.add(box(0.1, 0.05, 0.1, dark, 0, 0.0, 0));
  trolley.add(hang);
  trolley.userData.dynamic = true;
  trolley.position.set(2.0, H, 0);
  g.add(trolley);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeStatic(g);

  const update = (t) => {
    trolley.position.x = 2.1 + Math.sin(t * 0.22) * 0.9;
    const lift = 0.9 + 0.35 * Math.sin(t * 0.37 + 1);
    hang.position.y = -lift - 0.1;
    hang.rotation.z = Math.sin(t * 0.9) * 0.025;
    hang.rotation.x = Math.sin(t * 0.7) * 0.02;
    beacon.material.emissiveIntensity = 1.2 + Math.sin(t * 5) * 0.9;
  };
  return { group: g, update };
}

export function makeShip(T) {
  const g = new THREE.Group();
  const outline = new THREE.Shape();
  outline.moveTo(-1.5, -0.4);
  outline.lineTo(0.9, -0.4);
  outline.quadraticCurveTo(1.7, -0.3, 1.9, 0);
  outline.quadraticCurveTo(1.7, 0.3, 0.9, 0.4);
  outline.lineTo(-1.5, 0.4);
  outline.closePath();
  const hullGeo = (depth) => {
    const geo = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2);
    return geo;
  };
  const lower = new THREE.Mesh(hullGeo(0.14), plain(0x8e1d1d, { rough: 0.55, metal: 0.2 }));
  lower.position.y = -0.2;
  const upper = new THREE.Mesh(hullGeo(0.2), plain(0x1d3557, { rough: 0.45, metal: 0.25 }));
  upper.position.y = -0.06;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.02, 0.66), plain(0x7a7d80, { rough: 0.8 }));
  deck.position.set(-0.1, 0.17, 0);
  g.add(lower, upper, deck);

  const bridge = box(0.5, 0.45, 0.62, plain(0xf2f3f5, { rough: 0.5 }), -1.2, 0.17, 0);
  const windows = box(0.02, 0.07, 0.54, new THREE.MeshStandardMaterial({ color: 0x0d1e2b, metalness: 0.7, roughness: 0.1 }), -0.94, 0.5, 0);
  const funnel = cyl(0.07, 0.09, 0.3, plain(0xc0392b, { rough: 0.5 }), -1.3, 0.62, 0);
  g.add(bridge, windows, funnel);

  const palette = [0xd9531e, 0x1d6fa5, 0xe0b100, 0x2a9d8f, 0xb23a48, 0x3d5a80, 0x8d6e63];
  const boxGeo = new THREE.BoxGeometry(0.34, 0.15, 0.14);
  const inst = new THREE.InstancedMesh(boxGeo, std(rep(T.ribs, 1, 1), { rough: 0.6, metal: 0.1, bump: 1 }), 30);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let n = 0;
  for (let ix = 0; ix < 5; ix += 1) {
    for (let iz = 0; iz < 3; iz += 1) {
      const levels = 1 + ((ix + iz) % 2);
      for (let l = 0; l < levels && n < 30; l += 1) {
        dummy.position.set(-0.55 + ix * 0.37, 0.27 + l * 0.15, -0.2 + iz * 0.2);
        dummy.updateMatrix();
        inst.setMatrixAt(n, dummy.matrix);
        col.setHex(palette[(ix * 3 + iz + l) % palette.length]);
        inst.setColorAt(n, col);
        n += 1;
      }
    }
  }
  inst.count = n;
  inst.castShadow = true;
  g.add(inst);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeStatic(g);
  return g;
}
