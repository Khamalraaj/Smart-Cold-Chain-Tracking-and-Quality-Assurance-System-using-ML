const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../shared/cryosyncCore');

const stream = (temps, stepMin = 10, start = Date.UTC(2026, 0, 1)) =>
  temps.map((t, i) => ({ ts: new Date(start + i * stepMin * 60000).toISOString(), temperature: t, humidity: 85 }));

test('degree-hours and excursions on a known trace', () => {
  const f = core.extractFeatures([4, 7, 8, 5], [80, 80, 80, 80], [1 / 6, 1 / 6, 1 / 6, 1 / 6]);
  assert.ok(Math.abs(f.degree_hours - 0.5) < 1e-9);
  const g = core.extractFeatures([4, 7, 7, 4, 9, 4], Array(6).fill(80), Array(6).fill(1 / 6));
  assert.equal(g.n_excursions, 2);
  assert.ok(Math.abs(g.longest_excursion_h - 2 / 6) < 1e-9);
});

test('variable sampling gaps are weighted and capped', () => {
  const f = core.extractFeatures([4, 10, 4], [80, 80, 80], [1, 2, 1]);
  assert.ok(Math.abs(f.degree_hours - 8) < 1e-9);
  const samples = core.toSamples([
    { ts: 0, temperature: 4 }, { ts: 3600 * 1000, temperature: 4 }, { ts: 3600 * 1000 * 20, temperature: 4 },
  ]);
  assert.ok(Math.max(...samples.dt) <= core.MAX_GAP_HOURS);
});

test('product class mapping and assumption flag', () => {
  assert.deepEqual(core.productClassFor('Fresh Milk'), { productClass: 'dairy', assumed: false });
  assert.deepEqual(core.productClassFor('Spinach'), { productClass: 'leafy_greens', assumed: false });
  assert.deepEqual(core.productClassFor('Tomato'), { productClass: 'soft_fruit', assumed: false });
  assert.deepEqual(core.productClassFor('Widgets'), { productClass: 'leafy_greens', assumed: true });
});

test('too few readings is reported as insufficient data', () => {
  const out = core.summarise(stream([4, 4, 4]), 'Milk', 0);
  assert.equal(out.status, 'insufficient_data');
  assert.equal(out.minSamples, core.MIN_SAMPLES);
});

test('kinetic estimate: steady cold stays low risk, a fault raises risk and lowers shelf life', () => {
  const calm = core.simulateReadings({ seed: 3, hours: 40, fault: false });
  const faulty = core.simulateReadings({ seed: 3, hours: 40, fault: true });
  const a = core.summarise(calm, 'Spinach', 2);
  const b = core.summarise(faulty, 'Spinach', 2);
  assert.equal(a.status, 'ok');
  assert.ok(b.kinetic.risk > a.kinetic.risk);
  assert.ok(b.kinetic.remainingDays < a.kinetic.remainingDays);
  assert.ok(b.degreeHours > a.degreeHours);
});

test('simulated readings stay inside the accepted ranges', () => {
  const rows = core.simulateReadings({ seed: 9, hours: 30, fault: true });
  assert.ok(rows.every((r) => r.humidity >= 0 && r.humidity <= 100 && r.temperature > -60 && r.temperature < 80));
  assert.ok(rows.length >= core.MIN_SAMPLES);
});

test('status helpers use the paper thresholds', () => {
  assert.equal(core.statusFromRisk(0.7), 'red');
  assert.equal(core.statusFromRisk(0.4), 'amber');
  assert.equal(core.statusFromRisk(0.1), 'green');
  assert.equal(core.statusFromTemperature(8, 8), 'red');
  assert.equal(core.statusFromTemperature(6.5, 8), 'amber');
});

test('canonical JSON ignores key order', () => {
  assert.equal(core.canonicalJson({ b: 2, a: { d: 1, c: 0 } }), core.canonicalJson({ a: { c: 0, d: 1 }, b: 2 }));
});
