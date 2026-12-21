import * as THREE from 'three';
import { std, plain, glass, box, cyl, prism, rep, polar, facingCenter, R, NOTCH, mergeStatic } from './util.js';
import { softSprite, qrTexture, textSprite } from './textures.js';
import { makeTruck, makeForklift, makeContainer, makeCrane, makeShip } from './vehicles.js';

const COLORS = { green: 0x34d399, amber: 0xfbbf24, red: 0xfb7185, cyan: 0x67e8f9, violet: 0xa78bfa };
export const NODE_INFO = [
  { id: '01', title: 'Farm Dispatch', phi: 190, r: 8.0 },
  { id: '02', title: 'Warehouse Hub', phi: 233, r: 8.0 },
  { id: '03', title: 'Transit Highway', phi: 277, r: 6.5 },
  { id: '04', title: 'Customs Gate', phi: 320, r: 8.0 },
  { id: '05', title: 'Cold Storage', phi: 3, r: 8.0 },
  { id: '06', title: 'Retailer Hub', phi: 47, r: 8.0 },
  { id: '07', title: 'Consumer Delivery', phi: 90, r: 8.0 },
];

const place = (info) => {
  const g = new THREE.Group();
  g.position.copy(polar(info.phi, info.r));
  g.rotation.y = facingCenter(info.phi);
  g.name = `node-${info.id}`;
  return g;
};

const finish = (g) => {
  g.traverse((o) => { if (o.isMesh && !o.userData.noShadow) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
};

function farm(T, info) {
  const g = place(info);
  const crops = rep(T.crops, 3, 1);
  const cropMat = std(crops, { rough: 1, bump: 3 });
  const stone = std(rep(T.stone, 3, 0.4), { rough: 0.95 });
  const zs = [0.62, 0.0, -0.62];
  const hs = [0.12, 0.26, 0.4];
  zs.forEach((z, i) => {
    g.add(box(2.3, hs[i], 0.6, stone, -0.6, 0, z));
    g.add(box(2.24, 0.02, 0.54, cropMat, -0.6, hs[i], z));
  });
  const leaf = new THREE.IcosahedronGeometry(0.055, 0);
  leaf.scale(1, 1.3, 1);
  const plants = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ roughness: 0.8 }), 330);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let n = 0;
  zs.forEach((z, ti) => {
    for (let row = 0; row < 4; row += 1) {
      for (let k = 0; k < 20 && n < 330; k += 1) {
        dummy.position.set(-1.65 + k * 0.115 + (row % 2) * 0.04, hs[ti] + 0.06, z - 0.2 + row * 0.14);
        dummy.scale.setScalar(0.8 + Math.random() * 0.6);
        dummy.rotation.y = Math.random() * 6;
        dummy.updateMatrix();
        plants.setMatrixAt(n, dummy.matrix);
        col.setHSL(0.26 + Math.random() * 0.06, 0.6, 0.28 + Math.random() * 0.14);
        plants.setColorAt(n, col);
        n += 1;
      }
    }
  });
  plants.count = n;
  plants.userData.noShadow = true;
  plants.castShadow = true;
  g.add(plants);

  const gh = new THREE.Group();
  const frame = plain(0xe9eef2, { rough: 0.4, metal: 0.5 });
  const gl = glass({ opacity: 0.38, transmission: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.8), gl);
  body.position.y = 0.25;
  body.userData.noShadow = true;
  const roof = prism(1.1, 0.28, 0.8, gl);
  roof.position.y = 0.5;
  roof.rotation.y = Math.PI / 2;
  roof.scale.set(0.727, 1, 1.375);
  roof.userData.noShadow = true;
  gh.add(body, roof);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry), new THREE.LineBasicMaterial({ color: 0xf5fbff }));
  edges.position.y = 0.25;
  gh.add(edges);
  [-0.55, 0.55].forEach((x) => [-0.4, 0.4].forEach((z) => gh.add(box(0.03, 0.5, 0.03, frame, x, 0, z))));
  gh.add(box(0.9, 0.08, 0.3, std(crops, { rough: 1 }), 0, 0, -0.1));
  for (let i = 0; i < 6; i += 1) {
    const p = new THREE.Mesh(leaf, new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.7 }));
    p.scale.setScalar(1.3);
    p.position.set(-0.38 + i * 0.15, 0.13, -0.1);
    gh.add(p);
  }
  gh.position.set(1.85, 0, 0.1);
  g.add(gh);

  const wood = std(rep(T.wood, 1, 1), { rough: 1, color: 0xa89078 });
  for (let i = 0; i < 8; i += 1) g.add(box(0.05, 0.34, 0.05, wood, -1.75 + i * 0.35, 0, 1.0));
  [0.12, 0.25].forEach((y) => g.add(box(2.5, 0.035, 0.03, wood, -0.5, y, 1.0)));
  [[1.25, 0.7], [1.45, 0.8], [1.3, 0.85]].forEach(([x, z], i) => g.add(box(0.22, 0.14, 0.18, wood, x, i === 2 ? 0.14 : 0, z)));
  g.userData.top = new THREE.Vector3(0, 0.9, 0);
  return finish(g);
}

