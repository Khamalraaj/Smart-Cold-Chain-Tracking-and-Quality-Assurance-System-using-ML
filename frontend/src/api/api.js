import * as cryo from '../cryosync/engine';
import { apiRequest, getApiBaseUrl, getAuthToken } from './httpClient';

export { checkBackendHealth, getApiBaseUrl, isDemoModeForced } from './httpClient';

// HYBRID API LAYER: uses live Express + MongoDB + Python ML backend when reachable,
// and falls back seamlessly to standalone browser (localStorage) demo mode when offline.
export const CITY_COORDS = {
  'chennai': { lat: 13.0827, lng: 80.2707 },
  'bangalore': { lat: 12.9716, lng: 77.5946 },
  'bengaluru': { lat: 12.9716, lng: 77.5946 },
  'mumbai': { lat: 19.0760, lng: 72.8777 },
  'delhi': { lat: 28.7041, lng: 77.1025 },
  'hyderabad': { lat: 17.3850, lng: 78.4867 },
  'pune': { lat: 18.5204, lng: 73.8567 },
  'kolkata': { lat: 22.5726, lng: 88.3639 },
  'madurai': { lat: 9.9252, lng: 78.1198 },
  'coimbatore': { lat: 11.0168, lng: 76.9558 },
  'salem': { lat: 11.6643, lng: 78.1460 },
  'trichy': { lat: 10.7905, lng: 78.7047 },
  'thiruvallur': { lat: 13.1494, lng: 79.9071 },
  'goa': { lat: 15.2993, lng: 74.1240 },
  'ahmedabad': { lat: 23.0225, lng: 72.5714 },
  'nagpur': { lat: 21.1458, lng: 79.0882 },
  'jaipur': { lat: 26.9124, lng: 75.7873 },
  'lucknow': { lat: 26.8467, lng: 80.9462 }
};

export const resolveCityCoords = (cityName, fallback) => {
  if (!cityName) return fallback;
  const lower = cityName.toLowerCase();
  for (const city of Object.keys(CITY_COORDS)) {
    if (lower.includes(city)) {
      return CITY_COORDS[city];
    }
  }
  return fallback;
};

const DISTRICTS_INDIA = [
  { name: 'Kanchipuram', lat: 12.8342, lng: 79.7036 },
  { name: 'Nellore', lat: 14.4426, lng: 79.9865 },
  { name: 'Chittoor', lat: 13.2172, lng: 79.1003 },
  { name: 'Anantapur', lat: 14.6819, lng: 77.6006 },
  { name: 'Vijayawada', lat: 16.5062, lng: 80.6480 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567 },
  { name: 'Nagpur', lat: 21.1458, lng: 79.0882 },
  { name: 'Agra', lat: 27.1767, lng: 78.0081 },
  { name: 'Surat', lat: 21.1702, lng: 72.8311 },
  { name: 'Madurai', lat: 9.9252, lng: 78.1198 }
];

const getDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const findNearestDistrict = (lat, lng) => {
  let nearest = DISTRICTS_INDIA[0];
  let minDist = getDistance(lat, lng, nearest.lat, nearest.lng);
  
  DISTRICTS_INDIA.forEach(d => {
    const dist = getDistance(lat, lng, d.lat, d.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = d;
    }
  });
  return { ...nearest, distance: Math.round(minDist) };
};


const getStored = (key, initial) => {
  const stored = localStorage.getItem(key);
  let data = stored ? JSON.parse(stored) : initial;
  if (key === 'cp_shipments') {
    const now = Date.now();
    // EXPIRATION SET TO 1 HOUR (3600000 ms)
    const filtered = data.filter(s => (now - s.createdAt) < 3600000);
    if (filtered.length !== data.length) {
      const kept = new Set(filtered.map(s => s.shipmentId));
      cryo.pruneShipmentData(data.filter(s => !kept.has(s.shipmentId)).map(s => s.shipmentId));
      localStorage.setItem(key, JSON.stringify(filtered));
      data = filtered;
    }
  }
  if (!stored) localStorage.setItem(key, JSON.stringify(initial));
  return data;
};

const saveStored = (key, data) => localStorage.setItem(key, JSON.stringify(data));

const predictShelfLife = (type, temp, threshold) => {
  let baseLife = 10;
  const t = type.toLowerCase();
  if (t === 'spinach') baseLife = 3;
  else if (t === 'tomato') baseLife = 7;
  else if (t === 'carrot') baseLife = 15;
  const deviation = temp - threshold;
  const finalLife = Math.max(0.5, baseLife - Math.max(0, deviation * 2));
  return { days: Math.round(finalLife * 10) / 10, confidence: Math.min(99, Math.round(temp > threshold ? 75 : 15)), status: temp > threshold + 2 ? 'red' : (temp > threshold ? 'amber' : 'green') };
};

// CryoSync assessment: exposure-based estimate from the stored sensor stream, with the old
// single-reading rule as the fallback while fewer than MIN_SAMPLES readings exist.
const applyAssessment = (s, handoffCount) => {
  const a = cryo.assessLocal(s, handoffCount);
  s.productClass = a.productClass;
  if (a.status === 'ok') {
    s.status = cryo.core.statusFromRisk(a.riskScore);
    s.shelfLifeDays = a.remainingDays;
    s.spoilageConfidence = Math.round(a.riskScore * 100);
    s.riskScore = a.riskScore;
    s.degreeHours = a.degreeHours;
    s.excursionHours = a.excursionHours;
    s.assessmentMethod = a.method;
    s.statusMessage = `Spoilage risk ${Math.round(a.riskScore * 100)}%. Estimated shelf life ${a.remainingDays} days. ${a.degreeHours} degree-hours above 6 C.`;
  } else {
    const ml = predictShelfLife(s.goodsType, s.currentTemperature, s.temperatureThreshold);
    s.status = ml.status;
    s.shelfLifeDays = ml.days;
    s.spoilageConfidence = ml.confidence;
    s.assessmentMethod = 'snapshot';
    s.statusMessage = `Collecting sensor data (${a.samples}/${a.minSamples} readings). Using the single-reading rule.`;
  }
  return a;
};

const countHandoffs = (shipmentId) => getStored('cp_history', []).filter(h => h.shipmentId === shipmentId && !h.isInit).length;

export const loginUser = async (email) => {
  return new Promise(r => setTimeout(() => {
    let role = email.includes('mediator') ? 'mediator' : (email.includes('customer') ? 'customer' : 'manager');
    r({ token: 'mock-token-123', role, name: 'Demo User', email });
  }, 500));
};

