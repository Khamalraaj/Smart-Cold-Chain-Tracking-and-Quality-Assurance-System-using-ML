// Lightweight HTTP client for connecting the React frontend to the Express + MongoDB backend.
// Set VITE_DEMO_MODE=true in frontend/.env to force standalone browser (localStorage) mode.
// Otherwise, CryoSync uses the live backend when reachable and falls back cleanly when offline.

const DEFAULT_API_BASE = 'http://localhost:5000/api';
const REQUEST_TIMEOUT_MS = 3500;
const HEALTH_CACHE_MS = 15000;

let lastHealthCheck = { ts: 0, online: false, info: null };

export function getApiBaseUrl() {
  const configured = import.meta?.env?.VITE_API_URL;
  if (configured && String(configured).trim()) {
    const clean = String(configured).trim().replace(/\/+$/, '');
    return clean.endsWith('/api') ? clean : `${clean}/api`;
  }
  return DEFAULT_API_BASE;
}

export function isDemoModeForced() {
  return String(import.meta?.env?.VITE_DEMO_MODE || '').toLowerCase() === 'true';
}

export function getAuthToken() {
  try {
    const token = localStorage.getItem('cryosync_token');
    if (!token || token.startsWith('demo-token-') || token.startsWith('mock-token-')) {
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export async function apiRequest(path, { method = 'GET', body = null, headers = {}, auth = true, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  if (isDemoModeForced()) {
    const err = new Error('Demo mode forced via VITE_DEMO_MODE');
    err.isOffline = true;
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const token = auth ? getAuthToken() : null;

  try {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    const finalHeaders = {
      ...(isFormData || body == null ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    };

    const res = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers: finalHeaders,
      body: body == null ? undefined : (isFormData ? body : JSON.stringify(body)),
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();

    if (!res.ok) {
      const err = new Error((data && data.message) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    lastHealthCheck = { ...lastHealthCheck, ts: Date.now(), online: true };
    return data;
  } catch (err) {
    if (err.name === 'AbortError' || err instanceof TypeError) {
      lastHealthCheck = { ts: Date.now(), online: false, info: null };
      err.isOffline = true;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkBackendHealth(force = false) {
  if (isDemoModeForced()) {
    return { online: false, forcedDemo: true, info: null };
  }
  if (!force && Date.now() - lastHealthCheck.ts < HEALTH_CACHE_MS) {
    return { online: lastHealthCheck.online, forcedDemo: false, info: lastHealthCheck.info };
  }
  try {
    const info = await apiRequest('/health', { auth: false, timeoutMs: 2500 });
    lastHealthCheck = { ts: Date.now(), online: true, info };
    return { online: true, forcedDemo: false, info };
  } catch {
    lastHealthCheck = { ts: Date.now(), online: false, info: null };
    return { online: false, forcedDemo: false, info: null };
  }
}
