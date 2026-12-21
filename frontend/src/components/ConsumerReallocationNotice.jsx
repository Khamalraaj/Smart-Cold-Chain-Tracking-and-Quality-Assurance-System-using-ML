import React, { useState } from 'react';
import { ShieldCheck, ShieldAlert, CheckCircle, ArrowRight, Truck, Thermometer, Layers, Hash, Calendar, FileText, ExternalLink, RefreshCw } from 'lucide-react';
import { acknowledgeConsumerReroute } from '../api/api';
import AuditCertificateModal from './AuditCertificateModal';

export default function ConsumerReallocationNotice({ shipment, onAcknowledged, onSelectReplacement }) {
  if (!shipment || (!shipment.isRerouted && !shipment.diverted) || !shipment.rerouteDetails) return null;

  const details = shipment.rerouteDetails;
  const [isAcknowledged, setIsAcknowledged] = useState(details.isAcknowledgedByConsumer || false);
  const [isBusy, setIsBusy] = useState(false);
  const [showAuditCert, setShowAuditCert] = useState(false);

  const replacementId = shipment.replacementShipmentId || details.replacementShipmentId;

  const handleAcknowledge = async () => {
    setIsBusy(true);
    try {
      await acknowledgeConsumerReroute(shipment.shipmentId || shipment._id);
      setIsAcknowledged(true);
      if (onAcknowledged) onAcknowledged();
    } catch (e) {
      console.error(e);
    } finally {
      setIsBusy(false);
    }
  };

  const isPartial = details.scope === 'partial';

  return (
    <>
      <div
        className="glass-card animate-fade-in"
        style={{
          background: '#ffffff',
          border: '1.5px solid #f87171',
          borderRadius: '16px',
          padding: '24px',
          marginBottom: '24px',
          boxShadow: '0 8px 30px rgba(223, 52, 47, 0.08)'
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '14px', borderBottom: '1px solid rgba(23, 21, 19, 0.08)', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <ShieldAlert size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#991b1b' }}>
                  CryoSync Quality Assurance · In-Transit Incident Intercept
                </h3>
              </div>
              <span style={{ fontSize: '0.74rem', color: '#64748b' }}>
                Automatic Protection Protocol for Order #{shipment.shipmentId}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.72rem', fontWeight: 800, padding: '4px 12px', borderRadius: '9999px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {isPartial ? `Partial Shift: ${details.spoiledPercentage}% Compromised Batch` : 'Full Order Protected & Reallocated'}
            </span>
            <button
              onClick={() => setShowAuditCert(true)}
              className="btn btn-outline"
              style={{ fontSize: '0.72rem', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}
            >
              <FileText size={13} /> HACCP Audit Cert
            </button>
          </div>
        </div>

        {/* Main Notice Body */}
        <div style={{ marginBottom: '16px', fontSize: '0.86rem', color: '#1e293b', lineHeight: 1.6 }}>
          <p style={{ margin: '0 0 10px 0' }}>
            <strong>Dear Consignee ({details.originalConsumer || shipment.consumerName || 'Valued Customer'}):</strong>
          </p>
          <p style={{ margin: '0 0 10px 0', color: '#334155' }}>
            During highway transit between checkpoints, CryoSync biological kinetic ML sensors detected a chamber thermal excursion (peak temperature reached <strong style={{ color: '#dc2626' }}>{details.excursionTemp || '9.4'}°C</strong>, breaching the <strong style={{ color: '#0f172a' }}>&lt; {shipment.temperatureThreshold || 6.0}°C</strong> safe preservation threshold).
          </p>
          <p style={{ margin: 0, color: '#334155' }}>
            To <strong>prevent delivery of degraded, spoiled, or unsafe perishable goods</strong> to your facility, CryoSync logistics management intervened and diverted this shipment under certified cryptographic protocol.
          </p>
        </div>

        {/* Diversion Scope Card */}
        <div style={{ background: isPartial ? '#fffbeb' : '#f8fafc', border: `1px solid ${isPartial ? '#fef3c7' : '#e2e8f0'}`, borderRadius: '12px', padding: '14px 16px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '0.88rem', color: isPartial ? '#b45309' : '#0f172a', marginBottom: '6px' }}>
            {isPartial ? <Layers size={16} /> : <Truck size={16} />}
            {isPartial ? `Segregated Batch Diversion (${details.spoiledPercentage}% Spoiled Goods Shifted)` : 'Full Consignment Diversion (100% Shifted)'}
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: '#475569', lineHeight: 1.5 }}>
            {isPartial ? (
              <>
                The <strong>{details.spoiledPercentage}% compromised batch</strong> that experienced thermal stress was segregated and shifted to <strong>{details.newConsumer}</strong> at <strong>{details.divertedToHub}</strong> for secondary food processing. The <strong>{100 - details.spoiledPercentage}% uncompromised, certified-safe portion</strong> remains preserved, and an expedited replacement batch for the shortfall is dispatched.
              </>
            ) : (
              <>
                The <strong>entire consignment</strong> was reallocated to <strong>{details.newConsumer}</strong> ({details.divertedToHub}) for emergency secondary processing. A <strong>fresh replacement consignment</strong> has been scheduled and is monitored under active CryoSync telemetry.
              </>
            )}
          </p>
        </div>

        {/* Priority Replacement Consignment Banner */}
        {replacementId && (
          <div style={{ background: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '12px', padding: '12px 16px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.86rem', color: '#1e40af', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <RefreshCw size={15} /> Fresh Replacement Consignment Active: #{replacementId}
              </div>
              <div style={{ fontSize: '0.74rem', color: '#3b82f6', marginTop: '2px' }}>
                Dispatched with pre-cooled chamber & continuous ML telemetry.
              </div>
            </div>
            {onSelectReplacement && (
              <button
                type="button"
                onClick={() => onSelectReplacement(replacementId)}
                className="btn btn-primary"
                style={{ fontSize: '0.78rem', padding: '6px 14px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                Track Replacement #{replacementId} <ArrowRight size={14} />
              </button>
            )}
          </div>
        )}

        {/* Cryptographic Trail Info Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', fontSize: '0.74rem', background: '#fcfaf8', border: '1px solid rgba(23, 21, 19, 0.08)', borderRadius: '10px', padding: '12px 14px', marginBottom: '18px' }}>
          <div>
            <span style={{ color: '#64748b' }}>Original Destination:</span>
            <div style={{ fontWeight: 700, color: '#171513' }}>{details.originalDestination || shipment.destination}</div>
          </div>
          <div>
            <span style={{ color: '#64748b' }}>Reallocated Hub / Market:</span>
            <div style={{ fontWeight: 700, color: '#df342f' }}>{details.divertedToHub}</div>
          </div>
          <div>
            <span style={{ color: '#64748b' }}>Authorized Manager Sign-off:</span>
            <div style={{ fontWeight: 700, color: '#171513' }}>{details.managerSignoff || 'Operations Director'}</div>
          </div>
          <div>
            <span style={{ color: '#64748b' }}>SHA-256 Custody Hash:</span>
            <div style={{ fontWeight: 700, fontFamily: 'monospace', color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {details.reallocationProofHash ? details.reallocationProofHash.slice(0, 18) + '...' : '0x9f8a42bc...'}
            </div>
          </div>
        </div>

        {/* End Consumer Verification Action */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', borderTop: '1px solid rgba(23, 21, 19, 0.08)', paddingTop: '14px' }}>
          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
            {isAcknowledged ? (
              <span style={{ color: '#15803d', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle size={16} /> Verified & Acknowledged by Consignee · Replacement Order Active
              </span>
            ) : (
              <span>Please review and acknowledge receipt of this quality assurance diversion notice.</span>
            )}
          </div>

          {!isAcknowledged && (
            <button
              type="button"
              onClick={handleAcknowledge}
              disabled={isBusy}
              className="btn btn-primary"
              style={{ fontSize: '0.82rem', padding: '8px 18px', fontWeight: 800 }}
            >
              {isBusy ? 'Verifying...' : '✓ Consignee Verification · Acknowledge Protection Notice'}
            </button>
          )}
        </div>
      </div>

      {/* Official Audit Certificate Modal */}
      <AuditCertificateModal
        isOpen={showAuditCert}
        onClose={() => setShowAuditCert(false)}
        shipment={shipment}
      />
    </>
  );
}
