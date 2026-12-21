const express = require('express');
const router = express.Router();
const QRCode = require('qrcode');
const Shipment = require('../models/Shipment');
const Handoff = require('../models/Handoff');
const Reading = require('../models/Reading');
const { protect, allowRoles } = require('../middleware/authMiddleware');
const { getRandomDepot } = require('../utils/sendAlert');
const { reassess, assessShipment } = require('../utils/riskEngine');
const custody = require('../utils/custodyService');
const core = require('../shared/cryosyncCore');
const { sensorMode } = require('../utils/temperatureMonitor');

// Generate unique shipment ID
const generateShipmentId = () => {
  return 'SHP-' + Date.now().toString(36).toUpperCase();
};

// POST /api/shipment/create — manager or mediator creates shipment
router.post('/create', protect, allowRoles('manager', 'senior_manager', 'mediator'), async (req, res) => {
  try {
    const { producerName, goodsType, origin, destination, temperatureThreshold, initialTemperature } = req.body;

    const shipmentId = generateShipmentId();
    const { productClass, assumed } = core.productClassFor(goodsType);
    const threshold = parseFloat(temperatureThreshold);
    const startTemp = parseFloat(initialTemperature) || threshold - 4;

    // Generate QR code as base64
    const qrCode = await QRCode.toDataURL(shipmentId);

    const shipment = await Shipment.create({
      shipmentId,
      qrCode,
      producerName,
      goodsType,
      origin,
      destination,
      temperatureThreshold: threshold,
      currentTemperature: startTemp,
      productClass,
      productClassAssumed: assumed,
      assessmentMethod: 'rule',
      createdBy: req.user._id
    });

    await Reading.create({ shipmentId, ts: new Date(), temperature: startTemp, source: 'creation' });
    await custody.record(shipmentId, 'created', {
      producerName, goodsType, origin, destination, temperatureThreshold: threshold, productClass,
      createdBy: custody.pseudonym(req.user._id)
    });

    // Demo mode: seed a short sensor history so the stream-based assessment is available straight away.
    if (sensorMode() === 'simulate') {
      const history = core.simulateReadings({ seed: Date.now() % 100000, hours: 3, endTime: Date.now() - 60000 });
      await Reading.insertMany(history.map((r) => ({
        shipmentId, ts: new Date(r.ts), temperature: r.temperature, humidity: r.humidity, source: 'simulated'
      })));
      await reassess(await Shipment.findById(shipment._id));
    }

    res.status(201).json({
      message: 'Shipment created successfully',
      shipment: await Shipment.findById(shipment._id)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/shipment/all — get all shipments for manager dashboard
router.get('/all', protect, async (req, res) => {
  try {
    const shipments = await Shipment.find({ isDelivered: false }).sort({ createdAt: -1 });
    res.json(shipments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/shipment/:id/assessment — CryoSync risk, remaining shelf life and exposure (read-only, signed-in users)
router.get('/:id/assessment', protect, async (req, res) => {
  try {
    const shipment = await Shipment.findOne({ shipmentId: req.params.id });
    if (!shipment) return res.status(404).json({ message: 'Shipment not found' });
    const { assessment, status, ruleStatus } = await assessShipment(shipment);
    res.json({ assessment, status, ruleStatus });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/shipment/:id — get single shipment with full handoff trail
router.get('/:id', async (req, res) => {
  try {
    const shipment = await Shipment.findOne({ shipmentId: req.params.id });
    if (!shipment) {
      return res.status(404).json({ message: 'Shipment not found' });
    }

    const handoffs = await Handoff.find({ shipmentId: req.params.id }).sort({ createdAt: 1 });
    const verification = await custody.verify(req.params.id);

    res.json({ shipment, handoffs, custody: verification });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PATCH /api/shipment/reroute/:id — approve rerouting
router.patch('/reroute/:id', protect, allowRoles('manager', 'senior_manager'), async (req, res) => {
  try {
    const shipment = await Shipment.findOne({ shipmentId: req.params.id });
    if (!shipment) {
      return res.status(404).json({ message: 'Shipment not found' });
    }

    const depot = getRandomDepot();

    await Shipment.findByIdAndUpdate(shipment._id, {
      isRerouted: true,
      rerouteDestination: depot.name,
      rerouteApprovedAt: new Date(),
      alertLevel: 0, // reset after action taken
      noActionSince: null
    });
    await custody.record(req.params.id, 'reroute', {
      destination: depot.name, approvedBy: custody.pseudonym(req.user._id)
    });

    res.json({
      message: 'Reroute approved successfully',
      rerouteDestination: depot.name,
      address: depot.address
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PATCH /api/shipment/override-temperature/:id — for demo only
router.patch('/override-temperature/:id', protect, allowRoles('manager', 'senior_manager'), async (req, res) => {
  try {
    const { temperature } = req.body;
    const value = parseFloat(temperature);
    if (!Number.isFinite(value) || value < -60 || value > 80) {
      return res.status(422).json({ message: 'temperature must be a number between -60 and 80' });
    }
    const shipment = await Shipment.findOne({ shipmentId: req.params.id });
    if (!shipment) return res.status(404).json({ message: 'Shipment not found' });

    await Reading.create({ shipmentId: shipment.shipmentId, ts: new Date(), temperature: value, source: 'manual' });
    const result = await reassess(shipment);

    res.json({ message: 'Temperature overridden', temperature: value, status: result.status, assessment: result.assessment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PATCH /api/shipment/deliver/:id — mark shipment as delivered and seal the custody chain
router.patch('/deliver/:id', protect, allowRoles('manager', 'senior_manager'), async (req, res) => {
  try {
    const shipment = await Shipment.findOne({ shipmentId: req.params.id });
    if (!shipment) return res.status(404).json({ message: 'Shipment not found' });
    const sealed = await custody.record(req.params.id, 'delivered', { confirmedBy: custody.pseudonym(req.user._id) });
    await Shipment.findOneAndUpdate({ shipmentId: req.params.id }, { isDelivered: true, custodyHeadAtDelivery: sealed.hash });
    res.json({ message: 'Shipment marked as delivered', custodyHead: sealed.hash, headPrefix: sealed.hash.slice(0, 16) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
