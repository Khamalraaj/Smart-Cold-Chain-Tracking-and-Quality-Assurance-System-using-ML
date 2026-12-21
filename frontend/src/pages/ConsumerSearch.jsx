import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Shield, Package, MapPin, Truck, Camera, Upload, Navigation, Activity, Thermometer, Droplets, Clock, AlertTriangle, CheckCircle, ChevronRight, Minimize2, Maximize2, Wind, Radio, FileCheck, Zap, RefreshCw } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import ConsumerReallocationNotice from '../components/ConsumerReallocationNotice';
import AuditCertificateModal from '../components/AuditCertificateModal';
import { induceExcursion, triggerOfflineBurstSync, calculateEcoEmissions, updateStopTemperature, restartShipmentTransit, getCorridorStopInfo } from '../api/api';
import { fetchShipments } from '../api/api';
import { Html5Qrcode } from 'html5-qrcode';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// ── DELIVERY APP REEFER TRUCK ICON (Vector SVG • 100% Reliable) ──────────────
const createDeliveryTruckIcon = (label, isStopped, speed, temp, isDelivered = false) => L.divIcon({
  className: 'delivery-truck-divicon',
  html: `
    <div style="position: relative; transform: translate(-50%, -50%); cursor: pointer; z-index: 1000; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <!-- Glowing Animated Radar Halo (Only active when moving or dwelling at stop, NOT when delivered) -->
      ${!isDelivered ? `
      <div style="
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 50px;
        height: 50px;
        border-radius: 50%;
        background: ${isStopped ? 'rgba(245, 158, 11, 0.28)' : 'rgba(2, 132, 199, 0.32)'};
        box-shadow: 0 0 0 0 ${isStopped ? 'rgba(245, 158, 11, 0.6)' : 'rgba(2, 132, 199, 0.7)'};
        animation: deliveryRadarWave 2s infinite ease-out;
        pointer-events: none;
      "></div>` : ''}

      <!-- Truck Badge (Green checkmark when delivered, amber when at stop, blue when cruising) -->
      <div style="
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: ${isDelivered ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : (isStopped ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)')};
        border: 2.5px solid #ffffff;
        box-shadow: 0 8px 20px ${isDelivered ? 'rgba(16, 185, 129, 0.45)' : 'rgba(2, 132, 199, 0.45)'};
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        ${isDelivered ? `
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        ` : `
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
            <path d="M15 18H9"/>
            <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14v10h1"/>
            <circle cx="17" cy="18" r="2" fill="#ffffff"/>
            <circle cx="7" cy="18" r="2" fill="#ffffff"/>
          </svg>
        `}
      </div>

      <!-- Floating Live Status Pill -->
      <div style="
        position: absolute;
        top: -24px;
        left: 50%;
        transform: translateX(-50%);
        white-space: nowrap;
        background: rgba(15, 23, 42, 0.94);
        color: #ffffff;
        font-size: 10px;
        font-weight: 800;
        padding: 3px 8px;
        border-radius: 12px;
        border: 1px solid rgba(255,255,255,0.25);
        box-shadow: 0 4px 10px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        gap: 4px;
      ">
        <span style="width: 6px; height: 6px; border-radius: 50%; background: ${isDelivered ? '#10b981' : (isStopped ? '#f59e0b' : '#10b981')}; box-shadow: 0 0 6px ${isDelivered ? '#10b981' : (isStopped ? '#f59e0b' : '#10b981')};"></span>
        <span>${isDelivered ? '✅ Delivered' : (isStopped ? '🛑 Stopped' : speed)} • ${temp}°C</span>
      </div>
    </div>
  `,
  iconSize: [0, 0]
});

// Checkpoint Stop Numbered Badge
const createStopIcon = (stopNum, isPassed, isCurrent) => L.divIcon({
  className: 'checkpoint-stop-icon',
  html: `
    <div style="position: relative; transform: translate(-50%, -50%); cursor: pointer; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <div style="
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: ${isCurrent ? '#f59e0b' : (isPassed ? '#10b981' : '#1e293b')};
        border: 2px solid #ffffff;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #ffffff;
        font-size: 10px;
        font-weight: 900;
      ">
        ${isPassed ? '✓' : stopNum}
      </div>
      <div style="
        position: absolute;
        top: 30px;
        left: 50%;
        transform: translateX(-50%);
        white-space: nowrap;
        background: rgba(15,23,42,0.9);
        color: #e2e8f0;
        font-size: 9px;
        font-weight: 800;
        padding: 2px 6px;
        border-radius: 5px;
      ">
        Stop ${stopNum}
      </div>
    </div>
  `,
  iconSize: [0, 0]
});

// Origin & Destination Badges
const createOriginIcon = (label) => L.divIcon({
  className: 'origin-marker-icon',
  html: `
    <div style="position: relative; transform: translate(-50%, -100%); cursor: pointer; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <div style="width: 34px; height: 34px; border-radius: 12px 12px 12px 2px; transform: rotate(-45deg); background: linear-gradient(135deg, #10b981 0%, #059669 100%); border: 2.5px solid #ffffff; box-shadow: 0 6px 14px rgba(16,185,129,0.45); display: flex; align-items: center; justify-content: center;">
        <span style="transform: rotate(45deg); color: white; font-size: 13px; font-weight: 900;">A</span>
      </div>
      <div style="position: absolute; top: -20px; left: 50%; transform: translateX(-50%); white-space: nowrap; background: #064e3b; color: #6ee7b7; font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 6px; border: 1px solid #10b981;">
        Origin: ${label}
      </div>
    </div>
  `,
  iconSize: [0, 0]
});

const createDestIcon = (label) => L.divIcon({
  className: 'dest-marker-icon',
  html: `
    <div style="position: relative; transform: translate(-50%, -100%); cursor: pointer; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <div style="width: 34px; height: 34px; border-radius: 12px 12px 12px 2px; transform: rotate(-45deg); background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%); border: 2.5px solid #ffffff; box-shadow: 0 6px 14px rgba(239,68,68,0.45); display: flex; align-items: center; justify-content: center;">
        <span style="transform: rotate(45deg); color: white; font-size: 13px; font-weight: 900;">B</span>
      </div>
      <div style="position: absolute; top: -20px; left: 50%; transform: translateX(-50%); white-space: nowrap; background: #7f1d1d; color: #fca5a5; font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 6px; border: 1px solid #ef4444;">
        Dest: ${label}
      </div>
    </div>
  `,
  iconSize: [0, 0]
});

// ── Multi-Stop Road Routing & Smooth Animated Vehicle ─────────────────────────
const RoadRoute = ({ shipment, isSelected, onTelemetryUpdate }) => {
  const [path, setPath] = useState([]);
  const [truckPos, setTruckPos] = useState(null);
  const [traversedIndex, setTraversedIndex] = useState(0);
  const [telemetry, setTelemetry] = useState({
    speed: '0 km/h',
    isStopped: false,
    activeLeg: 1,
    completedStops: 0,
    statusMsg: 'Ready'
  });

  const numStops = shipment.isRerouted ? 0 : Math.max(1, Math.min(8, parseInt(shipment.plannedHandoffs) || 3));

  useEffect(() => {
    if (!shipment.originCoords || !shipment.destCoords) return;
    const getRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${shipment.originCoords.lng},${shipment.originCoords.lat};${shipment.destCoords.lng},${shipment.destCoords.lat}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.routes && data.routes[0]) {
          const coords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
          setPath(coords);
          setTruckPos(coords[0]);
        }
      } catch (e) {
        const fallback = [[shipment.originCoords.lat, shipment.originCoords.lng], [shipment.destCoords.lat, shipment.destCoords.lng]];
        setPath(fallback);
        setTruckPos(fallback[0]);
      }
    };
    getRoute();
  }, [shipment.originCoords?.lat, shipment.originCoords?.lng, shipment.destCoords?.lat, shipment.destCoords?.lng, shipment.isRerouted]);

  const waypoints = useMemo(() => {
    if (path.length < 2) return [];
    const points = [];
    for (let i = 1; i <= numStops; i++) {
      const frac = i / (numStops + 1);
      const idx = Math.floor((path.length - 1) * frac);
      points.push({
        stopNum: i,
        index: idx,
        coord: path[idx],
        name: `Checkpoint ${i}: Cold Transit Depot ${i}`
      });
    }
    return points;
  }, [path, numStops]);

  useEffect(() => {
    if (path.length < 2) return;

    let animId;
    const animate = () => {
      const elapsed = Date.now() - (shipment.createdAt || (Date.now() - 1000));
      const cycleDuration = 60000;
      const dwellPerStop = 4000;
      const totalDwell = numStops * dwellPerStop;
      const totalMovingTime = Math.max(12000, cycleDuration - totalDwell);
      const numLegs = numStops + 1;
      const legDuration = totalMovingTime / numLegs;

      const isDispatched = shipment.isDispatched !== false;
      const isBreached = Boolean(shipment.hasExcursion && !shipment.isRerouted);
      const isDelivered = Boolean(shipment.isDelivered) && !isBreached;
      const arrived = isDispatched && (elapsed >= cycleDuration) && !isBreached;

      let currentPos = path[0];
      let currentIdx = 0;
      let isStopped = false;
      let isAtCheckpoint = false;
      let activeLeg = 1;
      let completedStops = 0;
      let speedVal = '0 km/h';
      let statusMsg = 'Ready at Origin';

      if (!isDispatched) {
        currentPos = path[0];
        currentIdx = 0;
        isStopped = true;
        speedVal = '0 km/h';
        statusMsg = '📦 Pre-cooled at Origin • Ready for Dispatch';
      } else if (isBreached) {
        // 🛑 HALT AT BREACHED STOP IMMEDIATELY! DO NOT PROCEED TO DESTINATION!
        const excStop = Math.max(1, Math.min(Math.max(1, numStops), shipment.excursionStop || (shipment.excursionDetails && shipment.excursionDetails.stopNum) || 1));
        const stopWp = (waypoints && waypoints.length > 0) ? (waypoints[excStop - 1] || waypoints[0]) : null;
        currentPos = stopWp ? stopWp.coord : path[0];
        currentIdx = stopWp ? stopWp.index : 0;
        isStopped = true;
        isAtCheckpoint = true;
        speedVal = '0 km/h';
        activeLeg = excStop;
        completedStops = excStop - 1;
        const stopTitle = stopWp?.name || `Checkpoint Stop ${excStop}`;
        statusMsg = `🛑 Intercepted at ${stopTitle} • Emergency Thermal Excursion Hold (${shipment.currentTemperature || 9.8}°C)`;
      } else if (isDelivered || arrived) {
        // FULLY DELIVERED / ARRIVED
        currentPos = path[path.length - 1];
        currentIdx = path.length - 1;
        isStopped = true;
        isAtCheckpoint = false;
        speedVal = '0 km/h';
        activeLeg = numLegs;
        completedStops = numStops;
        statusMsg = shipment.isRerouted 
          ? '✅ Reallocated & Received at Salvage Hub'
          : (isDelivered ? '✅ Delivered to Destination • Handover Verified' : '🏁 Arrived at Destination • Awaiting Custody Verification');
      } else {
        // EN ROUTE
        for (let k = 0; k < numLegs; k++) {
          const legStart = k * (legDuration + dwellPerStop);
          const legMoveEnd = legStart + legDuration;
          const dwellEnd = legMoveEnd + dwellPerStop;

          // Cruising on highway
          if (elapsed >= legStart && elapsed < legMoveEnd) {
            activeLeg = k + 1;
            completedStops = k;
            isStopped = false;
            isAtCheckpoint = false;
            speedVal = `${Math.round(56 + Math.sin(elapsed / 600) * 8)} km/h`;

            const legFrac = (elapsed - legStart) / legDuration;
            const startIdx = k === 0 ? 0 : waypoints[k - 1].index;
            const endIdx = k === numStops ? path.length - 1 : waypoints[k].index;
            const targetIndex = startIdx + (endIdx - startIdx) * legFrac;

            const floorIdx = Math.floor(targetIndex);
            const ceilIdx = Math.min(floorIdx + 1, path.length - 1);
            const subFrac = targetIndex - floorIdx;

            const p1 = path[floorIdx];
            const p2 = path[ceilIdx];
            if (p1 && p2) {
              currentPos = [
                p1[0] + (p2[0] - p1[0]) * subFrac,
                p1[1] + (p2[1] - p1[1]) * subFrac
              ];
            }
            currentIdx = floorIdx;
            const nextStopLabel = k < numStops ? `Stop ${k + 1}` : shipment.destination;
            statusMsg = `En route to ${nextStopLabel} (Leg ${k + 1} of ${numLegs})`;
            break;
          }

          // Dwelling at intermediate checkpoint
          if (k < numStops && elapsed >= legMoveEnd && elapsed < dwellEnd) {
            activeLeg = k + 1;
            completedStops = k;
            isStopped = true;
            isAtCheckpoint = true;
            speedVal = '0 km/h';
            currentPos = waypoints[k].coord;
            currentIdx = waypoints[k].index;
            const remDwell = Math.ceil((dwellEnd - elapsed) / 1000);
            statusMsg = `🛑 Stopped at Stop ${k + 1} of ${numStops} (${remDwell}s)`;
            break;
          }
        }
      }

      setTruckPos(currentPos);
      setTraversedIndex(currentIdx);
      setTelemetry({
        speed: speedVal,
        isStopped,
        activeLeg,
        completedStops,
        statusMsg
      });

      const baseTemp = shipment.currentTemperature || 4.2;
      const threshold = shipment.temperatureThreshold || 6.0;
      const baseHum = shipment.currentHumidity || 88;

      let liveTVal = baseTemp;
      let dynamicRiskVal = shipment.riskScore || 0.026;

      if (shipment.hasExcursion || shipment.status === 'red') {
        liveTVal = 8.6 + Math.min(3.4, activeLeg * 0.75) + Math.sin(elapsed / 1200) * 0.35;
        dynamicRiskVal = Math.min(0.96, 0.72 + (activeLeg * 0.06) + Math.sin(elapsed / 1500) * 0.02);
      } else if (shipment.isRerouted) {
        liveTVal = 4.2 + Math.sin(elapsed / 2000) * 0.25;
        dynamicRiskVal = 0.18;
      } else {
        const stopHeatIngress = completedStops * 0.4;
        const dwellHeatIngress = isAtCheckpoint ? 0.95 : 0;
        liveTVal = baseTemp + stopHeatIngress + dwellHeatIngress + Math.sin(elapsed / 1600) * 0.25;
        dynamicRiskVal = Math.min(0.28, 0.026 + (completedStops * 0.04));
      }

      const liveT = liveTVal.toFixed(1);
      const liveH = (baseHum + (isAtCheckpoint ? -4.5 : Math.cos(elapsed / 2500) * 1.2)).toFixed(1);
      const remSeconds = Math.max(0, Math.floor((cycleDuration - elapsed) / 1000));
      const eta = isBreached 
        ? '🛑 HALTED' 
        : ((isDelivered || arrived) ? 'Delivered' : (remSeconds > 0 ? `${Math.ceil(remSeconds * 1.5)}m` : 'Arrived'));

      const excStopNum = isBreached ? Math.max(1, Math.min(numStops, shipment.excursionStop || 1)) : null;

      const telemetryPayload = {
        shipmentId: shipment.shipmentId,
        goodsType: shipment.goodsType,
        origin: shipment.origin,
        destination: shipment.destination,
        temp: liveT,
        humidity: liveH,
        speed: speedVal,
        isStopped,
        isAtCheckpoint,
        isDelivered: isDelivered || (arrived && !isBreached),
        hasExcursion: Boolean(shipment.hasExcursion),
        excursionStop: shipment.excursionStop || (shipment.excursionDetails && shipment.excursionDetails.stopNum) || 2,
        isRerouted: Boolean(shipment.isRerouted),
        rerouteDetails: shipment.rerouteDetails,
        activeLeg,
        numLegs,
        numStops,
        completedStops,
        statusMsg,
        eta,
        threshold,
        riskScore: dynamicRiskVal.toFixed(3),
        stops: waypoints.map(w => ({
          ...w,
          isPassed: excStopNum !== null ? (w.stopNum < excStopNum) : (completedStops >= w.stopNum),
          isCurrent: excStopNum !== null ? (w.stopNum === excStopNum) : (isAtCheckpoint && (completedStops + 1 === w.stopNum))
        })),
        ethylene_ppm: (0.12 + (parseFloat(dynamicRiskVal) * 0.45)).toFixed(2),
        voc_ppm: Math.round(180 + (parseFloat(dynamicRiskVal) * 640)),
        compressorLoad: Math.min(100, Math.round(42 + (Math.max(0, liveTVal - threshold) * 16)))
      };

      if (onTelemetryUpdate && isSelected) {
        onTelemetryUpdate(telemetryPayload);
      }

      if (isDispatched && !arrived && !isDelivered) {
        animId = requestAnimationFrame(animate);
      }
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [path, shipment.createdAt, shipment.isDispatched, shipment.isDelivered, numStops, waypoints, isSelected]);

  if (path.length === 0) return null;

  const isDeliveredState = Boolean(shipment.isDelivered);

  return (
    <>
      {/* 1. Underlying Road Casing Outline */}
      <Polyline
        positions={path}
        pathOptions={{
          color: '#0f172a',
          weight: 9,
          opacity: 0.16,
          lineCap: 'round',
          lineJoin: 'round'
        }}
      />

      {/* 2. Planned Route Ahead */}
      <Polyline
        positions={path}
        pathOptions={{
          color: '#2563eb',
          weight: 5,
          opacity: 0.38,
          lineCap: 'round',
          lineJoin: 'round'
        }}
      />

      {/* 3. Traversed / Active Path (Glow Cyan or Green when delivered) */}
      <Polyline
        positions={path.slice(0, Math.max(1, traversedIndex + 1))}
        pathOptions={{
          color: isDeliveredState ? '#10b981' : (shipment.status === 'red' ? '#ef4444' : (shipment.status === 'amber' ? '#f59e0b' : '#06b6d4')),
          weight: 5,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round'
        }}
      />

      {/* 4. Origin Depot Pin */}
      <Marker position={path[0]} icon={createOriginIcon(shipment.origin)}>
        <Popup>
          <strong>Origin Depot:</strong> {shipment.origin}<br />
          Shipment: {shipment.shipmentId}
        </Popup>
      </Marker>

      {/* 5. Intermediate Checkpoint Stops */}
      {waypoints.map(wp => {
        const isCurrentStop = (shipment.hasExcursion && !shipment.isRerouted && (shipment.excursionStop || 2) === wp.stopNum)
          || (telemetry.isStopped && telemetry.activeLeg === wp.stopNum);
        const isPassedStop = (shipment.hasExcursion && !shipment.isRerouted)
          ? (wp.stopNum < (shipment.excursionStop || 2))
          : (Boolean(shipment.isDelivered) || (traversedIndex >= wp.index));

        return (
          <Marker
            key={`stop-${wp.stopNum}`}
            position={wp.coord}
            icon={createStopIcon(wp.stopNum, isPassedStop, isCurrentStop)}
          >
            <Popup>
              <div style={{ textAlign: 'center' }}>
                <strong>🛑 Checkpoint Stop {wp.stopNum} of {numStops}</strong><br />
                {wp.name}<br />
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: isCurrentStop ? '#ef4444' : (isPassedStop ? '#10b981' : '#64748b') }}>
                  {isCurrentStop ? '🛑 Intercepted / Thermal Hold' : (isPassedStop ? '✓ Passed' : 'Upcoming')}
                </span>
              </div>
            </Popup>
          </Marker>
        );
      })}

      {/* 6. Destination Pin */}
      <Marker position={path[path.length - 1]} icon={createDestIcon(shipment.destination)}>
        <Popup>
          <strong>Destination Hub:</strong> {shipment.destination}<br />
          Producer: {shipment.producerName}
        </Popup>
      </Marker>

      {/* 7. Delivery Reefer Vehicle Marker */}
      {truckPos && (
        <Marker
          position={truckPos}
          icon={createDeliveryTruckIcon(
            shipment.shipmentId,
            telemetry.isStopped || (shipment.hasExcursion && !shipment.isRerouted),
            telemetry.speed,
            (shipment.currentTemperature || 4.2).toFixed(1),
            Boolean(shipment.isDelivered) && !shipment.hasExcursion
          )}
        >
          <Popup>
            <div style={{ minWidth: '180px', textAlign: 'left', fontFamily: 'sans-serif' }}>
              <strong>🚚 {shipment.shipmentId}</strong><br />
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{shipment.origin} → {shipment.destination}</span>
              <hr style={{ margin: '6px 0', border: 'none', borderTop: '1px solid #e2e8f0' }} />
              <div style={{ fontSize: '0.75rem' }}>
                <div>Status: <strong>{isDeliveredState ? '✅ Delivered' : 'In Transit'}</strong></div>
                <div>Temp: <strong>{(shipment.currentTemperature || 4.2).toFixed(1)}°C</strong></div>
              </div>
            </div>
          </Popup>
        </Marker>
      )}
    </>
  );
};

// ── Famous Wholesale Markets & Cold Hubs ───────────────────────────────────
const FAMOUS_MARKETS_COLD_HUBS = [
  { id: 'koyambedu', name: 'Koyambedu Wholesale Market Complex', city: 'Chennai', lat: 13.0694, lng: 80.1948, type: 'Mega Perishable Market & Cold Hub', capacity: '100,000 MT / Day', tempRange: '0°C to 4°C Multi-Chamber' },
  { id: 'yeshwanthpur', name: 'Yeshwanthpur APMC Yard & Cold Chain Hub', city: 'Bangalore', lat: 13.0238, lng: 77.5529, type: 'State Central Agro & Cold Depot', capacity: '45,000 MT Storage', tempRange: '2°C to 8°C Reefer Staging' },
  { id: 'mattuthavani', name: 'Mattuthavani Central Wholesale Market', city: 'Madurai', lat: 9.9392, lng: 78.1565, type: 'South Regional Agro Distribution Hub', capacity: '25,000 MT Cold Buffer', tempRange: '4°C to 6°C Pre-Cooling' },
  { id: 'azadpur', name: 'Azadpur Mandi Cold Chain Terminal', city: 'Delhi', lat: 28.7156, lng: 77.1772, type: "Asia's Largest Wholesale Produce Terminal", capacity: '120,000 MT Central Reefer', tempRange: '-2°C to 4°C Multi-Chamber' },
  { id: 'vashi', name: 'Vashi APMC Market & Cold Logistics Terminal', city: 'Navi Mumbai', lat: 19.0768, lng: 73.0039, type: 'Port & Metro Cold Chain Logistics Gateway', capacity: '80,000 MT CA / Cold Store', tempRange: '0°C to 4°C Controlled Atmosphere' },
  { id: 'bowenpally', name: 'Bowenpally Agri Market (Solar Cold Store)', city: 'Hyderabad', lat: 17.4729, lng: 78.4862, type: 'State-of-the-Art Eco Cold Chain Terminal', capacity: '30,000 MT Solar-Assisted Cold', tempRange: '2°C to 6°C Fresh Produce' },
  { id: 'gultekdi', name: 'Gultekdi Market Yard & Reefer Terminal', city: 'Pune', lat: 18.4908, lng: 73.8686, type: 'Western Maharashtra Agro-Terminal', capacity: '35,000 MT Reefer Staging', tempRange: '0°C to 5°C Pre-Cooling' }
];

const storePinSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2"/></svg>`;

const storeHubIcon = L.divIcon({
  className: 'aesthetic-store-pin',
  html: `<div style="position: relative; transform: translate(-50%, -100%); cursor: pointer; filter: drop-shadow(0 6px 12px rgba(15,23,42,0.35)); transition: transform 0.2s ease;">
    <div style="width: 36px; height: 36px; background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); border-radius: 12px 12px 12px 2px; transform: rotate(-45deg); display: flex; align-items: center; justify-content: center; border: 2px solid #ffffff; box-shadow: 0 0 0 2px rgba(2,132,199,0.35);">
      <div style="transform: rotate(45deg); display: flex; align-items: center; justify-content: center;">
        ${storePinSvg}
      </div>
    </div>
    <span style="position: absolute; top: -2px; right: -2px; width: 8px; height: 8px; background: #38bdf8; border-radius: 50%; box-shadow: 0 0 6px #38bdf8; border: 1.5px solid white;"></span>
  </div>`,
  iconSize: [0, 0]
});

// ── MAIN CONSUMER SEARCH: BALANCED 16:9 WIDESCREEN LAYOUT ───────────────────
export default function ConsumerSearch() {
  const [shipmentId, setShipmentId] = useState('');
  const [shipments, setShipments] = useState([]);
  const [selectedShipmentId, setSelectedShipmentId] = useState(null);
  const [activeTelemetry, setActiveTelemetry] = useState(null);
  const [showHubs, setShowHubs] = useState(true);
  const [mapStyle, setMapStyle] = useState('streets');
  const [isScanning, setIsScanning] = useState(false);
  const [isHudMinimized, setIsHudMinimized] = useState(false);
  const [burstSyncResult, setBurstSyncResult] = useState(null);
  const [showAuditCertModal, setShowAuditCertModal] = useState(false);
  const scannerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      const data = await fetchShipments();
      const list = data || [];
      setShipments(list);
      if (list.length > 0 && !selectedShipmentId) {
        const inTransit = list.find(s => !s.isDelivered);
        setSelectedShipmentId(inTransit ? inTransit.shipmentId : list[0].shipmentId);
      }
    };
    load();
    const interval = setInterval(load, 1500);
    window.addEventListener('storage', load);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', load);
      if (scannerRef.current) scannerRef.current.stop().catch(() => {});
    };
  }, []);

  const handleSearch = (e) => {
    if (e) e.preventDefault();
    if (shipmentId.trim()) {
      navigate(`/shipment/${shipmentId.trim()}`);
    }
  };

  const startCamera = async () => {
    setIsScanning(true);
    const html5QrCode = new Html5Qrcode("reader");
    scannerRef.current = html5QrCode;
    try {
      await html5QrCode.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => { setShipmentId(decodedText); stopCamera(); },
        () => {}
      );
    } catch (err) {
      alert("Camera access denied: " + err);
      setIsScanning(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      await scannerRef.current.stop();
      scannerRef.current = null;
    }
    setIsScanning(false);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const html5QrCode = new Html5Qrcode("reader");
    try {
      const decodedText = await html5QrCode.scanFile(file, true);
      setShipmentId(decodedText);
      alert("QR Scanned: " + decodedText);
    } catch {
      alert("No QR code found in image.");
    }
  };

  const inTransitShipments = shipments.filter(s => !s.isDelivered);
  const activeShipment = shipments.find(s => s.shipmentId === selectedShipmentId) || inTransitShipments[0] || shipments[0];

  return (
    <div className="animate-fade-in" style={{ maxWidth: '1380px', margin: '0 auto', padding: '8px 0' }}>
      {/* 🛡️ PROMINENT INCIDENT & REALLOCATION NOTICE BOX FOR CONSUMER */}
      {activeShipment?.isRerouted && (
        <ConsumerReallocationNotice 
          shipment={activeShipment} 
          onAcknowledged={() => { const all = JSON.parse(localStorage.getItem('cp_shipments') || '[]'); setShipments(all); }} 
          onSelectReplacement={(repId) => { setSelectedShipmentId(repId); setShipmentId(repId); }}
        />
      )}

      {/* 2-COLUMN BALANCED WIDESCREEN (Sidebar 340px, Map ~1000px, Aspect Ratio 16:9) */}
      <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: '22px', alignItems: 'start' }}>

        {/* ── LEFT COLUMN: Compact Search & In-Transit Orders ──────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Search Card */}
          <div className="glass-card" style={{ padding: '18px 20px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <div style={{ width: '38px', height: '38px', background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 10px rgba(2,132,199,0.3)' }}>
                <Search size={18} color="#ffffff" />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '800', letterSpacing: '-0.3px', lineHeight: 1.2 }}>
                  Track <span style={{ color: 'var(--color-accent)' }}>Shipment</span>
                </h2>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Multi-Stop Fleet Telemetry</span>
              </div>
            </div>

            <div id="reader" style={{ width: '100%', marginBottom: isScanning ? '12px' : '0' }} />

            {!isScanning ? (
              <>
                <form onSubmit={handleSearch} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.65rem', fontWeight: 'bold', color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                      ENTER SHIPMENT ID
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      style={{ padding: '10px 12px', fontSize: '0.95rem', fontWeight: '700', borderRadius: '8px' }}
                      placeholder="SHP-XXXXX"
                      value={shipmentId}
                      onChange={e => setShipmentId(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" style={{ height: '40px', fontWeight: '700', fontSize: '0.85rem', borderRadius: '8px' }}>
                    Verify Truth Trail
                  </button>
                </form>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <button onClick={startCamera} className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px 10px', fontSize: '0.72rem', fontWeight: 700, borderRadius: '8px' }}>
                    <Camera size={14} /> Scan QR
                  </button>
                  <label className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '9px 10px', fontSize: '0.72rem', fontWeight: 700, borderRadius: '8px', cursor: 'pointer', margin: 0 }}>
                    <Upload size={14} /> Upload QR
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileUpload} />
                  </label>
                </div>
              </>
            ) : (
              <button onClick={stopCamera} className="btn btn-outline" style={{ width: '100%', color: 'var(--color-red)' }}>Cancel Scanner</button>
            )}
          </div>

          {/* In-Transit Fleet Orders */}
          <div className="glass-card" style={{ padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800 }}>
                <Truck size={15} color="var(--color-accent)" /> In-Transit Orders ({inTransitShipments.length})
              </h3>
              <span style={{ fontSize: '0.65rem', color: '#10b981', fontWeight: 700 }}>● Live</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '250px', overflowY: 'auto' }}>
              {inTransitShipments.map((s, idx) => {
                const isCurrent = (activeShipment?.shipmentId === s.shipmentId);
                const stopsCount = parseInt(s.plannedHandoffs) || 3;
                return (
                  <div
                    key={`in-transit-${s._id || s.shipmentId}-${idx}`}
                    onClick={() => setSelectedShipmentId(s.shipmentId)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: isCurrent ? 'rgba(223, 52, 47, 0.08)' : '#ffffff',
                      border: isCurrent ? '1.5px solid #df342f' : '1px solid rgba(23, 21, 19, 0.10)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.82rem', color: isCurrent ? '#df342f' : 'var(--text-primary)' }}>{s.shipmentId}</span>
                      <span style={{ fontSize: '0.64rem', background: 'rgba(223, 52, 47, 0.08)', color: 'var(--color-accent)', padding: '2px 5px', borderRadius: '4px', fontWeight: 700 }}>
                        {stopsCount} Stops
                      </span>
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', marginBottom: '4px' }}>
                      {s.origin} → {s.destination}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: '#475569', fontWeight: 600 }}>
                      <span>Temp: {s.currentTemperature || 4.2}°C</span>
                      <span style={{ color: 'var(--color-accent)', display: 'flex', alignItems: 'center', gap: '2px', fontWeight: 700 }}>
                        Track <ChevronRight size={11} />
                      </span>
                    </div>
                  </div>
                );
              })}

              {inTransitShipments.length === 0 && (
                <div style={{ padding: '14px', textAlign: 'center', color: '#94a3b8', fontSize: '0.78rem' }}>
                  No active in-transit shipments found.
                </div>
              )}
            </div>

            {/* ── INTERACTIVE INDIVIDUAL STOPS CONTROLLER ── */}
            {activeShipment && (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase' }}>
                    🛑 Transit Stops ({parseInt(activeShipment.plannedHandoffs) || 3} Stops)
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await restartShipmentTransit(activeShipment.shipmentId);
                      const all = JSON.parse(localStorage.getItem('cp_shipments') || '[]');
                      setShipments(all);
                    }}
                    className="btn btn-outline"
                    style={{ padding: '2px 6px', fontSize: '0.60rem', fontWeight: 700, borderRadius: '4px' }}
                    title="Restart transit animation from origin"
                  >
                    🔁 Restart Route
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {(() => {
                    const stopCount = Math.max(1, Math.min(6, parseInt(activeShipment.plannedHandoffs) || 3));
                    const stopTemps = activeShipment.stopTemperatures || {};
                    const threshold = activeShipment.temperatureThreshold || 6.0;

                    return Array.from({ length: stopCount }, (_, idx) => {
                      const stopNum = idx + 1;
                      const stopInfo = getCorridorStopInfo(activeShipment, stopNum, stopCount);
                      const stopName = stopInfo.name;
                      const curTemp = stopTemps[stopNum] !== undefined ? stopTemps[stopNum] : Number((activeShipment.currentTemperature || 4.2).toFixed(1));
                      const isBreached = curTemp > threshold;

                      return (
                        <div
                          key={stopNum}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            background: isBreached ? '#fff5f5' : '#ffffff',
                            border: isBreached ? '1px solid #fca5a5' : '1px solid #e2e8f0',
                            borderRadius: '6px',
                            padding: '4px 6px',
                            fontSize: '0.68rem'
                          }}
                        >
                          <span style={{ fontWeight: 700, color: isBreached ? '#dc2626' : '#1e293b' }}>
                            {stopName}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontWeight: 800, color: isBreached ? '#dc2626' : '#15803d', fontSize: '0.70rem' }}>
                              {curTemp}°C
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateStopTemperature(activeShipment.shipmentId, stopNum, 3.8, stopName, [stopInfo.lat, stopInfo.lng]);
                                const all = JSON.parse(localStorage.getItem('cp_shipments') || '[]');
                                setShipments(all);
                              }}
                              className="btn"
                              style={{ padding: '1px 4px', fontSize: '0.56rem', fontWeight: 700, background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', borderRadius: '3px' }}
                            >
                              ❄️ Safe
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateStopTemperature(activeShipment.shipmentId, stopNum, 9.8, stopName, [stopInfo.lat, stopInfo.lng]);
                                const all = JSON.parse(localStorage.getItem('cp_shipments') || '[]');
                                setShipments(all);
                              }}
                              className="btn"
                              style={{ padding: '1px 4px', fontSize: '0.56rem', fontWeight: 800, background: isBreached ? '#dc2626' : '#fee2e2', color: isBreached ? '#ffffff' : '#b91c1c', border: '1px solid #fca5a5', borderRadius: '3px' }}
                            >
                              🔥 Breach
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}

            {/* Quick Simulation Trigger for In-Transit Excursion */}
            {activeShipment && !activeShipment.isRerouted && (
              <button
                type="button"
                onClick={async () => {
                  await induceExcursion(activeShipment.shipmentId);
                  const all = JSON.parse(localStorage.getItem('cp_shipments') || '[]');
                  setShipments(all);
                }}
                className="btn"
                style={{
                  width: '100%',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#dc2626',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '8px',
                  borderRadius: '10px'
                }}
                title="Simulate heat excursion occurring between stops"
              >
                ⚡ Induce Heat Breach Between Stops (Test Protocol)
              </button>
            )}

            {/* Offline Burst Sync Simulation */}
            {activeShipment && (
              <button
                type="button"
                onClick={async () => {
                  const res = await triggerOfflineBurstSync(activeShipment.shipmentId);
                  setBurstSyncResult(res);
                  setTimeout(() => setBurstSyncResult(null), 5000);
                }}
                className="btn"
                style={{
                  width: '100%',
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  color: '#166534',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '8px',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
                title="Simulate GSM Dead Zone recovery and burst datalogger sync"
              >
                <Radio size={14} /> Edge Datalogger Burst Sync (Offline Blackout)
              </button>
            )}

            {burstSyncResult && (
              <div style={{ background: '#dcfce7', border: '1px solid #86efac', borderRadius: '8px', padding: '8px 10px', fontSize: '0.68rem', color: '#14532d' }}>
                <strong>✓ Burst Sync Reconciled:</strong> {burstSyncResult.bufferedPacketsReconciled} offline packets securely chained via SHA-256 Merkle anchor.
              </div>
            )}

            {/* HACCP Compliance Audit Certificate Button */}
            {activeShipment && (
              <button
                type="button"
                onClick={() => setShowAuditCertModal(true)}
                className="btn btn-outline"
                style={{
                  width: '100%',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '8px',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <FileCheck size={14} /> View HACCP Audit Compliance Certificate
              </button>
            )}
          </div>

          {/* Quick Handoff Action */}
          <div className="glass-card" style={{ padding: '12px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', display: 'block', marginBottom: '6px' }}>Logistics Partner or Driver?</span>
            <button onClick={() => navigate('/handoff')} className="btn btn-outline" style={{ width: '100%', fontSize: '0.76rem', padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', borderRadius: '8px' }}>
              <Package size={14} /> Log Handoff
            </button>
          </div>

        </div>

        {/* ── RIGHT COLUMN: BALANCED 16:9 WIDESCREEN MAP (~1000px wide, 580px high) ── */}
        <div className="glass-card" style={{
          padding: 0,
          overflow: 'hidden',
          position: 'relative',
          width: '100%',
          height: '580px',
          borderRadius: '16px',
          border: '1px solid rgba(0,0,0,0.08)',
          boxShadow: '0 8px 28px rgba(0,0,0,0.06)'
        }}>
          
          {/* Top-Left Map Controls Overlay */}
          <div style={{ position: 'absolute', top: '14px', left: '14px', zIndex: 1000, display: 'flex', gap: '8px', alignItems: 'center' }}>
            
            <div style={{ background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(10px)', padding: '6px 12px', borderRadius: '20px', fontSize: '0.68rem', fontWeight: '800', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', display: 'flex', alignItems: 'center', gap: '6px', color: '#0f172a' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10b981', display: 'inline-block', boxShadow: '0 0 6px #10b981' }}></span>
              LIVE FLEET
            </div>

            <button
              type="button"
              onClick={() => setShowHubs(v => !v)}
              style={{
                border: 'none',
                background: showHubs ? '#0284c7' : 'rgba(255,255,255,0.92)',
                color: showHubs ? 'white' : '#475569',
                padding: '6px 11px',
                borderRadius: '20px',
                fontSize: '0.68rem',
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                transition: 'all 0.2s ease'
              }}
            >
              🏢 Cold Hubs {showHubs ? '✓' : ''}
            </button>

            <div style={{ background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(10px)', borderRadius: '20px', padding: '2px', display: 'flex', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}>
              <button
                type="button"
                onClick={() => setMapStyle('streets')}
                style={{
                  border: 'none',
                  padding: '5px 10px',
                  borderRadius: '16px',
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: mapStyle === 'streets' ? '#df342f' : 'transparent',
                  color: mapStyle === 'streets' ? 'white' : '#475569'
                }}
              >
                🗺️ Streets
              </button>
              <button
                type="button"
                onClick={() => setMapStyle('satellite')}
                style={{
                  border: 'none',
                  padding: '5px 10px',
                  borderRadius: '16px',
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: mapStyle === 'satellite' ? '#df342f' : 'transparent',
                  color: mapStyle === 'satellite' ? 'white' : '#475569'
                }}
              >
                🛰️ Satellite
              </button>
            </div>

          </div>

          {/* ── TOP-RIGHT CORNER: COMPACT GLASSMORPHISM TELEMETRY HUD ──────── */}
          {activeTelemetry && (
            <div style={{
              position: 'absolute',
              top: '14px',
              right: '14px',
              zIndex: 1000,
              width: isHudMinimized ? 'auto' : '285px',
              maxWidth: 'calc(100% - 28px)',
              background: 'rgba(15, 23, 42, 0.74)',
              backdropFilter: 'blur(20px) saturate(190%)',
              WebkitBackdropFilter: 'blur(20px) saturate(190%)',
              borderRadius: '14px',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 12px 30px rgba(0, 0, 0, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.15)',
              padding: isHudMinimized ? '8px 12px' : '12px 14px',
              color: '#ffffff',
              fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
              transition: 'all 0.25s ease'
            }}>
              
              {/* Header Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '0.6rem', fontWeight: 800, background: '#0284c7', color: '#ffffff', padding: '2px 6px', borderRadius: '4px', textTransform: 'uppercase' }}>
                    REEFER
                  </span>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f8fafc' }}>
                    {activeTelemetry.shipmentId}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {/* Status Badge */}
                  {activeTelemetry.hasExcursion && !activeTelemetry.isRerouted ? (
                    <span style={{ background: 'rgba(239, 68, 68, 0.25)', color: '#f87171', border: '1px solid #ef4444', padding: '2px 7px', borderRadius: '12px', fontSize: '0.62rem', fontWeight: 800 }}>
                      🛑 HALTED AT STOP {activeTelemetry.excursionStop || 2}
                    </span>
                  ) : activeTelemetry.isDelivered ? (
                    <span style={{ background: 'rgba(16, 185, 129, 0.25)', color: '#34d399', border: '1px solid #10b981', padding: '2px 7px', borderRadius: '12px', fontSize: '0.62rem', fontWeight: 800 }}>
                      ✅ DELIVERED
                    </span>
                  ) : activeTelemetry.isAtCheckpoint ? (
                    <span style={{ background: 'rgba(245, 158, 11, 0.25)', color: '#fbbf24', border: '1px solid #f59e0b', padding: '2px 7px', borderRadius: '12px', fontSize: '0.62rem', fontWeight: 800 }}>
                      🛑 STOP {activeTelemetry.completedStops + 1}
                    </span>
                  ) : (
                    <span style={{ background: 'rgba(2, 132, 199, 0.25)', color: '#38bdf8', border: '1px solid #0284c7', padding: '2px 7px', borderRadius: '12px', fontSize: '0.62rem', fontWeight: 800 }}>
                      ⚡ {activeTelemetry.speed}
                    </span>
                  )}

                  {/* Minimize Toggle */}
                  <button
                    type="button"
                    onClick={() => setIsHudMinimized(v => !v)}
                    style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0, display: 'flex' }}
                    title={isHudMinimized ? 'Expand HUD' : 'Minimize HUD'}
                  >
                    {isHudMinimized ? <Maximize2 size={12} /> : <Minimize2 size={12} />}
                  </button>
                </div>
              </div>

              {!isHudMinimized && (
                <>
                  {/* Status & ETA */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '8px 0 6px 0', fontSize: '0.66rem', color: '#94a3b8' }}>
                    <span style={{ color: '#38bdf8', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '180px' }}>
                      {activeTelemetry.statusMsg}
                    </span>
                    <span style={{ color: '#e2e8f0', fontWeight: 700, background: 'rgba(255,255,255,0.08)', padding: '2px 5px', borderRadius: '4px' }}>
                      {activeTelemetry.eta}
                    </span>
                  </div>

                  {/* 2x2 Compact Metric Tiles */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '6px' }}>
                    <div style={{ background: 'rgba(30, 41, 59, 0.65)', padding: '6px 8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ fontSize: '0.58rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Thermometer size={10} color="#38bdf8" /> CHAMBER
                      </span>
                      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: parseFloat(activeTelemetry.temp) > activeTelemetry.threshold ? '#ef4444' : '#34d399', marginTop: '1px' }}>
                        {activeTelemetry.temp}°C
                      </div>
                      <span style={{ fontSize: '0.52rem', color: '#64748b' }}>Safe &lt; {activeTelemetry.threshold}°C</span>
                    </div>

                    <div style={{ background: 'rgba(30, 41, 59, 0.65)', padding: '6px 8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ fontSize: '0.58rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Droplets size={10} color="#38bdf8" /> HUMIDITY
                      </span>
                      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#38bdf8', marginTop: '1px' }}>
                        {activeTelemetry.humidity}%
                      </div>
                      <span style={{ fontSize: '0.52rem', color: '#64748b' }}>Optimal RH</span>
                    </div>

                    <div style={{ background: 'rgba(30, 41, 59, 0.65)', padding: '6px 8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ fontSize: '0.58rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Navigation size={10} color="#fbbf24" /> SPEED
                      </span>
                      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc', marginTop: '1px' }}>
                        {activeTelemetry.speed}
                      </div>
                      <span style={{ fontSize: '0.52rem', color: activeTelemetry.isDelivered ? '#10b981' : (activeTelemetry.isAtCheckpoint ? '#f59e0b' : '#34d399') }}>
                        {activeTelemetry.isDelivered ? 'Delivered' : (activeTelemetry.isAtCheckpoint ? 'At Stop' : 'Cruising')}
                      </span>
                    </div>

                    <div style={{ background: 'rgba(30, 41, 59, 0.65)', padding: '6px 8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ fontSize: '0.58rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Shield size={10} color="#34d399" /> ML RISK
                      </span>
                      <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#34d399', marginTop: '1px' }}>
                        {activeTelemetry.riskScore}
                      </div>
                      <span style={{ fontSize: '0.52rem', color: '#64748b' }}>Fresh</span>
                    </div>
                  </div>

                  {/* Multi-Modal Sensor Fusion: E-Nose Gas & Eco-Cold Footprint */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '6px' }}>
                    <div style={{ background: 'rgba(15, 23, 42, 0.85)', padding: '5px 8px', borderRadius: '6px', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                      <span style={{ fontSize: '0.55rem', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 700 }}>
                        <Wind size={9} /> E-NOSE C₂H₄
                      </span>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#f8fafc', marginTop: '1px' }}>
                        {activeTelemetry.ethylene_ppm || '0.14'} ppm
                      </div>
                      <span style={{ fontSize: '0.50rem', color: '#94a3b8' }}>VOC {activeTelemetry.voc_ppm || '210'} ppm</span>
                    </div>

                    <div style={{ background: 'rgba(15, 23, 42, 0.85)', padding: '5px 8px', borderRadius: '6px', border: '1px solid rgba(34, 197, 94, 0.2)' }}>
                      <span style={{ fontSize: '0.55rem', color: '#4ade80', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 700 }}>
                        <Zap size={9} /> TRU DIESEL LOAD
                      </span>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: (activeTelemetry.compressorLoad || 45) > 75 ? '#ef4444' : '#4ade80', marginTop: '1px' }}>
                        {activeTelemetry.compressorLoad || '45'}%
                      </div>
                      <span style={{ fontSize: '0.50rem', color: '#94a3b8' }}>Eco-Cold Certified</span>
                    </div>
                  </div>

                  {/* Mini Stepper Line */}
                  <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} title="Origin"></span>
                    <div style={{ flex: 1, height: 2, background: '#0284c7' }}></div>
                    {activeTelemetry.stops && activeTelemetry.stops.map((st) => (
                      <React.Fragment key={st.stopNum}>
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: st.isCurrent ? '#ef4444' : (st.isPassed ? '#10b981' : '#475569'),
                            boxShadow: st.isCurrent ? '0 0 8px #ef4444' : 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '6px',
                            fontWeight: 900,
                            color: '#ffffff'
                          }}
                        >
                          {st.isPassed ? '✓' : (st.isCurrent ? '!' : st.stopNum)}
                        </span>
                        <div style={{ flex: 1, height: 2, background: st.isPassed ? '#0284c7' : '#334155' }}></div>
                      </React.Fragment>
                    ))}
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: activeTelemetry.isDelivered ? '#10b981' : '#475569' }} title="Destination"></span>
                  </div>
                </>
              )}

            </div>
          )}

          {/* Leaflet Map Canvas (16:9 Landscape Aspect Ratio) */}
          <MapContainer center={[20.5937, 78.9629]} zoom={5} style={{ height: '100%', width: '100%' }}>
            {mapStyle === 'streets' ? (
              <TileLayer 
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}" 
                attribution="Esri World Street Infrastructure"
              />
            ) : (
              <>
                <TileLayer 
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" 
                  attribution="Esri World Satellite Imagery"
                />
                <TileLayer 
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}" 
                  attribution="Esri Reference Labels"
                />
              </>
            )}

            {/* Active In-Transit Shipments on Map (or the selected shipment if looking at delivered) */}
            {inTransitShipments.length > 0 ? (
              inTransitShipments.map((s, idx) => (
                <React.Fragment key={`in-transit-${s._id || s.shipmentId}-${idx}`}>
                  <RoadRoute
                    shipment={s}
                    isSelected={activeShipment?.shipmentId === s.shipmentId}
                    onTelemetryUpdate={setActiveTelemetry}
                  />
                </React.Fragment>
              ))
            ) : (
              activeShipment && (
                <RoadRoute
                  key={activeShipment._id || activeShipment.shipmentId}
                  shipment={activeShipment}
                  isSelected={true}
                  onTelemetryUpdate={setActiveTelemetry}
                />
              )
            )}

            {/* Famous Wholesale Markets & Cold Hubs */}
            {showHubs && FAMOUS_MARKETS_COLD_HUBS.map(hub => (
              <Marker key={hub.id} position={[hub.lat, hub.lng]} icon={storeHubIcon}>
                <Popup>
                  <div style={{ minWidth: '220px', fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '0.66rem', fontWeight: 800, background: '#e0f2fe', color: '#0284c7', padding: '3px 8px', borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        ❄️ Cold Store & Terminal
                      </span>
                      <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700 }}>{hub.city}</span>
                    </div>
                    <h4 style={{ margin: '0 0 3px 0', fontSize: '0.94rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.25 }}>
                      {hub.name}
                    </h4>
                    <p style={{ margin: '0 0 8px 0', fontSize: '0.74rem', color: '#64748b' }}>
                      {hub.type}
                    </p>
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 10px', fontSize: '0.72rem', color: '#334155', lineHeight: 1.45 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                        <span style={{ color: '#64748b' }}>Capacity:</span>
                        <strong style={{ color: '#0f172a' }}>{hub.capacity}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                        <span style={{ color: '#64748b' }}>Chambers:</span>
                        <strong style={{ color: '#0284c7' }}>{hub.tempRange}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748b' }}>Audit:</span>
                        <strong style={{ color: '#10b981' }}>✓ Verified Depot</strong>
                      </div>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

          </MapContainer>
        </div>

      </div>

      {/* Official HACCP / FSMA Compliance Audit Modal */}
      <AuditCertificateModal
        isOpen={showAuditCertModal}
        onClose={() => setShowAuditCertModal(false)}
        shipment={activeShipment}
      />

      {/* Global CSS for Animations */}
      <style>{`
        @keyframes deliveryRadarWave {
          0% {
            transform: translate(-50%, -50%) scale(0.65);
            opacity: 1;
          }
          70% {
            transform: translate(-50%, -50%) scale(1.45);
            opacity: 0;
          }
          100% {
            transform: translate(-50%, -50%) scale(1.45);
            opacity: 0;
          }
        }
      `}</style>

    </div>
  );
}
