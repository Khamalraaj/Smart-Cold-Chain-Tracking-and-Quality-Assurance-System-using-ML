import React, { useState } from 'react';
import { scanEnose } from '../api/api';
import { Wind, Activity, CheckCircle, AlertTriangle, XCircle, ShieldCheck, Cpu, RefreshCw, BarChart3 } from 'lucide-react';

const PRESET_SAMPLES = {
  banana_fresh: {
    label: '🍌 Fresh Banana (Day 1)',
    fruit: 'banana',
    readings: { MQ2: 58, MQ3: 102, MQ4: 80, MQ5: 32, MQ6: 68, MQ7: 43, MQ8: 91, MQ9: 62, MQ135: 530 }
  },
  banana_caution: {
    label: '🍌 Ripe Banana (Day 3 - Peak)',
    fruit: 'banana',
    readings: { MQ2: 71, MQ3: 256, MQ4: 102, MQ5: 81, MQ6: 90, MQ7: 59, MQ8: 213, MQ9: 94, MQ135: 794 }
  },
  banana_spoiled: {
    label: '🍌 Rotten Banana (Day 5 - Fermenting)',
    fruit: 'banana',
    readings: { MQ2: 80, MQ3: 380, MQ4: 128, MQ5: 223, MQ6: 89, MQ7: 68, MQ8: 333, MQ9: 78, MQ135: 1153 }
  },
  tomato_fresh: {
    label: '🍅 Fresh Tomato (Day 1)',
    fruit: 'tomato',
    readings: { MQ2: 62, MQ3: 121, MQ4: 76, MQ5: 25, MQ6: 71, MQ7: 50, MQ8: 107, MQ9: 68, MQ135: 677 }
  },
  tomato_spoiled: {
    label: '🍅 Spoiled Tomato (Day 5 - Moldy/Soft)',
    fruit: 'tomato',
    readings: { MQ2: 93, MQ3: 552, MQ4: 88, MQ5: 224, MQ6: 136, MQ7: 87, MQ8: 373, MQ9: 84, MQ135: 1655 }
  },
  strawberry_fresh: {
    label: '🍓 Fresh Strawberry (Day 1)',
    fruit: 'strawberry',
    readings: { MQ2: 55, MQ3: 102, MQ4: 70, MQ5: 17, MQ6: 65, MQ7: 43, MQ8: 85, MQ9: 63, MQ135: 626 }
  },
  strawberry_spoiled: {
    label: '🍓 Spoiled Strawberry (Day 5 - Off-Gas)',
    fruit: 'strawberry',
    readings: { MQ2: 220, MQ3: 828, MQ4: 102, MQ5: 708, MQ6: 519, MQ7: 182, MQ8: 1013, MQ9: 420, MQ135: 2823 }
  },
  grape_fresh: {
    label: '🍇 Fresh Grape (Day 1)',
    fruit: 'grape',
    readings: { MQ2: 53, MQ3: 108, MQ4: 71, MQ5: 16, MQ6: 64, MQ7: 42, MQ8: 81, MQ9: 61, MQ135: 624 }
  },
  grape_spoiled: {
    label: '🍇 Spoiled Grape (Day 5 - Fermenting)',
    fruit: 'grape',
    readings: { MQ2: 78, MQ3: 518, MQ4: 81, MQ5: 193, MQ6: 118, MQ7: 89, MQ8: 374, MQ9: 75, MQ135: 1517 }
  },
  blueberry_fresh: {
    label: '🫐 Fresh Blueberry (Day 1)',
    fruit: 'blueberry',
    readings: { MQ2: 52, MQ3: 90, MQ4: 68, MQ5: 16, MQ6: 63, MQ7: 42, MQ8: 76, MQ9: 60, MQ135: 566 }
  },
  blueberry_spoiled: {
    label: '🫐 Spoiled Blueberry (Day 5 - Off-Gas)',
    fruit: 'blueberry',
    readings: { MQ2: 58, MQ3: 272, MQ4: 74, MQ5: 84, MQ6: 73, MQ7: 52, MQ8: 171, MQ9: 63, MQ135: 975 }
  }
};

