import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import { Activity, Thermometer, Droplets, Navigation, Shield, Clock, MapPin, Truck } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet Default Markers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Fallback City Coordinates
const CITY_COORDS = {
  chennai: { lat: 13.0827, lng: 80.2707 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.0760, lng: 72.8777 },
  delhi: { lat: 28.7041, lng: 77.1025 },
  hyderabad: { lat: 17.3850, lng: 78.4867 },
  pune: { lat: 18.5204, lng: 73.8567 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  madurai: { lat: 9.9252, lng: 78.1198 }
};

// Delivery App Reefer Truck SVG DivIcon
const createDeliveryTruckIcon = (label, isStopped, speed, temp) => L.divIcon({
  className: 'live-truck-divicon',
  html: `
    <div style="position: relative; transform: translate(-50%, -50%); cursor: pointer; z-index: 1000; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <!-- Glowing Animated Radar Halo -->
      <div style="
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: ${isStopped ? 'rgba(245, 158, 11, 0.28)' : 'rgba(2, 132, 199, 0.32)'};
        box-shadow: 0 0 0 0 ${isStopped ? 'rgba(245, 158, 11, 0.6)' : 'rgba(2, 132, 199, 0.7)'};
        animation: deliveryRadarWave 2s infinite ease-out;
        pointer-events: none;
      "></div>

      <!-- Truck Badge -->
      <div style="
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: ${isStopped ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'};
        border: 2.5px solid #ffffff;
        box-shadow: 0 8px 20px rgba(2, 132, 199, 0.4);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
          <path d="M15 18H9"/>
          <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14v10h1"/>
          <circle cx="17" cy="18" r="2" fill="#ffffff"/>
          <circle cx="7" cy="18" r="2" fill="#ffffff"/>
        </svg>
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
        <span style="width: 6px; height: 6px; border-radius: 50%; background: ${isStopped ? '#f59e0b' : '#10b981'}; box-shadow: 0 0 6px ${isStopped ? '#f59e0b' : '#10b981'};"></span>
        <span>${isStopped ? '🛑 Stopped' : speed} • ${temp}°C</span>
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

const createOriginIcon = (label) => L.divIcon({
  className: 'origin-marker-icon',
  html: `
    <div style="position: relative; transform: translate(-50%, -100%); cursor: pointer;">
      <div style="width: 32px; height: 32px; border-radius: 10px 10px 10px 2px; transform: rotate(-45deg); background: linear-gradient(135deg, #10b981 0%, #059669 100%); border: 2.5px solid #ffffff; box-shadow: 0 6px 14px rgba(16,185,129,0.4); display: flex; align-items: center; justify-content: center;">
        <span style="transform: rotate(45deg); color: white; font-size: 13px; font-weight: 900;">A</span>
      </div>
    </div>
  `,
  iconSize: [0, 0]
});

const createDestIcon = (label) => L.divIcon({
  className: 'dest-marker-icon',
  html: `
    <div style="position: relative; transform: translate(-50%, -100%); cursor: pointer;">
      <div style="width: 32px; height: 32px; border-radius: 10px 10px 10px 2px; transform: rotate(-45deg); background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%); border: 2.5px solid #ffffff; box-shadow: 0 6px 14px rgba(239,68,68,0.4); display: flex; align-items: center; justify-content: center;">
        <span style="transform: rotate(45deg); color: white; font-size: 13px; font-weight: 900;">B</span>
      </div>
    </div>
  `,
  iconSize: [0, 0]
});

export default function LiveRouteMap({ shipment, height = '450px' }) {
  const [path, setPath] = useState([]);
  const [truckPos, setTruckPos] = useState(null);
  const [traversedIndex, setTraversedIndex] = useState(0);
  const [mapStyle, setMapStyle] = useState('streets');
  const [telemetry, setTelemetry] = useState({
    speed: '0 km/h',
    isStopped: false,
    activeLeg: 1,
    completedStops: 0,
    statusMsg: 'Pre-cooled at Origin Depot',
    temp: (shipment?.currentTemperature || 4.2).toFixed(1),
    humidity: String(shipment?.currentHumidity || 88),
    eta: '45 mins'
  });

  const numStops = Math.max(1, Math.min(8, parseInt(shipment?.plannedHandoffs) || 3));

  const originCoords = useMemo(() => {
    if (shipment?.originCoords?.lat) return shipment.originCoords;
    const key = shipment?.origin?.toLowerCase();
    return CITY_COORDS[key] || { lat: 13.0827, lng: 80.2707 };
  }, [shipment]);

  const destCoords = useMemo(() => {
    if (shipment?.destCoords?.lat) return shipment.destCoords;
    const key = (shipment?.isRerouted ? shipment.rerouteDestination : shipment?.destination)?.toLowerCase();
    return CITY_COORDS[key] || { lat: 12.9716, lng: 77.5946 };
  }, [shipment]);

  // Fetch real OSRM driving route
  useEffect(() => {
    if (!originCoords || !destCoords) return;
    const getRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${originCoords.lng},${originCoords.lat};${destCoords.lng},${destCoords.lat}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.routes && data.routes[0]) {
          const coords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
          setPath(coords);
          setTruckPos(coords[0]);
        }
      } catch (e) {
        const fallback = [[originCoords.lat, originCoords.lng], [destCoords.lat, destCoords.lng]];
        setPath(fallback);
        setTruckPos(fallback[0]);
      }
    };
    getRoute();
  }, [originCoords, destCoords]);

  // Checkpoints along polyline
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
        name: `Checkpoint ${i}: Cold Transit Hub`
      });
    }
    return points;
  }, [path, numStops]);

  // Animation synced with intermediate stop pauses
  useEffect(() => {
    if (path.length < 2) return;

    let animId;
    const animate = () => {
      const elapsed = Date.now() - (shipment?.createdAt || (Date.now() - 1000));
      const cycleDuration = 60000;
      const dwellPerStop = 4000;
      const totalDwell = numStops * dwellPerStop;
      const totalMovingTime = Math.max(12000, cycleDuration - totalDwell);
      const numLegs = numStops + 1;
      const legDuration = totalMovingTime / numLegs;

      const isDispatched = shipment?.isDispatched !== false;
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
      } else if (arrived) {
        currentPos = path[path.length - 1];
        currentIdx = path.length - 1;
        isStopped = true;
        speedVal = '0 km/h';
        activeLeg = numLegs;
        completedStops = numStops;
        statusMsg = '🏁 Arrived at Destination';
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
            statusMsg = `En route to ${k < numStops ? `Stop ${k + 1}` : (shipment?.destination || 'Destination')} (Leg ${k + 1} of ${numLegs})`;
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
            statusMsg = `🛑 Stopped at Checkpoint ${k + 1} (${remDwell}s)`;
            break;
          }
        }
      }

      setTruckPos(currentPos);
      setTraversedIndex(currentIdx);

      const baseTemp = shipment?.currentTemperature || 4.2;
      const liveT = (baseTemp + Math.sin(t / 1600) * 0.35 + Math.cos(t / 4200) * 0.15).toFixed(1);
      const remSeconds = Math.max(0, Math.floor((cycleDuration - t) / 1000));
      const eta = remSeconds > 0 ? `${Math.ceil(remSeconds * 1.5)} mins` : 'Arrived';

      setTelemetry({
        speed: speedVal,
        isStopped,
        activeLeg,
        numLegs,
        completedStops,
        statusMsg,
        temp: liveT,
        humidity: String(shipment?.currentHumidity || 88),
        eta
      });

      if (isDispatched && !arrived) {
        animId = requestAnimationFrame(animate);
      }
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [path, shipment?.createdAt, shipment?.isDispatched, numStops, waypoints]);

  const mapCenter = path.length > 0 ? path[Math.floor(path.length / 2)] : [originCoords.lat, originCoords.lng];

  return (
    <div style={{ position: 'relative', width: '100%', height, borderRadius: '16px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 8px 24px rgba(0,0,0,0.06)' }}>
      
      {/* Top Map Controls */}
      <div style={{ position: 'absolute', top: '14px', left: '14px', zIndex: 1000, display: 'flex', gap: '8px', alignItems: 'center' }}>
        <div style={{ background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(8px)', padding: '6px 14px', borderRadius: '30px', fontSize: '0.72rem', fontWeight: 800, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', display: 'inline-block', boxShadow: '0 0 6px #10b981' }}></span>
          LIVE ROUTE TRACKER
        </div>

        <div style={{ background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(8px)', borderRadius: '30px', padding: '2px', display: 'flex', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
          <button
            type="button"
            onClick={() => setMapStyle('streets')}
            style={{
              border: 'none',
              padding: '5px 10px',
              borderRadius: '20px',
              fontSize: '0.68rem',
              fontWeight: 700,
              cursor: 'pointer',
              background: mapStyle === 'streets' ? '#0284c7' : 'transparent',
              color: mapStyle === 'streets' ? 'white' : '#475569'
            }}
          >
            Streets
          </button>
          <button
            type="button"
            onClick={() => setMapStyle('satellite')}
            style={{
              border: 'none',
              padding: '5px 10px',
              borderRadius: '20px',
              fontSize: '0.68rem',
              fontWeight: 700,
              cursor: 'pointer',
              background: mapStyle === 'satellite' ? '#0284c7' : 'transparent',
              color: mapStyle === 'satellite' ? 'white' : '#475569'
            }}
          >
            Satellite
          </button>
        </div>
      </div>

      {/* Floating Telemetry HUD Mini Card */}
      <div style={{
        position: 'absolute',
        bottom: '16px',
        left: '16px',
        zIndex: 1000,
        background: 'rgba(15, 23, 42, 0.94)',
        backdropFilter: 'blur(12px)',
        borderRadius: '12px',
        border: '1px solid rgba(255,255,255,0.15)',
        boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
        padding: '12px 16px',
        color: '#ffffff',
        maxWidth: '380px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#38bdf8' }}>
            {telemetry.statusMsg}
          </span>
          <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>ETA: {telemetry.eta}</span>
        </div>
        <div style={{ display: 'flex', gap: '14px', fontSize: '0.72rem' }}>
          <div>🌡️ Temp: <strong style={{ color: '#34d399' }}>{telemetry.temp}°C</strong></div>
          <div>⚡ Speed: <strong>{telemetry.speed}</strong></div>
          <div>🛑 Stop: <strong>{telemetry.completedStops}/{numStops}</strong></div>
        </div>
      </div>

      <MapContainer center={mapCenter} zoom={6} style={{ height: '100%', width: '100%' }}>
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

        {/* Casing Outline */}
        {path.length > 0 && (
          <Polyline
            positions={path}
            pathOptions={{ color: '#0f172a', weight: 8, opacity: 0.16, lineCap: 'round', lineJoin: 'round' }}
          />
        )}

        {/* Planned Route */}
        {path.length > 0 && (
          <Polyline
            positions={path}
            pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.38, lineCap: 'round', lineJoin: 'round' }}
          />
        )}

        {/* Traversed Neon Trail */}
        {path.length > 0 && (
          <Polyline
            positions={path.slice(0, Math.max(1, traversedIndex + 1))}
            pathOptions={{ color: '#06b6d4', weight: 5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }}
          />
        )}

        {/* Origin Marker */}
        {path.length > 0 && (
          <Marker position={path[0]} icon={createOriginIcon(shipment?.origin || 'Origin')}>
            <Popup><strong>Origin:</strong> {shipment?.origin}</Popup>
          </Marker>
        )}

        {/* Checkpoint Stops */}
        {waypoints.map(wp => (
          <Marker
            key={`detail-stop-${wp.stopNum}`}
            position={wp.coord}
            icon={createStopIcon(
              wp.stopNum,
              telemetry.completedStops >= wp.stopNum,
              telemetry.isStopped && (telemetry.completedStops + 1 === wp.stopNum)
            )}
          >
            <Popup>
              <strong>🛑 Checkpoint Stop {wp.stopNum} of {numStops}</strong><br />
              {wp.name}
            </Popup>
          </Marker>
        ))}

        {/* Destination Marker */}
        {path.length > 0 && (
          <Marker position={path[path.length - 1]} icon={createDestIcon(shipment?.destination || 'Destination')}>
            <Popup><strong>Destination:</strong> {shipment?.destination}</Popup>
          </Marker>
        )}

        {/* Animated Delivery Truck */}
        {truckPos && (
          <Marker
            position={truckPos}
            icon={createDeliveryTruckIcon(
              shipment?.shipmentId,
              telemetry.isStopped,
              telemetry.speed,
              telemetry.temp
            )}
          />
        )}
      </MapContainer>
    </div>
  );
}