function warehouse(T, info) {
  const g = place(info);
  const concrete = std(rep(T.concrete, 2, 1), { rough: 0.92, bump: 2 });
  g.add(box(2.5, 0.95, 1.3, concrete, 0, 0, -0.15));
  const roofMat = std(rep(T.corrugated, 5, 1), { rough: 0.45, metal: 0.8, bump: 3 });
  roofMat.side = THREE.DoubleSide;
  const roof = prism(2.7, 0.3, 1.5, roofMat);
  roof.position.set(0, 0.95, -0.15);
  g.add(roof);
  const doorTex = rep(T.ribs, 1, 5);
  doorTex.map.rotation = Math.PI / 2;
  doorTex.bump.rotation = Math.PI / 2;
  const doorMat = std(doorTex, { color: 0x56616b, rough: 0.5, metal: 0.6 });
  [-0.75, 0.0, 0.75].forEach((x) => {
    g.add(box(0.62, 0.55, 0.03, doorMat, x, 0.1, 0.51));
    g.add(box(0.7, 0.04, 0.04, plain(0xf0b400), x, 0.66, 0.52));
  });
  g.add(box(2.5, 0.1, 0.3, concrete, 0, 0, 0.66));
  const wood = std(rep(T.wood, 1, 1), { rough: 1 });
  const card = plain(0xb48a54, { rough: 0.95 });
  [[1.55, 0.6, 3], [1.9, 0.5, 2], [1.4, 0.2, 1]].forEach(([x, z, h]) => {
    g.add(box(0.4, 0.05, 0.4, wood, x, 0, z));
    for (let l = 0; l < h; l += 1) g.add(box(0.34, 0.15, 0.34, card, x, 0.05 + l * 0.15, z));
  });
  g.add(cyl(0.09, 0.11, 0.8, std(rep(T.brick, 1, 1), { rough: 0.95 }), -0.95, 0.95, -0.55, 12));
  const fork = makeForklift();
  fork.position.set(0, 0.1, 0.92);
  fork.userData.dynamic = true;
  g.add(fork);
  g.userData.fork = fork;
  g.userData.chimney = new THREE.Vector3(-0.95, 1.8, -0.55);
  g.userData.top = new THREE.Vector3(0, 1.3, 0);
  return finish(g);
}

function highway(T, info) {
  const g = place(info);
  const metal = plain(0x6f7782, { rough: 0.5, metal: 0.7 });
  [-0.85, 0.85].forEach((z) => g.add(box(0.1, 1.15, 0.1, metal, 0, 0, z)));
  g.add(box(0.14, 0.14, 1.9, metal, 0, 1.05, 0));
  const tex = textSprite('NODE 03', '#e8fff0');
  const signMat = tex ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: 0x0c7a43, emissive: 0x0c7a43 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.3), signMat);
  sign.position.set(0.09, 0.85, 0);
  sign.rotation.y = Math.PI / 2;
  sign.userData.noShadow = true;
  const sign2 = sign.clone();
  sign2.position.x = -0.09;
  sign2.rotation.y = -Math.PI / 2;
  g.add(sign, sign2);

  const lay = std(rep(T.concrete, 1, 1), { rough: 0.9 });
  g.add(box(1.5, 0.04, 0.55, lay, -0.0, 0, 1.55));
  const truck = makeTruck(T, { cab: 0x1565c0 });
  truck.rotation.y = Math.PI / 2;
  truck.position.set(0.0, 0.05, 1.58);
  g.add(truck);
  [[-0.5, 1.3], [0.55, 1.3], [0.55, 1.85]].forEach(([x, z]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), plain(0xff6a00, { rough: 0.6 }));
    cone.position.set(x, 0.1, z);
    g.add(cone);
  });
  g.userData.top = new THREE.Vector3(0, 1.3, 0);
  return finish(g);
}

