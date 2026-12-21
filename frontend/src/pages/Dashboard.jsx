import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import { Package, MapPin, Navigation, AlertTriangle, CheckCircle, Trash2 } from 'lucide-react';
import { fetchShipments, fetchAnomalies, approveReroute, deleteShipment, induceExcursion, updateStopTemperature, restartShipmentTransit, getCorridorStopInfo } from '../api/api';
import RerouteModal from '../components/RerouteModal';
import StatusBadge from '../components/StatusBadge';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet icon issue
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const createIcon = (color) => new L.Icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});
const icons = { green: createIcon('green'), amber: createIcon('orange'), red: createIcon('red') };

// ── DELIVERY APP REEFER TRUCK ICON (Vector SVG • No External Broken Links) ──
const createDeliveryTruckIcon = (label, isStopped, speed, temp, isDelivered = false) => L.divIcon({
  className: 'delivery-truck-divicon',
  html: `
    <div style="position: relative; transform: translate(-50%, -50%); cursor: pointer; z-index: 1000; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <!-- Glowing Animated Radar Halo (Only when en route, not when delivered) -->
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

      <!-- Truck Badge -->
      <div style="
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: ${isDelivered ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : (isStopped ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)')};
        border: 2.5px solid #ffffff;
        box-shadow: 0 8px 20px ${isDelivered ? 'rgba(16, 185, 129, 0.45)' : 'rgba(2, 132, 199, 0.4)'};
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

      <!-- Floating Live HUD Pill -->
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
        <span style="width: 6px; height: 6px; border-radius: 50%; background: ${isDelivered ? '#10b981' : (isStopped ? '#f59e0b' : '#10b981')}; box-shadow: 0 0 6px ${isStopped ? '#f59e0b' : '#10b981'};"></span>
        <span>${isDelivered ? '✅ Delivered' : (isStopped ? '🛑 Stopped' : speed)} • ${temp}°C</span>
      </div>
    </div>
  `,
  iconSize: [0, 0]
});

// Checkpoint Stop Icon
const createStopIcon = (stopNum, isPassed, isCurrent) => L.divIcon({
  className: 'checkpoint-stop-icon',
  html: `
    <div style="position: relative; transform: translate(-50%, -50%); cursor: pointer; font-family: sans-serif;">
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
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 4px;
      ">
        Stop ${stopNum}
      </div>
    </div>
  `,
  iconSize: [0, 0]
});

