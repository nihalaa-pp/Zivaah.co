/* ==========================================================================
   Zivaah Frontend API Client (Session + Bearer Token + CORS safe)
   ========================================================================== */
(() => {
  'use strict';

  const API_BASE = (window.ZIVAAH_API_BASE || 'http://127.0.0.1:8000').replace(/\/$/, '');

  function getSessionKey() {
    let sk = localStorage.getItem('zivaah_session_key');
    if (!sk) {
      sk = (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : `${Date.now()}${Math.random().toString(36).slice(2)}`);
      localStorage.setItem('zivaah_session_key', sk);
    }
    return sk;
  }

  function getToken() {
    return localStorage.getItem('zivaah_customer_token') || '';
  }

  function setToken(token) {
    if (token) localStorage.setItem('zivaah_customer_token', token);
    else localStorage.removeItem('zivaah_customer_token');
  }

  async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('X-Zivaah-Session', getSessionKey());
    const token = getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      const msg = (data && data.message) || `Request failed (${res.status})`;
      throw Object.assign(new Error(msg), { status: res.status, data });
    }
    return data;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(val) {
    const num = Math.round(Number(val) || 0);
    return `₹${num.toLocaleString('en-IN')}`;
  }

  function invoiceUrl(orderNumber, download = false) {
    const params = new URLSearchParams();
    if (download) params.set('download', '1');
    const tok = getToken();
    if (tok) params.set('token', tok);
    params.set('session', getSessionKey());
    return `${API_BASE}/api/orders/${encodeURIComponent(orderNumber)}/invoice.pdf?${params.toString()}`;
  }

  window.ZivaahAPI = {
    API_BASE,
    getSessionKey,
    getToken,
    setToken,
    apiFetch,
    escapeHtml,
    formatINR,
    invoiceUrl,
  };
})();

