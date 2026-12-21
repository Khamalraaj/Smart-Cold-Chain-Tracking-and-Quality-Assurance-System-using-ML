const Shipment = require('../models/Shipment');
const Reading = require('../models/Reading');
const Handoff = require('../models/Handoff');
const core = require('../shared/cryosyncCore');
const mlWorker = require('./mlWorker');
const { sendAlert } = require('./sendAlert');

const RISK_THRESHOLD = Number(process.env.CRYOSYNC_RISK_THRESHOLD || core.RISK_THRESHOLD);
const ESCALATION_MINUTES = Number(process.env.CRYOSYNC_ESCALATION_MINUTES || 15);

const lastReadingTemp = (readings) => {
  const sorted = [...readings].sort((a, b) => new Date(a.ts) - new Date(b.ts));
  return sorted.length ? sorted[sorted.length - 1].temperature : null;
};

/**
 * Pure-ish assessment of a shipment from its readings.
 * Uses the trained ensemble through the Python worker when available and falls back
 * to the kinetic estimate (same exposure model, no ML) when it is not.
 */
async function computeAssessment({ shipment, readings, nHandoffs = 0, predictor = mlWorker.predict }) {
  const summary = core.summarise(readings, shipment.goodsType, nHandoffs, shipment.productClass);
  const base = {
    shipmentId: shipment.shipmentId,
    status: summary.status,
    samples: summary.samples,
    productClass: summary.productClass,
    productAssumed: summary.productAssumed,
    threshold: RISK_THRESHOLD,
  };
  if (summary.status !== 'ok') return { ...base, method: 'rule', minSamples: summary.minSamples };

  let method = 'ensemble';
  let remainingFraction;
  let risk;
  try {
    const out = await predictor(summary.features);
    remainingFraction = out.remaining_fraction;
    risk = out.risk;
  } catch (err) {
    method = 'kinetic_fallback';
    remainingFraction = summary.kinetic.remainingFraction;
    risk = summary.kinetic.risk;
  }
  const days = remainingFraction * core.PRODUCTS[summary.productClass].slDays;
  return {
    ...base,
    method,
    remainingFraction: core.round(remainingFraction, 4),
    remainingDays: core.round(days, 1),
    riskScore: core.round(risk, 4),
    atRisk: risk >= RISK_THRESHOLD,
    degreeHours: summary.degreeHours,
    excursionHours: summary.excursionHours,
    nExcursions: summary.nExcursions,
    maxTemp: summary.maxTemp,
    lastTemp: summary.lastTemp,
    lastTs: summary.lastTs,
    kineticReference: { remainingDays: core.round(summary.kinetic.remainingDays, 1), risk: core.round(summary.kinetic.risk, 4) },
    model: method === 'ensemble' ? mlWorker.status().model : null,
  };
}

const messageFor = (a) => {
  if (a.status !== 'ok') return `Collecting sensor data (${a.samples}/${a.minSamples} readings). Status uses the fixed temperature rule.`;
  const how = a.method === 'ensemble' ? 'ensemble model' : 'kinetic estimate (ML worker unavailable)';
  return `Spoilage risk ${Math.round(a.riskScore * 100)}% (${how}). Estimated shelf life ${a.remainingDays} days. ${a.degreeHours} degree-hours above 6 C.`;
};

/**
 * Loads readings, assesses, stores the result on the shipment and drives the
 * three-level alert escalation. Returns { assessment, alertLevel, alert }.
 */
async function assessShipment(shipmentDoc) {
  const shipment = shipmentDoc.toObject ? shipmentDoc.toObject() : shipmentDoc;
  const readings = await Reading.find({ shipmentId: shipment.shipmentId }).sort({ ts: 1 }).lean();
  const nHandoffs = await Handoff.countDocuments({ shipmentId: shipment.shipmentId });
  const assessment = await computeAssessment({ shipment, readings, nHandoffs });
  const currentTemp = lastReadingTemp(readings) ?? shipment.currentTemperature;
  const ruleStatus = core.statusFromTemperature(currentTemp, shipment.temperatureThreshold);
  const status = assessment.status === 'ok' ? core.statusFromRisk(assessment.riskScore) : ruleStatus;
  return { shipment, assessment, currentTemp, ruleStatus, status };
}

async function reassess(shipmentDoc) {
  const { shipment, assessment, currentTemp, ruleStatus, status } = await assessShipment(shipmentDoc);

  let alertLevel = shipment.alertLevel || 0;
  let noActionSince = shipment.noActionSince || null;
  let sent = null;
  const context = { ...shipment, currentTemperature: currentTemp };

  if (status === 'amber' && alertLevel < 1) {
    alertLevel = 1;
    sent = await sendAlert(1, context, assessment);
  }
  if (status === 'red' && alertLevel < 2) {
    alertLevel = 2;
    noActionSince = new Date();
    sent = await sendAlert(2, context, assessment);
  } else if (status === 'red' && alertLevel === 2 && noActionSince) {
    const minutes = (Date.now() - new Date(noActionSince).getTime()) / 60000;
    if (minutes >= ESCALATION_MINUTES) {
      alertLevel = 3;
      sent = await sendAlert(3, context, assessment);
    }
  }
  if (status === 'green') {
    alertLevel = 0;
    noActionSince = null;
  }

  const update = {
    currentTemperature: currentTemp,
    status,
    ruleStatus,
    alertLevel,
    noActionSince,
    statusMessage: messageFor(assessment),
    assessmentMethod: assessment.method,
    assessedAt: new Date(),
    productClass: assessment.productClass,
    productClassAssumed: assessment.productAssumed,
    lastAlertSentAt: alertLevel > 0 ? new Date() : shipment.lastAlertSentAt,
  };
  if (assessment.status === 'ok') {
    Object.assign(update, {
      riskScore: assessment.riskScore,
      remainingFraction: assessment.remainingFraction,
      shelfLifeDays: assessment.remainingDays,
      spoilageConfidence: Math.round(assessment.riskScore * 100),
      degreeHours: assessment.degreeHours,
      excursionHours: assessment.excursionHours,
    });
  }
  await Shipment.findByIdAndUpdate(shipment._id, update);
  return { assessment, status, alertLevel, alert: sent };
}

module.exports = { computeAssessment, assessShipment, reassess, messageFor, RISK_THRESHOLD };