function customs(T, info) {
  const g = place(info);
  g.add(box(2.6, 0.04, 1.9, std(rep(T.stone, 3, 2), { rough: 0.95, bump: 2 }), 0, 0, 0));
  const brick = std(rep(T.brick, 1, 1), { rough: 0.92, bump: 3 });
  g.add(box(0.75, 0.62, 0.6, brick, -0.85, 0.04, -0.4));
  g.add(box(0.9, 0.05, 0.75, std(rep(T.concrete, 1, 1)), -0.85, 0.66, -0.4));
  g.add(box(0.32, 0.22, 0.02, new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc46b, emissiveIntensity: 0.9 }), -0.85, 0.3, -0.09));
  const stone = std(rep(T.stone, 1, 2), { rough: 0.95 });
  [-0.5, 0.9].forEach((x) => g.add(box(0.18, 0.85, 0.18, stone, x, 0.04, 0.7)));
  const metal = plain(0x2a2f36, { rough: 0.55, metal: 0.55 });
  for (let i = 0; i < 6; i += 1) g.add(box(0.025, 0.6, 0.025, metal, -0.38 + i * 0.07, 0.07, 0.7));
  g.add(box(0.5, 0.03, 0.03, metal, -0.2, 0.62, 0.7));
  g.add(box(0.5, 0.03, 0.03, metal, -0.2, 0.2, 0.7));
  const pivot = new THREE.Group();
  pivot.userData.dynamic = true;
  pivot.position.set(0.9, 0.5, 0.7);
  const stripes = new THREE.DataTexture(new Uint8Array(Array.from({ length: 16 * 2 * 4 }, (_, i) => { const px = Math.floor(i / 4) % 16; const c = (px >> 1) % 2 ? [235, 235, 235, 255] : [200, 30, 30, 255]; return c[i % 4]; })), 16, 2, THREE.RGBAFormat);
  stripes.wrapS = THREE.RepeatWrapping;
  stripes.colorSpace = THREE.SRGBColorSpace;
  stripes.magFilter = THREE.NearestFilter;
  stripes.needsUpdate = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.05), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6 }));
  arm.position.x = -0.65;
  pivot.add(arm);
  g.add(pivot);
  g.userData.pivot = pivot;
  g.userData.top = new THREE.Vector3(0, 1.1, 0);
  return finish(g);
}

function coldStorage(T, info) {
  const g = place(info);
  const slate = std(rep(T.slate, 4, 1), { rough: 0.55, metal: 0.2, bump: 1.5 });
  g.add(box(2.5, 1.0, 1.3, slate, 0, 0, -0.1));
  const frost = new THREE.MeshPhysicalMaterial({ map: rep(T.frost, 2, 1).map, bumpMap: rep(T.frost, 2, 1).bump, bumpScale: 2, color: 0xeaf6ff, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.18, sheen: 1, sheenColor: new THREE.Color(0xbfe3ff) });
  g.add(box(2.6, 0.12, 1.4, frost, 0, 1.0, -0.1));
  const metal = plain(0x9aa5b1, { rough: 0.35, metal: 0.8 });
  const fans = [];
  [-0.8, 0, 0.8].forEach((x) => {
    g.add(cyl(0.24, 0.26, 0.14, metal, x, 1.12, -0.2, 20));
    const rotor = new THREE.Group();
    for (let b = 0; b < 5; b += 1) {
      const holder = new THREE.Group();
      holder.rotation.y = (b / 5) * Math.PI * 2;
      holder.add(box(0.2, 0.012, 0.06, plain(0x2b3036, { rough: 0.5 }), 0.1, 0, 0));
      rotor.add(holder);
    }
    rotor.userData.dynamic = true;
    rotor.position.set(x, 1.27, -0.2);
    g.add(rotor);
    fans.push(rotor);
  });
  g.add(box(0.5, 0.18, 0.3, metal, 1.0, 1.12, 0.35));
  g.add(box(0.8, 0.7, 0.04, plain(0xc7d2dc, { rough: 0.4, metal: 0.3 }), -0.5, 0.04, 0.56));
  g.add(box(0.05, 0.25, 0.04, metal, -0.15, 0.3, 0.6));
  const ice = new THREE.MeshPhysicalMaterial({ map: rep(T.frost, 3, 1).map, color: 0xbfdcf4, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, metalness: 0 });
  g.add(box(2.8, 0.035, 0.85, ice, 0, 0, 0.95));
  const icicleGeo = new THREE.ConeGeometry(0.018, 0.18, 6);
  icicleGeo.rotateX(Math.PI);
  const ic = new THREE.InstancedMesh(icicleGeo, new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, roughness: 0.05, transmission: 0.6, thickness: 0.1, transparent: true, opacity: 0.9 }), 44);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 44; i += 1) {
    dummy.position.set(-1.28 + i * 0.0595, 1.0 - 0.02, 0.62);
    dummy.scale.set(1, 0.5 + Math.random() * 1.6, 1);
    dummy.updateMatrix();
    ic.setMatrixAt(i, dummy.matrix);
  }
  ic.userData.noShadow = true;
  g.add(ic);
  g.userData.fans = fans;
  g.userData.top = new THREE.Vector3(0, 1.45, 0);
  return finish(g);
}

