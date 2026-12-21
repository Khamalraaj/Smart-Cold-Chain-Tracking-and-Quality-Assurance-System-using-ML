import * as core from './core.js';

const READINGS_KEY = 'cp_readings';
const CHAIN_KEY = 'cp_chain';
const BACKUP_KEY = 'cp_chain_backup';
export const GENESIS = '0'.repeat(64);

const load = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
};
const save = (key, rows) => localStorage.setItem(key, JSON.stringify(rows));

// Pure-JS SHA-256, used when crypto.subtle is unavailable (it is missing on plain-http pages other than localhost).
function sha256Fallback(text) {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const data = new TextEncoder().encode(text);
  const total = Math.ceil((data.length + 9) / 64) * 64;
  const buf = new Uint8Array(total);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(total - 8, Math.floor((data.length * 8) / 0x100000000));
  view.setUint32(total - 4, (data.length * 8) >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return Array.from(H).map((x) => x.toString(16).padStart(8, '0')).join('');
}

export const sha256Sync = sha256Fallback;

export async function sha256Hex(text) {
  const subtle = typeof crypto !== 'undefined' && crypto.subtle;
  if (!subtle) return sha256Fallback(text);
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const getReadings = (shipmentId) => load(READINGS_KEY).filter((r) => r.shipmentId === shipmentId);

export function addReadings(shipmentId, rows, source = 'sensor') {
  const all = load(READINGS_KEY);
  rows.forEach((r) => all.push({
    shipmentId,
    ts: new Date(r.ts ?? Date.now()).toISOString(),
    temperature: Number(r.temperature),
    humidity: r.humidity == null ? 85 : Number(r.humidity),
    lat: r.lat ?? null,
    lng: r.lng ?? null,
    source,
  }));
  save(READINGS_KEY, all);
}

export const getChain = (shipmentId) => load(CHAIN_KEY).filter((e) => e.shipmentId === shipmentId).sort((a, b) => a.eventNo - b.eventNo);

export async function appendCustody(shipmentId, type, payload = {}) {
  const all = load(CHAIN_KEY);
  const mine = all.filter((e) => e.shipmentId === shipmentId);
  const last = mine.sort((a, b) => a.eventNo - b.eventNo)[mine.length - 1];
  const eventNo = last ? last.eventNo + 1 : 1;
  const prevHash = last ? last.hash : GENESIS;
  const body = core.canonicalJson({ shipmentId, eventNo, type, timestamp: new Date().toISOString(), ...payload });
  const hash = await sha256Hex(prevHash + body);
  all.push({ shipmentId, eventNo, body, prevHash, hash });
  save(CHAIN_KEY, all);
  return { eventNo, hash };
}

export async function verifyCustody(shipmentId, anchor = null) {
  const events = getChain(shipmentId);
  let prev = GENESIS;
  let brokenAt = null;
  for (const e of events) {
    const parsed = safeParse(e.body);
    const linked = e.prevHash === prev && (await sha256Hex(prev + e.body)) === e.hash && parsed.eventNo === e.eventNo;
    if (!linked) { brokenAt = e.eventNo; break; }
    prev = e.hash;
  }
  const head = events.length ? events[events.length - 1].hash : GENESIS;
  const anchorMatch = anchor ? head.startsWith(String(anchor).toLowerCase()) : null;
  return { valid: brokenAt === null && anchorMatch !== false, events: events.length, brokenAt, head, anchorMatch };
}

export async function custodyTrail(shipmentId, anchor = null) {
  const events = getChain(shipmentId).map((e) => ({ eventNo: e.eventNo, hash: e.hash, ...safeParse(e.body) }));
  return { shipmentId, verification: await verifyCustody(shipmentId, anchor), events };
}

function safeParse(text) {
  try { return JSON.parse(text); } catch { return {}; }
}

// Demo only: edits a stored record the way a database administrator could, so the chain check can be shown failing.
export function demoTamper(shipmentId) {
  const all = load(CHAIN_KEY);
  const target = all.find((e) => e.shipmentId === shipmentId && e.eventNo === 2) || all.find((e) => e.shipmentId === shipmentId);
  if (!target) return false;
  const backup = load(BACKUP_KEY).filter((b) => !(b.shipmentId === shipmentId));
  backup.push({ shipmentId, eventNo: target.eventNo, body: target.body });
  save(BACKUP_KEY, backup);
  target.body = target.body.replace(/"temperature":[-\d.]+/, '"temperature":3').replace(/"type":"(\w+)"/, '"type":"$1","edited":true');
  save(CHAIN_KEY, all);
  return true;
}

export function demoRestore(shipmentId) {
  const backups = load(BACKUP_KEY);
  const b = backups.find((x) => x.shipmentId === shipmentId);
  if (!b) return false;
  const all = load(CHAIN_KEY);
  const target = all.find((e) => e.shipmentId === shipmentId && e.eventNo === b.eventNo);
  if (target) target.body = b.body;
  save(CHAIN_KEY, all);
  save(BACKUP_KEY, backups.filter((x) => x.shipmentId !== shipmentId));
  return true;
}

export const hasTamperBackup = (shipmentId) => load(BACKUP_KEY).some((b) => b.shipmentId === shipmentId);

export function pruneShipmentData(shipmentIds) {
  const drop = new Set(shipmentIds);
  if (!drop.size) return;
  [READINGS_KEY, CHAIN_KEY, BACKUP_KEY].forEach((key) => save(key, load(key).filter((r) => !drop.has(r.shipmentId))));
}

/** Browser-side estimate. The trained ensemble runs on the backend; here the kinetic exposure model is used. */
export function assessLocal(shipment, nHandoffs) {
  const readings = getReadings(shipment.shipmentId);
  const summary = core.summarise(readings, shipment.goodsType, nHandoffs);
  if (summary.status !== 'ok') {
    return { status: 'insufficient_data', samples: summary.samples, minSamples: summary.minSamples, productClass: summary.productClass, method: 'snapshot' };
  }
  const k = summary.kinetic;
  const cls = core.PRODUCTS[summary.productClass];
  return {
    status: 'ok',
    method: 'kinetic_browser',
    samples: summary.samples,
    productClass: summary.productClass,
    productAssumed: summary.productAssumed,
    riskScore: core.round(k.risk, 4),
    remainingFraction: core.round(k.remainingFraction, 4),
    remainingDays: core.round(k.remainingFraction * cls.slDays, 1),
    degreeHours: summary.degreeHours,
    excursionHours: summary.excursionHours,
    nExcursions: summary.nExcursions,
    maxTemp: summary.maxTemp,
    threshold: core.RISK_THRESHOLD,
  };
}

export function simulateStream({ fault = false, hours = 36 } = {}) {
  return core.simulateReadings({ seed: Date.now() % 100000, hours, fault });
}

export { core };