// COMPONENT TO FETCH AND RENDER REAL ROAD ROUTING (OSRM) WITH MULTI-STOP ANIMATED TRUCK
const RoadRoute = ({ shipment }) => {
  const [path, setPath] = useState([]);
  const [truckPos, setTruckPos] = useState(null);
  const [traversedIndex, setTraversedIndex] = useState(0);
  const [telemetry, setTelemetry] = useState({
    speed: '0 km/h',
    isStopped: false,
    activeLeg: 1,
    completedStops: 0,
    statusMsg: 'Ready at Origin',
    temp: (shipment.currentTemperature || 4.2).toFixed(1)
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

  // Compute intermediate stop coordinates along the polyline
  const waypoints = React.useMemo(() => {
    if (path.length < 2) return [];
    const points = [];
    for (let i = 1; i <= numStops; i++) {
      const frac = i / (numStops + 1);
      const idx = Math.floor((path.length - 1) * frac);
      points.push({
        stopNum: i,
        index: idx,
        coord: path[idx],
        name: `Checkpoint ${i}: Cold Transit Hub ${i}`
      });
    }
    return points;
  }, [path, numStops]);

  // Animation effect synced with global shipment time and stops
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
      const t = isDispatched ? elapsed : 0;
      const arrived = isDispatched && (elapsed >= cycleDuration);

      let currentPos = path[0];
      let currentIdx = 0;
      let isStopped = false;
      let activeLeg = 1;
      let completedStops = 0;
      let speedVal = '0 km/h';
      let statusMsg = 'Ready at Origin';

      if (!isDispatched) {
        currentPos = path[0];
        currentIdx = 0;
        isStopped = true;
        speedVal = '0 km/h';
        statusMsg = '📦 Pre-cooled at Origin';
      } else if (shipment.hasExcursion && !shipment.isRerouted) {
        // 🛑 HALT AT BREACHED STOP IMMEDIATELY! DO NOT PROCEED TO DESTINATION!
        const excStop = Math.max(1, Math.min(Math.max(1, numStops), shipment.excursionStop || (shipment.excursionDetails && shipment.excursionDetails.stopNum) || 1));
        const stopWp = (waypoints && waypoints.length > 0) ? (waypoints[excStop - 1] || waypoints[0]) : null;
        currentPos = stopWp ? stopWp.coord : path[0];
        currentIdx = stopWp ? stopWp.index : 0;
        isStopped = true;
        speedVal = '0 km/h';
        activeLeg = excStop;
        completedStops = excStop - 1;
        const stopTitle = stopWp?.name || `Checkpoint Stop ${excStop}`;
        statusMsg = `🛑 Intercepted at ${stopTitle} · Emergency Thermal Hold (${shipment.currentTemperature || 9.8}°C)`;
      } else if (arrived) {
        currentPos = path[path.length - 1];
        currentIdx = path.length - 1;
        isStopped = true;
        speedVal = '0 km/h';
        activeLeg = numLegs;
        completedStops = numStops;
        statusMsg = shipment.isRerouted ? '🏁 Delivered to Salvage Hub' : '🏁 Arrived at Destination';
      } else {
        for (let k = 0; k < numLegs; k++) {
          const legStart = k * (legDuration + dwellPerStop);
          const legMoveEnd = legStart + legDuration;
          const dwellEnd = legMoveEnd + dwellPerStop;

          if (t >= legStart && t < legMoveEnd) {
            activeLeg = k + 1;
            completedStops = k;
            isStopped = false;
            speedVal = `${Math.round(56 + Math.sin(t / 600) * 8)} km/h`;

            const legFrac = (t - legStart) / legDuration;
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
            statusMsg = `En route (Leg ${k + 1} of ${numLegs})`;
            break;
          }

          if (k < numStops && t >= legMoveEnd && t < dwellEnd) {
            activeLeg = k + 1;
            completedStops = k;
            isStopped = true;
            speedVal = '0 km/h';
            currentPos = waypoints[k].coord;
            currentIdx = waypoints[k].index;
            const remDwell = Math.ceil((dwellEnd - t) / 1000);
            statusMsg = `🛑 Stopped at Stop ${k + 1} (${remDwell}s)`;
            break;
          }
        }
      }

      setTruckPos(currentPos);
      setTraversedIndex(currentIdx);

      const baseTemp = shipment.currentTemperature || 4.2;
      const threshold = shipment.temperatureThreshold || 6.0;

      let liveTVal = baseTemp;
      if (shipment.hasExcursion || shipment.status === 'red') {
        liveTVal = 8.6 + Math.min(3.2, activeLeg * 0.75) + Math.sin(t / 1200) * 0.35;
      } else if (shipment.isRerouted) {
        liveTVal = 4.2 + Math.sin(t / 2000) * 0.25;
      } else {
        const stopHeatIngress = completedStops * 0.4;
        const dwellHeatIngress = isStopped ? 0.9 : 0;
        liveTVal = baseTemp + stopHeatIngress + dwellHeatIngress + Math.sin(t / 1600) * 0.25;
      }
      const liveT = liveTVal.toFixed(1);

      const dynamicRisk = (shipment.hasExcursion || shipment.status === 'red' || liveTVal > threshold)
        ? Math.min(0.96, Math.max(0.72, 0.65 + ((liveTVal - threshold) * 0.08) + (activeLeg * 0.05)))
        : Math.min(0.28, Math.max(0.026, 0.026 + (completedStops * 0.04)));

      setTelemetry({
        speed: speedVal,
        isStopped,
        activeLeg,
        completedStops,
        statusMsg,
        temp: liveT,
        riskScore: dynamicRisk.toFixed(3),
        isRerouted: shipment.isRerouted,
        rerouteDetails: shipment.rerouteDetails
      });

      if (isDispatched && !arrived && (!shipment.hasExcursion || shipment.isRerouted)) {
        animId = requestAnimationFrame(animate);
      }
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [path, shipment.createdAt, shipment.isDispatched, numStops, waypoints, shipment.hasExcursion, shipment.isRerouted, shipment.excursionStop]);

  if (path.length === 0) return null;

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
      {/* 3. Traversed / Active Path (Glow Cyan) */}
      <Polyline 
        positions={path.slice(0, Math.max(1, traversedIndex + 1))}
        pathOptions={{ 
          color: shipment.status === 'red' ? '#ef4444' : (shipment.status === 'amber' ? '#f59e0b' : '#06b6d4'),
          weight: 5,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round'
        }}
      />

      {/* Intermediate Checkpoint Stops */}
      {waypoints.map(wp => (
        <Marker
          key={`dash-stop-${wp.stopNum}`}
          position={wp.coord}
          icon={createStopIcon(
            wp.stopNum,
            telemetry.completedStops >= wp.stopNum,
            telemetry.isStopped && (telemetry.completedStops + 1 === wp.stopNum)
          )}
        >
          <Popup>
            <div style={{ textAlign: 'center' }}>
              <strong>🛑 Checkpoint Stop {wp.stopNum} of {numStops}</strong><br />
              {wp.name}<br />
              <span style={{ fontSize: '0.75rem', color: telemetry.completedStops >= wp.stopNum ? '#10b981' : '#f59e0b', fontWeight: 'bold' }}>
                {telemetry.completedStops >= wp.stopNum ? '✓ Audit Passed' : (telemetry.isStopped && telemetry.completedStops + 1 === wp.stopNum ? '⏳ Active Inspection' : 'Upcoming')}
              </span>
            </div>
          </Popup>
        </Marker>
      ))}

      {/* Animated Delivery Truck */}
      {truckPos && (
        <Marker 
          position={truckPos} 
          icon={createDeliveryTruckIcon(
            shipment.shipmentId,
            telemetry.isStopped,
            telemetry.speed,
            telemetry.temp
          )}
        >
          <Popup>
            <div style={{ minWidth: '180px', textAlign: 'left' }}>
              <strong>🚚 {shipment.shipmentId}</strong><br/>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{shipment.origin} → {shipment.destination}</span>
              <hr style={{ margin: '6px 0', border: 'none', borderTop: '1px solid #e2e8f0' }} />
              <div style={{ fontSize: '0.75rem' }}>
                <div>Status: <strong>{telemetry.statusMsg}</strong></div>
                <div>Temp: <strong>{telemetry.temp}°C</strong></div>
                <div>Speed: <strong>{telemetry.speed}</strong></div>
              </div>
            </div>
          </Popup>
        </Marker>
      )}
    </>
  );
};