function retail(T, info) {
  const g = place(info);
  const brick = std(rep(T.brick, 2, 1), { rough: 0.9, bump: 3, color: 0xf0d6c8 });
  g.add(box(2.2, 1.25, 1.2, brick, 0, 0, -0.1));
  g.add(box(2.3, 0.1, 1.3, std(rep(T.concrete, 2, 1), { rough: 0.9 }), 0, 1.25, -0.1));
  const frameMat = plain(0x2b2f36, { rough: 0.4, metal: 0.6 });
  const paneMat = new THREE.MeshPhysicalMaterial({ color: 0xbfe0ee, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.8, envMapIntensity: 2.2, emissive: 0xffd6a0, emissiveIntensity: 0.18 });
  [-0.7, 0, 0.7].forEach((x) => {
    g.add(box(0.5, 0.52, 0.03, frameMat, x, 0.38, 0.5));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.46), paneMat);
    pane.position.set(x, 0.64, 0.52);
    pane.userData.noShadow = true;
    g.add(pane);
  });
  const awning = prism(2.3, 0.12, 0.34, std(null, { color: 0xb23a48, rough: 0.8 }));
  awning.position.set(0, 0.98, 0.62);
  awning.scale.y = 0.6;
  g.add(awning);
  const slats = rep(T.ribs, 1, 4);
  slats.map.rotation = Math.PI / 2;
  g.add(box(0.5, 0.35, 0.03, std(slats, { color: 0x8c96a0, rough: 0.5, metal: 0.6 }), 1.3, 0.35, 0.3));
  g.add(box(0.5, 0.05, 0.4, std(rep(T.concrete, 1, 1)), 1.3, 0, 0.45));
  g.add(box(2.7, 0.03, 0.6, std(rep(T.paver, 4, 1), { rough: 0.85 }), 0, 0, 0.85));

  const signMat = new THREE.MeshStandardMaterial({ color: 0x113322, emissive: COLORS.green, emissiveIntensity: 1.6, roughness: 0.4 });
  g.add(box(2.1, 0.09, 0.04, signMat, 0, 1.12, 0.52));
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0x331a00, emissive: COLORS.amber, emissiveIntensity: 2 }));
  beacon.userData.keep = true;
  beacon.position.set(0.9, 1.42, 0.2);
  g.add(beacon);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(64), color: COLORS.green, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(3.2, 3.2, 1);
  halo.position.set(0, 0.9, 0.7);
  g.add(halo);
  const light = new THREE.PointLight(COLORS.green, 1.2, 4.5, 2);
  light.position.set(0, 1.1, 1.0);
  g.add(light);
  g.userData = { signMat, beacon, halo, light, top: new THREE.Vector3(0, 1.7, 0), risk: 0 };
  return finish(g);
}