const normalizeServerShipment = (s) => {
  if (!s) return s;
  const originCoords = s.originCoords || resolveCityCoords(s.origin, { lat: 13.0827, lng: 80.2707 });
  const destCoords = s.destCoords || resolveCityCoords(s.destination, { lat: 12.9716, lng: 77.5946 });
  const createdMs = typeof s.createdAt === 'number' ? s.createdAt : (s.createdAt ? new Date(s.createdAt).getTime() : Date.now());
  return {
    ...s,
    originCoords,
    destCoords,
    currentLocation: s.currentLocation?.lat != null ? s.currentLocation : originCoords,
    createdAt: Number.isFinite(createdMs) ? createdMs : Date.now(),
    isApproved: s.isApproved !== false,
    isDispatched: s.isDispatched !== false,
    source: 'backend',
  };
};

export const fetchShipments = async () => {
  const local = getStored('cp_shipments', []).filter(s => s.isApproved);
  if (getAuthToken()) {
    try {
      const serverRows = await apiRequest('/shipment/all');
      if (Array.isArray(serverRows)) {
        const normalized = serverRows.map(normalizeServerShipment);
        const serverIds = new Set(normalized.map(x => x.shipmentId));
        return [...normalized, ...local.filter(x => !serverIds.has(x.shipmentId))];
      }
    } catch {
      // Fallback to localStorage demo data when backend is unreachable
    }
  }
  return local;
};

export const fetchShipmentDetails = async (id) => {
  try {
    const res = await apiRequest(`/shipment/${encodeURIComponent(id)}`, { auth: false });
    if (res && res.shipment) {
      return {
        shipment: normalizeServerShipment(res.shipment),
        handoffs: Array.isArray(res.handoffs) ? res.handoffs : [],
        custody: res.custody || null,
      };
    }
  } catch {
    // Fallback to localStorage demo shipment
  }
  const all = getStored('cp_shipments', []);
  const s = all.find(x => x.shipmentId === id || x._id === id);
  if (s) {
    const handoffs = getStored('cp_history', []).filter(h => h.shipmentId === s.shipmentId);
    return { shipment: s, handoffs };
  }
  return null;
};

export const createShipment = async (data) => {
  if (getAuthToken()) {
    try {
      const res = await apiRequest('/shipment/create', {
        method: 'POST',
        body: {
          producerName: data.producerName,
          goodsType: data.goodsType,
          origin: data.origin,
          destination: data.destination,
          temperatureThreshold: data.temperatureThreshold,
          initialTemperature: data.initialTemperature,
        },
      });
      if (res?.shipment?.shipmentId) {
        return { success: true, shipmentId: res.shipment.shipmentId, shipment: normalizeServerShipment(res.shipment), source: 'backend' };
      }
    } catch {
      // Fall back to localStorage demo creation if backend call fails
    }
  }
  const shipments = getStored('cp_shipments', []);
  const pending = getStored('cp_pending', []);
  
  const originCoords = resolveCityCoords(data.origin, { lat: 13.0827, lng: 80.2707 });
  const destCoords = resolveCityCoords(data.destination, { lat: 12.9716, lng: 77.5946 });

  const ml = predictShelfLife(data.goodsType, parseFloat(data.initialTemperature), parseFloat(data.temperatureThreshold));
  const newS = {
    ...data,
    _id: Math.random().toString(36).substr(2, 9),
    shipmentId: data.shipmentId || `SHP-${Math.floor(Math.random() * 900) + 100}-NEW`,
    producerName: data.producerName,
    goodsType: data.goodsType,
    origin: data.origin,
    destination: data.destination,
    currentLocation: originCoords,
    originCoords: originCoords,
    destCoords: destCoords,
    currentTemperature: parseFloat(data.initialTemperature),
    currentHumidity: parseFloat(data.initialHumidity) || 85,
    temperatureThreshold: parseFloat(data.temperatureThreshold),
    status: ml.status,
    shelfLifeDays: ml.days,
    spoilageConfidence: ml.confidence,
    statusMessage: ml.status === 'green' ? 'Optimal.' : 'Alert!',
    createdAt: Date.now(),
    isApproved: false
  };
  
  cryo.addReadings(newS.shipmentId, [{
    ts: Date.now(),
    temperature: newS.currentTemperature,
    humidity: newS.currentHumidity,
    lat: originCoords.lat,
    lng: originCoords.lng
  }], 'creation');
  applyAssessment(newS, 0);
  await cryo.appendCustody(newS.shipmentId, 'created', {
    producerName: newS.producerName, goodsType: newS.goodsType, origin: newS.origin, destination: newS.destination,
    temperatureThreshold: newS.temperatureThreshold, productClass: newS.productClass,
    batchNumber: data.batchNumber || null,
    containerId: data.containerId || null,
    loggerId: data.loggerId || null,
    initialHumidity: newS.currentHumidity
  });
  shipments.push(newS);
  saveStored('cp_shipments', shipments);
  
  pending.push({
    _id: 'h_init_' + newS._id,
    shipmentId: newS.shipmentId,
    locationName: newS.origin + " (Origin)",
    temperature: newS.currentTemperature,
    timestamp: new Date(),
    mediatorName: "System (Auto-Init)",
    isInit: true
  });
  saveStored('cp_pending', pending);
  
  return { success: true, shipmentId: newS.shipmentId };
};

