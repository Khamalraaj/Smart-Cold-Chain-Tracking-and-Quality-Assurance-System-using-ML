const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const Shipment = require('../models/Shipment');
const Reading = require('../models/Reading');
const { protect, allowRoles } = require('../middleware/authMiddleware');
const { reassess } = require('../utils/riskEngine');
const core = require('../shared/cryosyncCore');

const MAX_BATCH = 2000;

const deviceKeyOk = (req) => {
  const expected = process.env.DEVICE_KEY;
  const given = req.headers['x-device-key'];
  if (!expected || !given) return false;
  const a = Buffer.from(String(given));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// Sensor devices authenticate with X-Device-Key; people use a normal bearer token.
const deviceOrManager = (req, res, next) => {
  if (deviceKeyOk(req)) {
    req.user = { role: 'device', name: 'device' };
    return next();
  }
  return protect(req, res, () => allowRoles('manager', 'senior_manager', 'mediator')(req, res, next));
};

const parseTs = (value) => {
  if (typeof value === 'number') return new Date(value < 1e11 ? value * 1000 : value);
  return new Date(value);
};

const normalise = (shipmentId, r, source) => {
  const ts = parseTs(r.ts);
  const temperature = Number(r.temperature);
  const humidity = r.humidity == null ? 85 : Number(r.humidity);
  if (Number.isNaN(ts.getTime())) throw new Error('reading has an invalid ts');
  if (!Number.isFinite(temperature) || temperature < -60 || temperature > 80) throw new Error('temperature must be between -60 and 80 C');
  if (!Number.isFinite(humidity) || humidity < 0 || humidity > 100) throw new Error('humidity must be between 0 and 100 %');
  return {
    shipmentId, ts, temperature, humidity, source,
    lat: r.lat == null ? null : Number(r.lat),
    lng: r.lng == null ? null : Number(r.lng),
  };
};

// POST /api/sensor/:shipmentId/readings — ingest a batch of readings and re-assess the shipment
router.post('/:shipmentId/readings', deviceOrManager, async (req, res) => {
  try {
    const shipment = await Shipment.findOne({ shipmentId: req.params.shipmentId });
    if (!shipment) return res.status(404).json({ message: 'Shipment not found' });
    const batch = req.body && req.body.readings;
    if (!Array.isArray(batch) || !batch.length) return res.status(400).json({ message: 'readings must be a non-empty array' });
    if (batch.length > MAX_BATCH) return res.status(400).json({ message: `at most ${MAX_BATCH} readings per request` });
    let docs;
    try {
      docs = batch.map((r) => normalise(shipment.shipmentId, r, 'sensor'));
    } catch (err) {
      return res.status(422).json({ message: err.message });
    }
    await Reading.insertMany(docs);
    const last = docs.reduce((a, b) => (a.ts > b.ts ? a : b));
    if (last.lat != null && last.lng != null) {
      await Shipment.findByIdAndUpdate(shipment._id, { currentLocation: { lat: last.lat, lng: last.lng } });
    }
    const result = await reassess(await Shipment.findById(shipment._id));
    res.status(201).json({ ingested: docs.length, ...result });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/sensor/:shipmentId/readings — recent readings for charts
router.get('/:shipmentId/readings', protect, async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 1000, 5000);
    const rows = await Reading.find({ shipmentId: req.params.shipmentId }).sort({ ts: 1 }).limit(limit).lean();
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/sensor/:shipmentId/simulate — demo: add a simulated stream (optionally with a refrigeration fault)
router.post('/:shipmentId/simulate', protect, allowRoles('manager', 'senior_manager'), async (req, res) => {
  try {
    const shipment = await Shipment.findOne({ shipmentId: req.params.shipmentId });
    if (!shipment) return res.status(404).json({ message: 'Shipment not found' });
    const hours = Math.min(Math.max(Number(req.body.hours) || 36, 3), 96);
    const stream = core.simulateReadings({
      seed: Number.isInteger(req.body.seed) ? req.body.seed : Date.now() % 100000,
      hours,
      fault: Boolean(req.body.fault),
      lat0: shipment.currentLocation && shipment.currentLocation.lat ? shipment.currentLocation.lat : undefined,
      lng0: shipment.currentLocation && shipment.currentLocation.lng ? shipment.currentLocation.lng : undefined,
    });
    await Reading.insertMany(stream.map((r) => normalise(shipment.shipmentId, r, 'simulated')));
    const result = await reassess(await Shipment.findById(shipment._id));
    res.status(201).json({ simulated: stream.length, fault: Boolean(req.body.fault), ...result });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/sensor/enose-scan — evaluate electronic nose (MQ gas sensors) for freshness
router.post('/enose-scan', async (req, res) => {
  try {
    const { predictEnose } = require('../utils/enosePredictor');
    const custody = require('../utils/custodyService');
    const gasData = req.body || {};
    const result = await predictEnose(gasData);

    // If linked to a specific shipment, anchor this scan into the custody chain & update shipment
    if (gasData.shipmentId) {
      try {
        const shipment = await Shipment.findOne({ shipmentId: gasData.shipmentId });
        if (shipment) {
          await Shipment.findByIdAndUpdate(shipment._id, {
            enoseFreshness: result.freshness,
            enoseConfidence: result.confidence_pct,
            enoseDecayScore: result.decay_score,
            enoseScannedAt: new Date(),
          });
          // Commit to SHA-256 custody chain
          await custody.record(shipment.shipmentId, 'enose_inspection', {
            freshness: result.freshness,
            confidence: result.confidence_pct,
            decayDay: result.decay_day_estimate,
            mq3_ethanol: result.gas_analysis.mq3_ethanol,
            mq135_voc: result.gas_analysis.mq135_air_quality,
            inspector: gasData.inspectorName || 'Arrival Quality Gate'
          });
        }
      } catch (dbErr) {
        // Continue even if DB write fails
      }
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