function consumer(T, info) {
  const g = place(info);
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.05, 2.1), std(rep(T.grass, 2, 1.4), { rough: 0.95, bump: 2.5 }));
  lawn.position.set(0, 0.025, 0);
  lawn.receiveShadow = true;
  g.add(lawn);
  const bladeGeo = new THREE.ConeGeometry(0.016, 0.16, 3);
  bladeGeo.translate(0, 0.08, 0);
  const blades = new THREE.InstancedMesh(bladeGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), 650);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < 650; i += 1) {
    dummy.position.set((Math.random() - 0.5) * 2.9, 0.05, (Math.random() - 0.5) * 2.0);
    dummy.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 6, (Math.random() - 0.5) * 0.5);
    dummy.scale.setScalar(0.7 + Math.random() * 0.9);
    dummy.updateMatrix();
    blades.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.25 + Math.random() * 0.06, 0.6, 0.3 + Math.random() * 0.16);
    blades.setColorAt(i, col);
  }
  blades.userData.noShadow = true;
  g.add(blades);

  const plaster = std(rep(T.concrete, 1, 1), { color: 0xf3e6d2, rough: 0.9 });
  g.add(box(1.2, 0.7, 0.9, plaster, -0.55, 0.05, -0.45));
  const tile = std(rep(T.brick, 3, 2), { color: 0xd0794e, rough: 0.8, bump: 3 });
  tile.side = THREE.DoubleSide;
  const roof = prism(1.4, 0.45, 1.1, tile);
  roof.position.set(-0.55, 0.75, -0.45);
  g.add(roof);
  g.add(box(0.14, 0.4, 0.14, std(rep(T.brick, 1, 1)), -0.2, 0.9, -0.7));
  g.add(box(0.2, 0.4, 0.03, plain(0x5b3a24, { rough: 0.7 }), -0.55, 0.05, 0.01));
  const warm = new THREE.MeshStandardMaterial({ color: 0xffe8b8, emissive: 0xffc46b, emissiveIntensity: 0.8 });
  [-0.95, -0.15].forEach((x) => g.add(box(0.22, 0.22, 0.03, warm, x, 0.3, 0.01)));
  const paver = std(rep(T.paver, 1, 1), { rough: 0.85 });
  for (let i = 0; i < 6; i += 1) g.add(box(0.26, 0.02, 0.22, paver, -0.55 + (i % 2) * 0.04, 0.05, 0.25 + i * 0.28));
  g.add(box(0.04, 0.3, 0.04, plain(0x4a4a4a), 0.6, 0.05, 0.9));
  g.add(box(0.16, 0.12, 0.1, plain(0x2f6fbf, { rough: 0.4, metal: 0.4 }), 0.6, 0.35, 0.9));

  const plaque = new THREE.Group();
  plaque.add(box(0.04, 0.4, 0.04, plain(0x333333), 0, 0.05, 0));
  const qr = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: qrTexture(), toneMapped: false }));
  qr.position.set(0, 0.52, 0.03);
  qr.userData.noShadow = true;
  plaque.add(qr);
  plaque.position.set(1.0, 0, 0.7);
  plaque.rotation.y = -0.3;
  g.add(plaque);

  const badge = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x0d3b2a, emissive: COLORS.green, emissiveIntensity: 1.8, roughness: 0.3, metalness: 0.4 });
  badge.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 12, 48), ringMat));
  const checkMat = new THREE.MeshStandardMaterial({ color: 0xeafff5, emissive: 0xbfffe0, emissiveIntensity: 1.6 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), checkMat);
  c1.position.set(-0.07, -0.04, 0);
  c1.rotation.z = -0.78;
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.05), checkMat);
  c2.position.set(0.07, 0.01, 0);
  c2.rotation.z = 0.78;
  badge.add(c1, c2);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(64), color: COLORS.green, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.set(1.6, 1.6, 1);
  badge.add(glow);
  badge.userData.dynamic = true;
  badge.position.set(-0.55, 1.75, 0);
  g.add(badge);
  g.userData = { badge, top: new THREE.Vector3(0, 1.8, 0) };
  return finish(g);
}