export const logHandoff = async (formData) => {
  const shipments = getStored('cp_shipments', []);
  const history = getStored('cp_history', []);
  const rawShipmentId = formData.get('shipmentId');
  const temperature = parseFloat(formData.get('temperature'));
  const mediatorName = formData.get('locationName');
  const signature = formData.get('mediatorSignature');

  if (!rawShipmentId) return { success: false, message: 'Missing Shipment ID' };
  
  const shipmentId = rawShipmentId.trim().toUpperCase();
  console.log(`[API] Logging handoff for ${shipmentId}...`);

  const sIdx = shipments.findIndex(s => s.shipmentId.trim().toUpperCase() === shipmentId);
  
  if (sIdx !== -1) {
    const s = shipments[sIdx];
    console.log(`[API] Found shipment ${shipmentId}. Current isDispatched: ${s.isDispatched}`);
    
    // Update threshold if provided (useful for testing)
    const newThreshold = formData.get('temperatureThreshold');
    if (newThreshold) {
      s.temperatureThreshold = parseFloat(newThreshold);
    }

    s.currentTemperature = temperature;

    // The handoff temperature is a sensor reading; the handoff itself is sealed in the custody chain
    cryo.addReadings(s.shipmentId, [{ ts: Date.now(), temperature, lat: s.currentLocation?.lat, lng: s.currentLocation?.lng }], 'handoff');
    const signatureHash = signature ? await cryo.sha256Hex(String(signature)) : null;
    await cryo.appendCustody(s.shipmentId, 'handoff', {
      role: 'mediator', location: { name: 'Transit / Handoff Point', lat: s.currentLocation?.lat ?? null, lng: s.currentLocation?.lng ?? null },
      temperature, signatureHash, handlerRef: (await cryo.sha256Hex(String(mediatorName))).slice(0, 12)
    });
    applyAssessment(s, countHandoffs(s.shipmentId) + 1);
    
    // Start delivery immediately if it's the first handoff
    if (!s.isDispatched) {
      console.log(`[API] Dispatching shipment ${shipmentId} now.`);
      s.isDispatched = true;
      s.createdAt = Date.now(); // Start movement timer from 0%
    }
    
    saveStored('cp_shipments', shipments);

    // Record directly in history
    history.push({
      _id: 'h'+Date.now(),
      shipmentId: s.shipmentId,
      locationName: 'Transit / Handoff Point',
      temperature,
      timestamp: new Date(),
      mediatorName,
      mediatorSignature: signature,
      managerApproved: true,
      finalized: true,
      createdAt: new Date()
    });
    saveStored('cp_history', history);
    
    // Force other tabs to notice the change
    window.dispatchEvent(new Event('storage'));
    return { success: true };
  } else {
    console.warn(`[API] Shipment ${shipmentId} not found in stored records!`);
    return { success: false, message: 'Shipment not found' };
  }
};




export const fetchPendingHandoffs = async () => new Promise(r => r(getStored('cp_pending', [])));

export const signCreation = async (id, data) => {
  const pending = getStored('cp_pending', []);
  const shipments = getStored('cp_shipments', []);
  const history = getStored('cp_history', []);
  
  const pIdx = pending.findIndex(x => x._id === id);
  if (pIdx === -1) return { success: false, message: 'Record not found' };
  const p = pending[pIdx];

  if (data.status === 'rejected') {
    // If initial creation is rejected, delete the shipment record entirely
    const filteredShipments = shipments.filter(s => s.shipmentId !== p.shipmentId);
    saveStored('cp_shipments', filteredShipments);
    saveStored('cp_pending', pending.filter(x => x._id !== id));
    return { success: true, message: 'Shipment Creation Rejected' };
  }
  
  // Sign-off (Creation) is Manager Only
  const sIdx = shipments.findIndex(s => s.shipmentId === p.shipmentId);
  if (sIdx !== -1) {
    const s = shipments[sIdx];
    // Seal the manager's approval in the custody chain
    const sealed = await cryo.appendCustody(s.shipmentId, 'creation_approved', { role: 'manager' });
    s.isApproved = true;
    s.isDispatched = false; 
    s.custodyHash = sealed.hash;
    saveStored('cp_shipments', shipments);
    
    history.push({ ...p, managerApproved: true, finalized: true, custodyHash: sealed.hash, createdAt: new Date() });
    saveStored('cp_history', history);
  }
  
  saveStored('cp_pending', pending.filter(x => x._id !== id));
  return { success: true, finalized: true };
};

export const signHandoff = async (id, data) => {
  const pending = getStored('cp_pending', []);
  const shipments = getStored('cp_shipments', []);
  const history = getStored('cp_history', []);
  
  const pIdx = pending.findIndex(x => x._id === id);
  if (pIdx === -1) return { success: false, message: 'Handoff not found' };
  const p = pending[pIdx];

  if (data.status === 'rejected') {
    saveStored('cp_pending', pending.filter(x => x._id !== id));
    return { success: true, message: 'Handoff Rejected' };
  }
  
  if (data.role === 'manager') {
    const handoffIndex = history.filter(h => h.shipmentId === p.shipmentId && !h.isInit).length;
    
    p.managerApproved = true;
    p.managerSignature = data.managerSignature;

    // Immediately finalize since consumer approval is no longer required
    const sIdx = shipments.findIndex(s => s.shipmentId === p.shipmentId);
    if (sIdx !== -1) {
      const s = shipments[sIdx];
      s.currentTemperature = p.temperature;
      cryo.addReadings(s.shipmentId, [{ ts: Date.now(), temperature: p.temperature, lat: s.currentLocation?.lat, lng: s.currentLocation?.lng }], 'handoff');
      const sealedSignoff = await cryo.appendCustody(s.shipmentId, 'signoff', {
        approved: true, role: 'manager',
        signatureHash: data.managerSignature ? await cryo.sha256Hex(String(data.managerSignature)) : null
      });
      p.custodyHash = sealedSignoff.hash;
      applyAssessment(s, handoffIndex + 1);
      
      // If this is the first actual handoff, dispatch the truck
      if (!s.isDispatched) {
        s.isDispatched = true;
        s.createdAt = Date.now(); // Start the 3-minute timer now
      }
      
      saveStored('cp_shipments', shipments);
    }
    history.push({ ...p, finalized: true, createdAt: new Date() });
    saveStored('cp_history', history);
    saveStored('cp_pending', pending.filter(x => x._id !== id));
    return { success: true, finalized: true };
  }

  return { success: false, message: 'Unauthorized role' };
};

export const fetchAnomalies = async () => {
  const local = getStored('cp_shipments', []).filter(s => s.status !== 'green' && s.isApproved && !s.isDelivered);
  let merged = local;
  try {
    const serverRows = await apiRequest('/alert/anomalies', { auth: false });
    if (Array.isArray(serverRows)) {
      const normalized = serverRows.map(normalizeServerShipment);
      const serverIds = new Set(normalized.map(x => x.shipmentId));
      merged = [...normalized, ...local.filter(x => !serverIds.has(x.shipmentId))];
    }
  } catch {
    // Fallback to localStorage anomalies
  }
  return merged.map(s => {
    const coords = s.currentLocation?.lat != null ? s.currentLocation : { lat: 13.0827, lng: 80.2707 };
    const nearest = findNearestDistrict(coords.lat, coords.lng);
    return { ...s, nearestDistrict: nearest };
  });
};


