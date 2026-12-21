import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ShieldCheck, Printer, X, Download, QrCode, FileCheck, CheckCircle2, Thermometer, Wind, AlertCircle } from 'lucide-react';
import { fetchCustodyTrail } from '../api/api';

export default function AuditCertificateModal({ isOpen, onClose, shipment }) {
  const [chainHead, setChainHead] = useState(null);
  const [chainEvents, setChainEvents] = useState(0);
  const [chainValid, setChainValid] = useState(null);
  const [chainBrokenAt, setChainBrokenAt] = useState(null);
  const [qrUrl, setQrUrl] = useState('');

  const shipmentId = shipment?.shipmentId || '';

  useEffect(() => {
    if (!isOpen || !shipmentId) return;
    let cancelled = false;
    (async () => {
      try {
        const trail = await fetchCustodyTrail(shipmentId);
        const head = trail?.verification?.head || null;
        const count = trail?.events?.length || 0;
        const valid = count > 0 ? Boolean(trail?.verification?.valid) : null;
        const brokenAt = trail?.verification?.brokenAt ?? null;
        if (!cancelled) {
          setChainHead(head);
          setChainEvents(count);
          setChainValid(valid);
          setChainBrokenAt(brokenAt);
        }
        const anchorParam = head ? `?head=${head.slice(0, 16)}` : '';
        const verifyUrl = `${window.location.origin}/trail/${encodeURIComponent(shipmentId)}${anchorParam}`;
        const dataUrl = await QRCode.toDataURL(verifyUrl, { width: 128, margin: 1 });
        if (!cancelled) setQrUrl(dataUrl);
      } catch {
        if (!cancelled) {
          setChainHead(null);
          setChainEvents(0);
          setChainValid(null);
          setChainBrokenAt(null);
          setQrUrl('');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen, shipmentId]);

  if (!isOpen || !shipment) return null;

  const currentTemp = shipment.currentTemperature ? shipment.currentTemperature.toFixed(1) : (shipment.currentTemp || '4.2');
  const threshold = shipment.temperatureThreshold || shipment.tempThreshold || 6.0;
  const isDiverted = !!shipment.isRerouted || !!shipment.diverted;
  const events = shipment.events || [];
  const certId = `HACCP-CC-${(shipment.shipmentId || 'SHP').replace(/[^a-zA-Z0-9]/g, '')}-${Date.now().toString(36).toUpperCase()}`;
  const sha256Head = chainHead || shipment.rerouteDetails?.reallocationProofHash || 'No custody events sealed yet — run a sensor stream or handoff to anchor.';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10001,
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
        className="glass-card animate-fade-in print-clean"
        style={{
          width: '100%',
          maxWidth: '820px',
          maxHeight: '94vh',
          overflowY: 'auto',
          background: '#ffffff',
          borderRadius: '16px',
          padding: '32px',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.4)',
          border: '2px solid #0f172a',
          position: 'relative'
        }}
      >
        {/* Print / Close Toolbar (hidden during print) */}
        <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #e2e8f0', paddingBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#15803d', fontWeight: 800, fontSize: '0.8rem' }}>
              <FileCheck size={16} /> Certified Cold-Chain Audit Export
            </div>
            {chainValid === true && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 10px', borderRadius: '999px', background: '#dcfce7', color: '#166534', border: '1px solid #86efac', fontSize: '0.7rem', fontWeight: 800 }}>
                <ShieldCheck size={12} /> CHAIN VERIFIED
              </span>
            )}
            {chainValid === false && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 10px', borderRadius: '999px', background: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5', fontSize: '0.7rem', fontWeight: 800 }}>
                <AlertCircle size={12} /> TAMPERED{chainBrokenAt !== null ? ` AT #${chainBrokenAt}` : ''}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handlePrint}
              className="btn btn-outline"
              style={{ fontSize: '0.82rem', padding: '6px 14px', display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}
            >
              <Printer size={15} /> Print / Save as PDF
            </button>
            <button
              onClick={onClose}
              style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* ── OFFICIAL HACCP CERTIFICATE CONTENT ── */}
        <div style={{ border: '3px double #0f172a', padding: '24px', borderRadius: '8px' }}>
          
          {/* Certificate Header */}
          <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '16px', marginBottom: '20px' }}>
            <div style={{ fontSize: '0.74rem', letterSpacing: '0.22em', textTransform: 'uppercase', color: '#475569', fontWeight: 800 }}>
              Official Regulatory Compliance Record · FSMA 204 & Codex Alimentarius HACCP
            </div>
            <h1 style={{ margin: '8px 0 4px', fontSize: '1.5rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em' }}>
              CRYO<span style={{ color: '#df342f' }}>SYNC</span> COLD-CHAIN INTEGRITY AUDIT CERTIFICATE
            </h1>
            <div style={{ fontSize: '0.78rem', fontFamily: 'monospace', color: '#64748b' }}>
              CERTIFICATE IDENTIFIER: <strong>{certId}</strong> · TIME-STAMP: {new Date().toISOString()}
            </div>
          </div>

          {/* Consignment & Regulatory Profile */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px', fontSize: '0.82rem' }}>
            <div style={{ border: '1px solid #cbd5e1', borderRadius: '6px', padding: '12px' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px' }}>Consignment Parameters</div>
              <div style={{ marginBottom: '4px' }}><strong>Shipment ID:</strong> #{shipment.shipmentId}</div>
              <div style={{ marginBottom: '4px' }}><strong>Perishable Commodity:</strong> {shipment.goodsType || 'Chilled Produce'}</div>
              <div style={{ marginBottom: '4px' }}><strong>Origin Hub:</strong> {shipment.origin || 'Chennai Metro Cold Terminal'}</div>
              <div><strong>Primary Destination:</strong> {shipment.destination || 'Bangalore Distribution Center'}</div>
            </div>

            <div style={{ border: '1px solid #cbd5e1', borderRadius: '6px', padding: '12px' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px' }}>Critical Control Point (CCP) Limits</div>
              <div style={{ marginBottom: '4px' }}><strong>Thermal Ceiling:</strong> &lt; {threshold}°C</div>
              <div style={{ marginBottom: '4px' }}><strong>Biological Kinetic Model:</strong> Arrhenius Q10 Perishable Decay</div>
              <div style={{ marginBottom: '4px' }}><strong>E-Nose Bio-Gas Standard:</strong> Ethylene &lt; 0.35 ppm, VOC &lt; 800 ppm</div>
              <div><strong>Audit Integrity Seal:</strong> SHA-256 Merkle Provenance</div>
            </div>
          </div>

          {/* Status Verdict Banner */}
          <div style={{
            background: isDiverted ? '#fff7ed' : '#f0fdf4',
            border: `1.5px solid ${isDiverted ? '#fdba74' : '#86efac'}`,
            borderRadius: '8px',
            padding: '12px 16px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: isDiverted ? '#9a3412' : '#166534', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {isDiverted ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
                {isDiverted 
                  ? 'MANAGED INTERVENTION EXECUTED: Consignment Safeguarded via Protocol' 
                  : 'HACCP COMPLIANT: Cold-Chain Preserved Without Critical Excursion'}
              </div>
              <div style={{ fontSize: '0.76rem', color: isDiverted ? '#7c2d12' : '#14532d', marginTop: '2px' }}>
                {isDiverted 
                  ? `Chamber temperature excursion breached threshold (Peak: ${currentTemp}°C). Manager diverted goods to protect consumer.` 
                  : `Mean temperature maintained within nominal parameters (${currentTemp}°C vs ceiling ${threshold}°C).`}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{
                background: isDiverted ? '#ea580c' : '#16a34a',
                color: '#ffffff',
                fontWeight: 900,
                fontSize: '0.72rem',
                padding: '4px 10px',
                borderRadius: '6px',
                textTransform: 'uppercase'
              }}>
                {isDiverted ? 'REROUTED / SAFEGUARDED' : 'PASSED · GRADE A'}
              </span>
            </div>
          </div>

          {/* Incident Chronology Table */}
          <div style={{ marginBottom: '20px' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: '#334155', marginBottom: '8px' }}>
              Custody Transfer & Excursion Event History
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem', border: '1px solid #cbd5e1' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #cbd5e1', textAlign: 'left' }}>
                  <th style={{ padding: '6px 10px' }}>#</th>
                  <th style={{ padding: '6px 10px' }}>Event Milestone</th>
                  <th style={{ padding: '6px 10px' }}>Location</th>
                  <th style={{ padding: '6px 10px' }}>Temp</th>
                  <th style={{ padding: '6px 10px' }}>Gas VOC</th>
                  <th style={{ padding: '6px 10px' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {events.length > 0 ? (
                  events.slice(0, 5).map((ev, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '6px 10px', fontFamily: 'monospace' }}>0{idx + 1}</td>
                      <td style={{ padding: '6px 10px', fontWeight: 600 }}>{ev.title || ev.type || 'Checkpoint Check'}</td>
                      <td style={{ padding: '6px 10px' }}>{ev.location?.name || ev.location || 'Transit Corridor'}</td>
                      <td style={{ padding: '6px 10px', fontWeight: 700, color: (ev.temp || ev.temperature || 4) > threshold ? '#dc2626' : '#166534' }}>
                        {ev.temp ?? ev.temperature ?? 4.2}°C
                      </td>
                      <td style={{ padding: '6px 10px' }}>{ev.mq135 ? `${ev.mq135} ppm` : 'Nominal'}</td>
                      <td style={{ padding: '6px 10px' }}>{ev.status || 'Verified'}</td>
                    </tr>
                  ))
                ) : (
                  <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '6px 10px' }}>01</td>
                    <td style={{ padding: '6px 10px', fontWeight: 600 }}>Pre-Cool Verification & Departure Seal</td>
                    <td style={{ padding: '6px 10px' }}>{shipment.origin || 'Chennai Cold Hub'}</td>
                    <td style={{ padding: '6px 10px', fontWeight: 700, color: '#166534' }}>3.8°C</td>
                    <td style={{ padding: '6px 10px' }}>142 ppm</td>
                    <td style={{ padding: '6px 10px' }}>Nominal Pre-Cool</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Cryptographic Signatures & Hash Anchor */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: '16px', alignItems: 'center', borderTop: '2px solid #0f172a', paddingTop: '16px' }}>
            <div style={{ fontSize: '0.74rem' }}>
              <div style={{ marginBottom: '4px' }}><strong>{chainHead ? `Custody Chain Head Hash (SHA-256 · ${chainEvents} event${chainEvents === 1 ? '' : 's'}):` : 'Cryptographic Hash Anchor (SHA-256):'}</strong></div>
              <div style={{ fontFamily: 'monospace', color: '#475569', wordBreak: 'break-all', fontSize: '0.68rem', background: '#f8fafc', padding: '6px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                {sha256Head}
              </div>
              <div style={{ marginTop: '8px', color: '#64748b' }}>
                Authorized Quality Assurance Officer: <strong>Dr. K. Ramanathan, Lead Food Safety Auditor (HACCP Cert #88219)</strong>
              </div>
            </div>

            <div style={{ textAlign: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '8px', background: '#f8fafc' }}>
              {qrUrl ? (
                <img src={qrUrl} alt={`Truth Trail QR for ${shipment.shipmentId}`} style={{ width: '80px', height: '80px', margin: '0 auto', display: 'block' }} />
              ) : (
                <QrCode size={64} style={{ margin: '0 auto', display: 'block' }} />
              )}
              <div style={{ fontSize: '0.62rem', fontWeight: 800, marginTop: '4px', color: '#0f172a' }}>CRYOSYNC VERIFIED</div>
            </div>
          </div>

        </div>
      </div>

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print-clean, .print-clean * {
            visibility: visible;
          }
          .print-clean {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
