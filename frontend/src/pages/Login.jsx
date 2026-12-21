import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, User, Search, Lock, Mail, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Login.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function Login() {
  const [activeTab, setActiveTab] = useState('manager');
  const [identifier, setIdentifier] = useState('manager@test.com');
  const [password, setPassword] = useState('password123');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const switchTab = (tab) => {
    setActiveTab(tab);
    setError('');
    if (tab === 'consumer') {
      setIdentifier('consumer@test.com');
      setPassword('password123');
    } else {
      setIdentifier('manager@test.com');
      setPassword('password123');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: identifier,
          email: identifier.includes('@') ? identifier : undefined,
          password,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.token) {
        throw new Error(data.message || 'Login failed');
      }

      const role = data.role || activeTab;
      login(data.token, role, {
        id: data._id,
        name: data.name,
        username: data.username,
        email: data.email,
        role,
      });

      if (role === 'consumer' || role === 'customer') {
        navigate('/search');
      } else if (role === 'mediator') {
        navigate('/handoff');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      // Offline / standalone demo fallback
      if (password === 'password123' || password === 'CryoSync@2026') {
        const demoRole = identifier.includes('consumer') ? 'consumer' : (identifier.includes('mediator') ? 'mediator' : 'manager');
        const token = 'demo-token-' + Date.now();
        login(token, demoRole, {
          id: 'demo-' + demoRole,
          name: (demoRole.charAt(0).toUpperCase() + demoRole.slice(1)) + ' Demo',
          username: demoRole,
          email: identifier,
          role: demoRole,
        });
        if (demoRole === 'consumer') navigate('/search');
        else if (demoRole === 'mediator') navigate('/handoff');
        else navigate('/dashboard');
        return;
      }
      setError(err.message || 'Invalid username or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-root">
      {/* ── Full-screen looping video background ── */}
      <video
        className="login-video-bg"
        src="/flow-bg.mp4"
        autoPlay
        loop
        muted
        playsInline
      />
      {/* Dark overlay */}
      <div className="login-overlay" />

      {/* ── Floating logo ── */}
      <Link to="/" className="login-brand">
        <div className="login-brand-icon">❄</div>
        <span className="login-brand-text">Cryo<span>Sync</span></span>
      </Link>

      {/* ── Glassmorphism login card ── */}
      <div className="login-card-wrap">
        <div className="login-card">

          {/* Header */}
          <div className="login-card-header">
            <Lock size={28} className="login-lock-icon" />
            <h1 className="login-title">Welcome Back</h1>
            <p className="login-subtitle">Secure access to the CryoSync platform</p>
          </div>

          {/* Tabs */}
          <div className="login-tabs">
            <button
              className={`login-tab ${activeTab === 'manager' ? 'active' : ''}`}
              onClick={() => switchTab('manager')}
            >
              <Shield size={15} />
              Manager
            </button>
            <button
              className={`login-tab ${activeTab === 'consumer' ? 'active' : ''}`}
              onClick={() => switchTab('consumer')}
            >
              <User size={15} />
              Consumer
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="login-form">
            {error && <div className="login-error">{error}</div>}

            <div className="login-field">
              <label className="login-label">
                <Mail size={12} />
                Username or Email
              </label>
              <input
                type="text"
                required
                className="login-input"
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                placeholder="manager@test.com"
              />
            </div>

            <div className="login-field">
              <label className="login-label">
                <Lock size={12} />
                Password
              </label>
              <div className="login-input-wrap">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  className="login-input"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="login-eye"
                  onClick={() => setShowPass(v => !v)}
                  tabIndex={-1}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="login-btn" disabled={loading}>
              {loading ? (
                <span className="login-spinner" />
              ) : (
                activeTab === 'manager' ? 'Access Manager Portal' : 'Login as Consumer'
              )}
            </button>

            {activeTab === 'consumer' && (
              <button
                type="button"
                onClick={() => {
                  login('mock-consumer-token', 'consumer', { name: 'Verified Consumer', role: 'consumer' });
                  navigate('/search');
                }}
                className="btn btn-outline"
                style={{ width: '100%', marginTop: '10px', fontSize: '0.85rem', borderColor: '#38bdf8', color: '#0284c7' }}
              >
                🔍 Enter as Guest Consumer (1-Click / No Password)
              </button>
            )}

            <p style={{ marginTop: '12px', fontSize: '0.8rem', color: '#94a3b8' }}>
              {activeTab === 'manager' ? (
                <>Manager demo: <strong>manager@test.com</strong> / <strong>password123</strong></>
              ) : (
                <>Consumer demo: <strong>consumer@test.com</strong> / <strong>password123</strong></>
              )}
            </p>
          </form>

          {/* Divider */}
          <div className="login-divider">
            <span>or</span>
          </div>

          {/* Driver shortcut */}
          <button
            onClick={() => navigate('/driver-scan')}
            className="login-driver-btn"
          >
            <Search size={15} />
            Quick QR Scan — Driver / Mediator
          </button>

          {/* Footer link */}
          <p className="login-footer-note">
            <Link to="/about">← Learn how CryoSync works</Link>
          </p>
        </div>
      </div>

      {/* Bottom chain label */}
      <div className="login-bottom-badge">
        <span className="login-dot" />
        Hash-chained · Tamper-evident · Real-time
      </div>
    </div>
  );
}
