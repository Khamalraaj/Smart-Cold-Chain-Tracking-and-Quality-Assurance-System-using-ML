const test = require('node:test');
const assert = require('node:assert/strict');
const chain = require('../utils/custodyChain');

const seeded = async (n = 5) => {
  const store = chain.memoryStore();
  for (let i = 0; i < n; i += 1) await chain.appendEvent(store, 'SHP-1', i === 0 ? 'created' : 'handoff', { role: 'driver', i });
  return store;
};

test('a fresh chain verifies and links to the genesis value', async () => {
  const store = await seeded();
  const v = await chain.verifyChain(store, 'SHP-1');
  assert.equal(v.valid, true);
  assert.equal(v.events, 5);
  assert.equal(store.rows[0].prevHash, chain.GENESIS);
  assert.equal(store.rows[1].prevHash, store.rows[0].hash);
});

test('editing a stored body is detected', async () => {
  const store = await seeded();
  store.rows[2].body = store.rows[2].body.replace('driver', 'forger');
  const v = await chain.verifyChain(store, 'SHP-1');
  assert.equal(v.valid, false);
  assert.equal(v.brokenAt, 3);
});

test('recomputing one record hash is caught by the next record link', async () => {
  const store = await seeded();
  const row = store.rows[2];
  row.body = row.body.replace('driver', 'forger');
  row.hash = chain.seal(row.prevHash, row.body);
  const v = await chain.verifyChain(store, 'SHP-1');
  assert.equal(v.valid, false);
  assert.equal(v.brokenAt, 4);
});

test('deleting a middle event is detected', async () => {
  const store = await seeded();
  store.rows.splice(2, 1);
  const v = await chain.verifyChain(store, 'SHP-1');
  assert.equal(v.valid, false);
});

test('truncation is only caught with an external anchor', async () => {
  const store = await seeded();
  const anchor = store.rows[4].hash.slice(0, 16);
  store.rows.pop();
  assert.equal((await chain.verifyChain(store, 'SHP-1')).valid, true);
  const anchored = await chain.verifyChain(store, 'SHP-1', anchor);
  assert.equal(anchored.valid, false);
  assert.equal(anchored.anchorMatch, false);
});

test('a full rewrite from some point is only caught with an external anchor', async () => {
  const store = await seeded();
  const anchor = store.rows[4].hash.slice(0, 16);
  let prev = store.rows[1].hash;
  for (const row of store.rows.slice(2)) {
    row.body = row.body.replace('driver', 'forger');
    row.prevHash = prev;
    row.hash = chain.seal(prev, row.body);
    prev = row.hash;
  }
  assert.equal((await chain.verifyChain(store, 'SHP-1')).valid, true);
  assert.equal((await chain.verifyChain(store, 'SHP-1', anchor)).valid, false);
});

test('parallel appends get unique sequential event numbers', async () => {
  const store = chain.memoryStore();
  await Promise.all(Array.from({ length: 12 }, (_, i) => chain.appendEvent(store, 'SHP-2', 'handoff', { i })));
  assert.deepEqual(store.rows.map((r) => r.eventNo).sort((a, b) => a - b), Array.from({ length: 12 }, (_, i) => i + 1));
  assert.equal((await chain.verifyChain(store, 'SHP-2')).valid, true);
});

test('unknown event types are rejected and chains are per shipment', async () => {
  const store = chain.memoryStore();
  await assert.rejects(chain.appendEvent(store, 'SHP-3', 'bogus'), /unknown custody event type/);
  await chain.appendEvent(store, 'A', 'created');
  await chain.appendEvent(store, 'B', 'created');
  assert.equal((await chain.verifyChain(store, 'A')).events, 1);
  assert.equal(store.rows[1].prevHash, chain.GENESIS);
});
