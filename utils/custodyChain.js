const crypto = require('crypto');
const { canonicalJson } = require('../shared/cryosyncCore');

const GENESIS = '0'.repeat(64);
const EVENT_TYPES = ['created', 'creation_approved', 'handoff', 'signoff', 'reroute', 'delivered'];

const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
const seal = (prevHash, body) => sha256(prevHash + body);

// store adapter: { last(shipmentId), insert(doc), list(shipmentId) }
// Production uses the Mongo adapter below, tests use an in-memory one.
function mongoStore(CustodyEvent) {
  return {
    last: (shipmentId) => CustodyEvent.findOne({ shipmentId }).sort({ eventNo: -1 }).lean(),
    insert: (doc) => CustodyEvent.create(doc),
    list: (shipmentId) => CustodyEvent.find({ shipmentId }).sort({ eventNo: 1 }).lean(),
  };
}

function memoryStore() {
  const rows = [];
  return {
    rows,
    last: async (shipmentId) => rows.filter((r) => r.shipmentId === shipmentId).sort((a, b) => b.eventNo - a.eventNo)[0] || null,
    insert: async (doc) => {
      if (rows.some((r) => r.shipmentId === doc.shipmentId && r.eventNo === doc.eventNo)) {
        const err = new Error('duplicate key');
        err.code = 11000;
        throw err;
      }
      rows.push({ ...doc });
      return doc;
    },
    list: async (shipmentId) => rows.filter((r) => r.shipmentId === shipmentId).sort((a, b) => a.eventNo - b.eventNo).map((r) => ({ ...r })),
  };
}

async function appendEvent(store, shipmentId, type, payload = {}, now = new Date()) {
  if (!EVENT_TYPES.includes(type)) throw new Error(`unknown custody event type: ${type}`);
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const last = await store.last(shipmentId);
    const eventNo = last ? last.eventNo + 1 : 1;
    const prevHash = last ? last.hash : GENESIS;
    const body = canonicalJson({ shipmentId, eventNo, type, timestamp: now.toISOString(), ...payload });
    const hash = seal(prevHash, body);
    try {
      await store.insert({ shipmentId, eventNo, body, prevHash, hash });
      return { eventNo, hash, prevHash };
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  throw new Error('could not append custody event after repeated conflicts');
}

async function verifyChain(store, shipmentId, anchor = null) {
  const rows = await store.list(shipmentId);
  let prev = GENESIS;
  let brokenAt = null;
  for (const row of rows) {
    let parsed = null;
    try { parsed = JSON.parse(row.body); } catch (e) { parsed = null; }
    const linked = row.prevHash === prev && seal(prev, row.body) === row.hash && parsed && parsed.eventNo === row.eventNo;
    if (!linked) { brokenAt = row.eventNo; break; }
    prev = row.hash;
  }
  const head = rows.length ? rows[rows.length - 1].hash : GENESIS;
  const anchorMatch = anchor ? head.startsWith(String(anchor).toLowerCase()) : null;
  return {
    valid: brokenAt === null && anchorMatch !== false,
    events: rows.length,
    brokenAt,
    head,
    anchorMatch,
  };
}

async function trail(store, shipmentId, anchor = null) {
  const rows = await store.list(shipmentId);
  const events = rows.map((r) => ({ eventNo: r.eventNo, hash: r.hash, prevHash: r.prevHash, ...JSON.parse(r.body) }));
  return { shipmentId, verification: await verifyChain(store, shipmentId, anchor), events };
}

module.exports = { GENESIS, EVENT_TYPES, sha256, seal, mongoStore, memoryStore, appendEvent, verifyChain, trail };
