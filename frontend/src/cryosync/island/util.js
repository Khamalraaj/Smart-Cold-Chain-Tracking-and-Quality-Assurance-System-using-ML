import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const R = 10;
export const NOTCH = { rInner: 4.6, phi1: (112 * Math.PI) / 180, phi2: (168 * Math.PI) / 180 };
export const rad = (d) => (d * Math.PI) / 180;

export const polar = (phiDeg, r, y = 0) => new THREE.Vector3(r * Math.cos(rad(phiDeg)), y, r * Math.sin(rad(phiDeg)));
export const facingCenter = (phiDeg) => Math.atan2(-Math.cos(rad(phiDeg)), -Math.sin(rad(phiDeg)));

export const rep = (set, x, y) => {
  const map = set.map.clone();
  const bump = set.bump.clone();
  [map, bump].forEach((t) => { t.repeat.set(x, y); t.needsUpdate = true; });
  return { map, bump };
};

export const std = (set, o = {}) => new THREE.MeshStandardMaterial({
  map: set ? set.map : null,
  bumpMap: set ? set.bump : null,
  bumpScale: o.bump ?? 1.4,
  roughness: o.rough ?? 0.9,
  metalness: o.metal ?? 0,
  color: o.color ?? 0xffffff,
  emissive: o.emissive ?? 0x000000,
  emissiveIntensity: o.emissiveIntensity ?? 1,
});

export const plain = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.7, metalness: o.metal ?? 0, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveIntensity ?? 1, transparent: o.transparent ?? false, opacity: o.opacity ?? 1 });

export const glass = (o = {}) => new THREE.MeshPhysicalMaterial({
  color: o.color ?? 0xcfeaf5,
  roughness: o.rough ?? 0.04,
  metalness: 0,
  transmission: o.transmission ?? 0.85,
  thickness: 0.12,
  ior: 1.45,
  transparent: true,
  opacity: o.opacity ?? 0.55,
  envMapIntensity: 1.4,
});

export function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function cyl(rTop, rBottom, h, material, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Triangular prism used for gabled roofs.
export function prism(w, h, d, material) {
  const hw = w / 2;
  const hd = d / 2;
  const v = [
    -hw, 0, -hd, hw, 0, -hd, 0, h, -hd,
    -hw, 0, hd, 0, h, hd, hw, 0, hd,
    -hw, 0, -hd, 0, h, -hd, 0, h, hd, -hw, 0, -hd, 0, h, hd, -hw, 0, hd,
    hw, 0, -hd, hw, 0, hd, 0, h, hd, hw, 0, -hd, 0, h, hd, 0, h, -hd,
  ];
  const uv = [];
  for (let i = 0; i < v.length / 3; i += 1) uv.push(v[i * 3] * 0.5, v[i * 3 + 1] * 0.5 + v[i * 3 + 2] * 0.5);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Merges static meshes that share a material into one mesh, so a node costs a handful of draw calls.
// Anything under an object flagged userData.dynamic, or an object flagged userData.keep, is left untouched.
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const remove = [];
  const skip = (o) => {
    for (let p = o; p && p !== root; p = p.parent) if (p.userData.dynamic || p.userData.keep) return true;
    return false;
  };
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || skip(o)) return;
    const a = o.geometry.attributes;
    if (!a.position || !a.normal || !a.uv) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    Object.keys(g.attributes).forEach((k) => { if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); });
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}`;
    if (!buckets.has(key)) buckets.set(key, { material: o.material, geos: [], cast: o.castShadow, receive: o.receiveShadow, order: o.renderOrder });
    buckets.get(key).geos.push(g);
    remove.push(o);
  });
  remove.forEach((o) => { o.parent.remove(o); o.geometry.dispose(); });
  buckets.forEach((b) => {
    const merged = mergeGeometries(b.geos, false);
    if (!merged) return;
    const m = new THREE.Mesh(merged, b.material);
    m.castShadow = b.cast;
    m.receiveShadow = b.receive;
    m.renderOrder = b.order;
    root.add(m);
    b.geos.forEach((g) => g.dispose());
  });
  return root;
}
