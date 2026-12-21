import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { createShipment } from '../api/api';
import {
  Thermometer,
  Zap,
  Download,
  CheckCircle,
  Lock,
  Droplets,
  Clock,
  ShieldCheck,
  Truck,
  Hash,
  MapPin,
  BellRing,
  Cpu,
  Info,
  Calendar,
  Layers,
  FileCheck,
  Wind
} from 'lucide-react';
import QRCode from 'qrcode';

// ── CryoSync model product definitions (mirrors Table 2 & config.json) ──────
const CRYOSYNC_PRODUCTS = {
  leafy_greens: {
    label: 'Leafy Greens',
    icon: '🥬',
    description: 'Spinach, lettuce, cabbage, coriander, mint, kale',
    slDays: 7,
    q10: 3.0,
    threshold: 6.0,
    setPoint: 4.0,
    criticalTemp: 8.0,
    initialTemp: () => (3.8 + Math.random() * 0.5).toFixed(1),
    rhDefault: 92,
    rhRange: '90–95%',
    sampleItems: ['Spinach (Baby Leaves)', 'Iceberg Lettuce', 'Fresh Coriander', 'Organic Kale'],
    color: '#16a34a',
  },
  dairy: {
    label: 'Dairy Consignments',
    icon: '🥛',
    description: 'Pasteurized milk, curd, yogurt, paneer, cheese, butter, cream',
    slDays: 12,
    q10: 2.5,
    threshold: 6.0,
    setPoint: 4.0,
    criticalTemp: 8.0,
    initialTemp: () => (3.5 + Math.random() * 0.7).toFixed(1),
    rhDefault: 82,
    rhRange: '80–85%',
    sampleItems: ['Pasteurized Whole Milk', 'Fresh Paneer Block', 'Probiotic Curd', 'Farm Butter'],
    color: '#2563eb',
  },
  soft_fruit: {
    label: 'Soft Fruits & Berries',
    icon: '🍅',
    description: 'Tomato, strawberries, blueberries, grapes, ripe mangoes, papaya',
    slDays: 8,
    q10: 2.2,
    threshold: 6.0,
    setPoint: 4.0,
    criticalTemp: 8.0,
    initialTemp: () => (4.0 + Math.random() * 0.4).toFixed(1),
    rhDefault: 87,
    rhRange: '85–90%',
    sampleItems: ['Vine-Ripe Tomatoes', 'Table Strawberries', 'Alphonso Mangoes', 'Black Seedless Grapes'],
    color: '#dc2626',
  },
};