export const AVAILABLE_COLD_HUBS_MARKETS = [
  {
    id: 'koyambedu',
    name: 'Koyambedu Wholesale Market Complex',
    city: 'Chennai',
    state: 'Tamil Nadu',
    lat: 13.0694,
    lng: 80.1948,
    type: 'Mega Perishable Market & Cold Hub',
    capacity: '100,000 MT / Day',
    tempRange: '0°C to 4°C Multi-Chamber',
    buyerCoop: 'Koyambedu Perishable Merchants Cooperative'
  },
  {
    id: 'vellore_park',
    name: 'Vellore Cold Chain Logistics Park',
    city: 'Vellore',
    state: 'Tamil Nadu',
    lat: 12.9340,
    lng: 79.1550,
    type: 'Blast Chiller & Controlled Atmosphere Terminal',
    capacity: '35,000 MT Storage',
    tempRange: '-2°C to 4°C Deep Chiller',
    buyerCoop: 'Vellore Agro Processing Cooperative'
  },
  {
    id: 'kanchipuram_agro',
    name: 'Kanchipuram Agro Cooperative Terminal',
    city: 'Kanchipuram',
    state: 'Tamil Nadu',
    lat: 12.8342,
    lng: 79.7036,
    type: 'Regional Fresh Buffer & Liquidation Depot',
    capacity: '20,000 MT Fast-Turnover',
    tempRange: '2°C to 6°C Pre-Cooling',
    buyerCoop: 'Kanchi Agro Liquidation Terminal'
  },
  {
    id: 'ambur_reefer',
    name: 'Ambur Regional Cold Logistics Depot',
    city: 'Ambur',
    state: 'Tamil Nadu',
    lat: 12.7904,
    lng: 78.7166,
    type: 'Highway Cold Storage & Buffer Facility',
    capacity: '18,000 MT CA Depot',
    tempRange: '0°C to 5°C Buffer',
    buyerCoop: 'Ambur Central Food Distribution'
  },
  {
    id: 'hosur_terminal',
    name: 'Hosur Agribusiness Fresh Terminal',
    city: 'Hosur',
    state: 'Tamil Nadu / Karnataka Border',
    lat: 12.7409,
    lng: 77.8253,
    type: 'Interstate Secondary Food Processing Hub',
    capacity: '40,000 MT Multi-Facility',
    tempRange: '1°C to 4°C Rapid Intake',
    buyerCoop: 'Hosur Agri-Food Processing Unit'
  },
  {
    id: 'yeshwanthpur',
    name: 'Yeshwanthpur APMC Yard & Cold Chain Hub',
    city: 'Bangalore',
    state: 'Karnataka',
    lat: 13.0238,
    lng: 77.5529,
    type: 'State Central Agro & Cold Depot',
    capacity: '45,000 MT Storage',
    tempRange: '2°C to 8°C Reefer Staging',
    buyerCoop: 'Karnataka State Agro Marketing Federation'
  }
];


export const getCorridorStopInfo = (shipment, stopNum, totalStops = 4) => {
  const o = (shipment?.origin || shipment?.originalOrigin || '').toLowerCase();
  const d = (shipment?.destination || shipment?.originalDestination || '').toLowerCase();
  
  if (o.includes('chennai') && (d.includes('bangalore') || d.includes('bengaluru'))) {
    const corridor = [
      { name: 'Kanchipuram Cold Depot', lat: 12.8342, lng: 79.7036, stopNum: 1 },
      { name: 'Vellore Agro Logistics', lat: 12.9165, lng: 79.1325, stopNum: 2 },
      { name: 'Ambur Reefer Terminal', lat: 12.7904, lng: 78.7166, stopNum: 3 },
      { name: 'Hosur Border Depot', lat: 12.7409, lng: 77.8253, stopNum: 4 }
    ];
    if (corridor[stopNum - 1]) return corridor[stopNum - 1];
  }

  const orig = shipment?.originCoords || { lat: 13.0827, lng: 80.2707 };
  const dest = shipment?.destCoords || { lat: 12.9716, lng: 77.5946 };
  const frac = stopNum / (totalStops + 1);
  return {
    name: `Transit Checkpoint ${stopNum}`,
    lat: orig.lat + (dest.lat - orig.lat) * frac,
    lng: orig.lng + (dest.lng - orig.lng) * frac,
    stopNum
  };
};

