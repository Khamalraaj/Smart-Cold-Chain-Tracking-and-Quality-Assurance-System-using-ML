process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.DEVICE_KEY = 'test-device-key';
process.env.SENSOR_MODE = 'ingest';
process.env.PUBLIC_URL = 'http://localhost:5173';
process.env.CRYOSYNC_ML_DISABLED = '1';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const express = require('express');
const jwt = require('jsonwebtoken');
const models = require('./helpers/fakeModels').install();
const core = require('../shared/cryosyncCore');

const app = express();
app.use(express.json());
app.use('/api/shipment', require('../routes/shipment'));
app.use('/api/handoff', require('../routes/handoff'));
app.use('/api/alert', require('../routes/alert'));
app.use('/api/sensor', require('../routes/sensor'));
app.use('/api/custody', require('../routes/custody'));

let server;
let base;
const tokens = {};

test.before(async () => {
  server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
  for (const role of ['manager', 'mediator', 'retailer']) {
    const user = await models.User.create({ name: `${role} user`, role });
    tokens[role] = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
  }
});
test.after(() => server.close());

async function call(method, path, { body, token, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${tokens[token]}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, data };
}

let id;
const faultyStream = () => core.simulateReadings({ seed: 3, hours: 40, fault: true });

test('role checks on shipment creation', async () => {
  const body = { producerName: 'Farm', goodsType: 'Spinach', origin: 'Chennai', destination: 'Madurai', temperatureThreshold: 8, initialTemperature: 4 };
  assert.equal((await call('POST', '/api/shipment/create', { body })).status, 401);
  assert.equal((await call('POST', '/api/shipment/create', { body, token: 'retailer' })).status, 403);
  const ok = await call('POST', '/api/shipment/create', { body, token: 'manager' });
  assert.equal(ok.status, 201);
  id = ok.data.shipment.shipmentId;
  assert.equal(ok.data.shipment.productClass, 'leafy_greens');
});

test('creating a shipment starts the custody chain and has no estimate yet', async () => {
  const trail = await call('GET', `/api/custody/${id}`);
  assert.equal(trail.status, 200);
  assert.equal(trail.data.events[0].type, 'created');
  assert.equal(trail.data.verification.valid, true);
  const a = await call('GET', `/api/shipment/${id}/assessment`, { token: 'manager' });
  assert.equal(a.data.assessment.status, 'insufficient_data');
});

test('sensor ingest needs a device key or a permitted user and validates input', async () => {
  const stream = faultyStream();
  assert.equal((await call('POST', `/api/sensor/${id}/readings`, { body: { readings: stream } })).status, 401);
  assert.equal((await call('POST', `/api/sensor/${id}/readings`, { body: { readings: stream }, headers: { 'x-device-key': 'wrong' } })).status, 401);
  assert.equal((await call('POST', `/api/sensor/${id}/readings`, { body: { readings: [] }, headers: { 'x-device-key': 'test-device-key' } })).status, 400);
  const bad = await call('POST', `/api/sensor/${id}/readings`, { body: { readings: [{ ts: Date.now(), temperature: 500 }] }, headers: { 'x-device-key': 'test-device-key' } });
  assert.equal(bad.status, 422);
  assert.equal((await call('POST', `/api/sensor/MISSING/readings`, { body: { readings: stream }, headers: { 'x-device-key': 'test-device-key' } })).status, 404);
});

test('a refrigeration fault raises risk, turns the shipment red and raises one alert', async () => {
  const out = await call('POST', `/api/sensor/${id}/readings`, { body: { readings: faultyStream() }, headers: { 'x-device-key': 'test-device-key' } });
  assert.equal(out.status, 201);
  assert.equal(out.data.assessment.status, 'ok');
  assert.equal(out.data.assessment.method, 'kinetic_fallback');
  assert.ok(out.data.assessment.riskScore >= 0.7);
  assert.equal(out.data.status, 'red');
  assert.equal(models.Alert.rows.length, 1);
  assert.equal(models.Alert.rows[0].level, 2);
  assert.match(models.Alert.rows[0].message, /ALERT/);
  const shipment = models.Shipment.rows.find((s) => s.shipmentId === id);
  assert.equal(shipment.status, 'red');
  assert.equal(shipment.alertLevel, 2);
  assert.ok(shipment.degreeHours > 0);

  await call('POST', `/api/sensor/${id}/readings`, { body: { readings: [{ ts: Date.now(), temperature: 22 }] }, headers: { 'x-device-key': 'test-device-key' } });
  assert.equal(models.Alert.rows.length, 1);
});

