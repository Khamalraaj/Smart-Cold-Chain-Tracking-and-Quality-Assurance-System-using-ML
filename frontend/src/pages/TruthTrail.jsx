import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchPublicTrail } from '../api/api';
import { VerificationBadge } from '../components/CustodyChainPanel';

const typeLabel = {
  created: 'Shipment created', creation_approved: 'Creation approved', handoff: 'Handoff', signoff: 'Manager sign-off',
  reroute: 'Rerouted', delivered: 'Delivered',
};

export default function TruthTrail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const head = params.get('head');
  const [data, setData] = useState(undefined);

  useEffect(() => { fetchPublicTrail(id, head).then(setData); }, [id, head]);

  if (data === undefined) return <div style={{ textAlign: 'center', padding: '50px' }}>Loading truth trail…</div>;
  if (data === null) {
    return (
      <div style={{ maxWidth: '600px', margin: '60px auto', padding: '0 20px', textAlign: 'center' }}>
        <h2>Shipment not found</h2>
        <p style={{ color: 'var(--text-secondary)' }}>This standalone build keeps shipment data in the browser that created it, and records expire after an hour.</p>
        <Link to="/login">Back to sign in</Link>
      </div>
    );
  }

  return (
    <div className="animate-fade-in" style={{ maxWidth: '720px', margin: '0 auto', padding: '32px 20px 80px' }}>
      <div className="glass-card">
        <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Truth trail · {data.shipmentId}</h1>
        <p style={{ color: 'var(--text-secondary)' }}>{data.product} · {data.origin} → {data.destination}{data.isDelivered ? ' · delivered' : ''}</p>
        <div style={{ margin: '16px 0' }}><VerificationBadge v={data.verification} /></div>
        {!head && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No anchor supplied. Scan the shipment QR code to check against the anchored head.</p>}

        <div style={{ marginTop: '20px' }}>
          {data.events.map((e) => (
            <div key={e.eventNo} style={{ borderLeft: '3px solid var(--color-accent)', paddingLeft: '14px', paddingBottom: '16px' }}>
              <div style={{ fontWeight: 700 }}>#{e.eventNo} {typeLabel[e.type] || e.type}{e.location ? ` · ${e.location}` : ''}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {new Date(e.timestamp).toLocaleString()}{e.temperature != null ? ` · ${e.temperature} °C` : ''}
              </div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.72rem', color: 'var(--text-muted)' }}>{e.hashPrefix}</div>
            </div>
          ))}
        </div>

        {data.thermal && (
          <div style={{ marginTop: '12px', padding: '16px', background: '#f8f9fa', borderRadius: '16px' }}>
            <div style={{ fontWeight: 800, marginBottom: '6px' }}>Thermal exposure</div>
            <div>Estimated remaining shelf life <b>{data.thermal.remainingDays} days</b> · degree-hours above 6 °C <b>{data.thermal.degreeHours}</b> · peak <b>{data.thermal.maxTemp} °C</b></div>
          </div>
        )}
        <p style={{ marginTop: '16px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Thermal estimates come from a model trained on simulated data and have not been validated on real shipments.
        </p>
      </div>
    </div>
  );
}
