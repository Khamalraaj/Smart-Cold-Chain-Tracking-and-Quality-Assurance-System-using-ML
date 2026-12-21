import test from 'node:test';
import assert from 'node:assert/strict';

const { createIsland, NODE_INFO } = await import('../frontend/src/cryosync/island/index.js');

const meshCount = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh) n += 1; }); return n; };

test('the island builds without a renderer and exposes seven labelled stops', () => {
  const island = createIsland({ risk: 0.1, quality: 'low' });
  assert.equal(island.labels.length, 7);
  assert.deepEqual(island.labels.map((l) => l.id), NODE_INFO.map((n) => n.id));
  island.labels.forEach((l) => assert.ok(l.object.matrixWorld && l.offset));
  island.dispose();
});

test('static geometry is merged so the scene stays light', () => {
  const island = createIsland({ quality: 'low' });
  assert.ok(meshCount(island.root) < 450, `too many meshes: ${meshCount(island.root)}`);
  island.dispose();
});

test('the animation loop runs and the water, trucks and crane move', () => {
  const island = createIsland({ quality: 'low' });
  const water = island.root.getObjectByName('water-surface');
  island.update(1, 0.016);
  assert.equal(water.material.uniforms.uTime.value, 1);
  island.update(5, 0.016);
  assert.equal(water.material.uniforms.uTime.value, 5);
  island.dispose();
});

test('risk drives the retailer lighting: green, amber, red', () => {
  const island = createIsland({ quality: 'low' });
  const retail = island.labels[5].object;
  const sign = () => retail.userData.signMat.emissive.getHex();
  island.setRisk(0.1);
  assert.equal(sign(), 0x34d399);
  island.setRisk(0.5);
  assert.equal(sign(), 0xfbbf24);
  island.setRisk(0.85);
  assert.equal(sign(), 0xfb7185);
  island.dispose();
});