test('the fixed rule is kept next to the model status for transparency', async () => {
  const a = await call('GET', `/api/shipment/${id}/assessment`, { token: 'manager' });
  assert.ok(['green', 'amber', 'red'].includes(a.data.ruleStatus));
  assert.equal(a.data.assessment.threshold, 0.7);
});

test('handoffs are sealed in the chain and become readings', async () => {
  const body = { shipmentId: id, temperature: 5.5, locationName: 'Vellore hub', locationLat: 12.9, locationLng: 79.1, notes: 'sealed' };
  const h = await call('POST', '/api/handoff/log', { body, token: 'mediator' });
  assert.equal(h.status, 201, JSON.stringify(h.data));
  assert.equal(h.data.custodyEvent.eventNo, 2);
  assert.ok(models.Reading.rows.some((r) => r.source === 'handoff' && r.temperature === 5.5));
  const bad = await call('POST', '/api/handoff/log', { body: { ...body, temperature: 999 }, token: 'mediator' });
  assert.equal(bad.status, 422);

  const handoff = models.Handoff.rows[0];
  const signed = await call('PATCH', `/api/handoff/sign/${handoff._id}`, { body: { approved: true, managerSignature: 'sig' }, token: 'manager' });
  assert.equal(signed.status, 200, JSON.stringify(signed.data));
  assert.equal(signed.data.custodyEvent.eventNo, 3);
});

test('public trail hides identities and checks the anchored head', async () => {
  const pub = await call('GET', `/api/custody/${id}`);
  const text = JSON.stringify(pub.data);
  assert.ok(!text.includes('handlerRef') && !text.includes('mediator user'));
  assert.equal(pub.data.verification.valid, true);
  assert.equal(pub.data.verification.events, 3);

  const anchor = await call('GET', `/api/custody/${id}/anchor`);
  assert.equal(anchor.data.headPrefix.length, 16);
  assert.match(anchor.data.url, new RegExp(`/trail/${id}\\?head=`));
  assert.equal((await call('GET', `/api/custody/${id}?head=${anchor.data.headPrefix}`)).data.verification.anchorMatch, true);
  assert.equal((await call('GET', `/api/custody/${id}?head=deadbeef`)).data.verification.valid, false);

  const qr = await call('GET', `/api/custody/${id}/qr`);
  assert.equal(qr.status, 200);
  assert.equal(qr.data.subarray(1, 4).toString(), 'PNG');
});

test('tampering with a stored event is detected by the authenticated verifier', async () => {
  const row = models.CustodyEvent.rows.find((r) => r.shipmentId === id && r.eventNo === 2);
  const original = row.body;
  row.body = original.replace('"temperature":5.5', '"temperature":3.0');
  const v = await call('GET', `/api/custody/${id}/verify`, { token: 'manager' });
  assert.equal(v.data.verification.valid, false);
  assert.equal(v.data.verification.brokenAt, 2);
  assert.equal((await call('GET', `/api/custody/${id}/verify`)).status, 401);
  row.body = original;
  assert.equal((await call('GET', `/api/custody/${id}/verify`, { token: 'manager' })).data.verification.valid, true);
});

test('alerts can be listed and acknowledged by managers only', async () => {
  const open = await call('GET', '/api/alert?open=1', { token: 'retailer' });
  assert.equal(open.data.length, 1);
  const alertId = open.data[0]._id;
  assert.equal((await call('POST', `/api/alert/${alertId}/ack`, { token: 'retailer' })).status, 403);
  assert.equal((await call('POST', `/api/alert/${alertId}/ack`, { token: 'manager' })).status, 200);
  assert.equal((await call('GET', '/api/alert?open=1', { token: 'manager' })).data.length, 0);
});