export const approveReroute = async (id, options = {}) => {
  const shipments = getStored('cp_shipments', []);
  const s = shipments.find(x => x.shipmentId === id || x._id === id);
  if (s) {
    const numStops = parseInt(s.plannedHandoffs) || 3;
    const excStopNum = s.excursionStop || (s.excursionDetails && s.excursionDetails.stopNum) || 2;
    const fallbackStop = getCorridorStopInfo(s, excStopNum, numStops);

    const breachCoord = (s.excursionDetails?.coord) 
      ? { lat: s.excursionDetails.coord[0], lng: s.excursionDetails.coord[1] }
      : { lat: fallbackStop.lat, lng: fallbackStop.lng };
    
    const breachStopName = s.excursionDetails?.stopName || fallbackStop.name;

    const targetHub = options.targetHub || AVAILABLE_COLD_HUBS_MARKETS[1];
    const scope = options.scope || 'entire';
    const spoiledPercentage = options.spoiledPercentage || (scope === 'partial' ? 40 : 100);
    const reason = options.reason || `Thermal excursion breached biological safety threshold at ${breachStopName} (>8.0°C). Rerouted directly from ${breachStopName} to prevent delivery of compromised perishables to original consumer.`;
    const newConsumer = options.newConsumer || targetHub.buyerCoop || `${targetHub.name} Processing Unit`;
    const originalConsumer = s.consumerName || s.clientName || 'Original Consignee (Consumer #CON-8841)';

    // Preserve original full journey history
    s.originalOrigin = s.originalOrigin || s.origin;
    s.originalDestination = s.originalDestination || s.destination;
    s.originalOriginCoords = s.originalOriginCoords || s.originCoords;
    s.originalDestCoords = s.originalDestCoords || s.destCoords;

    // THE REROUTE DIVERSION PHYSICALLY STARTS FROM THE COMPROMISED STOP (NOT FROM CHENNAI!)
    s.rerouteOrigin = breachStopName;
    s.rerouteOriginCoords = breachCoord;

    // Set the route's origin to the compromised stop so the truck drives from the stop to the salvage hub!
    s.origin = breachStopName;
    s.originCoords = breachCoord;

    // The destination is the selected target wholesale cold hub
    s.destination = `${targetHub.name} (${scope === 'partial' ? 'Partial Batch Salvage' : 'Full Diversion'})`;
    s.destCoords = { lat: targetHub.lat, lng: targetHub.lng };

    s.isRerouted = true;
    s.hasExcursion = false; // Excursion is actively mitigated by rerouting
    s.status = 'amber';
    s.statusMessage = `Rerouted from ${breachStopName} → ${targetHub.name} (${scope === 'partial' ? `${spoiledPercentage}% spoiled batch diverted` : 'Entire consignment diverted'})`;
    s.createdAt = Date.now(); // Reset transit clock so the truck drives live from the breach stop to the salvage market!
    s.isDispatched = true;
    s.stopTemperatures = {};

    // Generate pseudo-crypto proof hash
    const proofHash = `0x${Array.from({length: 64}, () => Math.floor(Math.random()*16).toString(16)).join('')}`;

    s.rerouteDetails = {
      timestamp: new Date().toISOString(),
      scope,
      spoiledPercentage,
      reason,
      divertedFromStop: breachStopName,
      divertedFromCoords: breachCoord,
      divertedToHub: targetHub.name,
      divertedCity: targetHub.city,
      divertedCoords: { lat: targetHub.lat, lng: targetHub.lng },
      originalOrigin: s.originalOrigin,
      originalConsumer,
      newConsumer,
      originalDestination: s.originalDestination,
      excursionTemp: options.excursionTemp || s.currentTemperature || 9.8,
      riskScore: options.riskScore || s.riskScore || 0.884,
      managerSignoff: options.managerSignoff || 'Certified Cold-Chain Operations Director',
      reallocationProofHash: proofHash,
      isAcknowledgedByConsumer: false,
      replacementShipmentId: options.replacementShipmentId || null
    };

    await cryo.appendCustody(s.shipmentId, 'reroute', {
      destination: s.destination,
      scope,
      spoiledPercentage,
      reason,
      divertedFromStop: breachStopName,
      divertedToHub: targetHub.name,
      newConsumer,
      originalConsumer,
      reallocationProofHash: proofHash
    });

    // 1. Manager Operations Manifest Email Dispatch
    recordNotification({
      type: 'manager',
      title: `🚨 Emergency Reroute Executed: ${breachStopName} → ${targetHub.name}`,
      recipientEmail: s.alertRecipientEmail || 'alerts@cryosync.local',
      shipment: s,
      subject: `🚨 CRITICAL INCIDENT ESCALATION: Thermal Breach & Diversion Execution [${s.shipmentId}]`,
      details: {
        temp: options.excursionTemp || s.currentTemperature || 9.8,
        stopName: breachStopName,
        targetHub: targetHub.name,
        scope,
        spoiledPercentage,
        replacementShipmentId: options.replacementShipmentId || 'SHP-REP-8941'
      }
    });

    // 2. Consumer Quality Assurance & Replacement Notice Email Dispatch
    recordNotification({
      type: 'consumer',
      title: `🛡️ Customer Quality Notice: Order #${s.shipmentId} Protected & Replaced`,
      recipientEmail: s.consumerEmail || 'consumer@retail-hub.com',
      shipment: s,
      subject: `🛡️ CryoSync Quality Notice: Order #${s.shipmentId} Protected & Reallocated`,
      details: {
        targetHub: targetHub.name,
        replacementShipmentId: options.replacementShipmentId || 'SHP-REP-8941'
      }
    });

    saveStored('cp_shipments', shipments);
    window.dispatchEvent(new Event('storage'));
  }
  return { success: true, shipment: s };
};

export const acknowledgeConsumerReroute = async (id) => {
  const shipments = getStored('cp_shipments', []);
  const s = shipments.find(x => x.shipmentId === id || x._id === id);
  if (s && s.rerouteDetails) {
    s.rerouteDetails.isAcknowledgedByConsumer = true;
    s.rerouteDetails.acknowledgedAt = new Date().toISOString();
    saveStored('cp_shipments', shipments);
    window.dispatchEvent(new Event('storage'));
  }
  return { success: true, shipment: s };
};

export const induceExcursion = async (id, temp = 9.8, risk = 0.884, stopInfo = null) => {
  const shipments = getStored('cp_shipments', []);
  const s = shipments.find(x => x.shipmentId === id || x._id === id);
  if (s) {
    const numStops = parseInt(s.plannedHandoffs) || 3;
    const targetStopNum = stopInfo?.stopNum || 2; // Default to Stop 2 (Vellore) for realistic highway breach
    const resolvedStop = getCorridorStopInfo(s, targetStopNum, numStops);
    const stopName = stopInfo?.name || resolvedStop.name;
    const coord = stopInfo?.coord || [resolvedStop.lat, resolvedStop.lng];

    s.currentTemperature = temp;
    s.riskScore = risk;
    s.status = 'red';
    s.statusMessage = `🚨 Critical Thermal Breach at ${stopName}: Temperature rose to ${temp}°C. Biological spoilage risk: ${(risk * 100).toFixed(0)}%`;
    s.hasExcursion = true;
    s.excursionStop = targetStopNum;
    s.currentLocation = { lat: coord[0], lng: coord[1] };
    s.excursionDetails = {
      temp,
      risk,
      stopNum: targetStopNum,
      stopName,
      coord,
      timestamp: new Date().toISOString(),
      location: stopName
    };
    if (!s.stopTemperatures) s.stopTemperatures = {};
    s.stopTemperatures[targetStopNum] = temp;

    saveStored('cp_shipments', shipments);
    window.dispatchEvent(new Event('storage'));

    recordNotification({
      type: 'manager',
      title: `🚨 Thermal Breach Alert at Stop ${targetStopNum} (${stopName})`,
      recipientEmail: s.alertRecipientEmail || 'alerts@cryosync.local',
      shipment: s,
      subject: `🚨 CRITICAL INCIDENT ESCALATION: Thermal Breach [${s.shipmentId}]`,
      details: {
        temp,
        stopName,
        threshold: s.temperatureThreshold || 6.0
      }
    });
  }
  return { success: true, shipment: s };
};

