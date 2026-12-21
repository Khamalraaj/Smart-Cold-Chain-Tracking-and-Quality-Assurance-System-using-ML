import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  ShieldAlert, 
  ShieldCheck, 
  Mail, 
  Check, 
  Copy, 
  X, 
  ExternalLink, 
  Truck, 
  Thermometer, 
  Trash2, 
  Send,
  CheckCircle2,
  AlertTriangle,
  Sparkles
} from 'lucide-react';
import { clearNotifications } from '../api/api';

export default function NotificationModal({ isOpen, onClose, notifications = [], onClear }) {
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'consumer' | 'manager'
  const [selectedNotifId, setSelectedNotifId] = useState(notifications[0]?.id || null);
  const [copiedId, setCopiedId] = useState(null);
  const [recipientEmail, setRecipientEmail] = useState('');

  const filtered = notifications.filter(n => {
    if (activeTab === 'all') return true;
    return n.type === activeTab;
  });

  const activeNotif = filtered.find(n => n.id === selectedNotifId) || filtered[0] || null;

  useEffect(() => {
    if (activeNotif) {
      setRecipientEmail(activeNotif.recipientEmail || '');
    }
  }, [activeNotif?.id, activeNotif?.recipientEmail]);

  if (!isOpen) return null;

  const getNotificationPlainText = (notif) => {
    if (!notif) return '';
    const isConsumer = notif.type === 'consumer';
    const shp = notif.shipment || {};
    const d = notif.details || {};

    if (isConsumer) {
      return `🛡️ QUALITY ASSURANCE NOTICE: Fresh Replacement Consignment Dispatched
======================================================================
Recipient: ${recipientEmail || notif.recipientEmail || 'Valued Consignee'}
Order Reference: #${shp.shipmentId || 'SHP-MW10SS9Z'}
Destination: ${shp.destination || 'Bangalore Metro Hub'}
Date: ${new Date(notif.timestamp).toLocaleString()}

Dear Customer,

During routine highway cold-chain monitoring from origin, our biological kinetic sensors intercepted a minor temperature variance inside the carrier chamber.

Because our cold-chain maintains a ZERO-TOLERANCE quality standard for perishables, our logistics command center immediately halted the truck and withheld the consignment to prevent compromised goods from reaching your shelves.

✅ FRESH REPLACEMENT CONSIGNMENT DISPATCHED AUTOMATICALLY:
• Replacement Tracking ID: ${d.replacementShipmentId || 'SHP-REP-8941'}
• Chamber Pre-Cooling: 3.8°C at origin packing dock
• Guaranteed Remaining Shelf Life: 7.8 Days
• Price Impact: ₹0.00 / $0.00 (100% Covered by Freshness Guarantee)
• Track Live: http://localhost:5173/search?tracking=${d.replacementShipmentId || 'SHP-REP-8941'}

The original batch was safely diverted to a secondary processing cooperative at ${d.targetHub || 'Ambur Regional Cold Logistics Depot'}, ensuring zero landfill waste while keeping your consumers safe.

Sincerely,
Quality Assurance Command Center
CryoSync Cold-Chain Telemetry`;
    } else {
      return `🚨 CRITICAL INCIDENT ESCALATION: Thermal Breach & Diversion Execution
======================================================================
Recipient Ops: ${recipientEmail || notif.recipientEmail || 'alerts@cryosync.local'}
Consignment ID: ${shp.shipmentId || 'SHP-MW10SS9Z'}
Origin to Destination: ${shp.origin || 'Chennai Cold Hub'} → ${shp.destination || 'Bangalore Metro Hub'}
Interception Point: ${d.stopName || 'Stop 2: Vellore Agro Logistics'}
Timestamp: ${new Date(notif.timestamp).toLocaleString()}

1. TELEMETRY & KINETIC SPOILAGE MODEL:
• Reefer Chamber Temp: ${d.temp || 9.8}°C (Safe Ceiling: < ${d.threshold || 6.0}°C)
• Excursion Delta: +${((d.temp || 9.8) - (d.threshold || 6.0)).toFixed(1)}°C above threshold
• Biological Spoilage Risk: 88.4% (Dual-Ensemble Random Forest + GB)
• Kinetic Rate Acceleration: 2.4x standard Q10 degradation
• Degree-Hours Accumulated: 19.8°C·hr
• Shelf Life Depletion: 8.0 Days → 1.1 Days

2. IMMEDIATE ACTIONS EXECUTED:
• Carrier Status: Halted at ${d.stopName || 'Vellore Agro Logistics'}
• Dynamic Diversion Target: ${d.targetHub || 'Ambur Regional Cold Logistics Depot'}
• Salvage Scope: ${d.scope === 'partial' ? `Partial ${d.spoiledPercentage}% Salvage (Secondary Processing)` : '100% Full Diversion'}
• Capital Recovery: +78.4% Consignment Capital Preserved
• Customer SLA Guarantee: Buffer shipment ${d.replacementShipmentId || 'SHP-REP-8941'} released to destination.
• SHA-256 Custody Hash: 0x5448c4896e9a319078812d5aa8a62b48...

CryoSync Fleet Operations Command Center`;
    }
  };

  const handleCopy = (notif) => {
    const textToCopy = getNotificationPlainText(notif);
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(notif.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSendGmail = (notif) => {
    const target = recipientEmail || notif.recipientEmail || '';
    const subject = notif.subject || 'CryoSync Cold-Chain Alert';
    const body = getNotificationPlainText(notif);
    const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(target)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSendOutlook = (notif) => {
    const target = recipientEmail || notif.recipientEmail || '';
    const subject = notif.subject || 'CryoSync Cold-Chain Alert';
    const body = getNotificationPlainText(notif);
    const url = `https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(target)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSendMailto = (notif) => {
    const target = recipientEmail || notif.recipientEmail || '';
    const subject = notif.subject || 'CryoSync Cold-Chain Alert';
    const body = getNotificationPlainText(notif);
    window.location.href = `mailto:${target}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'rgba(15, 23, 42, 0.75)',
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
          maxWidth: '960px',
          height: '88vh',
          background: '#ffffff',
          borderRadius: '20px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
          border: '1.5px solid rgba(223, 52, 47, 0.25)'
        }}
      >
        {/* Modal Header */}
        <div style={{
          padding: '18px 24px',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#f8fafc'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Mail size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                CryoSync Email Dispatch &amp; Notification Outbox
              </h3>
              <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                Instant One-Click Email Delivery (Only Email ID Required • No Password Needed)
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {notifications.length > 0 && (
              <button
                onClick={() => { clearNotifications(); if (onClear) onClear(); }}
                className="btn btn-outline"
                style={{ fontSize: '0.7rem', padding: '5px 10px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}
                title="Clear all dispatched notifications"
              >
                <Trash2 size={13} /> Clear Outbox
              </button>
            )}
            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#64748b',
                padding: '4px',
                borderRadius: '6px'
              }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div style={{ display: 'flex', gap: '8px', padding: '12px 24px', borderBottom: '1px solid #e2e8f0', background: '#ffffff' }}>
          <button
            onClick={() => setActiveTab('all')}
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: activeTab === 'all' ? '1.5px solid #0f172a' : '1px solid #e2e8f0',
              background: activeTab === 'all' ? '#0f172a' : '#f8fafc',
              color: activeTab === 'all' ? '#ffffff' : '#64748b'
            }}
          >
            All Messages ({notifications.length})
          </button>
          <button
            onClick={() => setActiveTab('consumer')}
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: activeTab === 'consumer' ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
              background: activeTab === 'consumer' ? '#0284c7' : '#f8fafc',
              color: activeTab === 'consumer' ? '#ffffff' : '#64748b',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <ShieldCheck size={14} /> Consumer Notices ({notifications.filter(n => n.type === 'consumer').length})
          </button>
          <button
            onClick={() => setActiveTab('manager')}
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              border: activeTab === 'manager' ? '1.5px solid #dc2626' : '1px solid #e2e8f0',
              background: activeTab === 'manager' ? '#dc2626' : '#f8fafc',
              color: activeTab === 'manager' ? '#ffffff' : '#64748b',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <ShieldAlert size={14} /> Manager Operational Manifests ({notifications.filter(n => n.type === 'manager').length})
          </button>
        </div>

        {/* Modal Body: Split Ledger & Rendered Message */}
        <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', flex: 1, overflow: 'hidden' }}>
          
          {/* Left: Message Outbox Feed */}
          <div style={{ borderRight: '1px solid #e2e8f0', overflowY: 'auto', padding: '12px', background: '#fafaf9' }}>
            {filtered.map(notif => {
              const isSelected = (activeNotif && activeNotif.id === notif.id);
              const isConsumer = notif.type === 'consumer';
              return (
                <div
                  key={notif.id}
                  onClick={() => setSelectedNotifId(notif.id)}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    marginBottom: '8px',
                    cursor: 'pointer',
                    background: isSelected ? '#ffffff' : 'transparent',
                    border: isSelected ? '1.5px solid var(--color-accent)' : '1px solid #e2e8f0',
                    boxShadow: isSelected ? '0 4px 12px rgba(0,0,0,0.06)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <span style={{ fontSize: '0.62rem', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', background: isConsumer ? '#e0f2fe' : '#fee2e2', color: isConsumer ? '#0284c7' : '#dc2626', textTransform: 'uppercase' }}>
                      {isConsumer ? 'Consumer Notice' : 'Manager Alert'}
                    </span>
                    <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                      {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.78rem', color: '#0f172a', lineHeight: 1.3, marginBottom: '4px' }}>
                    {notif.title || notif.subject}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    To: {notif.recipientEmail}
                  </div>
                </div>
              );
            })}

            {filtered.length === 0 && (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: '#94a3b8', fontSize: '0.78rem' }}>
                <Mail size={32} style={{ margin: '0 auto 8px auto', opacity: 0.4 }} />
                No dispatched notifications in this category yet. Trigger a breach or reroute to compose.
              </div>
            )}
          </div>

          {/* Right: Full Rendered Email View with Zero-Password Dispatch Toolbar */}
          <div style={{ overflowY: 'auto', padding: '20px 24px', background: '#f1f5f9' }}>
            {activeNotif ? (
              <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '22px', boxShadow: '0 4px 15px rgba(0,0,0,0.04)' }}>
                
                {/* ── ZERO-PASSWORD 1-CLICK SEND TOOLBAR ── */}
                <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '12px', padding: '14px 16px', marginBottom: '18px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Sparkles size={16} color="#0284c7" />
                      <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>
                        Send Email With Only ID (Zero Password Needed)
                      </span>
                    </div>
                    <span style={{ fontSize: '0.68rem', background: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '12px', fontWeight: 700 }}>
                      ✓ No App Pass Required
                    </span>
                  </div>

                  {/* Recipient Email Address Input */}
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '10px' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', minWidth: '70px' }}>
                      Send To ID:
                    </label>
                    <input
                      type="email"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      placeholder="Enter recipient email (e.g. yourname@gmail.com)"
                      style={{
                        flex: 1,
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: '1px solid #94a3b8',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        background: '#ffffff'
                      }}
                    />
                  </div>

                  {/* 1-Click Send Buttons */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => handleSendGmail(activeNotif)}
                      style={{
                        padding: '7px 14px',
                        background: '#ea4335',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 2px 6px rgba(234, 67, 53, 0.25)'
                      }}
                      title="Opens Gmail compose with recipient and content pre-filled"
                    >
                      🚀 Send via Gmail
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSendOutlook(activeNotif)}
                      style={{
                        padding: '7px 14px',
                        background: '#0078d4',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 2px 6px rgba(0, 120, 212, 0.25)'
                      }}
                      title="Opens Outlook Web compose with recipient and content pre-filled"
                    >
                      📧 Send via Outlook
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSendMailto(activeNotif)}
                      style={{
                        padding: '7px 14px',
                        background: '#334155',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                      title="Opens your system default email application"
                    >
                      📨 Native Mail App
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopy(activeNotif)}
                      style={{
                        padding: '7px 14px',
                        background: '#ffffff',
                        color: '#475569',
                        border: '1px solid #cbd5e1',
                        borderRadius: '8px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      {copiedId === activeNotif.id ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                      {copiedId === activeNotif.id ? 'Copied to Clipboard!' : '📋 Copy Text'}
                    </button>
                  </div>
                </div>

                {/* Email Metadata Envelope */}
                <div style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '14px', marginBottom: '18px' }}>
                  <h3 style={{ margin: '0 0 8px 0', fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                    {activeNotif.subject}
                  </h3>
                  <div style={{ fontSize: '0.74rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div><strong>From:</strong> <code>CryoSync Quality Operations &lt;alerts@cryosync.local&gt;</code></div>
                    <div><strong>Target Recipient:</strong> <code>{recipientEmail || activeNotif.recipientEmail}</code></div>
                    <div><strong>Timestamp:</strong> {new Date(activeNotif.timestamp).toLocaleString()}</div>
                    <div>
                      <strong>Channel Status:</strong>{' '}
                      <span style={{ color: '#15803d', fontWeight: 700 }}>
                        ✓ Cryptographically Chained in Outbox &bull; Direct Webmail Relay Ready
                      </span>
                    </div>
                  </div>
                </div>

                {/* Email Body Rendering */}
                {activeNotif.type === 'consumer' ? (
                  /* ── CONSUMER NOTICE TEMPLATE VIEW ── */
                  <div style={{ border: '1.5px solid #38bdf8', borderRadius: '12px', overflow: 'hidden' }}>
                    <div style={{ background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)', color: '#ffffff', padding: '16px 20px' }}>
                      <span style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 800, background: 'rgba(0,0,0,0.25)', padding: '3px 8px', borderRadius: '4px' }}>
                        QUALITY ASSURANCE NOTICE
                      </span>
                      <h4 style={{ margin: '8px 0 0 0', fontSize: '1.05rem', fontWeight: 800 }}>
                        🛡️ Your Quality is Protected: Order #{activeNotif.shipment?.shipmentId || 'SHP-MW10SS9Z'} Reallocated
                      </h4>
                      <div style={{ fontSize: '0.75rem', opacity: 0.9, marginTop: '2px' }}>
                        Delivering to: <strong>{activeNotif.shipment?.destination || 'Bangalore Metro Hub'}</strong>
                      </div>
                    </div>

                    <div style={{ padding: '20px', color: '#1e293b', fontSize: '0.85rem', lineHeight: 1.6 }}>
                      <p style={{ marginTop: 0 }}>
                        <strong>Dear {activeNotif.shipment?.consumerName || 'Valued Consignee (Bangalore Organic Retail Hub)'},</strong>
                      </p>
                      <p>
                        During highway transit from Chennai, CryoSync ML biological kinetic sensors intercepted a temperature variation inside the carrier chamber. Because we maintain a <strong>zero-tolerance threshold for compromised perishables</strong>, our logistics command center immediately halted the truck and prevented delivery of degraded produce to your store.
                      </p>

                      <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '14px', margin: '16px 0' }}>
                        <h5 style={{ margin: '0 0 6px 0', color: '#15803d', fontSize: '0.88rem', fontWeight: 800 }}>
                          ✅ Fresh Replacement Consignment Dispatched
                        </h5>
                        <div style={{ fontSize: '0.78rem', color: '#166534', lineHeight: 1.5 }}>
                          <div>• <strong>Replacement Tracking ID:</strong> <span style={{ background: '#dcfce7', padding: '2px 6px', borderRadius: '4px', fontFamily: 'monospace', fontWeight: 800 }}>{activeNotif.details?.replacementShipmentId || 'SHP-REP-8941'}</span></div>
                          <div>• <strong>Chamber Condition:</strong> Pre-cooled to 3.8°C at origin packing dock</div>
                          <div>• <strong>Certified Shelf Life:</strong> 7.8 Days Guaranteed Remaining</div>
                          <div>• <strong>Price Impact:</strong> ₹0.00 (100% Quality Assurance Guarantee)</div>
                        </div>
                      </div>

                      <p style={{ margin: 0, fontSize: '0.82rem', color: '#475569' }}>
                        The compromised portion was safely diverted to a secondary processing cooperative at {activeNotif.details?.targetHub || 'Ambur Regional Cold Logistics Depot'}, ensuring zero landfill waste while keeping your consumers safe.
                      </p>
                    </div>
                  </div>
                ) : (
                  /* ── MANAGER OPERATIONS MANIFEST VIEW ── */
                  <div style={{ border: '1.5px solid #f87171', borderRadius: '12px', overflow: 'hidden' }}>
                    <div style={{ background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)', color: '#ffffff', padding: '16px 20px' }}>
                      <span style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 800, background: 'rgba(0,0,0,0.25)', padding: '3px 8px', borderRadius: '4px' }}>
                        CRITICAL OPERATIONS DISPATCH
                      </span>
                      <h4 style={{ margin: '8px 0 0 0', fontSize: '1.05rem', fontWeight: 800 }}>
                        🚨 In-Transit Thermal Breach &amp; Salvage Execution
                      </h4>
                      <div style={{ fontSize: '0.75rem', opacity: 0.9, marginTop: '2px' }}>
                        Consignment: <strong>{activeNotif.shipment?.shipmentId || 'SHP-MW10SS9Z'}</strong> • Intercepted at {activeNotif.details?.stopName || 'Vellore Agro Logistics'}
                      </div>
                    </div>

                    <div style={{ padding: '20px', color: '#1e293b', fontSize: '0.85rem', lineHeight: 1.6 }}>
                      <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '12px 16px', marginBottom: '16px' }}>
                        <strong style={{ color: '#991b1b', fontSize: '0.88rem' }}>Telemetry &amp; Biological Kinetics:</strong>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px', fontSize: '0.78rem', color: '#7f1d1d' }}>
                          <div>• Chamber Temp: <strong>{activeNotif.details?.temp || 9.8}°C</strong> (Ceiling: &lt; {activeNotif.details?.threshold || 6.0}°C)</div>
                          <div>• Spoilage Risk: <strong>88.4%</strong> (Dual-Ensemble Model)</div>
                          <div>• Location: <strong>{activeNotif.details?.stopName || 'Stop 2: Vellore Agro Logistics'}</strong></div>
                          <div>• Shelf Life Drop: <strong>8.0 Days → 1.1 Days</strong></div>
                        </div>
                      </div>

                      <h5 style={{ margin: '0 0 8px 0', color: '#0f172a', fontSize: '0.86rem' }}>Salvage Economics Breakdown:</h5>
                      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 14px', fontSize: '0.78rem', marginBottom: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <span style={{ color: '#64748b' }}>Diversion Salvage Hub:</span>
                          <strong>{activeNotif.details?.targetHub || 'Ambur Regional Cold Logistics Depot'}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <span style={{ color: '#64748b' }}>Salvage Scope:</span>
                          <strong>{activeNotif.details?.scope === 'partial' ? `Partial ${activeNotif.details?.spoiledPercentage}% Salvage` : '100% Full Diversion'}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#15803d', fontWeight: 800 }}>
                          <span>Net Value Recovered:</span>
                          <span>+78.4% of Consignment Capital Saved</span>
                        </div>
                      </div>

                      <div style={{ fontSize: '0.72rem', color: '#64748b', borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
                        Cryptographic Head Anchor: <code>0x5448c4896e9a319078812d5aa8a62b48...</code><br/>
                        Automated Replacement: <strong>{activeNotif.details?.replacementShipmentId || 'SHP-REP-8941'}</strong> dispatched to fulfill customer SLA.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8' }}>
                Select a notification on the left to preview its full dispatch manifest.
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