function harbor(T, ctx) {
  const g = new THREE.Group();
  g.name = 'harbor';
  const concrete = std(rep(T.concrete, 3, 1), { rough: 0.9, bump: 2 });
  const mid = (NOTCH.phi1 + NOTCH.phi2) / 2;
  const midDeg = (mid * 180) / Math.PI;
  const sector = (r0, r1, a0, a1, y, mat) => {
    const geo = new THREE.RingGeometry(r0, r1, 40, 1, a0, a1 - a0);
    geo.rotateX(-Math.PI / 2);
    geo.scale(1, 1, -1);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.receiveShadow = true;
    return m;
  };
  g.add(sector(NOTCH.rInner, NOTCH.rInner + 0.8, NOTCH.phi1 - 0.14, NOTCH.phi2 + 0.14, 0.03, concrete));
  [NOTCH.phi1 - 0.09, NOTCH.phi2 + 0.09].forEach((a) => {
    const len = R - NOTCH.rInner - 0.8;
    const slab = box(len, 0.03, 0.7, concrete, 0, 0, 0);
    const rMid = NOTCH.rInner + 0.8 + len / 2;
    slab.position.set(rMid * Math.cos(a), 0.015, rMid * Math.sin(a));
    slab.rotation.y = -a;
    g.add(slab);
  });
  const statics = new THREE.Group();
  const bollard = plain(0x1c1f24, { rough: 0.6, metal: 0.5 });
  const pylonMat = std(rep(T.wood, 1, 3), { color: 0x5a4a3a, rough: 1 });
  const foam = [];
  for (let i = 0; i <= 9; i += 1) {
    const a = NOTCH.phi1 + 0.05 + ((NOTCH.phi2 - NOTCH.phi1 - 0.1) * i) / 9;
    const bx = (NOTCH.rInner + 0.05) * Math.cos(a);
    const bz = (NOTCH.rInner + 0.05) * Math.sin(a);
    statics.add(cyl(0.055, 0.06, 0.95, pylonMat, (NOTCH.rInner - 0.1) * Math.cos(a), -0.6, (NOTCH.rInner - 0.1) * Math.sin(a), 10));
    statics.add(cyl(0.035, 0.045, 0.1, bollard, bx + 0.15 * Math.cos(a), 0.03, bz + 0.15 * Math.sin(a), 8));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.15, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set((NOTCH.rInner - 0.1) * Math.cos(a), ctx.waterY + 0.02, (NOTCH.rInner - 0.1) * Math.sin(a));
    ring.userData.noShadow = true;
    g.add(ring);
    foam.push(ring);
  }
  mergeStatic(statics);
  g.add(statics);

  const crane = makeCrane(T);
  const craneBase = polar(midDeg, NOTCH.rInner + 0.55);
  crane.group.position.set(craneBase.x, 0.03, craneBase.z);
  crane.group.rotation.y = -mid;
  g.add(crane.group);

  const ship = makeShip(T);
  const shipPos = polar(midDeg, 7.6);
  ship.position.set(shipPos.x, ctx.waterY + 0.12, shipPos.z);
  ship.rotation.y = -mid + Math.PI / 2;
  g.add(ship);

  const stack = makeContainer(T, 0x1d6fa5);
  const stack2 = makeContainer(T, 0xe0b100);
  const p1 = polar(midDeg + 9, NOTCH.rInner + 0.5);
  stack.position.set(p1.x, 0.19, p1.z);
  stack.rotation.y = -mid - 0.15;
  stack2.position.set(p1.x, 0.51, p1.z);
  stack2.rotation.y = -mid - 0.1;
  g.add(stack, stack2);

  const shipBase = ship.position.clone();
  const update = (t) => {
    crane.update(t);
    ship.position.y = shipBase.y + Math.sin(t * 0.9) * 0.025;
    ship.rotation.z = Math.sin(t * 0.7) * 0.012;
    ship.rotation.x = Math.sin(t * 0.55 + 1) * 0.01;
    ship.position.x = shipBase.x + Math.cos(mid + Math.PI / 2) * Math.sin(t * 0.12) * 0.12;
    ship.position.z = shipBase.z + Math.sin(mid + Math.PI / 2) * Math.sin(t * 0.12) * 0.12;
    foam.forEach((f, i) => { f.material.opacity = 0.35 + 0.3 * Math.sin(t * 1.8 + i); f.scale.setScalar(1 + 0.2 * Math.sin(t * 1.8 + i)); });
  };
  return { group: finish(g), update };
}