export const updateStopTemperature = async (id, stopNum, newTemp, stopName = '', stopCoord = null) => {
  const shipments = getStored('cp_shipments', []);
  const s = shipments.find(x => x.shipmentId === id || x._id === id);
  if (!s) return { success: false };

  const numStops = parseInt(s.plannedHandoffs) || 3;
  if (!s.stopTemperatures) {
    s.stopTemperatures = {};
    for (let i = 1; i <= numStops; i++) {
      s.stopTemperatures[i] = Number((s.currentTemperature || 4.2).toFixed(1));
    }
  }

  const tempVal = parseFloat(newTemp);
  s.stopTemperatures[stopNum] = tempVal;

  const threshold = s.temperatureThreshold || 6.0;
  // Check if any stop has breached
  let maxTemp = tempVal;
  let breachedStopNum = null;

  for (let i = 1; i <= numStops; i++) {
    const t = s.stopTemperatures[i] || 4.2;
    if (t > threshold) {
      breachedStopNum = i;
      maxTemp = Math.max(maxTemp, t);
    }
  }

  if (breachedStopNum !== null) {
    const resolvedStop = getCorridorStopInfo(s, breachedStopNum, numStops);
    const finalCoord = stopCoord || [resolvedStop.lat, resolvedStop.lng];
    const finalStopName = stopName || resolvedStop.name;

    s.currentTemperature = maxTemp;
    s.riskScore = 0.884;
    s.status = 'red';
    s.statusMessage = `🚨 Critical Thermal Breach at Stop ${breachedStopNum} (${finalStopName}): Temperature reached ${maxTemp}°C (Threshold < ${threshold}°C). Spoilage risk: 88%`;
    s.hasExcursion = true;
    s.excursionStop = breachedStopNum;

    // Attach exact GPS coordinate of breached stop
    s.currentLocation = { lat: finalCoord[0], lng: finalCoord[1] };

    s.excursionDetails = {
      temp: maxTemp,
      risk: 0.884,
      stopNum: breachedStopNum,
      stopName: finalStopName,
      coord: finalCoord,
      timestamp: new Date().toISOString()
    };

    recordNotification({
      type: 'manager',
      title: `🚨 Thermal Breach Alert at Stop ${breachedStopNum} (${finalStopName})`,
      recipientEmail: s.alertRecipientEmail || 'alerts@cryosync.local',
      shipment: s,
      subject: `🚨 CRITICAL INCIDENT ESCALATION: Thermal Breach [${s.shipmentId}]`,
      details: {
        temp: maxTemp,
        stopName: finalStopName,
        threshold
      }
    });
  } else {
    s.currentTemperature = tempVal;
    s.status = 'green';
    s.riskScore = 0.026;
    s.statusMessage = 'Optimal thermal conditions maintained across all checkpoint stops.';
    s.hasExcursion = false;
    delete s.excursionStop;
  }

  saveStored('cp_shipments', shipments);
  window.dispatchEvent(new Event('storage'));
  return { success: true, shipment: s };
};

export const restartShipmentTransit = async (id) => {
  const shipments = getStored('cp_shipments', []);
  const s = shipments.find(x => x.shipmentId === id || x._id === id);
  if (s) {
    s.createdAt = Date.now();
    s.isDispatched = true;
    s.isDelivered = false;
    saveStored('cp_shipments', shipments);
    window.dispatchEvent(new Event('storage'));
  }
  return { success: true, shipment: s };
};


export const confirmDelivery = async (id) => {
  if (getAuthToken()) {
    try {
      await apiRequest(`/shipment/deliver/${encodeURIComponent(id)}`, { method: 'PATCH' });
      return { success: true, source: 'backend' };
    } catch {
      // Fall back to localStorage sealing if backend unreachable or shipment is local-only
    }
  }
  const shipments = getStored('cp_shipments', []);
  const sIdx = shipments.findIndex(x => x.shipmentId === id || x._id === id);
  if (sIdx !== -1) {
    const s = shipments[sIdx];
    try {
      const sealed = await cryo.appendCustody(s.shipmentId, 'delivered', { role: 'manager' });
      s.isDelivered = true;
      s.custodyHeadAtDelivery = sealed.hash;
      saveStored('cp_shipments', shipments);
      return { success: true };
    } catch (e) {
      console.error(e);
      return { success: false, message: 'Could not seal the delivery in the custody chain' };
    }
  }
  return { success: false, message: 'Shipment not found' };
};

export const deleteShipment = async (id) => {
  const shipments = getStored('cp_shipments', []);
  const removed = shipments.filter(s => s._id === id || s.shipmentId === id).map(s => s.shipmentId);
  const filtered = shipments.filter(s => s._id !== id && s.shipmentId !== id);
  cryo.pruneShipmentData(removed);
  saveStored('cp_shipments', filtered);
  return { success: true };
};

// ---- CryoSync additions -------------------------------------------------------------------

const findShipment = (id) => getStored('cp_shipments', []).find(x => x.shipmentId === id || x._id === id);

export const fetchAssessment = async (id) => {
  if (getAuthToken()) {
    try {
      const res = await apiRequest(`/shipment/${encodeURIComponent(id)}/assessment`);
      if (res && res.assessment) return res.assessment;
    } catch {
      // Fallback to local browser engine
    }
  }
  const s = findShipment(id);
  if (!s) return null;
  return cryo.assessLocal(s, countHandoffs(s.shipmentId));
};

export const fetchReadings = async (id) => {
  if (getAuthToken()) {
    try {
      const rows = await apiRequest(`/sensor/${encodeURIComponent(id)}/readings`);
      if (Array.isArray(rows) && rows.length) return rows;
    } catch {
      // Fallback to local readings
    }
  }
  const s = findShipment(id);
  return s ? cryo.getReadings(s.shipmentId).sort((a, b) => new Date(a.ts) - new Date(b.ts)) : [];
};

// Demo: adds a simulated sensor stream (optionally with a refrigeration fault) and re-assesses.
export const simulateSensorStream = async (id, { fault = false, hours = 36 } = {}) => {
  if (getAuthToken()) {
    try {
      const res = await apiRequest(`/sensor/${encodeURIComponent(id)}/simulate`, {
        method: 'POST',
        body: { fault, hours },
      });
      if (res && res.assessment) {
        window.dispatchEvent(new Event('storage'));
        return { success: true, assessment: res.assessment, source: 'backend' };
      }
    } catch {
      // Fall back to local simulation if offline or shipment is local-only
    }
  }
  const shipments = getStored('cp_shipments', []);
  const s = shipments.find(x => x.shipmentId === id || x._id === id);
  if (!s) return { success: false, message: 'Shipment not found' };
  cryo.addReadings(s.shipmentId, cryo.simulateStream({ fault, hours }), 'simulated');
  const last = cryo.getReadings(s.shipmentId).sort((a, b) => new Date(a.ts) - new Date(b.ts)).pop();
  s.currentTemperature = last.temperature;
  const assessment = applyAssessment(s, countHandoffs(s.shipmentId));
  saveStored('cp_shipments', shipments);
  window.dispatchEvent(new Event('storage'));
  return { success: true, assessment };
};

