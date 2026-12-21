// Pure functions shared by the Node backend and the React frontend.
// The frontend copy (frontend/src/cryosync/core.js) is generated from this file by scripts/sync-core.js.

const PRODUCTS = {
  leafy_greens: { slDays: 7, q10: 3.0 },
  dairy: { slDays: 12, q10: 2.5 },
  soft_fruit: { slDays: 8, q10: 2.2 },
};
const T_REF = 4.0;
const T_THRESH = 6.0;
const MIN_SAMPLES = 12;
const MAX_GAP_HOURS = 2.0;
const RISK_THRESHOLD = 0.7;
const WARN_THRESHOLD = 0.3;
const EXCESS_LOSS_LIMIT = 0.03;
const FEATURE_NAMES = [
  'mean_temp', 'max_temp', 'std_temp', 'degree_hours', 'excursion_hours', 'n_excursions', 'longest_excursion_h',
  'mean_rh', 'max_rh', 'elapsed_h', 'n_handoffs', 'prod_leafy_greens', 'prod_dairy', 'prod_soft_fruit',
];

const KEYWORDS = [
  ['dairy', ['dairy', 'milk', 'curd', 'yogurt', 'yoghurt', 'paneer', 'cheese', 'butter', 'ghee', 'cream']],
  ['leafy_greens', ['spinach', 'lettuce', 'leaf', 'leafy', 'cabbage', 'coriander', 'mint', 'kale', 'greens', 'vegetable']],
  ['soft_fruit', ['tomato', 'fruit', 'berry', 'berries', 'mango', 'grape', 'banana', 'papaya', 'strawberry', 'plum', 'litchi']],
];