function hub(T, nodes) {
  const g = new THREE.Group();
  g.name = 'provenance-hub';
  const plazaGeo = new THREE.CircleGeometry(2.4, 64);
  plazaGeo.rotateX(-Math.PI / 2);
  const plaza = new THREE.Mesh(plazaGeo, std(rep(T.paver, 5, 5), { rough: 0.85, bump: 2 }));
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  g.add(plaza);
  const ringBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.22, 40), std(rep(T.stone, 3, 1), { rough: 0.9 }));
  ringBase.position.y = 0.14;
  ringBase.castShadow = true;
  g.add(ringBase);
  const obeliskMat = new THREE.MeshPhysicalMaterial({ color: 0xbfeaf5, roughness: 0.05, transmission: 0.8, thickness: 0.4, transparent: true, opacity: 0.55, ior: 1.5, envMapIntensity: 2 });
  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, 2.3, 6), obeliskMat);
  obelisk.position.y = 1.4;
  obelisk.castShadow = true;
  g.add(obelisk);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0x0a3b44, emissive: COLORS.cyan, emissiveIntensity: 2.2 }));
  core.position.y = 1.5;
  g.add(core);
  const rings = [0.7, 0.95, 1.2].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.015, 8, 80), new THREE.MeshStandardMaterial({ color: 0x0a3b44, emissive: i % 2 ? COLORS.violet : COLORS.cyan, emissiveIntensity: 2 }));
    m.position.y = 1.0 + i * 0.5;
    m.rotation.x = Math.PI / 2;
    g.add(m);
    return m;
  });
  const cubes = nodes.map((n, i) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0x102a40, emissive: i % 2 ? COLORS.violet : COLORS.cyan, emissiveIntensity: 1.6, metalness: 0.5, roughness: 0.3 }));
    g.add(c);
    return c;
  });

  const threadMat = new THREE.MeshBasicMaterial({ color: COLORS.cyan, transparent: true, opacity: 0.75, toneMapped: false });
  const curves = [];
  const beads = [];
  const ringMats = [];
  nodes.forEach((n, i) => {
    const p = n.group.position.clone();
    const top = new THREE.Vector3(p.x, 2.05 + (i % 2) * 0.2, p.z);
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 2.4, 0), new THREE.Vector3(p.x * 0.3, 3.0, p.z * 0.3), new THREE.Vector3(p.x * 0.75, 2.6, p.z * 0.75), top]);
    curves.push(c);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.011, 6, false), threadMat);
    tube.userData.noShadow = true;
    g.add(tube);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x0a3b44, emissive: COLORS.cyan, emissiveIntensity: 2 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 10, 40), ringMat);
    ring.position.copy(top);
    ring.rotation.x = Math.PI / 2;
    ring.userData.noShadow = true;
    g.add(ring);
    ringMats.push(ringMat);
    const hashText = Math.imul(i + 1, 2654435761).toString(16).replace('-', '').padStart(8, '0').slice(0, 8);
    const tex = textSprite(hashText, '#67e8f9');
    if (tex) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
      s.scale.set(0.62, 0.155, 1);
      s.position.copy(top).add(new THREE.Vector3(0, 0.38, 0));
      g.add(s);
    }
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    g.add(bead);
    beads.push(bead);
  });

  const update = (t) => {
    core.rotation.y = t * 0.8;
    core.rotation.x = t * 0.5;
    core.material.emissiveIntensity = 1.8 + Math.sin(t * 2.5) * 0.6;
    rings.forEach((r, i) => { r.rotation.z = t * (0.4 + i * 0.25) * (i % 2 ? -1 : 1); r.rotation.x = Math.PI / 2 + Math.sin(t * 0.5 + i) * 0.18; });
    cubes.forEach((c, i) => {
      const a = t * 0.5 + (i / cubes.length) * Math.PI * 2;
      c.position.set(Math.cos(a) * 1.1, 1.7 + Math.sin(t * 1.2 + i) * 0.08, Math.sin(a) * 1.1);
      c.rotation.set(t, t * 0.7, 0);
    });
    const phase = (t * 0.12) % 1;
    beads.forEach((b, i) => {
      const u = (phase * nodes.length - i + nodes.length) % nodes.length;
      b.position.copy(curves[i].getPointAt(Math.min(0.999, u < 1 ? u : 1)));
      b.visible = u < 1;
    });
  };
  const setRiskColor = (i, color) => { ringMats[i].emissive.setHex(color); };
  return { group: g, update, setRiskColor };
}