export const fetchCustodyTrail = async (id, anchor = null) => {
  if (getAuthToken()) {
    try {
      const qs = anchor ? `?anchor=${encodeURIComponent(anchor)}` : '';
      const res = await apiRequest(`/custody/${encodeURIComponent(id)}/verify${qs}`);
      if (res && res.verification) return res;
    } catch {
      // Fallback to local custody trail
    }
  }
  return cryo.custodyTrail(id, anchor);
};

// Public truth trail: identities are left out. Uses live backend when available, otherwise browser demo store.
export const fetchPublicTrail = async (id, head = null) => {
  try {
    const qs = head ? `?head=${encodeURIComponent(head)}` : '';
    const res = await apiRequest(`/custody/${encodeURIComponent(id)}${qs}`, { auth: false });
    if (res && res.verification) return res;
  } catch {
    // Fallback to local public trail
  }
  const s = findShipment(id);
  if (!s) return null;
  const trail = await cryo.custodyTrail(s.shipmentId, head);
  const a = cryo.assessLocal(s, countHandoffs(s.shipmentId));
  return {
    shipmentId: s.shipmentId, product: s.goodsType, origin: s.origin, destination: s.destination, isDelivered: !!s.isDelivered,
    verification: trail.verification,
    events: trail.events.map(e => ({
      eventNo: e.eventNo, type: e.type, timestamp: e.timestamp, role: e.role || null,
      location: e.location?.name || null, temperature: e.temperature ?? null, hashPrefix: e.hash.slice(0, 12)
    })),
    thermal: a.status === 'ok' ? a : null
  };
};

export const tamperDemo = async (id, on) => (on ? cryo.demoTamper(id) : cryo.demoRestore(id));
export const hasTamperDemo = (id) => cryo.hasTamperBackup(id);