// ── Famous Wholesale Markets & Cold Storage Hubs ──────────────────────────
const FAMOUS_MARKETS_COLD_HUBS = [
  {
    id: 'koyambedu',
    name: 'Koyambedu Wholesale Market Complex',
    city: 'Chennai',
    lat: 13.0694,
    lng: 80.1948,
    type: 'Mega Perishable Market & Cold Hub',
    capacity: '100,000 MT / Day',
    tempRange: '0°C to 4°C Multi-Chamber',
    icon: '🏢'
  },
  {
    id: 'yeshwanthpur',
    name: 'Yeshwanthpur APMC Yard & Cold Chain Hub',
    city: 'Bangalore',
    lat: 13.0238,
    lng: 77.5529,
    type: 'State Central Agro & Cold Depot',
    capacity: '45,000 MT Storage',
    tempRange: '2°C to 8°C Reefer Staging',
    icon: '🏬'
  },
  {
    id: 'mattuthavani',
    name: 'Mattuthavani Central Wholesale Market',
    city: 'Madurai',
    lat: 9.9392,
    lng: 78.1565,
    type: 'South Regional Agro Distribution Hub',
    capacity: '25,000 MT Cold Buffer',
    tempRange: '4°C to 6°C Pre-Cooling',
    icon: '🏪'
  },
  {
    id: 'azadpur',
    name: 'Azadpur Mandi Cold Chain Terminal',
    city: 'Delhi',
    lat: 28.7156,
    lng: 77.1772,
    type: "Asia's Largest Wholesale Produce Terminal",
    capacity: '120,000 MT Central Reefer',
    tempRange: '-2°C to 4°C Multi-Chamber',
    icon: '🏛️'
  },
  {
    id: 'vashi',
    name: 'Vashi APMC Market & Cold Logistics Terminal',
    city: 'Navi Mumbai',
    lat: 19.0768,
    lng: 73.0039,
    type: 'Port & Metro Cold Chain Logistics Gateway',
    capacity: '80,000 MT CA / Cold Store',
    tempRange: '0°C to 4°C Controlled Atmosphere',
    icon: '🚢'
  },
  {
    id: 'bowenpally',
    name: 'Bowenpally Agri Market (Solar Cold Store)',
    city: 'Hyderabad',
    lat: 17.4729,
    lng: 78.4862,
    type: 'State-of-the-Art Eco Cold Chain Terminal',
    capacity: '30,000 MT Solar-Assisted Cold',
    tempRange: '2°C to 6°C Fresh Produce',
    icon: '⚡'
  },
  {
    id: 'gultekdi',
    name: 'Gultekdi Market Yard & Reefer Terminal',
    city: 'Pune',
    lat: 18.4908,
    lng: 73.8686,
    type: 'Western Maharashtra Agro-Terminal',
    capacity: '35,000 MT Reefer Staging',
    tempRange: '0°C to 5°C Pre-Cooling',
    icon: '🍇'
  }
];