function productClassFor(goodsType) {
  const text = String(goodsType || '').toLowerCase();
  for (const [cls, words] of KEYWORDS) {
    if (words.some((w) => text.includes(w))) return { productClass: cls, assumed: false };
  }
  return { productClass: 'leafy_greens', assumed: true };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function toSamples(readings) {
  const rows = readings
    .map((r) => ({ ts: new Date(r.ts).getTime() / 1000, temp: Number(r.temperature ?? r.temp), rh: Number(r.humidity ?? r.rh ?? 85) }))
    .filter((r) => Number.isFinite(r.ts) && Number.isFinite(r.temp))
    .sort((a, b) => a.ts - b.ts);
  const gaps = rows.slice(1).map((r, i) => r.ts - rows[i].ts).filter((g) => g > 0);
  const step = gaps.length ? median(gaps) : 600;
  const dt = rows.map((r, i) => {
    const next = i + 1 < rows.length ? rows[i + 1].ts - r.ts : step;
    return Math.min(Math.max(next, 0) / 3600, MAX_GAP_HOURS);
  });
  return { ts: rows.map((r) => r.ts), temp: rows.map((r) => r.temp), rh: rows.map((r) => (Number.isFinite(r.rh) ? r.rh : 85)), dt };
}

function extractFeatures(temp, rh, dt) {
  if (!temp.length) throw new Error('empty sensor stream');
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const mean = sum(temp) / temp.length;
  const runs = [];
  let run = 0;
  let degreeHours = 0;
  let excursionHours = 0;
  temp.forEach((t, i) => {
    if (t > T_THRESH) {
      run += dt[i];
      degreeHours += (t - T_THRESH) * dt[i];
      excursionHours += dt[i];
    } else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  });
  if (run > 0) runs.push(run);
  return {
    mean_temp: mean,
    max_temp: Math.max(...temp),
    std_temp: Math.sqrt(sum(temp.map((t) => (t - mean) ** 2)) / temp.length),
    degree_hours: degreeHours,
    excursion_hours: excursionHours,
    n_excursions: runs.length,
    longest_excursion_h: runs.length ? Math.max(...runs) : 0,
    mean_rh: sum(rh) / rh.length,
    max_rh: Math.max(...rh),
    elapsed_h: sum(dt),
  };
}

function withContext(features, productClass, nHandoffs) {
  const out = { ...features, n_handoffs: nHandoffs };
  Object.keys(PRODUCTS).forEach((p) => { out[`prod_${p}`] = p === productClass ? 1 : 0; });
  return out;
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

function kineticAssess(samples, productClass) {
  const p = PRODUCTS[productClass];
  let consumed = 0;
  let nominal = 0;
  samples.temp.forEach((t, i) => {
    const rate = p.q10 ** ((t - T_REF) / 10) * (1 + 0.02 * Math.max(0, samples.rh[i] - 90));
    consumed += (rate * samples.dt[i]) / (p.slDays * 24);
    nominal += samples.dt[i] / (p.slDays * 24);
  });
  const remainingFraction = Math.min(1, Math.max(0, 1 - consumed));
  const excess = consumed - nominal;
  return {
    remainingFraction,
    remainingDays: remainingFraction * p.slDays,
    excessLoss: excess,
    risk: sigmoid((excess - EXCESS_LOSS_LIMIT) / 0.008),
  };
}

function statusFromRisk(risk) {
  if (risk >= RISK_THRESHOLD) return 'red';
  if (risk >= WARN_THRESHOLD) return 'amber';
  return 'green';
}

function statusFromTemperature(temp, threshold) {
  if (temp >= threshold) return 'red';
  if (temp >= threshold - 2) return 'amber';
  return 'green';
}

function round(x, d = 2) {
  const f = 10 ** d;
  return Math.round(x * f) / f;
}

function summarise(readings, goodsType, nHandoffs, productOverride) {
  const { productClass, assumed } = productOverride ? { productClass: productOverride, assumed: false } : productClassFor(goodsType);
  const samples = toSamples(readings);
  if (samples.temp.length < MIN_SAMPLES) {
    return { status: 'insufficient_data', samples: samples.temp.length, minSamples: MIN_SAMPLES, productClass, productAssumed: assumed };
  }
  const features = withContext(extractFeatures(samples.temp, samples.rh, samples.dt), productClass, nHandoffs);
  const kinetic = kineticAssess(samples, productClass);
  const last = samples.temp.length - 1;
  return {
    status: 'ok', samples: samples.temp.length, productClass, productAssumed: assumed, features, kinetic,
    lastTemp: samples.temp[last], lastRh: samples.rh[last], lastTs: samples.ts[last],
    degreeHours: round(features.degree_hours), excursionHours: round(features.excursion_hours), nExcursions: features.n_excursions,
    maxTemp: round(features.max_temp),
  };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNormal(rand) {
  return (mean = 0, sd = 1) => {
    const u = Math.max(rand(), 1e-12);
    const v = rand();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

function simulateReadings({ seed = 1, hours = 36, fault = false, endTime = Date.now(), stepMinutes = 10, lat0 = 13.0827, lng0 = 80.2707, lat1 = 9.9252, lng1 = 78.1198 } = {}) {
  const rand = mulberry32(seed);
  const normal = makeNormal(rand);
  const n = Math.max(MIN_SAMPLES, Math.floor((hours * 60) / stepMinutes));
  const temp = [T_REF + normal(0, 0.4)];
  for (let i = 1; i < n; i += 1) temp.push(T_REF + 0.92 * (temp[i - 1] - T_REF) + normal(0, 0.18));
  const spikes = 2 + Math.floor(rand() * 3);
  for (let s = 0; s < spikes; s += 1) {
    if (rand() < 0.55) {
      const i0 = Math.floor((0.1 + rand() * 0.8) * n);
      const dur = 2 + Math.floor(rand() * 7);
      const amp = 2 + rand() * 6;
      for (let k = 0; k < dur && i0 + k < n; k += 1) temp[i0 + k] += amp * Math.exp(-k / (dur * 0.8));
    }
  }
  if (fault) {
    const i0 = Math.floor((0.1 + rand() * 0.7) * n);
    const dur = Math.min(n - i0, 24 + Math.floor(rand() * 24));
    const amp = 8 + rand() * 10;
    for (let k = 0; k < dur; k += 1) temp[i0 + k] += amp * Math.min(1, k / Math.max(1, dur * 0.3));
  }
  const startTime = endTime - (n - 1) * stepMinutes * 60000;
  return temp.map((t, i) => {
    const frac = i / (n - 1);
    const rh = Math.min(100, Math.max(60, 86 + normal(0, 2.5) + 0.6 * (t - T_REF)));
    return {
      ts: new Date(startTime + i * stepMinutes * 60000).toISOString(),
      temperature: round(t + normal(0, 0.3), 2),
      humidity: round(Math.min(100, Math.max(0, rh + normal(0, 1))), 1),
      lat: round(lat0 + (lat1 - lat0) * frac + normal(0, 0.003), 5),
      lng: round(lng0 + (lng1 - lng0) * frac + normal(0, 0.003), 5),
    };
  });
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
}

// EXPORTS: PRODUCTS, T_REF, T_THRESH, MIN_SAMPLES, MAX_GAP_HOURS, RISK_THRESHOLD, WARN_THRESHOLD, FEATURE_NAMES, productClassFor, toSamples, extractFeatures, withContext, kineticAssess, statusFromRisk, statusFromTemperature, summarise, simulateReadings, canonicalJson, round
module.exports = {
  PRODUCTS, T_REF, T_THRESH, MIN_SAMPLES, MAX_GAP_HOURS, RISK_THRESHOLD, WARN_THRESHOLD, FEATURE_NAMES, productClassFor,
  toSamples, extractFeatures, withContext, kineticAssess, statusFromRisk, statusFromTemperature, summarise, simulateReadings,
  canonicalJson, round,
};