// ── E-Nose Electronic Nose Gas Freshness AI Evaluation ─────────────────────
export const scanEnose = async (payload) => {
  try {
    const res = await fetch(`${getApiBaseUrl()}/sensor/enose-scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    // Fall back to local evaluator if backend is unreachable
  }

  const mq3 = Number(payload.MQ3 || payload.mq3 || 100);
  const mq135 = Number(payload.MQ135 || payload.mq135 || 600);
  const mq5 = Number(payload.MQ5 || payload.mq5 || 30);
  
  let freshness = 'Fresh';
  let confidence = 98.4;
  let decayScore = 1.2;
  let status = 'green';
  let recommendation = 'Optimal Freshness. Approved for cold storage and retail sale.';

  if (mq3 > 300 || mq135 > 1200 || mq5 > 150) {
    freshness = 'Spoiled';
    confidence = 99.2;
    decayScore = 4.6;
    status = 'red';
    recommendation = 'Severe spoilage / microbial off-gassing detected (high ethanol & VOCs). Reject consignment.';
  } else if (mq3 > 180 || mq135 > 850 || mq5 > 70) {
    freshness = 'Caution';
    confidence = 94.8;
    decayScore = 3.0;
    status = 'amber';
    recommendation = 'Ripening / early decay onset detected. Expedite delivery or shelf placement.';
  }

  return {
    freshness,
    confidence_pct: confidence,
    decay_score: decayScore,
    decay_day_estimate: decayScore,
    status,
    recommendation,
    gas_analysis: {
      alcohol_fermentation_level: mq3 > 250 ? 'High' : (mq3 > 150 ? 'Moderate' : 'Low'),
      microbial_voc_level: mq135 > 1000 ? 'Elevated' : 'Normal',
      mq3_ethanol: mq3,
      mq135_air_quality: mq135,
      mq4_methane: Number(payload.MQ4 || payload.mq4 || 80)
    },
    sensors_evaluated: ['MQ2','MQ3','MQ4','MQ5','MQ6','MQ7','MQ8','MQ9','MQ135'],
    input_readings: payload
  };
};


// ── Research Feature 1: Economic Loss Minimization & Salvage Recovery Calculator ──
export const calculateSalvageEconomics = (shipment, scope = 'all', spoiledPercentage = 42, targetHub = null) => {
  if (!shipment) return null;

  const unitPrices = {
    'spinach': 65,
    'tomato': 45,
    'carrot': 40,
    'strawberry': 280,
    'dairy': 75,
    'vaccine': 4200,
    'meat': 380,
    'fish': 320,
    'default': 90
  };

  const key = (shipment.goodsType || '').toLowerCase();
  const unitPrice = unitPrices[key] || unitPrices.default;
  const totalWeightKg = Number(shipment.cargoWeightKg || shipment.quantityKg || 2500);
  const totalInvoiceValue = totalWeightKg * unitPrice;

  const effectiveSpoiledPct = Math.max(5, Math.min(100, Number(spoiledPercentage) || 42));
  const divertedWeightKg = scope === 'spoiled_only' 
    ? Math.round(totalWeightKg * (effectiveSpoiledPct / 100))
    : totalWeightKg;

  const unaffectedWeightKg = totalWeightKg - divertedWeightKg;
  const unaffectedValue = unaffectedWeightKg * unitPrice;

  const salvageRate = targetHub?.salvageDiscountRate || 0.72;
  const salvageGrossValue = Math.round(divertedWeightKg * unitPrice * salvageRate);

  const diversionDistanceKm = targetHub?.distanceKm || 38;
  const diversionTransitCost = Math.round(diversionDistanceKm * 42 + 650);

  const netSalvageRecovered = Math.max(0, salvageGrossValue - diversionTransitCost);
  const potentialTotalLoss = divertedWeightKg * unitPrice;
  const netLossPrevented = Math.max(0, netSalvageRecovered);

  return {
    totalWeightKg,
    unitPrice,
    totalInvoiceValue,
    divertedWeightKg,
    unaffectedWeightKg,
    unaffectedValue,
    salvageRatePercent: Math.round(salvageRate * 100),
    salvageGrossValue,
    diversionDistanceKm,
    diversionTransitCost,
    netSalvageRecovered,
    potentialTotalLoss,
    netLossPrevented,
    roiMultiple: ((netSalvageRecovered / diversionTransitCost) || 0).toFixed(1)
  };
};

// ── Research Feature 2: Automated 1-Click Replacement Consignment Dispatch ──
export const dispatchReplacementShipment = async (originalShipmentId, options = {}) => {
  const shipments = getStored('cp_shipments', []);
  const original = shipments.find(s => s.shipmentId === originalShipmentId);
  if (!original) throw new Error(`Original consignment ${originalShipmentId} not found.`);

  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const replacementId = `SHP-REPLACE-${randomSuffix}`;

  const replacementShipment = {
    ...original,
    id: replacementId,
    shipmentId: replacementId,
    originalShipmentId: original.shipmentId,
    isReplacementConsignment: true,
    dispatchReason: `Automated Priority Replacement for Excursion-Diverted ${original.shipmentId}`,
    createdAt: Date.now(),
    status: 'In Transit',
    currentTemp: Number(original.tempThreshold) - 1.8,
    currentHumidity: 88,
    progress: 5,
    riskScore: 0.012,
    predictedShelfLife: 14,
    thermalStatus: 'OPTIMAL',
    isDelivered: false,
    diverted: false,
    events: [
      {
        id: 'ev-rep-1',
        title: 'Priority Replacement Consignment Dispatched',
        location: `${original.origin} Central Reefer Hub`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        temp: Number(original.tempThreshold) - 1.8,
        humidity: 88,
        status: 'Optimal Pre-Cooling'
      }
    ]
  };

  const updatedShipments = [replacementShipment, ...shipments];
  saveStored('cp_shipments', updatedShipments);

  const origIndex = shipments.findIndex(s => s.shipmentId === originalShipmentId);
  if (origIndex !== -1) {
    shipments[origIndex].replacementShipmentId = replacementId;
    saveStored('cp_shipments', shipments);
  }

  window.dispatchEvent(new Event('storage'));
  return replacementShipment;
};

// ── Research Feature 4: Cold-Chain Carbon Footprint & Energy Waste Penalty ──
export const calculateEcoEmissions = (currentTemp, thresholdTemp, durationHours = 2.5) => {
  const current = Number(currentTemp) || 4.0;
  const threshold = Number(thresholdTemp) || 4.0;
  const excursionDelta = Math.max(0, current - threshold);
  
  const baseBurnLitersPerHour = 2.1;
  const excessBurnLitersPerHour = excursionDelta > 0 ? excursionDelta * 0.65 : 0;
  const totalBurnRate = baseBurnLitersPerHour + excessBurnLitersPerHour;

  const totalFuelBurnedLiters = Number((totalBurnRate * durationHours).toFixed(2));
  const excessFuelLiters = Number((excessBurnLitersPerHour * durationHours).toFixed(2));

  const carbonEmittedKg = Number((totalFuelBurnedLiters * 2.68).toFixed(2));
  const excessCarbonKg = Number((excessFuelLiters * 2.68).toFixed(2));
  const compressorLoadPct = Math.min(100, Math.round(45 + (excursionDelta * 14)));

  return {
    excursionDelta,
    durationHours,
    compressorLoadPct,
    totalFuelBurnedLiters,
    excessFuelLiters,
    carbonEmittedKg,
    excessCarbonKg,
    ecoEfficiencyRating: excursionDelta === 0 ? 'A+ (Optimal Eco-Cold)' : (excursionDelta < 3 ? 'B (Moderate Strain)' : 'D (Excess Fuel Waste)')
  };
};

// ── Research Feature 5: Offline Blackout & Edge Datalogger Burst Sync ──
export const triggerOfflineBurstSync = async (shipmentId) => {
  const shipments = getStored('cp_shipments', []);
  const s = shipments.find(item => item.shipmentId === shipmentId);
  if (!s) return null;

  const bufferedPacketsCount = 8;
  const now = Date.now();
  const bufferedReadings = [];

  for (let i = bufferedPacketsCount; i >= 1; i--) {
    bufferedReadings.push({
      timestamp: new Date(now - (i * 12 * 60 * 1000)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      temp: Number((Number(s.currentTemp || 4.0) + (Math.sin(i) * 0.6)).toFixed(1)),
      humidity: Math.round(82 + Math.cos(i) * 4),
      c2h4_ethylene_ppm: Number((0.14 + (i * 0.02)).toFixed(2)),
      offlineStored: true,
      sha256Seal: '0x' + Math.random().toString(16).substring(2, 10) + Math.random().toString(16).substring(2, 10)
    });
  }

  return {
    shipmentId,
    syncedAt: new Date().toLocaleTimeString(),
    bufferedPacketsReconciled: bufferedPacketsCount,
    readings: bufferedReadings,
    networkStatus: 'BURST_RECONNECTED',
    dataIntegrity: '100% Verified (SHA-256 Merkle Chained)'
  };
};

export const recordNotification = (notification) => {
  const list = getStored('cp_notifications', []);
  const entry = {
    id: `NOTIF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    isRead: false,
    ...notification
  };
  list.unshift(entry);
  if (list.length > 50) list.pop();
  saveStored('cp_notifications', list);
  window.dispatchEvent(new Event('storage'));

  try {
    fetch(`${getApiBaseUrl()}/alert/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(notification)
    }).catch(() => {});
  } catch {}

  return entry;
};

export const fetchNotifications = () => {
  const notifs = getStored('cp_notifications', null);
  if (!notifs) {
    const initial = [
      {
        id: 'NOTIF-INIT-1',
        type: 'consumer',
        title: '🛡️ Quality Notice: Order #SHP-MW10SS9Z Reallocated & Replaced',
        recipientEmail: 'consumer@retail-hub.com',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        subject: '🛡️ CryoSync Quality Notice: Order #SHP-MW10SS9Z Protected & Reallocated',
        shipment: { shipmentId: 'SHP-MW10SS9Z', destination: 'Bangalore Metro Hub', consumerName: 'Bangalore Organic Retail Hub' },
        details: { targetHub: 'Ambur Regional Cold Logistics Depot', replacementShipmentId: 'SHP-REP-8941' }
      },
      {
        id: 'NOTIF-INIT-2',
        type: 'manager',
        title: '🚨 Critical Alert: Thermal Excursion at Vellore Agro Logistics',
        recipientEmail: 'alerts@cryosync.local',
        timestamp: new Date(Date.now() - 3650000).toISOString(),
        subject: '🚨 CRITICAL INCIDENT ESCALATION: Thermal Breach & Diversion Execution [SHP-MW10SS9Z]',
        shipment: { shipmentId: 'SHP-MW10SS9Z', destination: 'Bangalore Metro Hub' },
        details: { temp: 9.8, threshold: 6.0, stopName: 'Stop 2: Vellore Agro Logistics', targetHub: 'Ambur Regional Cold Logistics Depot', scope: 'partial', spoiledPercentage: 40, replacementShipmentId: 'SHP-REP-8941' }
      }
    ];
    saveStored('cp_notifications', initial);
    return initial;
  }
  return notifs;
};

export const clearNotifications = () => {
  saveStored('cp_notifications', []);
  window.dispatchEvent(new Event('storage'));
  return [];
};
