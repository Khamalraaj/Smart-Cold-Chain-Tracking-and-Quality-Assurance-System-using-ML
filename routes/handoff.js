const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Handoff = require('../models/Handoff');
const Shipment = require('../models/Shipment');
const { protect, allowRoles } = require('../middleware/authMiddleware');
const { hashDocument } = require('../utils/hashDocument');
const Reading = require('../models/Reading');
const { reassess } = require('../utils/riskEngine');
const custody = require('../utils/custodyService');
const { sha256 } = require('../utils/custodyChain');

// Multer config — save uploaded documents to /uploads folder
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage });

// POST /api/handoff/log — mediator logs a handoff
router.post('/log', protect, allowRoles('mediator', 'manager'), upload.single('document'), async (req, res) => {
  try {
    const { shipmentId, temperature, locationName, locationLat, locationLng, mediatorSignature, notes } = req.body;

    const shipment = await Shipment.findOne({ shipmentId });
    if (!shipment) return res.status(404).json({ message: 'Shipment not found' });
    const reading = parseFloat(temperature);
    if (!Number.isFinite(reading) || reading < -60 || reading > 80) {
      return res.status(422).json({ message: 'temperature must be a number between -60 and 80' });
    }

    let documentHash = null;
    let documentUrl = null;
    let documentName = null;

    // Hash the document if uploaded
    if (req.file) {
      const fileBuffer = fs.readFileSync(req.file.path);
      documentHash = hashDocument(fileBuffer);
      documentUrl = req.file.path;
      documentName = req.file.originalname;
    }

    const handoff = await Handoff.create({
      shipmentId,
      handledBy: req.user._id,
      handlerName: req.user.name,
      role: req.user.role,
      location: {
        name: locationName || '',
        lat: parseFloat(locationLat) || 0,
        lng: parseFloat(locationLng) || 0
      },
      temperature: parseFloat(temperature),
      documentUrl,
      documentHash,
      documentName,
      mediatorSignature: mediatorSignature || null,
      notes: notes || ''
    });

    const lat = parseFloat(locationLat);
    const lng = parseFloat(locationLng);
    const temp = parseFloat(temperature);

    // The handoff temperature is a sensor reading like any other
    await Reading.create({
      shipmentId, ts: new Date(), temperature: temp, source: 'handoff',
      lat: Number.isFinite(lat) ? lat : null, lng: Number.isFinite(lng) ? lng : null
    });
    await Shipment.findByIdAndUpdate(shipment._id, {
      currentLocation: {
        lat: lat || shipment.currentLocation.lat,
        lng: lng || shipment.currentLocation.lng
      }
    });

    // Seal the handoff into the hash-chained custody record
    const sealed = await custody.record(shipmentId, 'handoff', {
      handoffId: String(handoff._id),
      handlerRef: custody.pseudonym(req.user._id),
      role: req.user.role,
      location: { name: locationName || '', lat: lat || null, lng: lng || null },
      temperature: temp,
      documentHash,
      signatureHash: mediatorSignature ? sha256(mediatorSignature) : null,
      notes: notes || ''
    });

    const { assessment, status: newStatus } = await reassess(await Shipment.findById(shipment._id));

    res.status(201).json({
      message: 'Handoff logged successfully',
      handoff,
      documentHash,
      shipmentStatus: newStatus,
      assessment,
      custodyEvent: { eventNo: sealed.eventNo, hash: sealed.hash }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PATCH /api/handoff/sign/:handoffId — manager signs off on a handoff
router.patch('/sign/:handoffId', protect, allowRoles('manager', 'senior_manager'), async (req, res) => {
  try {
    const { managerSignature, approved, notes } = req.body;

    const handoff = await Handoff.findById(req.params.handoffId);
    if (!handoff) return res.status(404).json({ message: 'Handoff not found' });

    if (handoff.managerApproved) {
      return res.status(400).json({ message: 'Handoff already signed' });
    }

    await Handoff.findByIdAndUpdate(req.params.handoffId, {
      managerSignature: managerSignature || null,
      managerApproved: approved !== false,
      managerId: req.user._id,
      managerApprovedAt: new Date(),
      notes: notes || handoff.notes
    });

    const sealed = await custody.record(handoff.shipmentId, 'signoff', {
      handoffId: String(handoff._id),
      approved: approved !== false,
      managerRef: custody.pseudonym(req.user._id),
      signatureHash: managerSignature ? sha256(managerSignature) : null
    });

    res.json({
      message: approved !== false ? 'Handoff approved and signed' : 'Handoff rejected',
      custodyEvent: { eventNo: sealed.eventNo, hash: sealed.hash }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/handoff/verify-document — check an uploaded document against the hash sealed in the custody chain
router.post('/verify-document', upload.single('document'), async (req, res) => {
  try {
    const { savedHash } = req.body;

    if (!req.file) return res.status(400).json({ message: 'No document uploaded' });
    if (!savedHash) return res.status(400).json({ message: 'Saved hash is required' });

    const fileBuffer = fs.readFileSync(req.file.path);
    const newHash = hashDocument(fileBuffer);
    
    // Look the hash up in the handoff records and in the hash-chained custody trail
    const handoff = await Handoff.findOne({ documentHash: savedHash });
    let recorded = null;
    if (handoff) {
      const trail = await custody.trail(handoff.shipmentId);
      const event = trail.events.find((e) => e.type === 'handoff' && e.documentHash === savedHash);
      recorded = event
        ? { shipmentId: handoff.shipmentId, eventNo: event.eventNo, chainValid: trail.verification.valid }
        : null;
    }

    // Clean up temp file
    fs.unlinkSync(req.file.path);

    const isGenuine = newHash === savedHash && !!recorded && recorded.chainValid;
    let message = 'Document is authentic. Its hash matches a handoff sealed in a valid custody chain.';
    if (newHash !== savedHash) message = 'Document has been tampered. Its hash does not match the saved hash.';
    else if (!recorded) message = 'No handoff with this document hash was found in the custody chain.';
    else if (!recorded.chainValid) message = 'The custody chain for this shipment failed verification, so the record cannot be trusted.';

    res.json({
      isGenuine,
      status: isGenuine ? 'GENUINE' : 'TAMPERED',
      message,
      newHash,
      savedHash,
      custodyRecord: recorded
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/handoff/pending — get all handoffs waiting for manager sign-off
router.get('/pending', protect, allowRoles('manager', 'senior_manager'), async (req, res) => {
  try {
    const pending = await Handoff.find({ managerApproved: false }).sort({ createdAt: -1 });
    res.json(pending);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/handoff/:shipmentId — get all handoffs for a shipment
router.get('/:shipmentId', async (req, res) => {
  try {
    const handoffs = await Handoff.find({ shipmentId: req.params.shipmentId }).sort({ createdAt: 1 });
    res.json(handoffs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