test('override-temperature records a reading; delivery seals the chain', async () => {
  assert.equal((await call('PATCH', `/api/shipment/override-temperature/${id}`, { body: { temperature: 'hot' }, token: 'manager' })).status, 422);
  const o = await call('PATCH', `/api/shipment/override-temperature/${id}`, { body: { temperature: 12 }, token: 'manager' });
  assert.equal(o.status, 200);
  assert.ok(models.Reading.rows.some((r) => r.source === 'manual' && r.temperature === 12));

  assert.equal((await call('PATCH', `/api/shipment/deliver/${id}`, { token: 'mediator' })).status, 403);
  const d = await call('PATCH', `/api/shipment/deliver/${id}`, { token: 'manager' });
  assert.equal(d.status, 200);
  assert.equal(d.data.headPrefix.length, 16);
  const shipment = models.Shipment.rows.find((s) => s.shipmentId === id);
  assert.equal(shipment.custodyHeadAtDelivery, d.data.custodyHead);
  const trail = await call('GET', `/api/custody/${id}`);
  assert.equal(trail.data.events.at(-1).type, 'delivered');
});

test('demo simulation endpoint adds a stream and an estimate', async () => {
  const create = await call('POST', '/api/shipment/create', {
    body: { producerName: 'Dairy Co', goodsType: 'Fresh Milk', origin: 'A', destination: 'B', temperatureThreshold: 8 }, token: 'manager',
  });
  const sid = create.data.shipment.shipmentId;
  const sim = await call('POST', `/api/sensor/${sid}/simulate`, { body: { fault: false, hours: 24, seed: 5 }, token: 'manager' });
  assert.equal(sim.status, 201);
  assert.equal(sim.data.assessment.status, 'ok');
  assert.equal(sim.data.assessment.productClass, 'dairy');
  assert.equal((await call('POST', `/api/sensor/${sid}/simulate`, { body: {}, token: 'mediator' })).status, 403);
});

test('monitor cycle in simulate mode adds readings and re-assesses', async () => {
  process.env.SENSOR_MODE = 'simulate';
  const { runMonitorCycle } = require('../utils/temperatureMonitor');
  const before = models.Reading.rows.length;
  const count = await runMonitorCycle();
  process.env.SENSOR_MODE = 'ingest';
process.env.PUBLIC_URL = 'http://localhost:5173';
  assert.ok(count >= 1);
  assert.ok(models.Reading.rows.length > before);
});

test('document verification uses the hash sealed in the custody chain', async () => {
  const fs = require('fs');
  const before = new Set(fs.existsSync('uploads') ? fs.readdirSync('uploads') : []);
  const create = await call('POST', '/api/shipment/create', {
    body: { producerName: 'Farm', goodsType: 'Tomato', origin: 'A', destination: 'B', temperatureThreshold: 8 }, token: 'manager',
  });
  const sid = create.data.shipment.shipmentId;

  const form = new FormData();
  form.append('shipmentId', sid);
  form.append('temperature', '5');
  form.append('locationName', 'Dock 1');
  form.append('document', new Blob(['invoice 1001'], { type: 'text/plain' }), 'invoice.txt');
  const logged = await fetch(`${base}/api/handoff/log`, { method: 'POST', headers: { Authorization: `Bearer ${tokens.mediator}` }, body: form });
  const body = await logged.json();
  assert.equal(logged.status, 201, JSON.stringify(body));
  assert.equal(body.documentHash.length, 64);

  const verify = async (content, hash) => {
    const f = new FormData();
    f.append('savedHash', hash);
    f.append('document', new Blob([content], { type: 'text/plain' }), 'check.txt');
    const res = await fetch(`${base}/api/handoff/verify-document`, { method: 'POST', body: f });
    return res.json();
  };

  const good = await verify('invoice 1001', body.documentHash);
  assert.equal(good.status, 'GENUINE');
  assert.equal(good.custodyRecord.shipmentId, sid);

  const edited = await verify('invoice 9999', body.documentHash);
  assert.equal(edited.status, 'TAMPERED');
  assert.match(edited.message, /does not match/);

  const unknown = await verify('hello', require('crypto').createHash('sha256').update('hello').digest('hex'));
  assert.equal(unknown.status, 'TAMPERED');
  assert.match(unknown.message, /No handoff/);

  const row = models.CustodyEvent.rows.find((r) => r.shipmentId === sid && r.eventNo === 2);
  row.body = row.body.replace('Dock 1', 'Elsewhere');
  const broken = await verify('invoice 1001', body.documentHash);
  assert.equal(broken.status, 'TAMPERED');
  assert.match(broken.message, /failed verification/);

  if (fs.existsSync('uploads')) fs.readdirSync('uploads').filter((f) => !before.has(f)).forEach((f) => fs.unlinkSync(`uploads/${f}`));
});
