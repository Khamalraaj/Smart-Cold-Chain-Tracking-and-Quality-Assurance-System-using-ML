import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[CryoSync ErrorBoundary caught]:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '32px', maxWidth: '600px', margin: '40px auto', background: '#fff', borderRadius: '16px', border: '1.5px solid #fecaca', boxShadow: '0 10px 25px rgba(0,0,0,0.08)', fontFamily: '-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif' }}>
          <h2 style={{ color: '#dc2626', margin: '0 0 10px 0', fontSize: '1.25rem', fontWeight: 800 }}>⚠️ Interface Refresh Needed</h2>
          <p style={{ color: '#475569', fontSize: '0.88rem', lineHeight: 1.5 }}>
            A transient telemetry rendering discrepancy was intercepted.
          </p>
          <pre style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', fontSize: '0.75rem', color: '#b91c1c', overflowX: 'auto' }}>
            {String(this.state.error?.message || this.state.error)}
          </pre>
          <button
            onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}
            style={{ marginTop: '16px', background: '#0284c7', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
          >
            🔄 Reload Interface
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