export default function EnoseScanPanel({ shipmentId, onScanned }) {
  const [sensors, setSensors] = useState(PRESET_SAMPLES.banana_fresh.readings);
  const [activePreset, setActivePreset] = useState('banana_fresh');
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [custodyRecorded, setCustodyRecorded] = useState(false);

  const handlePresetSelect = (key) => {
    setActivePreset(key);
    setSensors(PRESET_SAMPLES[key].readings);
    setResult(null);
    setCustodyRecorded(false);
  };

  const handleSensorChange = (name, val) => {
    setSensors(prev => ({ ...prev, [name]: Number(val) }));
    setActivePreset('custom');
    setResult(null);
  };

  const runScan = async () => {
    setScanning(true);
    try {
      const payload = {
        ...sensors,
        shipmentId: shipmentId || null,
        inspectorName: 'Destination Inspector (E-Nose Gate)'
      };
      const res = await scanEnose(payload);
      setResult(res);
      if (shipmentId) setCustodyRecorded(true);
      if (onScanned) onScanned(res);
    } catch (err) {
      console.error(err);
      alert('E-Nose scan failed: ' + err.message);
    }
    setScanning(false);
  };

  const badgeColor = result?.status === 'green' ? '#10b981' : (result?.status === 'amber' ? '#f59e0b' : '#ef4444');
  const badgeBg = result?.status === 'green' ? '#d1fae5' : (result?.status === 'amber' ? '#fef3c7' : '#fee2e2');

  return (
    <div className="glass-card" style={{ marginBottom: '32px', border: '1px solid #e2e8f0', background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
            <Wind size={22} color="#0284c7" /> 👃 E-Nose Gas Freshness Scanner
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
            Trained on 17,500 multi-gas samples (98.6% Accuracy) · Detects fermentation alcohol &amp; microbial off-gases
          </p>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#e0f2fe', padding: '5px 12px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 700, color: '#0369a1' }}>
          <Cpu size={14} /> Model: RF (98.6%) + GBR (R² 0.96)
        </div>
      </div>

      {/* Preset Sniff Scenarios */}
      <div style={{ marginBottom: '20px' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
          Quick Test Preset Sniff Samples:
        </span>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {Object.entries(PRESET_SAMPLES).map(([key, p]) => (
            <button
              key={key}
              type="button"
              onClick={() => handlePresetSelect(key)}
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                padding: '7px 12px',
                borderRadius: '8px',
                cursor: 'pointer',
                border: activePreset === key ? '2px solid #0284c7' : '1px solid #cbd5e1',
                background: activePreset === key ? '#e0f2fe' : 'white',
                color: activePreset === key ? '#0369a1' : '#334155',
                transition: 'all 0.15s ease'
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 9 Sensor Sliders / Meters */}
      <div style={{ background: '#ffffff', borderRadius: '14px', padding: '16px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
            Gas Sensor Probe Array (PPM / Raw Response):
          </span>
          <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
            Highlight: <strong style={{ color: '#0284c7' }}>MQ-3</strong> (Alcohol) &amp; <strong style={{ color: '#0284c7' }}>MQ-135</strong> (Air/VOC)
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px' }}>
          {['MQ3', 'MQ135', 'MQ4', 'MQ2', 'MQ5', 'MQ6', 'MQ7', 'MQ8', 'MQ9'].map((s) => {
            const isKeyGas = s === 'MQ3' || s === 'MQ135';
            return (
              <div
                key={s}
                style={{
                  background: isKeyGas ? '#f0f9ff' : '#f8fafc',
                  border: isKeyGas ? '1.5px solid #7dd3fc' : '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '10px',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: isKeyGas ? '#0284c7' : '#64748b' }}>
                  {s} {s === 'MQ3' ? '(Alcohol)' : s === 'MQ135' ? '(VOCs)' : ''}
                </div>
                <input
                  type="number"
                  min="0"
                  max="3500"
                  value={sensors[s] ?? 0}
                  onChange={(e) => handleSensorChange(s, e.target.value)}
                  style={{
                    width: '100%',
                    textAlign: 'center',
                    fontWeight: 800,
                    fontSize: '1rem',
                    border: 'none',
                    background: 'transparent',
                    color: '#0f172a',
                    marginTop: '4px'
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Scan Button */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: result ? '20px' : 0 }}>
        <button
          type="button"
          onClick={runScan}
          disabled={scanning}
          className="btn btn-primary"
          style={{
            padding: '12px 28px',
            fontSize: '0.95rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: '#0284c7',
            borderColor: '#0284c7'
          }}
        >
          {scanning ? <RefreshCw size={18} className="animate-spin" /> : <Wind size={18} />}
          {scanning ? 'Analyzing Gas Profile with AI...' : 'Run E-Nose Freshness AI Scan'}
        </button>
        {shipmentId && (
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            🔒 Scan results are automatically anchored to Shipment <strong>{shipmentId}</strong>
          </span>
        )}
      </div>

      {/* AI Scan Result Card */}
      {result && (
        <div
          className="animate-fade-in"
          style={{
            marginTop: '20px',
            padding: '24px',
            borderRadius: '16px',
            background: badgeBg,
            border: `2px solid ${badgeColor}`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {result.status === 'green' ? <CheckCircle size={28} color={badgeColor} /> : (result.status === 'amber' ? <AlertTriangle size={28} color={badgeColor} /> : <XCircle size={28} color={badgeColor} />)}
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: badgeColor, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  E-NOSE FRESHNESS VERDICT
                </span>
                <h3 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 800, color: '#0f172a' }}>
                  {result.freshness.toUpperCase()} ({result.confidence_pct}% AI Confidence)
                </h3>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>SPOILAGE PROGRESSION</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
                Day {result.decay_day_estimate} <span style={{ fontSize: '0.8rem', color: '#64748b' }}>/ 5.0</span>
              </div>
            </div>
          </div>

          <p style={{ margin: '0 0 16px 0', fontSize: '0.9rem', fontWeight: 600, color: '#1e293b' }}>
            💡 <strong>Action:</strong> {result.recommendation}
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', background: 'rgba(255,255,255,0.7)', borderRadius: '10px', padding: '12px' }}>
            <div>
              <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>FERMENTATION ALCOHOL (MQ-3)</span>
              <div style={{ fontWeight: 800, fontSize: '0.95rem', color: result.gas_analysis.alcohol_fermentation_level === 'High' ? '#ef4444' : '#0f172a' }}>
                {result.gas_analysis.alcohol_fermentation_level} ({result.gas_analysis.mq3_ethanol} ppm)
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>MICROBIAL VOC LEVEL (MQ-135)</span>
              <div style={{ fontWeight: 800, fontSize: '0.95rem', color: result.gas_analysis.microbial_voc_level === 'Elevated' ? '#ef4444' : '#0f172a' }}>
                {result.gas_analysis.microbial_voc_level} ({result.gas_analysis.mq135_air_quality} ppm)
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700 }}>ANAEROBIC GASES (MQ-4)</span>
              <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>
                {result.gas_analysis.mq4_methane} ppm
              </div>
            </div>
          </div>

          {custodyRecorded && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '14px', fontSize: '0.78rem', color: '#059669', fontWeight: 700 }}>
              <ShieldCheck size={16} /> E-Nose inspection event anchored into SHA-256 Custody Chain.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

