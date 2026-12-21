import { useCallback, useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { fetchAssessment, fetchReadings, simulateSensorStream } from '../api/api';
import { core } from '../cryosync/engine';

const card = { background: '#f8f9fa', borderRadius: '16px', padding: '16px' };
const label = { fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' };

function TempChart({ readings, limit = core.T_THRESH }) {
  if (readings.length < 2) return <p style={{ color: 'var(--text-secondary)' }}>Not enough readings to chart yet.</p>;
  const W = 640;
  const H = 200;
  const L = 36;
  const B = 22;
  const T = 8;
  const R = 8;
  const t0 = new Date(readings[0].ts).getTime();
  const t1 = new Date(readings[readings.length - 1].ts).getTime();
  const temps = readings.map((r) => r.temperature);
  const lo = Math.min(0, ...temps);
  const hi = Math.max(limit + 2, ...temps);
  const x = (t) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const points = readings.map((r) => `${x(new Date(r.ts).getTime()).toFixed(1)},${y(r.temperature).toFixed(1)}`).join(' ');
  const hours = ((t1 - t0) / 3600000).toFixed(1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Temperature over time">
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e5e7eb" />
          <text x="2" y={y(v) + 4} fontSize="11" fill="#6b7280">{v.toFixed(0)}°</text>
        </g>
      ))}
      <line x1={L} x2={W - R} y1={y(limit)} y2={y(limit)} stroke="#ef4444" strokeDasharray="5 4" />
      <text x={W - R - 110} y={y(limit) - 5} fontSize="11" fill="#ef4444">{limit}°C exposure threshold</text>
      <polyline points={points} fill="none" stroke="#0d6efd" strokeWidth="1.8" />
      <text x={L} y={H - 5} fontSize="11" fill="#6b7280">start</text>
      <text x={W - R - 70} y={H - 5} fontSize="11" fill="#6b7280">{hours} h span</text>
    </svg>
  );
}

export default function CryoSyncPanel({ shipment, onChanged }) {
  const [assessment, setAssessment] = useState(null);
  const [readings, setReadings] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setAssessment(await fetchAssessment(shipment.shipmentId));
    setReadings(await fetchReadings(shipment.shipmentId));
  }, [shipment.shipmentId]);

  useEffect(() => { load(); }, [load, shipment.status]);

  const simulate = async (fault) => {
    setBusy(true);
    await simulateSensorStream(shipment.shipmentId, { fault });
    await load();
    setBusy(false);
    if (onChanged) onChanged();
  };

  const ok = assessment && assessment.status === 'ok';
  const risk = ok ? Math.round(assessment.riskScore * 100) : null;
  const riskColor = ok && assessment.riskScore >= core.RISK_THRESHOLD ? 'var(--color-red)' : (ok && assessment.riskScore >= core.WARN_THRESHOLD ? 'var(--color-amber)' : 'var(--color-green)');

  return (
    <div className="glass-card" style={{ marginBottom: '32px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Activity size={22} color="var(--color-accent)" /> CryoSync Risk Assessment
        </h2>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button className="btn btn-outline" disabled={busy} onClick={() => simulate(false)}>Add simulated sensor stream</button>
          <button className="btn btn-outline" disabled={busy} onClick={() => simulate(true)}>…with refrigeration fault</button>
        </div>
      </div>

      {!assessment && <p>Loading assessment…</p>}
      {assessment && !ok && (
        <p style={{ color: 'var(--text-secondary)' }}>
          Collecting sensor data: {assessment.samples} of {assessment.minSamples} readings. Until then the status uses the single-reading temperature rule.
          Use the simulate buttons to add a demo stream.
        </p>
      )}
      {ok && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px' }}>
          <div style={card}>
            <div style={label}>Spoilage risk</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: riskColor }}>{risk}%</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>alert at {Math.round(assessment.threshold * 100)}%</div>
          </div>
          <div style={card}>
            <div style={label}>Remaining shelf life</div>
            <div style={{ fontSize: '2rem', fontWeight: 800 }}>{assessment.remainingDays} d</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{assessment.productClass.replace('_', ' ')}{assessment.productAssumed ? ' (assumed)' : ''}</div>
          </div>
          <div style={card}>
            <div style={label}>Degree-hours &gt; 6 °C</div>
            <div style={{ fontSize: '2rem', fontWeight: 800 }}>{assessment.degreeHours}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>peak {assessment.maxTemp} °C</div>
          </div>
          <div style={card}>
            <div style={label}>Time above threshold</div>
            <div style={{ fontSize: '2rem', fontWeight: 800 }}>{assessment.excursionHours} h</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{assessment.nExcursions} excursion(s)</div>
          </div>
        </div>
      )}

      <div style={{ marginTop: '20px' }}><TempChart readings={readings} /></div>

      <p style={{ marginTop: '12px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
        This browser build estimates risk with the kinetic exposure model. The trained ensemble runs on the backend and was trained on simulated shipments;
        neither has been validated on real shipments, so treat the numbers as indicative.
      </p>
    </div>
  );
}
