import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { PlusCircle, LogOut, CheckSquare, Brain, Map as MapIcon, ClipboardList, Search, Snowflake, Bell } from 'lucide-react';
import NotificationModal from './NotificationModal';
import { fetchNotifications, fetchAnomalies, checkBackendHealth } from '../api/api';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [anomalyCount, setAnomalyCount] = React.useState(0);
  const [showNotifModal, setShowNotifModal] = React.useState(false);
  const [notifications, setNotifications] = React.useState([]);
  const [apiOnline, setApiOnline] = React.useState(null);

  React.useEffect(() => {
    let active = true;
    const probe = async () => {
      const status = await checkBackendHealth(true);
      if (active) setApiOnline(status.online);
    };
    probe();
    const timer = setInterval(probe, 20000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const loadNotifs = React.useCallback(() => {
    try {
      const items = fetchNotifications();
      setNotifications(items || []);
    } catch {}
  }, []);

  React.useEffect(() => {
    loadNotifs();
    window.addEventListener('storage', loadNotifs);
    const notifTimer = setInterval(loadNotifs, 3000);
    return () => {
      window.removeEventListener('storage', loadNotifs);
      clearInterval(notifTimer);
    };
  }, [loadNotifs]);

  React.useEffect(() => {
    if (user && (user.role === 'manager' || user.role === 'senior_manager')) {
      const load = async () => {
        try {
          const data = await fetchAnomalies();
          setAnomalyCount(data.length);
        } catch { /* anomaly count is an optional navbar enhancement */ }
      };
      load();
      const interval = setInterval(load, 10000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleAnchorClick = (e, targetId) => {
    if (location.pathname === '/home' || location.pathname === '/') {
      const el = document.getElementById(targetId);
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: 'smooth' });
        window.history.pushState(null, '', `/home#${targetId}`);
      }
    }
  };

  const dashboardPath = (user?.role === 'consumer' || user?.role === 'customer')
    ? '/search'
    : (user?.role === 'mediator' ? '/handoff' : '/dashboard');

  return (
    <nav className="navbar">
      <Link to="/home" className="brand" aria-label="CryoSync home">
        <span className="brand-logo-mark">
          <Snowflake size={15} strokeWidth={2.5} color="#ffffff" />
        </span>
        <span>Cryo<span>Sync</span></span>
      </Link>

      <div className="navbar-public-links" aria-label="Public navigation">
        <Link to="/home" onClick={() => { if (location.pathname === '/home') window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
          Home
        </Link>
        <Link to="/about">About</Link>
        <Link to="/home#technology" onClick={(e) => handleAnchorClick(e, 'technology')}>
          Technology
        </Link>
        <Link to="/home#contact" onClick={(e) => handleAnchorClick(e, 'contact')}>
          Contact
        </Link>
        <Link to="/track">
          <Search size={14} /> Search
        </Link>
        {user ? (
          <Link to={dashboardPath}>
            Dashboard
          </Link>
        ) : (
          <Link to="/login" className="btn btn-primary" style={{ padding: '5px 14px', fontSize: '0.74rem' }}>
            Login
          </Link>
        )}
      </div>

      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        {/* Outbox / Dispatcher Bell Icon (Available to inspect all notifications) */}
        <button
          type="button"
          onClick={() => setShowNotifModal(true)}
          style={{
            position: 'relative',
            background: 'rgba(23, 21, 19, 0.05)',
            border: '1px solid rgba(23, 21, 19, 0.12)',
            borderRadius: '50%',
            width: '36px',
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: '#0f172a',
            transition: 'all 0.15s ease'
          }}
          title="Open CryoSync Email Dispatcher & Notification Outbox"
          aria-label="Notifications"
        >
          <Bell size={17} />
          {notifications.length > 0 && (
            <span style={{
              position: 'absolute',
              top: '-3px',
              right: '-3px',
              background: '#dc2626',
              color: '#ffffff',
              borderRadius: '50%',
              width: '18px',
              height: '18px',
              fontSize: '10px',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 6px rgba(220, 38, 38, 0.6)'
            }}>
              {notifications.length}
            </span>
          )}
        </button>

        {user && (
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginLeft: '8px', paddingLeft: '12px', borderLeft: '1px solid var(--border-light)' }}>
            
            {/* CONSUMER / CUSTOMER FLEET LINK */}
            {(user.role === 'customer' || user.role === 'consumer') && (
              <Link to="/search" className="btn btn-outline" style={{ fontSize: '0.82rem', padding: '7px 15px' }}>
                <MapIcon size={16} /> Live Map
              </Link>
            )}

            {/* MEDIATOR FEATURES */}
            {user.role === 'mediator' && (
              <Link to="/handoff" className="btn btn-primary" style={{ fontSize: '0.82rem', padding: '7px 15px' }}>
                <ClipboardList size={16} /> Log Handoff
              </Link>
            )}

            {/* MANAGER FEATURES */}
            {(user.role === 'manager' || user.role === 'senior_manager') && (
              <>
                {anomalyCount > 0 && (
                  <Link to="/dashboard" style={{ textDecoration: 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-red)', background: 'rgba(223, 52, 47, 0.1)', padding: '5px 12px', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: 'bold', border: '1px solid rgba(223, 52, 47, 0.2)' }}>
                      <Brain size={14} /> {anomalyCount} Alerts
                    </div>
                  </Link>
                )}
                <Link to="/dashboard" className="btn btn-outline" style={{ fontSize: '0.82rem', padding: '7px 15px' }}>
                  <MapIcon size={16} /> Live Map
                </Link>
                <Link to="/handoff" className="btn btn-outline" style={{ fontSize: '0.82rem', padding: '7px 15px' }}>
                  <ClipboardList size={16} /> Log Handoff
                </Link>
                <Link to="/signoff" className="btn btn-outline" style={{ fontSize: '0.82rem', padding: '7px 15px' }}>
                  <CheckSquare size={16} /> Sign-off
                </Link>
                <Link to="/create" className="btn btn-primary animate-fade-in" style={{ fontSize: '0.82rem', padding: '7px 15px' }}>
                  <PlusCircle size={16} /> New Shipment
                </Link>
              </>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginLeft: '6px' }}>
              {apiOnline !== null && (
                <span
                  title={apiOnline ? 'Connected to live Express + MongoDB + Python ML backend' : 'Running in offline browser demo mode (localStorage)'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 10px',
                    borderRadius: '9999px',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    letterSpacing: '0.4px',
                    background: apiOnline ? 'rgba(16, 185, 129, 0.12)' : 'rgba(100, 116, 139, 0.12)',
                    color: apiOnline ? '#047857' : '#475569',
                    border: apiOnline ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(100, 116, 139, 0.25)',
                  }}
                >
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: apiOnline ? '#10b981' : '#94a3b8' }} />
                  {apiOnline ? 'API LIVE' : 'DEMO'}
                </span>
              )}
              <div className="nav-role-badge">
                {user.role}
              </div>
              <button onClick={handleLogout} className="nav-logout-btn" title="Sign out" aria-label="Sign out">
                <LogOut size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      <NotificationModal
        isOpen={showNotifModal}
        onClose={() => setShowNotifModal(false)}
        notifications={notifications}
        onClear={loadNotifs}
      />
    </nav>
  );
}
