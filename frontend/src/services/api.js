// Device Fingerprint Generator using canvas entropy, screen metrics, and userAgent
export function getOrCreateDeviceFingerprint() {
  let fp = localStorage.getItem('attendx_device_fingerprint');
  if (!fp) {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillText('AttendX-Industrial-Console', 2, 2);
      const b64 = canvas.toDataURL();
      const raw = `${navigator.userAgent}_${screen.width}x${screen.height}_${b64.slice(-32)}`;
      
      // Simple hash
      let hash = 0;
      for (let i = 0; i < raw.length; i++) {
        hash = (hash << 5) - hash + raw.charCodeAt(i);
        hash |= 0;
      }
      fp = 'DEV-' + Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
    } catch {
      fp = 'DEV-' + Math.random().toString(36).substring(2, 10).toUpperCase();
    }
    localStorage.setItem('attendx_device_fingerprint', fp);
  }
  return fp;
}

const BASE_URL = '/api/v1';

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('attendx_token');
  const fingerprint = getOrCreateDeviceFingerprint();

  const headers = {
    'Content-Type': 'application/json',
    'X-Device-Fingerprint': fingerprint,
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  get: (endpoint) => apiRequest(endpoint, { method: 'GET' }),
  post: (endpoint, body) => apiRequest(endpoint, { method: 'POST', body: JSON.stringify(body) }),
  put: (endpoint, body) => apiRequest(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
  patch: (endpoint, body) => apiRequest(endpoint, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (endpoint) => apiRequest(endpoint, { method: 'DELETE' }),
};

