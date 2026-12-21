const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
let counter = 0;

const matches = (row, query) => Object.entries(query || {}).every(([key, cond]) => {
  if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
    if ('$in' in cond) return cond.$in.includes(row[key]);
    if ('$ne' in cond) return row[key] !== cond.$ne;
    return false;
  }
  return row[key] === cond;
});

const clone = (v) => JSON.parse(JSON.stringify(v), (k, val) => (typeof val === 'string' && /^\d{4}-\d\d-\d\dT/.test(val) ? new Date(val) : val));

class Query {
  constructor(run) {
    this.run = run;
    this.sortSpec = null;
    this.max = null;
    this.single = false;
    this.plain = false;
  }
  sort(spec) { this.sortSpec = spec; return this; }
  limit(n) { this.max = n; return this; }
  lean() { this.plain = true; return this; }
  select() { return this; }
  then(resolve, reject) {
    let rows = this.run();
    if (this.sortSpec) {
      const [[k, dir]] = Object.entries(this.sortSpec);
      rows = [...rows].sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * dir);
    }
    if (this.max) rows = rows.slice(0, this.max);
    const out = this.single ? rows[0] || null : rows;
    return Promise.resolve(out).then(resolve, reject);
  }
}

function makeModel(defaults = () => ({}), uniqueKeys = null) {
  const rows = [];
  const decorate = (row) => {
    Object.defineProperty(row, 'toObject', { value: () => clone(row), enumerable: false, configurable: true });
    return row;
  };
  const Model = {
    rows,
    reset() { rows.length = 0; },
    async create(doc) {
      const row = decorate({ ...defaults(), ...clone(doc), _id: `id${++counter}`, createdAt: new Date() });
      if (uniqueKeys && rows.some((r) => uniqueKeys.every((k) => r[k] === row[k]))) {
        const err = new Error('E11000 duplicate key');
        err.code = 11000;
        throw err;
      }
      rows.push(row);
      return row;
    },
    async insertMany(docs) { return Promise.all(docs.map((d) => Model.create(d))); },
    find(q) { return new Query(() => rows.filter((r) => matches(r, q))); },
    findOne(q) { const query = new Query(() => rows.filter((r) => matches(r, q))); query.single = true; return query; },
    findById(id) { return Model.findOne({ _id: id }); },
    async countDocuments(q) { return rows.filter((r) => matches(r, q)).length; },
    async findByIdAndUpdate(id, update) { return Model.findOneAndUpdate({ _id: id }, update); },
    async findOneAndUpdate(q, update) {
      const row = rows.find((r) => matches(r, q));
      if (!row) return null;
      Object.assign(row, update.$set || update);
      return row;
    },
  };
  return Model;
}

const shipmentDefaults = () => ({
  alertLevel: 0, isDelivered: false, isRerouted: false, status: 'green', noActionSince: null, lastAlertSentAt: null,
  currentLocation: { lat: 13.08, lng: 80.27 }, shelfLifeDays: 7, spoilageConfidence: 0, custodyHead: null,
  assessmentMethod: 'none', riskScore: null, degreeHours: 0, excursionHours: 0,
});

function install() {
  const models = {
    Shipment: makeModel(shipmentDefaults),
    Handoff: makeModel(() => ({ managerApproved: false })),
    Reading: makeModel(() => ({ humidity: 85 })),
    CustodyEvent: makeModel(() => ({}), ['shipmentId', 'eventNo']),
    Alert: makeModel(() => ({ acknowledged: false })),
    User: makeModel(),
  };
  for (const [name, model] of Object.entries(models)) {
    const file = require.resolve(path.join(ROOT, 'models', name));
    require.cache[file] = { id: file, filename: file, loaded: true, exports: model };
  }
  return models;
}

module.exports = { install };