// ── Aesthetic Store & Cold Terminal Pin (Unified Vector Icon) ─────────────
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



const getStopCheckpointNames = (origin, destination, numStops) => {
  const o = (origin || '').toLowerCase();
  const d = (destination || '').toLowerCase();
  if (o.includes('chennai') && (d.includes('bangalore') || d.includes('bengaluru'))) {
    const list = ['Kanchipuram Cold Depot', 'Vellore Agro Logistics', 'Ambur Reefer Terminal', 'Hosur Border Depot'];
    return list.slice(0, numStops);
  }
  return Array.from({ length: numStops }, (_, i) => `Transit Checkpoint ${i + 1}`);
};

export default function Dashboard() {
  const [shipments, setShipments] = useState([]);
  const [rerouteTargetShipment, setRerouteTargetShipment] = useState(null);
  const [anomalies, setAnomalies] = useState([]);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [mapStyle, setMapStyle] = useState("streets");
  const [showHubs, setShowHubs] = useState(true);

  const load = async () => {
    try {
      const shps = await fetchShipments();
      const anom = await fetchAnomalies();
      
      setShipments(shps || []);
      setAnomalies(anom || []);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 5000);
    window.addEventListener('storage', load);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', load);
    };
  }, []);

  useEffect(() => {
    const ticker = setInterval(() => {
      setCurrentTime(Date.now());
    }, 100);
    return () => clearInterval(ticker);
  }, []);

  useEffect(() => {
    const cleanup = setInterval(async () => {
      const now = Date.now();
      const toDelete = shipments.filter(s => (now - s.createdAt) / 1000 >= 600);
      
      for (const s of toDelete) {
        await deleteShipment(s._id);
      }
      
      if (toDelete.length > 0) load();
    }, 2000);
    return () => clearInterval(cleanup);
  }, [shipments]);

  const handleReroute = async (id) => {
    try {
      await approveReroute(id);
      load();
    } catch (e) { alert('Failed to approve reroute'); }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: '24px', height: 'calc(100vh - 120px)' }}>
      
      <div className="glass-card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.2rem', margin: 0, color: 'var(--text-primary)' }}>📍 AI Logistics Command Center</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {/* Famous Hubs Toggle */}
            <button
              type="button"
              onClick={() => setShowHubs(v => !v)}
              style={{
                border: '1px solid rgba(23, 21, 19, 0.12)',
                borderRadius: '16px',
                padding: '4px 12px',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: showHubs ? '#df342f' : '#ffffff',
                color: showHubs ? 'white' : '#475569',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                transition: 'all 0.2s ease'
              }}
            >
              🏢 Cold Hubs {showHubs ? '✓' : ''}
            </button>

            {/* Esri Map Style Switcher */}
            <div style={{ display: 'flex', background: 'rgba(23, 21, 19, 0.04)', padding: '3px', borderRadius: '20px', border: '1px solid rgba(23, 21, 19, 0.12)' }}>
              <button
                type="button"
                onClick={() => setMapStyle('streets')}
                style={{
                  border: 'none',
                  borderRadius: '16px',
                  padding: '4px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: mapStyle === 'streets' ? '#df342f' : 'transparent',
                  color: mapStyle === 'streets' ? 'white' : '#475569',
                  transition: 'all 0.2s ease'
                }}
              >
                🛣️ Esri Streets
              </button>
              <button
                type="button"
                onClick={() => setMapStyle('satellite')}
                style={{
                  border: 'none',
                  borderRadius: '16px',
                  padding: '4px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: mapStyle === 'satellite' ? '#df342f' : 'transparent',
                  color: mapStyle === 'satellite' ? 'white' : '#475569',
                  transition: 'all 0.2s ease'
                }}
              >
                🛰️ Esri Satellite
              </button>
            </div>

            <div style={{ display: 'flex', gap: '12px', fontSize: '0.82rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-green)' }}></span> Safe</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-amber)' }}></span> Warning</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-red)' }}></span> Critical</span>
            </div>
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <MapContainer center={[20.5937, 78.9629]} zoom={5} style={{ height: '100%', width: '100%' }}>
            {mapStyle === 'streets' ? (
              <TileLayer 
                key="esri-streets"
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}" 
                attribution="Esri World Street Infrastructure"
              />
            ) : (
              <>
                <TileLayer 
                  key="esri-sat"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" 
                  attribution="Esri World Satellite Imagery"
                />
                <TileLayer 
                  key="esri-labels"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}" 
                />
              </>
            )}
            {shipments.filter(s => !s.isDelivered).map((s, idx) => (
              <React.Fragment key={`map-shp-${s._id || s.shipmentId}-${idx}`}>
                {s.originCoords && (
                  <Marker position={[s.originCoords.lat, s.originCoords.lng]} icon={s.isRerouted ? createStopIcon('🛑', false, true) : icons.green}>
                    <Popup>
                      <div style={{ textAlign: 'center' }}>
                        <strong>{s.isRerouted ? '🛑 Diversion Origin (Breach Stop)' : 'Departure Origin'}</strong><br/>
                        {s.origin}
                      </div>
                    </Popup>
                  </Marker>
                )}
                {s.destCoords && (
                  <Marker position={[s.destCoords.lat, s.destCoords.lng]} icon={new L.Icon({
                    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-grey.png',
                    iconSize: [25, 41],
                    iconAnchor: [12, 41],
                    popupAnchor: [1, -34],
                    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                    shadowSize: [41, 41]
                  })}>
                    <Popup>
                      <div style={{ textAlign: 'center' }}>
                        <strong>Destination</strong><br/>
                        {s.destination}
                      </div>
                    </Popup>
                  </Marker>
                )}
                <RoadRoute shipment={s} />
              </React.Fragment>
            ))}

            {/* Famous Wholesale Markets & Cold Hubs Markers */}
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

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', overflowY: 'auto' }}>
        {anomalies.length > 0 && (
          <div>
            <h3 style={{ marginBottom: '12px', color: 'var(--color-red)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={20} /> Action Required
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {anomalies.map((a, idx) => (
                <div key={`anom-${a._id || a.shipmentId}-${idx}`} className="glass-card" style={{ border: `1px solid var(--color-${a.status})`, padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <strong style={{ color: `var(--color-${a.status})` }}>{a.shipmentId}</strong>
                    <span style={{ fontWeight: 'bold' }}>{a.currentTemperature?.toFixed(1)}°C</span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                    {a.statusMessage}
                  </p>
                  
                  {a.status === 'red' && !a.isRerouted && (
                    <div style={{ marginTop: '12px' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-amber)', marginBottom: '8px', padding: '8px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '6px', border: '1px dashed var(--color-amber)' }}>
                        <strong>💡 AI Rescue Suggestion:</strong><br/>
                        Nearest District: {a.nearestDistrict?.name}<br/>
                        Distance: ~{a.nearestDistrict?.distance} km
                      </div>
                      <button className="btn btn-primary" style={{ width: '100%', fontSize: '0.82rem', fontWeight: 800, padding: '10px' }} onClick={() => setRerouteTargetShipment(a)}>
                        🚨 Emergency Reroute Console (Select Market)
                      </button>
                    </div>
                  )}

                  {a.isRerouted && (
                    <div style={{ fontSize: '0.85rem', color: 'var(--color-amber)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CheckCircle size={14} /> Reroute Approved
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ marginBottom: '0px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem' }}>
              <Navigation size={18} /> Active Fleet
            </h3>
            {shipments.filter(s => !s.isDelivered).length === 0 && (
              <div className="glass-card" style={{ padding: '16px', textAlign: 'center', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                <p style={{ margin: '0 0 10px 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  No active shipments in this browser session yet.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ fontSize: '0.8rem', padding: '7px 14px' }}
                  onClick={() => {
                    const now = Date.now();
                    const sample = [
                      {
                        _id: 'demo_milk',
                        shipmentId: 'SHP-MLK-1042',
                        producerName: 'Nilgiri Heritage Dairy',
                        goodsType: 'Pasteurized Whole Milk',
                        productClass: 'dairy',
                        origin: 'Coimbatore',
                        destination: 'Chennai',
                        originCoords: { lat: 11.0168, lng: 76.9558 },
                        destCoords: { lat: 13.0827, lng: 80.2707 },
                        currentLocation: { lat: 11.6643, lng: 78.1460 },
                        currentTemperature: 3.8,
                        currentHumidity: 82,
                        temperatureThreshold: 6.0,
                        status: 'green',
                        shelfLifeDays: 11.4,
                        spoilageConfidence: 8,
                        riskScore: 0.08,
                        createdAt: now - 120000,
                        isApproved: true,
                        isDispatched: true,
                        isDelivered: false
                      },
                      {
                        _id: 'demo_spinach',
                        shipmentId: 'SHP-SPN-2048',
                        producerName: 'GreenValley Fresh Farms',
                        goodsType: 'Organic Spinach',
                        productClass: 'leafy_greens',
                        origin: 'Chennai',
                        destination: 'Bangalore',
                        originCoords: { lat: 13.0827, lng: 80.2707 },
                        destCoords: { lat: 12.9716, lng: 77.5946 },
                        currentLocation: { lat: 12.9165, lng: 79.1325 },
                        currentTemperature: 9.2,
                        currentHumidity: 89,
                        temperatureThreshold: 6.0,
                        status: 'red',
                        shelfLifeDays: 2.3,
                        spoilageConfidence: 86,
                        riskScore: 0.86,
                        hasExcursion: true,
                        excursionStop: 2,
                        createdAt: now - 180000,
                        isApproved: true,
                        isDispatched: true,
                        isDelivered: false
                      }
                    ];
                    localStorage.setItem('cp_shipments', JSON.stringify(sample));
                    load();
                  }}
                >
                  Load Sample Demo Fleet
                </button>
              </div>
            )}
            {shipments.filter(s => !s.isDelivered).map((s, idx) => {
              const elapsed = currentTime - s.createdAt;
              const duration = 60000;
              const stopCount = Math.max(1, parseInt(s.plannedHandoffs) || 3);
              const excStop = s.hasExcursion ? Math.max(1, Math.min(stopCount, s.excursionStop || 1)) : 1;
              const stopProgress = Math.round((excStop / (stopCount + 1)) * 100);

              const progress = !s.isDispatched 
                ? 0 
                : (s.hasExcursion && !s.isRerouted) 
                  ? stopProgress 
                  : Math.min(100, (elapsed / duration) * 100);

              const statusLabel = !s.isDispatched 
                ? 'Waiting for Dispatch' 
                : (s.hasExcursion && !s.isRerouted)
                  ? `🛑 Halted at Stop ${excStop} (Thermal Breach)`
                  : (s.isRerouted 
                      ? (progress >= 100 ? 'Arrived at Salvage Hub' : 'En Route to Salvage Hub') 
                      : (progress >= 100 ? 'Arrived - Pending Verification' : 'In Transit'));
              
              return (
                <div key={`active-fleet-${s._id || s.shipmentId}-${idx}`} className="glass-card" style={{ padding: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                    <Link to={`/shipment/${s.shipmentId}`} style={{ textDecoration: 'none', color: 'inherit', flex: 1 }}>
                      <div>
                        <h4 style={{ margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {s.shipmentId}
                        </h4>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{s.origin} → {s.destination}</span>
                      </div>
                    </Link>
                    <StatusBadge status={s.status} />
                  </div>
                  
                  <div style={{ marginBottom: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    <span style={{ color: (s.hasExcursion && !s.isRerouted) ? '#dc2626' : 'inherit', fontWeight: (s.hasExcursion && !s.isRerouted) ? 800 : 500 }}>
                      {statusLabel}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: 800 }}>{Math.round(progress)}%</span>
                      <button
                        type="button"
                        onClick={async () => { await restartShipmentTransit(s.shipmentId); load(); }}
                        className="btn btn-outline"
                        style={{ padding: '2px 7px', fontSize: '0.62rem', fontWeight: 700, borderRadius: '6px' }}
                        title="Restart transit simulation to watch vehicle drive from Origin through all stops"
                      >
                        🔁 Restart Route
                      </button>
                    </div>
                  </div>
                  <div style={{ height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${progress}%`, background: (s.hasExcursion && !s.isRerouted) ? '#dc2626' : (progress >= 100 ? 'var(--color-green)' : 'var(--color-accent)'), transition: 'width 0.1s linear' }} />
                  </div>

                  {/* ── INTERACTIVE INDIVIDUAL STOPS TEMPERATURE & RISK CONTROLLER ── */}
                  <div style={{ marginTop: '12px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        🛑 Checkpoint Stops ({parseInt(s.plannedHandoffs) || 3} Stops)
                      </span>
                      <span style={{ fontSize: '0.62rem', color: '#64748b' }}>
                        Limit: &lt; {s.temperatureThreshold || 6.0}°C
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {(() => {
                        const stopCount = Math.max(1, Math.min(6, parseInt(s.plannedHandoffs) || 3));
                        const stopNames = getStopCheckpointNames(s.origin, s.destination, stopCount);
                        const stopTemps = s.stopTemperatures || {};

                        return Array.from({ length: stopCount }, (_, idx) => {
                          const stopNum = idx + 1;
                          const stopName = stopNames[idx] || `Checkpoint ${stopNum}`;
                          const curTemp = stopTemps[stopNum] !== undefined ? stopTemps[stopNum] : Number((s.currentTemperature || 4.2).toFixed(1));
                          const isBreached = curTemp > (s.temperatureThreshold || 6.0);

                          return (
                            <div
                              key={stopNum}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                background: isBreached ? '#fff5f5' : '#ffffff',
                                border: isBreached ? '1px solid #fca5a5' : '1px solid #e2e8f0',
                                borderRadius: '8px',
                                padding: '6px 8px',
                                fontSize: '0.7rem'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                                <span style={{ width: '18px', height: '18px', borderRadius: '50%', background: isBreached ? '#dc2626' : '#0284c7', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.58rem', fontWeight: 800, flexShrink: 0 }}>
                                  {stopNum}
                                </span>
                                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  <div style={{ fontWeight: 700, color: isBreached ? '#dc2626' : '#1e293b', fontSize: '0.68rem' }}>
                                    {stopName}
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                <span style={{ fontWeight: 800, color: isBreached ? '#dc2626' : '#15803d', fontSize: '0.72rem', minWidth: '38px', textAlign: 'right' }}>
                                  {curTemp}°C
                                </span>
                                <button
                                  type="button"
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    const stopInfo = getCorridorStopInfo(s, stopNum, stopCount);
                                    await updateStopTemperature(s.shipmentId, stopNum, 3.8, stopName, [stopInfo.lat, stopInfo.lng]);
                                    load();
                                  }}
                                  className="btn"
                                  style={{
                                    padding: '2px 5px',
                                    fontSize: '0.58rem',
                                    fontWeight: 700,
                                    background: !isBreached ? '#dcfce7' : '#ffffff',
                                    color: !isBreached ? '#15803d' : '#64748b',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '4px'
                                  }}
                                  title="Set Stop to safe 3.8°C"
                                >
                                  ❄️ Safe
                                </button>
                                <button
                                  type="button"
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    const stopInfo = getCorridorStopInfo(s, stopNum, stopCount);
                                    await updateStopTemperature(s.shipmentId, stopNum, 9.8, stopName, [stopInfo.lat, stopInfo.lng]);
                                    load();
                                  }}
                                  className="btn"
                                  style={{
                                    padding: '2px 5px',
                                    fontSize: '0.58rem',
                                    fontWeight: 800,
                                    background: isBreached ? '#dc2626' : '#fee2e2',
                                    color: isBreached ? '#ffffff' : '#b91c1c',
                                    border: '1px solid #fca5a5',
                                    borderRadius: '4px'
                                  }}
                                  title={`Trigger thermal breach at ${stopName}`}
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

                  {/* Manager Fleet Actions: Reroute or Induce Breach */}
                  <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {s.isRerouted ? (
                      <div style={{ padding: '6px 10px', background: 'rgba(223, 52, 47, 0.06)', border: '1px solid rgba(223, 52, 47, 0.2)', borderRadius: '8px', fontSize: '0.68rem', color: '#b91c1c' }}>
                        <strong>🚨 Rerouted:</strong> {s.rerouteDetails?.scope === 'partial' ? `Partial ${s.rerouteDetails?.spoiledPercentage}% Salvage` : '100% Shift'} → {s.rerouteDetails?.divertedToHub || s.destination}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => setRerouteTargetShipment(s)}
                          className="btn btn-outline"
                          style={{ flex: 1, fontSize: '0.7rem', padding: '5px 8px', fontWeight: 700 }}
                        >
                          🔄 Reroute
                        </button>
                        <button
                          type="button"
                          onClick={async () => { await induceExcursion(s.shipmentId); load(); }}
                          className="btn"
                          style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', fontSize: '0.7rem', padding: '5px 8px', fontWeight: 700, borderRadius: '9999px' }}
                          title="Simulate heat breach between stops"
                        >
                          ⚡ Breach
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {shipments.filter(s => s.isDelivered).length > 0 && (
              <>
                <h3 style={{ marginTop: '20px', marginBottom: '0px', color: 'var(--color-green)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem' }}>
                  <CheckCircle size={18} /> Delivered Orders
                </h3>
                {shipments.filter(s => s.isDelivered).map((s, idx) => (
                  <div key={`delivered-${s._id || s.shipmentId}-${idx}`} className="glass-card" style={{ padding: '16px', borderLeft: '4px solid var(--color-green)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Link to={`/shipment/${s.shipmentId}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                        <h4 style={{ margin: 0 }}>{s.shipmentId}</h4>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Delivered to {s.destination}</span>
                      </Link>
                      <button onClick={() => deleteShipment(s._id).then(() => load())} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
      </div>
    </div>

    {/* ── EMERGENCY REROUTE CONSOLE MODAL ── */}
    {rerouteTargetShipment && (
      <RerouteModal
        isOpen={Boolean(rerouteTargetShipment)}
        onClose={() => setRerouteTargetShipment(null)}
        shipment={rerouteTargetShipment}
        onRerouted={() => {
          load();
          setRerouteTargetShipment(null);
        }}
      />
    )}
  </div>
  );
}