export function buildNodes(T, ctx) {
  const group = new THREE.Group();
  group.name = 'nodes';
  const builders = [farm, warehouse, highway, customs, coldStorage, retail, consumer];
  const nodes = NODE_INFO.map((info, i) => {
    const g = builders[i](T, info);
    mergeStatic(g);
    if (i !== 2) g.scale.setScalar(1.15);
    group.add(g);
    return { info, group: g };
  });
  const harborPart = harbor(T, ctx);
  const hubPart = hub(T, nodes);
  group.add(harborPart.group, hubPart.group);

  const trucks = [];
  [[0xc62828, 0xf4f6f8], [0x1565c0, 0xe9f1f6], [0x2e7d32, 0xf6f4ee], [0xef6c00, 0xf4f6f8]].forEach(([cab, trailer], i) => {
    const t = makeTruck(T, { cab, trailer });
    t.userData.u = i / 4;
    group.add(t);
    trucks.push(t);
  });

  const retailNode = nodes[5].group;
  const consumerNode = nodes[6].group;
  const whNode = nodes[1].group;
  const customsNode = nodes[3].group;
  const coldNode = nodes[4].group;
  const speed = 0.012;

  const update = (t, dt) => {
    trucks.forEach((tr) => {
      tr.userData.u = (tr.userData.u + speed * dt) % 1;
      const u = tr.userData.u;
      const p = ctx.curve.getPointAt(u);
      const tan = ctx.curve.getTangentAt(u);
      tr.position.set(p.x - tan.z * 0.18, 0.04, p.z + tan.x * 0.18);
      tr.rotation.y = Math.atan2(-tan.z, tan.x);
      tr.userData.wheels.forEach((w) => { w.rotation.y += dt * 9; });
    });
    whNode.userData.fork.position.x = Math.sin(t * 0.5) * 0.9;
    whNode.userData.fork.rotation.y = Math.cos(t * 0.5) > 0 ? 0 : Math.PI;
    customsNode.userData.pivot.rotation.z = (0.5 + 0.5 * Math.sin(t * 0.45)) * 1.2;
    coldNode.userData.fans.forEach((f, i) => { f.rotation.y += dt * (6 + i); });
    const r = retailNode.userData;
    const pulse = 0.65 + 0.35 * Math.sin(t * (r.risk >= 0.7 ? 6 : 2.4));
    r.beacon.visible = r.risk >= 0.3;
    r.beacon.rotation.y = t * 4;
    r.beacon.material.emissiveIntensity = r.risk >= 0.3 ? 1.2 + pulse * 2 : 0;
    r.light.intensity = (r.risk >= 0.7 ? 2.2 : r.risk >= 0.3 ? 1.5 : 0.9) * (0.7 + pulse * 0.5);
    r.halo.material.opacity = (r.risk >= 0.3 ? 0.34 : 0.14) * (0.6 + pulse * 0.6);
    const b = consumerNode.userData.badge;
    b.position.y = 1.75 + Math.sin(t * 1.2) * 0.07;
    b.rotation.y = t * 0.6;
    harborPart.update(t);
    hubPart.update(t);
  };

  const setRisk = (risk) => {
    const r = retailNode.userData;
    const color = risk >= 0.7 ? COLORS.red : risk >= 0.3 ? COLORS.amber : COLORS.green;
    r.risk = risk;
    r.signMat.emissive.setHex(color);
    r.beacon.material.emissive.setHex(color);
    r.halo.material.color.setHex(color);
    r.light.color.setHex(color);
    hubPart.setRiskColor(5, color);
  };
  setRisk(0.1);

  group.updateMatrixWorld(true);
  const labels = nodes.map((n) => ({ id: n.info.id, title: n.info.title, object: n.group, offset: n.group.userData.top.clone() }));
  return { group, update, setRisk, labels, nodes, anchors: { chimney: whNode.localToWorld(whNode.userData.chimney.clone()), cold: coldNode.position.clone(), farm: nodes[0].group.position.clone() } };
}
