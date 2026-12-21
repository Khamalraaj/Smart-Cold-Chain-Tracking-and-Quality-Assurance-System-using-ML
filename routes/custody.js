const express = require('express');
const router = express.Router();
const QRCode = require('qrcode');
const Shipment = require('../models/Shipment');
const custody = require('../utils/custodyService');
const { protect } = require('../middleware/authMiddleware');

const publicUrl = () => process.env.PUBLIC_URL || 'http://localhost:5173';

const exists = async (shipmentId) => Shipment.findOne({ shipmentId });

// GET /api/custody/:shipmentId — consumer truth trail (public, no identities)
router.get('/:shipmentId', async (req, res) => {
  try {
    const shipment = await exists(req.params.shipmentId);
    if (!shipment) return res.status(404).json({ message: 'Shipment not found' });
    const trail = await custody.publicTrail(req.params.shipmentId, req.query.head || null);
    res.json({
      ...trail,
      product: shipment.goodsType,
      origin: shipment.origin,
      destination: shipment.destination,
      isDelivered: shipment.isDelivered,
      thermal: {
        riskScore: shipment.riskScore,
        remainingDays: shipment.assessmentMethod === 'none' || shipment.riskScore == null ? null : shipment.shelfLifeDays,
        degreeHours: shipment.degreeHours,
        excursionHours: shipment.excursionHours,
        method: shipment.assessmentMethod,
      },
      note: 'Thermal estimates come from a model trained on simulated data unless stated otherwise.',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/custody/:shipmentId/verify — full chain with internal fields (signed-in users)
router.get('/:shipmentId/verify', protect, async (req, res) => {
  try {
    if (!(await exists(req.params.shipmentId))) return res.status(404).json({ message: 'Shipment not found' });
    const trail = await custody.trail(req.params.shipmentId, req.query.anchor || null);
    res.json(trail);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/custody/:shipmentId/anchor — head prefix and consumer URL for the QR code
router.get('/:shipmentId/anchor', async (req, res) => {
  try {
    if (!(await exists(req.params.shipmentId))) return res.status(404).json({ message: 'Shipment not found' });
    res.json(await custody.anchorInfo(req.params.shipmentId, publicUrl()));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/custody/:shipmentId/qr — PNG QR code for the consumer truth trail
router.get('/:shipmentId/qr', async (req, res) => {
  try {
    if (!(await exists(req.params.shipmentId))) return res.status(404).json({ message: 'Shipment not found' });
    const info = await custody.anchorInfo(req.params.shipmentId, publicUrl());
    const png = await QRCode.toBuffer(info.url, { margin: 2, width: 320 });
    res.type('png').send(png);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
