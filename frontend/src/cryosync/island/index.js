import * as THREE from 'three';
import { makeTextures } from './textures.js';
import { buildTerrain } from './terrain.js';
import { createWater } from './water.js';
import { buildNodes } from './nodes.js';
import { createSky, createMist, createDust, createSteam, createClouds, createBirds, createGodRays } from './atmosphere.js';
import { NOTCH, R } from './util.js';

export { NODE_INFO } from './nodes.js';

export const WATER_Y = -0.28;
export const SUN_DIR = new THREE.Vector3(-0.7, 0.52, 0.5).normalize();

export function createIsland({ risk = 0.1, quality = 'high' } = {}) {
  const root = new THREE.Group();
  root.name = 'cryosync-island';
  const T = makeTextures(quality === 'low' ? 128 : 256);

  const sky = createSky(SUN_DIR);
  const terrain = buildTerrain(T);
  const water = createWater({ rInner: NOTCH.rInner, rOuter: R, phi1: NOTCH.phi1, phi2: NOTCH.phi2, y: WATER_Y, seabedY: -0.58, sun: SUN_DIR });
  const nodes = buildNodes(T, { curve: terrain.curve, waterY: WATER_Y });
  const mist = createMist([
    { at: [nodes.anchors.farm.x, 0, nodes.anchors.farm.z], spread: 2.8, y: [0.12, 0.8], opacity: 0.42, size: 3.2 },
    { at: [nodes.anchors.cold.x, 0, nodes.anchors.cold.z], spread: 2.4, y: [0.05, 0.55], opacity: 0.5, color: 0xdff1ff, size: 3.0 },
    { at: [0, 0, 0], spread: 8.5, y: [0.05, 0.35], opacity: 0.12, size: 3.4 },
  ]);
  const dust = createDust(R * 0.9);
  const steam = createSteam([nodes.anchors.chimney.x, nodes.anchors.chimney.y, nodes.anchors.chimney.z]);
  const clouds = createClouds();
  const birds = createBirds();
  const rays = createGodRays(SUN_DIR);

  const sun = new THREE.DirectionalLight(0xffdcb0, 3.2);
  sun.position.copy(SUN_DIR).multiplyScalar(34);
  sun.castShadow = true;
  const shadowSize = quality === 'low' ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 80 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x8a6a4a, 0.95);
  const under = new THREE.DirectionalLight(0xffc89a, 1.1);
  under.position.set(6, -14, 10);
  const rim = new THREE.DirectionalLight(0x9cc8ff, 0.6);
  rim.position.set(14, 6, -12);

  root.add(sky, terrain.group, water.group, nodes.group, mist.group, dust.group, steam.group, clouds.group, birds.group, rays.group, sun, hemi, rim, under);
  nodes.setRisk(risk);

  const parts = [terrain, water, nodes, mist, dust, steam, clouds, birds, rays];
  const update = (t, dt) => parts.forEach((p) => p.update(t, dt));

  const setupEnvironment = (renderer, scene) => {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.add(createSky(SUN_DIR));
      const tex = pmrem.fromScene(envScene, 0.02).texture;
      scene.environment = tex;
      scene.environmentIntensity = 0.7;
      pmrem.dispose();
      return tex;
    } catch {
      return null;
    }
  };

  const dispose = () => {
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => {
        ['map', 'bumpMap', 'alphaMap', 'emissiveMap'].forEach((k) => { if (m[k]) m[k].dispose(); });
        m.dispose();
      });
    });
  };

  return { root, update, setRisk: nodes.setRisk, labels: nodes.labels, setupEnvironment, dispose, sun };
}

export function configureRenderer(renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}
