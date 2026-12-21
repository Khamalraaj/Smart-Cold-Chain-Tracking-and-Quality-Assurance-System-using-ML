import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Link2 } from 'lucide-react';
import { fetchCustodyTrail, hasTamperDemo, tamperDemo } from '../api/api';

const typeLabel = {
  created: 'Shipment created', creation_approved: 'Creation approved', handoff: 'Handoff', signoff: 'Manager sign-off',
  reroute: 'Rerouted', delivered: 'Delivered',
};

export function VerificationBadge({ v }) {
  if (!v || v.events === 0) return <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>No custody events</span>;
  const good = v.valid;
  const text = good ? `Chain verified${v.anchorMatch ? ' and matches anchor' : ''}` : (v.anchorMatch === false ? 'Does not match anchor' : `Broken at event #${v.brokenAt}`);
  return (
    <span style={{ background: good ? '#d1fae5' : '#fee2e2', color: good ? '#065f46' : '#b91c1c', padding: '6px 14px', borderRadius: '40px', fontWeight: 800, fontSize: '0.85rem' }}>
      {text}
    </span>
  );
}

export default function CustodyChainPanel({ shipmentId, refreshKey }) {
  const [trail, setTrail] = useState(null);
  const [anchor, setAnchor] = useState('');
  const [result, setResult] = useState(null);
  const [qr, setQr] = useState(null);
  const [tampered, setTampered] = useState(hasTamperDemo(shipmentId));

  const load = useCallback(async () => {
    const t = await fetchCustodyTrail(shipmentId);
    setTrail(t);
    setResult(null);
    if (t.verification.events > 0) {
      const url = `${window.location.origin}/trail/${encodeURIComponent(shipmentId)}?head=${t.verification.head.slice(0, 16)}`;
      try {
        const svg = await QRCode.toString(url, { type: 'svg', margin: 1 });
        setQr({ url, image: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` });
      } catch {
        setQr({ url, image: null });
      }
    }
  }, [shipmentId]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const verify = async () => setResult((await fetchCustodyTrail(shipmentId, anchor.trim() || null)).verification);

  const toggleTamper = async () => {
    await tamperDemo(shipmentId, !tampered);
    setTampered(!tampered);
    await load();
  };

  if (!trail) return null;
  const v = result || trail.verification;

  return (
    <div className="glass-card" style={{ marginBottom: '32px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Link2 size={22} color="var(--color-accent)" /> Custody Chain
        </h2>
        <VerificationBadge v={v} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
        <div>
          {trail.events.map((e) => (
            <div key={e.eventNo} style={{ borderLeft: '3px solid var(--border-light)', paddingLeft: '14px', paddingBottom: '14px' }}>
              <div style={{ fontWeight: 700 }}>#{e.eventNo} {typeLabel[e.type] || e.type}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{new Date(e.timestamp).toLocaleString()}</div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.72rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>{e.hash.slice(0, 32)}…</div>
            </div>
          ))}
          {!trail.events.length && <p style={{ color: 'var(--text-secondary)' }}>No custody events recorded yet.</p>}
        </div>

        <div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
            Each record includes the hash of the one before it. Checking against a head hash kept outside this store (for example the one in the QR code)
            also catches deleted or rewritten records.
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input className="input-field" style={{ flex: 1, minWidth: '160px' }} placeholder="External anchor (hash prefix)" value={anchor} onChange={(e) => setAnchor(e.target.value)} />
            <button className="btn btn-primary" onClick={verify}>Verify</button>
          </div>
          <div style={{ marginTop: '12px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button className="btn btn-outline" onClick={() => setAnchor(trail.verification.head.slice(0, 16))}>Use current head as anchor</button>
            <button className="btn btn-outline" onClick={toggleTamper} disabled={!trail.events.length}>{tampered ? 'Restore record (demo)' : 'Simulate tampering (demo)'}</button>
          </div>
          {qr && (
            <div style={{ marginTop: '16px', display: 'flex', gap: '16px', alignItems: 'center' }}>
              {qr.image && <img src={qr.image} width="120" height="120" alt="QR code for the public truth trail" style={{ borderRadius: '8px', border: '1px solid var(--border-light)', background: '#fff' }} />}
              <div style={{ fontSize: '0.8rem' }}>
                <div style={{ fontWeight: 700 }}>Consumer truth trail</div>
                <a href={qr.url} target="_blank" rel="noreferrer">Open public view</a>
                <div style={{ color: 'var(--text-muted)', marginTop: '4px' }}>QR carries a 64-bit head prefix. In this standalone build the data is stored in this browser only.</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
