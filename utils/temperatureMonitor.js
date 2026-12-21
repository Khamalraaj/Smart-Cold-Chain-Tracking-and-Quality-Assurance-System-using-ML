const cron = require('node-cron');
const mongoose = require('mongoose');
const Shipment = require('../models/Shipment');
const Reading = require('../models/Reading');
const { reassess } = require('./riskEngine');

// 'simulate' (default outside production) adds a synthetic reading each cycle so the demo keeps moving.
// 'ingest' only re-assesses what real sensors have posted to /api/sensor/:id/readings.
const sensorMode = () => process.env.SENSOR_MODE || (process.env.NODE_ENV === 'production' ? 'ingest' : 'simulate');

const faultCycles = new Map();
const FAULT_RATE = () => Number(process.env.SIMULATE_FAULT_RATE || 0.02);

const nextSimulatedTemperature = (shipment, last) => {
  const setpoint = shipment.temperatureThreshold - 4;
  const current = last ? last.temperature : shipment.currentTemperature || setpoint;
  const remaining = faultCycles.get(shipment.shipmentId) || 0;
  if (remaining > 0) {
    faultCycles.set(shipment.shipmentId, remaining - 1);
    return Math.min(current + 1.2 + Math.random() * 0.8, 30);
  }
  if (Math.random() < FAULT_RATE()) faultCycles.set(shipment.shipmentId, 8 + Math.floor(Math.random() * 8));
  const pull = 0.3 * (setpoint - current);
  return Math.max(0, current + pull + (Math.random() - 0.5) * 0.6);
};

// One monitoring pass over all active shipments. Exported so it can be tested without cron.
const runMonitorCycle = async () => {
  if (mongoose.connection.readyState !== 1) {
    return 0; // Skip if database is in disconnected/buffering state
  }
  const activeShipments = await Shipment.find({ isDelivered: false });
  for (const shipment of activeShipments) {
    if (sensorMode() === 'simulate') {
      const last = await Reading.findOne({ shipmentId: shipment.shipmentId }).sort({ ts: -1 }).lean();
      const temperature = parseFloat(nextSimulatedTemperature(shipment, last).toFixed(1));
      await Reading.create({
        shipmentId: shipment.shipmentId, ts: new Date(), temperature, humidity: 85, source: 'simulated',
        lat: shipment.currentLocation ? shipment.currentLocation.lat : null,
        lng: shipment.currentLocation ? shipment.currentLocation.lng : null
      });
    }
    await reassess(shipment);
  }
  return activeShipments.length;
};

// Main monitor — runs every 2 minutes
const startTemperatureMonitor = () => {
  cron.schedule('*/2 * * * *', async () => {
    try {
      const count = await runMonitorCycle();
      if (count > 0) {
        console.log(`Monitor ran (${sensorMode()} mode) — ${count} shipments assessed`);
      }
    } catch (error) {
      console.error('Temperature monitor error:', error.message);
    }
  });

  console.log(`Monitor started (${sensorMode()} mode) — runs every 2 minutes`);
};

module.exports = { startTemperatureMonitor, runMonitorCycle, sensorMode };
