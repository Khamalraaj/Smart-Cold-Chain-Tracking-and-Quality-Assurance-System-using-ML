const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const { startTemperatureMonitor, sensorMode } = require('./utils/temperatureMonitor');
const mlWorker = require('./utils/mlWorker');

dotenv.config();

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  console.warn('⚠️ JWT_SECRET is not set in production. Set a strong secret in your environment variables.');
}
process.env.JWT_SECRET = process.env.JWT_SECRET || 'cryosync-demo-secret';
process.env.PUBLIC_URL = process.env.PUBLIC_URL || 'http://localhost:5173';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/shipment', require('./routes/shipment'));
app.use('/api/handoff', require('./routes/handoff'));
app.use('/api/alert', require('./routes/alert'));
app.use('/api/sensor', require('./routes/sensor'));
app.use('/api/custody', require('./routes/custody'));

app.get('/', (req, res) => {
  res.json({ message: 'ChainProof API is running' });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    sensorMode: sensorMode(),
    riskThreshold: Number(process.env.CRYOSYNC_RISK_THRESHOLD || 0.7),
    ml: mlWorker.status(),
    note: 'The trained model uses simulated training data and is not validated on real shipments.'
  });
});

connectDB().catch((error) => {
  console.error('DB connection failed on startup:', error.message);
});

if (process.env.NODE_ENV !== 'production') {
  startTemperatureMonitor();
}

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`ChainProof server running on port ${PORT}`);
  });
}

process.on('exit', () => mlWorker.shutdown());

module.exports = app;

