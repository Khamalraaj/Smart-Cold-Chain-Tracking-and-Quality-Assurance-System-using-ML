import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShieldCheck, ShieldAlert, X } from 'lucide-react';
import { fetchPublicTrail } from '../api/api';
import './PublicShipmentSearch.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function PublicShipmentSearch() {
  const [shipmentId, setShipmentId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const search = async (event) => {
    event.preventDefault();
    const id = shipmentId.trim();
    if (!id) { setError('Enter a shipment ID to search.'); setResult(null); return; }
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) { setError('Enter a valid shipment ID.'); setResult(null); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const local = await fetchPublicTrail(id);
      if (local) {
        setResult(local);
      } else {
        const response = await fetch(`${API_URL}/api/custody/${encodeURIComponent(id)}`);
        const data = await response.json().catch(() => ({}));
        if (response.status === 404) setError('Shipment not found.');
        else if (!response.ok) setError(data.message || 'Search could not be completed. Please try again.');
        else setResult(data);
      }
    } catch {
      setError('Unable to reach the tracking service. Check your connection and try again.');
    } finally { setLoading(false); }
  };

  const clear = () => { setShipmentId(''); setResult(null); setError(''); };
  const verified = result?.verification?.valid === true;
  const risk = Number.isFinite(result?.thermal?.riskScore) ? `${Math.round(result.thermal.riskScore * 100)}%` : null;

  return (
    <main className="public-track">
      <Link to="/home" className="public-track-back">CryoSync <span>/ Shipment tracking</span></Link>
      <header className="public-track-heading"><span className="hp-section-kicker">Public shipment lookup</span><h1>Track a shipment.</h1><p>Search a shipment ID to view its public route and tamper-evident custody status.</p></header>
      <form className="public-track-form" onSubmit={search}>
        <label htmlFor="shipment-id">Shipment ID</label>
        <div className="public-track-input-row">
          <input id="shipment-id" value={shipmentId} onChange={(event) => setShipmentId(event.target.value)} placeholder="Enter shipment ID" autoComplete="off" />
          {shipmentId && <button type="button" className="public-track-clear" onClick={clear} aria-label="Clear search"><X size={18} /></button>}
          <button type="submit" disabled={loading} className="public-track-submit"><Search size={17} /> {loading ? 'Searching…' : 'Search'}</button>
        </div>
      </form>
      {error && <p className="public-track-message" role="alert">{error}</p>}
      {result && <section className="public-track-result" aria-live="polite">
        <div className="public-track-result-top"><div><span className="public-track-eyebrow">Shipment</span><h2>{result.shipmentId}</h2></div><div className={`public-track-verification ${verified ? 'is-valid' : 'is-invalid'}`}>{verified ? <ShieldCheck size={18} /> : <ShieldAlert size={18} />}{verified ? 'Chain verified' : 'Verification issue'}</div></div>
        <div className="public-track-details">
          <div><span>Product</span><strong>{result.product || 'Not available'}</strong></div>
          <div><span>Route</span><strong>{result.origin || '—'} <span aria-hidden="true">→</span> {result.destination || '—'}</strong></div>
          <div><span>Delivery</span><strong>{result.isDelivered ? 'Delivered' : 'Not marked delivered'}</strong></div>
          {risk && <div><span>Spoilage risk estimate</span><strong>{risk}</strong></div>}
          {Number.isFinite(result?.thermal?.remainingDays) && <div><span>Estimated shelf life</span><strong>{result.thermal.remainingDays} days</strong></div>}
          {Number.isFinite(result?.verification?.events) && <div><span>Verified custody events</span><strong>{result.verification.events}</strong></div>}
          {Number.isFinite(result?.events?.at(-1)?.temperature) && <div><span>Latest recorded temperature</span><strong>{result.events.at(-1).temperature}&deg;C</strong></div>}
        </div>
        <p className="public-track-note">{result.note || 'Public view. Private handler details are not shown.'}</p>
      </section>}
    </main>
  );
}
