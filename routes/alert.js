const express = require('express');
const router = express.Router();
const Shipment = require('../models/Shipment');
const Alert = require('../models/Alert');
const { protect, allowRoles } = require('../middleware/authMiddleware');
const { 
  dispatchEmail, 
  generateManagerAlertEmail, 
  generateConsumerNoticeEmail, 
  emailOutbox,
  getTransporter 
} = require('../utils/sendAlert');

// GET /api/alert/smtp-status — checks if live SMTP is configured
router.get('/smtp-status', (req, res) => {
  const isConfigured = Boolean(
    (process.env.SMTP_HOST && process.env.SMTP_USER) || 
    (process.env.GMAIL_USER && process.env.GMAIL_APP_PASS)
  );
  res.json({
    configured: isConfigured,
    service: process.env.GMAIL_USER ? 'Gmail SMTP' : (process.env.SMTP_HOST || 'Local Mock/Outbox Relay'),
    user: process.env.GMAIL_USER || process.env.SMTP_USER || 'alerts@cryosync.local'
  });
});

// GET /api/alert/outbox — get all emails in outbox
router.get('/outbox', (req, res) => {
  res.json(emailOutbox);
});

// POST /api/alert/send-email — dispatch email (Manager or Consumer)
router.post('/send-email', async (req, res) => {
  try {
    const { type, shipment, recipientEmail, details = {} } = req.body;
    let emailData;
    const targetEmail = recipientEmail || (type === 'consumer' ? (shipment.consumerEmail || 'consumer@retail-hub.com') : (shipment.alertRecipientEmail || 'alerts@cryosync.local'));

    if (type === 'consumer') {
      emailData = generateConsumerNoticeEmail(shipment, details.replacementShipmentId);
    } else {
      emailData = generateManagerAlertEmail(shipment, details);
    }

    const record = await dispatchEmail({
      to: targetEmail,
      subject: emailData.subject,
      html: emailData.html,
      text: emailData.text,
      type: type || 'manager_alert',
      metadata: { shipmentId: shipment.shipmentId, ...details }
    });

    res.json({ success: true, record });
  } catch (error) {
    console.error('[Alert Router] Error dispatching email:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/alert/anomalies — get all red and amber shipments
router.get('/anomalies', async (req, res) => {
  try {
    const anomalies = await Shipment.find({
      status: { $in: ['red', 'amber'] },
      isDelivered: false
    }).sort({ alertLevel: -1, updatedAt: -1 });

    res.json(anomalies);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/alert — stored alerts (newest first)
router.get('/', async (req, res) => {
  try {
    const query = req.query.open === '1' ? { acknowledged: false } : {};
    const alerts = await Alert.find(query).sort({ createdAt: -1 }).limit(200).lean();
    res.json(alerts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
