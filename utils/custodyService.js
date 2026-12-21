const crypto = require('crypto');
const Shipment = require('../models/Shipment');
const CustodyEvent = require('../models/CustodyEvent');
const chain = require('./custodyChain');

const store = chain.mongoStore(CustodyEvent);

const pseudonym = (id) => crypto.createHash('sha256').update(String(id)).digest('hex').slice(0, 12);

async function record(shipmentId, type, payload = {}) {
  const result = await chain.appendEvent(store, shipmentId, type, payload);
  await Shipment.findOneAndUpdate({ shipmentId }, { custodyHead: result.hash });
  return result;
}

const trail = (shipmentId, anchor) => chain.trail(store, shipmentId, anchor);
const verify = (shipmentId, anchor) => chain.verifyChain(store, shipmentId, anchor);

async function publicTrail(shipmentId, anchor) {
  const full = await trail(shipmentId, anchor);
  return {
    shipmentId,
    verification: full.verification,
    events: full.events.map((e) => ({
      eventNo: e.eventNo,
      type: e.type,
      timestamp: e.timestamp,
      role: e.role || null,
      location: e.location ? e.location.name || null : null,
      temperature: e.temperature ?? null,
      documentHash: e.documentHash || null,
      hashPrefix: e.hash.slice(0, 12),
    })),
  };
}

async function anchorInfo(shipmentId, baseUrl) {
  const v = await verify(shipmentId);
  const headPrefix = v.head.slice(0, 16);
  const url = `${String(baseUrl).replace(/\/$/, '')}/trail/${encodeURIComponent(shipmentId)}?head=${headPrefix}`;
  return { headPrefix, url, events: v.events };
}

module.exports = { record, trail, verify, publicTrail, anchorInfo, pseudonym };
