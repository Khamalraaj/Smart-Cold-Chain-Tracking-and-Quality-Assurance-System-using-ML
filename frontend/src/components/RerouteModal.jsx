import React, { useState, useMemo, useEffect } from 'react';
import { AlertTriangle, MapPin, ShieldAlert, CheckCircle, ArrowRight, Truck, Thermometer, Layers, X, DollarSign, RefreshCw, Compass } from 'lucide-react';
import { AVAILABLE_COLD_HUBS_MARKETS, approveReroute, calculateSalvageEconomics, dispatchReplacementShipment } from '../api/api';

const getDistKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

export default function RerouteModal({ isOpen, onClose, shipment, onRerouted }) {
  // Breach coordinate & stop name where the vehicle is currently HALTED
  const breachCoord = shipment?.excursionDetails?.coord
    ? { lat: shipment.excursionDetails.coord[0], lng: shipment.excursionDetails.coord[1] }
    : (shipment?.currentLocation || { lat: 12.9165, lng: 79.1325 }); // default Vellore stop
  const breachLat = breachCoord.lat;
  const breachLng = breachCoord.lng;

  const breachStopName = shipment?.excursionDetails?.stopName || `Checkpoint Stop ${shipment?.excursionStop || 2}`;
  const destCoord = shipment?.destCoords || { lat: 12.9716, lng: 77.5946 };
  const destLat = destCoord.lat;
  const destLng = destCoord.lng;
  const originName = shipment?.origin || 'Chennai';
  const destinationName = shipment?.destination || 'Bangalore';
  const currentTemp = shipment?.currentTemperature ? shipment.currentTemperature.toFixed(1) : '9.8';
  const threshold = shipment?.temperatureThreshold || 6.0;
  const riskPercent = shipment?.riskScore ? (shipment.riskScore * 100).toFixed(0) : '88';

  // Calculate distance from the BREACHED STOP and filter only nearest hubs along the route
  const availableCorridorHubs = useMemo(() => {
    const distStopToDest = getDistKm(breachLat, breachLng, destLat, destLng);

    const evaluated = AVAILABLE_COLD_HUBS_MARKETS.map(hub => {
      const distFromStop = getDistKm(breachLat, breachLng, hub.lat, hub.lng);
      const distHubToDest = getDistKm(hub.lat, hub.lng, destLat, destLng);

      let directionTag = 'immediate';
      let directionLabel = `${distFromStop} km · Immediate Local Terminal`;
      let directionBadgeColor = '#059669';
      let directionBg = '#dcfce7';
      let icon = '🎯';

      if (distFromStop <= 10) {
        directionTag = 'immediate';
        directionLabel = `🎯 Immediate Terminal at Stop (${distFromStop} km)`;
        directionBadgeColor = '#059669';
        directionBg = '#dcfce7';
        icon = '🎯';
      } else if (distHubToDest < distStopToDest - 6) {
        directionTag = 'forward';
        directionLabel = `➡️ ${distFromStop} km Forward (towards ${destinationName})`;
        directionBadgeColor = '#0284c7';
        directionBg = '#e0f2fe';
        icon = '➡️';
      } else {
        directionTag = 'backward';
        directionLabel = `⬅️ ${distFromStop} km Backward (towards ${originName})`;
        directionBadgeColor = '#b45309';
        directionBg = '#fef3c7';
        icon = '⬅️';
      }

      return {
        ...hub,
        distanceKm: distFromStop,
        directionTag,
        directionLabel,
        directionBadgeColor,
        directionBg,
        icon
      };
    });

    // STRICT NEAREST CORRIDOR FILTER (Only nearest forward/backward hubs along route corridor within 85 km)
    const closeHubs = evaluated
      .filter(h => h.distanceKm <= 85)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    if (closeHubs.length >= 2) return closeHubs;
    return [...evaluated].sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 3);
  }, [breachLat, breachLng, destLat, destLng, originName, destinationName]);

  const [selectedHubId, setSelectedHubId] = useState(availableCorridorHubs[0]?.id || 'vellore_park');
  const [scope, setScope] = useState('entire'); // 'entire' | 'partial'
  const [spoiledPercentage, setSpoiledPercentage] = useState(40);
  const [autoDispatchReplacement, setAutoDispatchReplacement] = useState(true);
  const [customReason, setCustomReason] = useState(
    `Thermal excursion breached biological safety threshold at ${breachStopName} (${currentTemp}°C vs < ${threshold}°C limit). Diverted from ${breachStopName} to prevent perishable loss and protect original consignee.`
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (availableCorridorHubs.length > 0 && !availableCorridorHubs.some(h => h.id === selectedHubId)) {
      setSelectedHubId(availableCorridorHubs[0].id);
    }
  }, [availableCorridorHubs, selectedHubId]);

  const selectedHub = availableCorridorHubs.find(h => h.id === selectedHubId) || availableCorridorHubs[0];

  // Live Salvage Economics calculation from the breach stop
  const economics = useMemo(() => {
    if (!shipment) return null;
    return calculateSalvageEconomics(shipment, scope, spoiledPercentage, selectedHub);
  }, [shipment, scope, spoiledPercentage, selectedHub]);

  if (!isOpen || !shipment) return null;

  const handleExecuteReroute = async () => {
    setIsSubmitting(true);
    try {
      let replacement = null;
      if (autoDispatchReplacement) {
        replacement = await dispatchReplacementShipment(shipment.shipmentId || shipment._id);
      }

      await approveReroute(shipment.shipmentId || shipment._id, {
        targetHub: selectedHub,
        scope,
        spoiledPercentage: scope === 'partial' ? spoiledPercentage : 100,
        reason: customReason,
        newConsumer: selectedHub.buyerCoop || `${selectedHub.name} Agro Processing Cooperative`,
        excursionTemp: parseFloat(currentTemp),
        riskScore: shipment.riskScore || 0.884,
        managerSignoff: 'Operations Director (Verified Manager)',
        replacementShipmentId: replacement ? replacement.shipmentId : null
      });

      if (onRerouted) onRerouted();
      onClose();
    } catch (err) {
      alert('Failed to execute reroute: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'rgba(15, 23, 42, 0.78)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="glass-card animate-fade-in"
        style={{
          width: '100%',
          maxWidth: '840px',
          maxHeight: '94vh',
          overflowY: 'auto',
          background: '#ffffff',
          borderRadius: '20px',
          padding: '28px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.35)',
          border: '1.5px solid rgba(223, 52, 47, 0.35)'
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '18px', borderBottom: '1px solid var(--border-light)', paddingBottom: '14px' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(223, 52, 47, 0.1)', color: 'var(--color-red)', padding: '4px 12px', borderRadius: '9999px', fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', marginBottom: '6px' }}>
              <ShieldAlert size={14} /> Cryo-Intervene Protocol · Route Diversion
            </div>
            <h2 style={{ margin: 0, fontSize: '1.4rem', color: 'var(--text-primary)', fontWeight: 800 }}>
              Emergency In-Transit Diversion & Salvage
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'rgba(23, 21, 19, 0.05)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-secondary)' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Incident Summary Card — Anchored to the exact breached stop */}
        <div style={{ background: '#fff5f5', border: '1.5px solid #fecaca', borderRadius: '14px', padding: '16px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#b91c1c' }}>
              ⚠️ At-Risk Consignment: {shipment.shipmentId}
            </span>
            <span style={{ fontSize: '0.72rem', background: '#fee2e2', color: '#991b1b', padding: '3px 10px', borderRadius: '9999px', fontWeight: 800 }}>
              {riskPercent}% ML Spoilage Risk
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', fontSize: '0.8rem' }}>
            <div>
              <span style={{ color: '#64748b', fontSize: '0.7rem' }}>Breach Location:</span>
              <div style={{ fontWeight: 800, color: '#dc2626', fontSize: '0.95rem' }}>{breachStopName}</div>
              <span style={{ color: '#64748b', fontSize: '0.65rem' }}>🛑 Vehicle Halted at Stop</span>
            </div>
            <div>
              <span style={{ color: '#64748b', fontSize: '0.7rem' }}>Stop Temperature:</span>
              <div style={{ fontWeight: 800, color: '#dc2626', fontSize: '1.05rem' }}>{currentTemp}°C</div>
              <span style={{ color: '#64748b', fontSize: '0.65rem' }}>Limit: &lt; {threshold}°C</span>
            </div>
            <div>
              <span style={{ color: '#64748b', fontSize: '0.7rem' }}>Diversion Journey:</span>
              <div style={{ fontWeight: 700, color: '#1e293b' }}>
                {breachStopName} → {selectedHub.name}
              </div>
              <span style={{ color: '#0284c7', fontSize: '0.65rem', fontWeight: 700 }}>
                Departs from {breachStopName} (Not Chennai)
              </span>
            </div>
            <div>
              <span style={{ color: '#64748b', fontSize: '0.7rem' }}>Original Consignee:</span>
              <div style={{ fontWeight: 700, color: '#1e293b' }}>
                {shipment.consumerName || 'Bangalore Organic Retail Hub'}
              </div>
            </div>
          </div>
        </div>

        {/* ── STEP 1: SELECT NEAREST WHOLESALE MARKET / COLD HUB ALONG ROUTE ── */}
        <div style={{ marginBottom: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              1. Select Nearest Hub Along Corridor ({availableCorridorHubs.length} within {selectedHub.distanceKm || 6}–120 km)
            </label>
            <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
              Sorted by highway distance from {breachStopName}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '10px' }}>
            {availableCorridorHubs.map(hub => {
              const isSelected = selectedHubId === hub.id;
              return (
                <div
                  key={hub.id}
                  onClick={() => setSelectedHubId(hub.id)}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: isSelected ? '2px solid #df342f' : '1px solid rgba(23, 21, 19, 0.12)',
                    background: isSelected ? 'rgba(223, 52, 47, 0.04)' : '#ffffff',
                    cursor: 'pointer',
                    transition: 'all 0.18s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '0.66rem', fontWeight: 800, background: hub.directionBg, color: hub.directionBadgeColor, padding: '2px 8px', borderRadius: '6px' }}>
                      {hub.icon} {hub.directionLabel}
                    </span>
                    {isSelected && (
                      <span style={{ color: '#df342f', display: 'flex' }}><CheckCircle size={15} /></span>
                    )}
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', color: isSelected ? '#df342f' : '#1e293b', lineHeight: 1.25, marginBottom: '4px' }}>
                    {hub.name}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: '#64748b' }}>
                    {hub.city} · {hub.tempRange}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── STEP 2: CONSIGNMENT SHIFT / SALVAGE SCOPE ── */}
        <div style={{ marginBottom: '22px' }}>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            2. Consignment Diversion Scope
          </label>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
            {/* Option A: Entire Consignment */}
            <div
              onClick={() => setScope('entire')}
              style={{
                padding: '14px',
                borderRadius: '12px',
                border: scope === 'entire' ? '2px solid #df342f' : '1px solid rgba(23, 21, 19, 0.12)',
                background: scope === 'entire' ? 'rgba(223, 52, 47, 0.04)' : '#ffffff',
                cursor: 'pointer'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '0.9rem', color: scope === 'entire' ? '#df342f' : '#1e293b', marginBottom: '4px' }}>
                <Truck size={17} /> Shift Entire Consignment (100%)
              </div>
              <p style={{ margin: 0, fontSize: '0.74rem', color: '#64748b', lineHeight: 1.4 }}>
                Diverts full truckload from {breachStopName} to {selectedHub.name} for wholesale auction.
              </p>
            </div>

            {/* Option B: Partial Spoiled Batch */}
            <div
              onClick={() => setScope('partial')}
              style={{
                padding: '14px',
                borderRadius: '12px',
                border: scope === 'partial' ? '2px solid #df342f' : '1px solid rgba(23, 21, 19, 0.12)',
                background: scope === 'partial' ? 'rgba(223, 52, 47, 0.04)' : '#ffffff',
                cursor: 'pointer'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '0.9rem', color: scope === 'partial' ? '#df342f' : '#1e293b', marginBottom: '4px' }}>
                <Layers size={17} /> Shift Only Spoiled / Compromised Pallets
              </div>
              <p style={{ margin: 0, fontSize: '0.74rem', color: '#64748b', lineHeight: 1.4 }}>
                Segregates only the affected produce at {breachStopName}; safe pallets proceed to destination.
              </p>
            </div>
          </div>

          {/* Sub-selector for Partial Percentage */}
          {scope === 'partial' && (
            <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>
                Portion Identified as Spoiled/Degraded at {breachStopName}:
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                {[20, 35, 40, 50, 60].map(pct => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setSpoiledPercentage(pct)}
                    className="btn"
                    style={{
                      padding: '4px 12px',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      background: spoiledPercentage === pct ? '#df342f' : '#ffffff',
                      color: spoiledPercentage === pct ? '#ffffff' : '#334155',
                      border: '1px solid ' + (spoiledPercentage === pct ? '#df342f' : '#cbd5e1'),
                      borderRadius: '8px'
                    }}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── ECONOMIC LOSS MINIMIZATION & SALVAGE RECOVERY CALCULATOR ── */}
        {economics && (
          <div style={{ background: '#f0fdf4', border: '1.5px solid #bbf7d0', borderRadius: '14px', padding: '16px', marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ fontWeight: 800, fontSize: '0.84rem', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <DollarSign size={16} /> Economic Salvage Recovery ({breachStopName} → {selectedHub.name})
              </span>
              <span style={{ fontSize: '0.72rem', background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '6px', fontWeight: 800 }}>
                {economics.roiMultiple}x ROI vs Scrapping
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', fontSize: '0.78rem' }}>
              <div style={{ background: '#ffffff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #dcfce7' }}>
                <span style={{ color: '#64748b', fontSize: '0.68rem', display: 'block' }}>Diverted Cargo</span>
                <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.95rem' }}>{economics.divertedWeightKg.toLocaleString()} kg</span>
              </div>
              <div style={{ background: '#ffffff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #dcfce7' }}>
                <span style={{ color: '#64748b', fontSize: '0.68rem', display: 'block' }}>Liquidation Value</span>
                <span style={{ fontWeight: 800, color: '#059669', fontSize: '0.95rem' }}>₹{economics.salvageGrossValue.toLocaleString()}</span>
                <span style={{ color: '#64748b', fontSize: '0.62rem' }}>({economics.salvageRatePercent}% rate)</span>
              </div>
              <div style={{ background: '#ffffff', padding: '8px 10px', borderRadius: '8px', border: '1px solid #dcfce7' }}>
                <span style={{ color: '#64748b', fontSize: '0.68rem', display: 'block' }}>Diversion Distance & Fuel</span>
                <span style={{ fontWeight: 700, color: '#dc2626', fontSize: '0.95rem' }}>{selectedHub.distanceKm} km (-₹{economics.diversionTransitCost})</span>
              </div>
              <div style={{ background: '#dcfce7', padding: '8px 10px', borderRadius: '8px', border: '1px solid #86efac' }}>
                <span style={{ color: '#15803d', fontSize: '0.68rem', display: 'block', fontWeight: 700 }}>Net Loss Prevented</span>
                <span style={{ fontWeight: 900, color: '#14532d', fontSize: '1.05rem' }}>₹{economics.netLossPrevented.toLocaleString()}</span>
              </div>
            </div>
          </div>
        )}

        {/* ── 1-CLICK AUTOMATED REPLACEMENT DISPATCH ── */}
        <div style={{ background: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '14px', padding: '14px 16px', marginBottom: '20px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={autoDispatchReplacement}
              onChange={(e) => setAutoDispatchReplacement(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#2563eb', cursor: 'pointer' }}
            />
            <div>
              <span style={{ fontWeight: 800, fontSize: '0.86rem', color: '#1e40af', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <RefreshCw size={15} /> Auto-Dispatch Priority Replacement Consignment for Original Customer
              </span>
              <p style={{ margin: '2px 0 0', fontSize: '0.74rem', color: '#3b82f6', lineHeight: 1.35 }}>
                Immediately launches a fresh reefer order with pre-cooled chamber from origin hub so the customer's delivery timeline is preserved.
              </p>
            </div>
          </label>
        </div>

        {/* ── STEP 3: REALLOCATION NOTICE & NEW BUYER ── */}
        <div style={{ background: '#fcfaf8', border: '1px solid rgba(23, 21, 19, 0.1)', borderRadius: '12px', padding: '14px 16px', marginBottom: '22px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '10px' }}>
            <div>
              <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                Diversion Origin (Current Halt):
              </span>
              <div style={{ fontWeight: 800, color: '#dc2626', fontSize: '0.85rem' }}>
                {breachStopName}
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                Reallocated Salvage Hub / Buyer:
              </span>
              <div style={{ fontWeight: 800, color: '#df342f', fontSize: '0.85rem' }}>
                {selectedHub.buyerCoop || `${selectedHub.name} Processing Unit`}
              </div>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
              Reason for Shift & Custody Record Note:
            </label>
            <input
              type="text"
              className="input-field"
              style={{ width: '100%', fontSize: '0.8rem', padding: '8px 12px' }}
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
            />
          </div>
        </div>

        {/* ── Action Buttons ── */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-outline"
            style={{ padding: '10px 22px' }}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExecuteReroute}
            className="btn btn-primary"
            style={{ padding: '10px 24px', fontWeight: 800 }}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Sealing Cryptographic Reroute...' : `✓ Divert from ${breachStopName} → ${selectedHub.name}`}
          </button>
        </div>
      </div>
    </div>
  );
}
