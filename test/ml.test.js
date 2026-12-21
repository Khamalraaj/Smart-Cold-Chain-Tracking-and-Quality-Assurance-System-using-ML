const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const venvWin = path.join(__dirname, '..', '..', '.venv', 'Scripts', 'python.exe');
const venvPosix = path.join(__dirname, '..', '..', '.venv', 'bin', 'python');
const defaultPython = fs.existsSync(venvWin) ? venvWin : (fs.existsSync(venvPosix) ? venvPosix : 'python3');
if (!process.env.PYTHON_BIN) process.env.PYTHON_BIN = defaultPython;

process.env.CRYOSYNC_MODEL_PATH = path.join(os.tmpdir(), `cryosync-test-model-${process.pid}.joblib`);
process.env.CRYOSYNC_ML_SHIPMENTS = '400';
process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../shared/cryosyncCore');
const mlWorker = require('../utils/mlWorker');
const models = require('./helpers/fakeModels');

const probe = spawnSync(process.env.PYTHON_BIN, ['-c', 'import sklearn, joblib, numpy'], { encoding: 'utf8' });
const hasPython = probe.status === 0;

test.after(() => mlWorker.shutdown());

test('trained ensemble ranks a refrigeration fault above a calm shipment', { skip: !hasPython && 'python3 with scikit-learn not available' }, async () => {
  const calm = core.summarise(core.simulateReadings({ seed: 4, hours: 40, fault: false }), 'Spinach', 2);
  const faulty = core.summarise(core.simulateReadings({ seed: 4, hours: 40, fault: true }), 'Spinach', 2);
  const a = await mlWorker.predict(calm.features);
  const b = await mlWorker.predict(faulty.features);
  assert.ok(a.risk >= 0 && a.risk <= 1 && b.risk >= 0 && b.risk <= 1);
  assert.ok(b.risk > a.risk);
  assert.ok(b.remaining_fraction < a.remaining_fraction);
  assert.equal(mlWorker.status().model.validated_on_real_data, false);
  assert.equal(mlWorker.status().model.trained_on, 'simulated shipments');
});

test('risk engine uses the ensemble when the worker is available', { skip: !hasPython && 'python3 with scikit-learn not available' }, async () => {
  models.install();
  const { computeAssessment } = require('../utils/riskEngine');
  const shipment = { shipmentId: 'S1', goodsType: 'Milk', temperatureThreshold: 8 };
  const readings = core.simulateReadings({ seed: 6, hours: 36, fault: true });
  const out = await computeAssessment({ shipment, readings, nHandoffs: 2 });
  assert.equal(out.status, 'ok');
  assert.equal(out.method, 'ensemble');
  assert.ok(out.kineticReference.risk >= 0);
});

test('risk engine falls back to the kinetic estimate when the predictor fails', async () => {
  models.install();
  const { computeAssessment } = require('../utils/riskEngine');
  const readings = core.simulateReadings({ seed: 6, hours: 36, fault: true });
  const out = await computeAssessment({
    shipment: { shipmentId: 'S2', goodsType: 'Milk', temperatureThreshold: 8 }, readings, nHandoffs: 2,
    predictor: async () => { throw new Error('worker down'); },
  });
  assert.equal(out.method, 'kinetic_fallback');
  assert.ok(out.riskScore > 0);
});
