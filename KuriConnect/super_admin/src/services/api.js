const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'kc_admin_access_token',
  REFRESH_TOKEN: 'kc_admin_refresh_token',
  USER: 'kc_admin_user',
};

export function getStoredSession() {
  try {
    const accessToken = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    const userRaw = localStorage.getItem(STORAGE_KEYS.USER);
    const user = userRaw ? JSON.parse(userRaw) : null;
    return { accessToken, refreshToken, user };
  } catch {
    return { accessToken: null, refreshToken: null, user: null };
  }
}

export function saveStoredSession({ accessToken, refreshToken, user }) {
  if (accessToken) localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  if (refreshToken) localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  if (user) localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
}

export function clearStoredSession() {
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER);
}

let refreshPromise = null;

async function attemptTokenRefresh() {
  if (refreshPromise) return refreshPromise;
  const { refreshToken } = getStoredSession();
  if (!refreshToken) return null;

  refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
    .then(async (res) => {
      if (!res.ok) {
        clearStoredSession();
        return null;
      }
      const json = await res.json();
      const next = {
        accessToken: json.data.tokens.accessToken,
        refreshToken: json.data.tokens.refreshToken,
        user: json.data.user,
      };
      saveStoredSession(next);
      return next.accessToken;
    })
    .catch(() => {
      clearStoredSession();
      return null;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export async function apiRequest(path, options = {}, retry = true) {
  const { accessToken } = getStoredSession();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (accessToken && !options.skipAuth) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && retry && !options.skipAuth) {
    const newAccessToken = await attemptTokenRefresh();
    if (newAccessToken) {
      return apiRequest(path, options, false);
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.message || `Request failed (${res.status})`;
    const error = new Error(message);
    error.code = data?.error?.code || 'API_ERROR';
    error.status = res.status;
    throw error;
  }

  return data;
}

export async function downloadAuthenticatedFile(path, fallbackFilename) {
  const { accessToken } = getStoredSession();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fallbackFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const adminApi = {
  login: (credentials) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
      skipAuth: true,
    }),
  logout: (refreshToken) =>
    apiRequest('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),
  getMe: () => apiRequest('/auth/me'),
  updateThemePreference: (themePreference) =>
    apiRequest('/auth/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ themePreference }),
    }),
  getOverview: () => apiRequest('/admin/overview'),
  listHosts: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/auth/admin/hosts${qs ? `?${qs}` : ''}`);
  },
  updateHost: (hostId, body) =>
    apiRequest(`/admin/hosts/${hostId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  listSchemes: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/admin/schemes${qs ? `?${qs}` : ''}`);
  },
  listComplianceChecks: (schemeId) =>
    apiRequest(`/admin/compliance-checks${schemeId ? `?schemeId=${schemeId}` : ''}`),
  listJurisdictions: () => apiRequest('/admin/jurisdictions'),
  createJurisdiction: (body) =>
    apiRequest('/admin/jurisdictions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateJurisdiction: (code, body) =>
    apiRequest(`/admin/jurisdictions/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  listTemplates: () => apiRequest('/admin/templates'),
  createTemplate: (body) =>
    apiRequest('/admin/templates', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateTemplate: (templateId, body) =>
    apiRequest(`/admin/templates/${templateId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  listDrawSessions: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/admin/draws${qs ? `?${qs}` : ''}`);
  },
  listCancellations: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/admin/cancellations${qs ? `?${qs}` : ''}`);
  },
  listPlans: () => apiRequest('/admin/plans'),
  createPlan: (body) =>
    apiRequest('/admin/plans', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updatePlan: (planId, body) =>
    apiRequest(`/admin/plans/${planId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deletePlan: (planId) =>
    apiRequest(`/admin/plans/${planId}`, {
      method: 'DELETE',
    }),
  listPayments: () => apiRequest('/admin/payments'),
  updatePayment: (paymentId, body) =>
    apiRequest(`/admin/payments/${paymentId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  listAuditLogs: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/admin/audit-logs${qs ? `?${qs}` : ''}`);
  },
  verifyDraw: (drawSessionId) => apiRequest(`/lucky-draw/verify/${drawSessionId}`),
  downloadDrawPdf: (drawSessionId) =>
    downloadAuthenticatedFile(
      `/lucky-draw/reports/${drawSessionId}/pdf`,
      `draw-report-${drawSessionId}.pdf`
    ),
  downloadDrawCsv: (drawSessionId) =>
    downloadAuthenticatedFile(
      `/lucky-draw/reports/${drawSessionId}/csv`,
      `draw-report-${drawSessionId}.csv`
    ),
  exportAllDrawsCsv: () =>
    downloadAuthenticatedFile('/admin/draws/export/csv', 'kuriconnect-all-draws.csv'),
};
