// Posts simulated logger readings to a running backend, like a sensor gateway would.
// Usage: node scripts/send-readings.js SHP-XXXX [--fault] [--url http://localhost:5000] [--key device-key]
const core = require('../shared/cryosyncCore');

const args = process.argv.slice(2);
const shipmentId = args.find((a) => !a.startsWith('--'));
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};

if (!shipmentId) {
  console.error('Usage: node scripts/send-readings.js <shipmentId> [--fault] [--hours 36] [--url URL] [--key DEVICE_KEY]');
  process.exit(1);
}

const url = flag('url', process.env.API_URL || 'http://localhost:5000');
const key = flag('key', process.env.DEVICE_KEY || '');
const readings = core.simulateReadings({ seed: Date.now() % 100000, hours: Number(flag('hours', 36)), fault: args.includes('--fault') });

fetch(`${url}/api/sensor/${encodeURIComponent(shipmentId)}/readings`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-device-key': key },
  body: JSON.stringify({ readings }),
}).then(async (res) => {
  const body = await res.json();
  if (!res.ok) throw new Error(`${res.status}: ${body.message}`);
  const a = body.assessment;
  console.log(`ingested ${body.ingested} readings, status ${body.status}`);
  if (a.status === 'ok') console.log(`risk ${Math.round(a.riskScore * 100)}% | shelf life ${a.remainingDays} d | ${a.degreeHours} degree-hours | method ${a.method}`);
}).catch((err) => { console.error(err.message); process.exit(1); });