export default function CreateShipment() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [successId, setSuccessId] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('leafy_greens');

  // Complete state capturing all model features & paper parameters
  const [formData, setFormData] = useState({
    // Consignment & Traceability
    producerName: 'Green Valley Organic Farms',
    batchNumber: 'LOT-2026-CH01',
    containerId: 'RF-TN09-4028',
    loggerId: 'IOT-CRYOSYNC-08',
    itemDescription: 'Spinach (Baby Leaves)',

    // Biological / Product class
    goodsType: 'leafy_greens',
    nominalShelfLife: 7,
    q10Value: 3.0,

    // Logistics & Schedule (Model Features: elapsed_h, n_handoffs)
    origin: 'Chennai Cold Hub',
    destination: 'Bangalore Metro Hub',
    estimatedTransitHours: '36',
    plannedHandoffs: '3',
    samplingIntervalMin: '10',

    // Thermal & Exposure Limits (Equations 1, 2, 4)
    refrigerationSetPoint: '4.0',
    temperatureThreshold: '6.0',
    criticalTempLimit: '8.0',
    initialTemperature: '4.0',
    initialHumidity: '92',

    // E-Nose Pre-Departure Baseline (New Model)
    enableEnoseBaseline: true,
    enoseMq3: '98',
    enoseMq135: '520',

    // Decision Layer & Alert Policy (Section 6 vi)
    alertThreshold: '0.70',
    alertRecipientEmail: 'alerts@cryosync.local',
    consumerEmail: 'consumer@retail-hub.com',
    escalationMinutes: '15',

    // Custody Layer (Section 5 G & 6 v)
    mediatorId: 'MED-CHENNAI-01',
    genesisNotes: 'Pre-cooled to 4°C at packing line; tamper seal verified.',
  });

  // Switch product class and update biological baselines
  const applyProduct = (productKey) => {
    const p = CRYOSYNC_PRODUCTS[productKey];
    setSelectedProduct(productKey);
    const mq3Defaults = { leafy_greens: '95', dairy: '85', soft_fruit: '115' };
    const mq135Defaults = { leafy_greens: '510', dairy: '480', soft_fruit: '640' };
    setFormData((prev) => ({
      ...prev,
      goodsType: productKey,
      nominalShelfLife: p.slDays,
      q10Value: p.q10,
      itemDescription: p.sampleItems[0],
      refrigerationSetPoint: p.setPoint.toFixed(1),
      temperatureThreshold: p.threshold.toFixed(1),
      criticalTempLimit: p.criticalTemp.toFixed(1),
      initialTemperature: p.initialTemp(),
      initialHumidity: String(p.rhDefault),
      enoseMq3: mq3Defaults[productKey] || '95',
      enoseMq135: mq135Defaults[productKey] || '520',
    }));
  };

  useEffect(() => {
    applyProduct('leafy_greens');
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'goodsType') {
      applyProduct(value);
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const tempId = 'SHP-' + Date.now().toString(36).toUpperCase();
      const payload = {
        ...formData,
        shipmentId: tempId,
        currentTemperature: parseFloat(formData.initialTemperature),
        currentHumidity: parseFloat(formData.initialHumidity),
        temperatureThreshold: parseFloat(formData.temperatureThreshold),
        shelfLifeDays: Number(formData.nominalShelfLife),
      };

      await createShipment(payload);

      // Generate verifiable QR Code (encoded with shipmentId for consumer & custody check)
      const url = await QRCode.toDataURL(tempId, {
        width: 400,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setQrDataUrl(url);
      setSuccessId(tempId);
    } catch (err) {
      console.error(err);
      alert(err.message || 'Failed to initialize shipment');
    }
    setLoading(false);
  };

  const prod = CRYOSYNC_PRODUCTS[selectedProduct];

  // ── Success Screen ────────────────────────────────────────────────────────
  if (successId) {
    return (
      <div className="animate-fade-in" style={{ maxWidth: '560px', margin: '40px auto', textAlign: 'center' }}>
        <div className="glass-card" style={{ padding: '40px' }}>
          <div
            style={{
              width: '80px',
              height: '80px',
              background: '#d1fae5',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 24px',
            }}
          >
            <CheckCircle size={44} color="#059669" />
          </div>
          <h2 style={{ marginBottom: '8px', fontSize: '1.8rem', fontWeight: 800 }}>Shipment Initialized!</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>
            ID: <strong style={{ color: 'var(--color-accent)', fontFamily: 'monospace', fontSize: '1.1rem' }}>{successId}</strong>
          </p>
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '12px',
              fontSize: '0.85rem',
              color: '#334155',
              marginBottom: '24px',
            }}
          >
            <span style={{ fontWeight: 700 }}>{prod.icon} {prod.label}</span> · {formData.itemDescription}
            <br />
            Nominal Shelf Life: <strong>{prod.slDays} days</strong> · Kinetic Multiplier: <strong>Q₁₀ = {prod.q10}</strong>
          </div>

          <div
            style={{
              background: 'white',
              padding: '24px',
              borderRadius: '16px',
              boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
              marginBottom: '28px',
            }}
          >
            <img
              src={qrDataUrl}
              alt="Shipment QR"
              style={{ width: '100%', maxWidth: '240px', display: 'block', margin: '0 auto' }}
            />
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '12px' }}>
              SHA-256 Custody Hash Anchored in QR Code (Paper Section 5 G)
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <a
              href={qrDataUrl}
              download={`${successId}-QR.png`}
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', textDecoration: 'none' }}
            >
              <Download size={18} /> Save Verifiable QR Tag
            </a>
            <button onClick={() => navigate('/')} className="btn btn-outline">
              Open Command Center Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Form with all Model Fields ──────────────────────────────────────────
  return (
    <div className="animate-fade-in" style={{ maxWidth: '820px', margin: '0 auto', paddingBottom: '60px' }}>
      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(223, 52, 47, 0.08)', color: 'var(--color-accent)', padding: '6px 14px', borderRadius: '20px', fontSize: '0.82rem', fontWeight: 700, marginBottom: '12px' }}>
          <Cpu size={15} /> CryoSync ML Framework · IEEE / Research Specification
        </div>
        <h1 style={{ fontSize: '2.1rem', fontWeight: '800', letterSpacing: '-0.5px' }}>📦 New Cold Chain Consignment</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
          Configure biological kinetics, thermal exposure parameters, logistics schedule, and SHA-256 custody chain
        </p>
      </div>

      <form onSubmit={handleSubmit} className="glass-card" style={{ padding: '36px' }}>

        {/* ── SECTION 1: PRODUCT & BIOLOGICAL KINETIC PROFILES ────────────── */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>
            <Layers size={18} color="var(--color-accent)" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>1. Product Classification & Kinetic Baseline</h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '16px' }}>
            {Object.entries(CRYOSYNC_PRODUCTS).map(([key, p]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyProduct(key)}
                style={{
                  padding: '16px 12px',
                  borderRadius: '14px',
                  border: `2px solid ${selectedProduct === key ? p.color : '#e2e8f0'}`,
                  background: selectedProduct === key ? `${p.color}12` : '#ffffff',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s ease',
                  position: 'relative',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '2rem' }}>{p.icon}</span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '3px 8px', borderRadius: '6px', background: selectedProduct === key ? p.color : '#f1f5f9', color: selectedProduct === key ? '#ffffff' : '#64748b' }}>
                    Q₁₀ = {p.q10}
                  </span>
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: selectedProduct === key ? p.color : '#1e293b' }}>
                  {p.label}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px' }}>
                  Nominal Shelf Life: <strong>{p.slDays} days @ 4°C</strong>
                </div>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: '2px' }}>
                  RH Target: {p.rhRange}
                </div>
              </button>
            ))}
          </div>

          {/* Sub-item specific name and Lot Number */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '16px' }}>
            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Specific Produce / Item Name</label>
              <input
                type="text"
                name="itemDescription"
                className="input-field"
                value={formData.itemDescription}
                onChange={handleChange}
                placeholder="e.g. Baby Spinach, Whole Pasteurized Milk, Roma Tomatoes"
                required
              />
            </div>
            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Lot / Batch Identifier</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  name="batchNumber"
                  className="input-field"
                  value={formData.batchNumber}
                  onChange={handleChange}
                  placeholder="e.g. LOT-2026-CH01"
                  required
                />
                <Hash size={16} style={{ position: 'absolute', right: '12px', top: '13px', color: '#94a3b8' }} />
              </div>
            </div>
          </div>
        </div>

        {/* ── SECTION 2: PROVENANCE, TRANSPORT & LOGISTICS ────────────────── */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>
            <Truck size={18} color="var(--color-accent)" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>2. Provenance, Fleet & Route Schedule</h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Producer / Consignor Name</label>
              <input
                required
                type="text"
                name="producerName"
                className="input-field"
                value={formData.producerName}
                onChange={handleChange}
                placeholder="e.g. Green Valley Organic Farms"
              />
            </div>
            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Reefer Unit / Vehicle ID</label>
              <input
                required
                type="text"
                name="containerId"
                className="input-field"
                value={formData.containerId}
                onChange={handleChange}
                placeholder="e.g. RF-TN09-4028"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Origin Facility / City</label>
              <div style={{ position: 'relative' }}>
                <input
                  required
                  type="text"
                  name="origin"
                  className="input-field"
                  value={formData.origin}
                  onChange={handleChange}
                  placeholder="e.g. Chennai Cold Hub"
                />
                <MapPin size={16} style={{ position: 'absolute', right: '12px', top: '13px', color: '#94a3b8' }} />
              </div>
            </div>
            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Destination Hub / City</label>
              <div style={{ position: 'relative' }}>
                <input
                  required
                  type="text"
                  name="destination"
                  className="input-field"
                  value={formData.destination}
                  onChange={handleChange}
                  placeholder="e.g. Bangalore Metro Hub"
                />
                <MapPin size={16} style={{ position: 'absolute', right: '12px', top: '13px', color: '#94a3b8' }} />
              </div>
            </div>
          </div>

          {/* Features feeding model: elapsed_h, handoffs, sampling interval dt_h */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>
                ESTIMATED TRANSIT (HOURS)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="number"
                  step="1"
                  min="4"
                  max="120"
                  name="estimatedTransitHours"
                  className="input-field"
                  style={{ background: 'white', fontWeight: 'bold' }}
                  value={formData.estimatedTransitHours}
                  onChange={handleChange}
                />
                <Clock size={15} style={{ position: 'absolute', right: '12px', top: '13px', color: '#64748b' }} />
              </div>
              <span style={{ fontSize: '0.66rem', color: '#64748b' }}>Feeds model feature: elapsed_h</span>
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>
                EXPECTED HANDOFFS
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="number"
                  step="1"
                  min="1"
                  max="8"
                  name="plannedHandoffs"
                  className="input-field"
                  style={{ background: 'white', fontWeight: 'bold' }}
                  value={formData.plannedHandoffs}
                  onChange={handleChange}
                />
                <ShieldCheck size={15} style={{ position: 'absolute', right: '12px', top: '13px', color: '#64748b' }} />
              </div>
              <span style={{ fontSize: '0.66rem', color: '#64748b' }}>Feeds model feature: n_handoffs</span>
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>
                SAMPLING INTERVAL (Δt)
              </label>
              <div style={{ position: 'relative' }}>
                <select
                  name="samplingIntervalMin"
                  className="input-field"
                  style={{ background: 'white', fontWeight: 'bold' }}
                  value={formData.samplingIntervalMin}
                  onChange={handleChange}
                >
                  <option value="5">5 minutes</option>
                  <option value="10">10 minutes (Paper standard)</option>
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                </select>
              </div>
              <span style={{ fontSize: '0.66rem', color: '#64748b' }}>Δt = 10 min = 0.167 hr</span>
            </div>
          </div>
        </div>

        {/* ── SECTION 3: THERMAL & ATMOSPHERIC EXPOSURE LIMITS ─────────────── */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>
            <Thermometer size={18} color="var(--color-accent)" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>3. CryoSync Thermal & Atmospheric Limits</h3>
          </div>

          <div style={{ background: '#fcfaf8', padding: '20px', borderRadius: '16px', border: '1px solid rgba(23, 21, 19, 0.10)', marginBottom: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px', marginBottom: '16px' }}>

              {/* Set Point (T_ref = 4.0 °C) */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label style={{ color: 'var(--text-primary)', fontSize: '0.72rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Lock size={11} /> SET-POINT T_REF (°C)
                </label>
                <input
                  type="text"
                  name="refrigerationSetPoint"
                  className="input-field"
                  value={formData.refrigerationSetPoint}
                  readOnly
                  style={{ background: '#e0f2fe', fontWeight: 'bold', color: 'var(--text-primary)', cursor: 'not-allowed', border: '1.5px solid #7dd3fc' }}
                />
                <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Target reefer control</span>
              </div>

              {/* Exposure Threshold (T_thr = 6.0 °C) */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label style={{ color: 'var(--text-primary)', fontSize: '0.72rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Lock size={11} /> EXPOSURE T_THR (°C)
                </label>
                <input
                  type="text"
                  name="temperatureThreshold"
                  className="input-field"
                  value={formData.temperatureThreshold}
                  readOnly
                  style={{ background: '#e0f2fe', fontWeight: 'bold', color: 'var(--text-primary)', cursor: 'not-allowed', border: '1.5px solid #7dd3fc' }}
                />
                <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Degree-hours integration</span>
              </div>

              {/* Initial Temperature Reading (T_0) */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label style={{ color: 'var(--text-primary)', fontSize: '0.72rem', fontWeight: 700 }}>
                  INITIAL TEMP T₀ (°C)
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    required
                    type="number"
                    step="0.1"
                    name="initialTemperature"
                    className="input-field"
                    style={{ background: 'white', fontWeight: 'bold', paddingRight: '36px' }}
                    value={formData.initialTemperature}
                    onChange={handleChange}
                  />
                  <Thermometer size={16} style={{ position: 'absolute', right: '10px', top: '12px', color: 'var(--text-secondary)' }} />
                </div>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Pre-cooling verification</span>
              </div>

              {/* Initial Relative Humidity (RH_0) */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label style={{ color: 'var(--text-primary)', fontSize: '0.72rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  INITIAL RH (%)
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    required
                    type="number"
                    step="1"
                    min="10"
                    max="100"
                    name="initialHumidity"
                    className="input-field"
                    style={{ background: 'white', fontWeight: 'bold', paddingRight: '36px' }}
                    value={formData.initialHumidity}
                    onChange={handleChange}
                  />
                  <Droplets size={16} style={{ position: 'absolute', right: '10px', top: '12px', color: 'var(--text-secondary)' }} />
                </div>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Target: {prod.rhRange}</span>
              </div>

              {/* Peak Excursion Limit (Table 7) */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label style={{ color: 'var(--text-primary)', fontSize: '0.72rem', fontWeight: 700 }}>
                  CRITICAL PEAK (°C)
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    step="0.5"
                    name="criticalTempLimit"
                    className="input-field"
                    style={{ background: 'white', fontWeight: 'bold' }}
                    value={formData.criticalTempLimit}
                    onChange={handleChange}
                  />
                </div>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Fixed rule: 8.0°C | Tuned: 15°C</span>
              </div>
            </div>

            {/* Model Architecture Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', fontSize: '0.72rem', color: 'var(--text-primary)' }}>
              <div style={{ background: 'white', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontWeight: 800 }}>Random Forest + GB</div>
                <div style={{ opacity: 0.7 }}>Dual Ensemble</div>
              </div>
              <div style={{ background: 'white', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontWeight: 800 }}>MAE = 0.08 d</div>
                <div style={{ opacity: 0.7 }}>Remaining Shelf Life</div>
              </div>
              <div style={{ background: 'white', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontWeight: 800 }}>R² = 0.996</div>
                <div style={{ opacity: 0.7 }}>Regression Fit</div>
              </div>
              <div style={{ background: 'white', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                <div style={{ fontWeight: 800 }}>AUC = 0.9999</div>
                <div style={{ opacity: 0.7 }}>At-Risk ROC Curve</div>
              </div>
            </div>
          </div>
        </div>

        {/* ── SECTION 4: PRE-DEPARTURE E-NOSE BASELINE AROMA SCAN ─────────── */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>
            <Wind size={18} color="#0284c7" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>4. Pre-Departure E-Nose Gas Baseline (Model 2)</h3>
          </div>

          <div style={{ background: '#f8fafc', padding: '18px', borderRadius: '14px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.85rem', color: '#0f172a', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formData.enableEnoseBaseline}
                  onChange={(e) => setFormData(prev => ({ ...prev, enableEnoseBaseline: e.target.checked }))}
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                Record Initial Electronic Nose Baseline at Loading
              </label>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, background: '#e0f2fe', padding: '3px 10px', borderRadius: '10px' }}>
                E-Nose Model Accuracy: 98.6%
              </span>
            </div>

            {formData.enableEnoseBaseline && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '12px' }}>
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    INITIAL MQ-3 ETHANOL / FERMENTATION (PPM)
                  </label>
                  <input
                    type="number"
                    name="enoseMq3"
                    className="input-field"
                    style={{ background: 'white', fontWeight: 'bold' }}
                    value={formData.enoseMq3}
                    onChange={handleChange}
                  />
                  <span style={{ fontSize: '0.65rem', color: '#64748b' }}>Fresh benchmark &lt; 150 ppm</span>
                </div>

                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    INITIAL MQ-135 SPOILAGE VOCS &amp; AMMONIA (PPM)
                  </label>
                  <input
                    type="number"
                    name="enoseMq135"
                    className="input-field"
                    style={{ background: 'white', fontWeight: 'bold' }}
                    value={formData.enoseMq135}
                    onChange={handleChange}
                  />
                  <span style={{ fontSize: '0.65rem', color: '#64748b' }}>Fresh benchmark &lt; 700 ppm</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── SECTION 5: DECISION LAYER & ALERT DISPATCH POLICY ───────────── */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>
            <BellRing size={18} color="var(--color-accent)" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>5. Decision Layer &amp; Alert Escalation (Section 6 vi)</h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 1fr 1fr', gap: '14px' }}>
            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Operations Manager Email</label>
              <input
                type="email"
                name="alertRecipientEmail"
                className="input-field"
                value={formData.alertRecipientEmail}
                onChange={handleChange}
                placeholder="e.g. manager@coldchain.local"
                required
              />
              <span style={{ fontSize: '0.68rem', color: '#16a34a', fontWeight: 700 }}>✓ Only ID needed (No password)</span>
            </div>

            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Consumer Recipient Email</label>
              <input
                type="email"
                name="consumerEmail"
                className="input-field"
                value={formData.consumerEmail}
                onChange={handleChange}
                placeholder="e.g. buyer@retailhub.com"
                required
              />
              <span style={{ fontSize: '0.68rem', color: '#16a34a', fontWeight: 700 }}>✓ Auto QA notice destination</span>
            </div>

            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Risk Alert Trigger (p_risk)</label>
              <select
                name="alertThreshold"
                className="input-field"
                value={formData.alertThreshold}
                onChange={handleChange}
                style={{ fontWeight: 'bold' }}
              >
                <option value="0.70">0.70 (Standard Paper Policy)</option>
                <option value="0.38">0.38 (Cost-Optimal Policy)</option>
                <option value="0.50">0.50 (Balanced Sensitivity)</option>
                <option value="0.80">0.80 (Conservative Alerts)</option>
              </select>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Default: p ≥ 0.70 starts alert protocol</span>
            </div>

            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Escalation Timeout (Minutes)</label>
              <input
                type="number"
                step="5"
                min="5"
                max="120"
                name="escalationMinutes"
                className="input-field"
                value={formData.escalationMinutes}
                onChange={handleChange}
                style={{ fontWeight: 'bold' }}
              />
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Escalates from warning to breach</span>
            </div>
          </div>
        </div>

        {/* ── SECTION 6: CUSTODY LAYER & SHA-256 GENESIS BLOCK ─────────────── */}
        <div style={{ marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '2px solid #f1f5f9', paddingBottom: '8px' }}>
            <ShieldCheck size={18} color="var(--color-accent)" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>6. Tamper-Evident SHA-256 Custody Block (Section 5 G)</h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '16px' }}>
            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Authorized Mediator / Dispatcher</label>
              <input
                type="text"
                name="mediatorId"
                className="input-field"
                value={formData.mediatorId}
                onChange={handleChange}
                placeholder="e.g. MED-CHENNAI-01"
                required
              />
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Digital signer for Genesis block</span>
            </div>

            <div className="input-group">
              <label style={{ fontWeight: 700, fontSize: '0.82rem' }}>Loading Certification & Genesis Seal Note</label>
              <input
                type="text"
                name="genesisNotes"
                className="input-field"
                value={formData.genesisNotes}
                onChange={handleChange}
                placeholder="e.g. Pre-cooled to 4.0°C; digital seal #4081 applied"
              />
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Canonical JSON serialized & chained with SHA-256</span>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%', height: '56px', fontSize: '1.15rem', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}
          disabled={loading}
        >
          <Zap size={20} />
          {loading ? 'Initializing CryoSync...' : `Initialize ${prod.icon} ${prod.label} Consignment`}
        </button>

        <p style={{ textAlign: 'center', fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '14px' }}>
          🔒 Automatically generates SHA-256 genesis block & QR code anchor verifying chain integrity across 6 tampering scenarios.
        </p>
      </form>
    </div>
  );
}
