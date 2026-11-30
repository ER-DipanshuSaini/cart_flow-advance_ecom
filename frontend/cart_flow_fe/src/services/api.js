const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api';

const TOKEN_STORAGE_KEYS = {
  customer: 'cf_customer_tokens',
  admin: 'cf_admin_tokens',
};

export class ApiError extends Error {
  constructor(message, statusCode = 400, errors = null) {
    super(message || 'Request failed');
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export function getStoredTokens(scope = 'customer') {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEYS[scope]);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredTokens(scope = 'customer', tokens = null) {
  try {
    const key = TOKEN_STORAGE_KEYS[scope];
    if (tokens?.access) {
      localStorage.setItem(key, JSON.stringify(tokens));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

async function refreshAccessToken(scope) {
  const tokens = getStoredTokens(scope);
  if (!tokens?.refresh) return null;

  const res = await fetch(`${API_BASE_URL}/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: tokens.refresh }),
  });

  if (!res.ok) {
    setStoredTokens(scope, null);
    return null;
  }

  const json = await res.json().catch(() => null);
  const newAccess = json?.data?.access || json?.access;
  if (!newAccess) {
    setStoredTokens(scope, null);
    return null;
  }

  const nextTokens = {
    ...tokens,
    access: newAccess,
    ...(json?.data?.refresh || json?.refresh
      ? { refresh: json?.data?.refresh || json?.refresh }
      : {}),
  };
  setStoredTokens(scope, nextTokens);
  return newAccess;
}

export async function apiRequest(
  endpoint,
  { method = 'GET', body, authScope = 'customer', isMultipart = false, _retried = false } = {}
) {
  const headers = {};
  if (!isMultipart && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (authScope) {
    const tokens = getStoredTokens(authScope);
    if (tokens?.access) {
      headers.Authorization = `Bearer ${tokens.access}`;
    }
  }

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers,
    body:
      body === undefined
        ? undefined
        : isMultipart
          ? body
          : JSON.stringify(body),
  });

  if (res.status === 401 && authScope && !_retried) {
    const refreshed = await refreshAccessToken(authScope);
    if (refreshed) {
      return apiRequest(endpoint, {
        method,
        body,
        authScope,
        isMultipart,
        _retried: true,
      });
    }
  }

  if (res.status === 204) {
    return null;
  }

  const payload = await res.json().catch(() => null);
  if (!res.ok || payload?.success === false) {
    throw new ApiError(
      payload?.message || `Request failed (${res.status})`,
      payload?.status_code || res.status,
      payload?.errors || null
    );
  }

  return payload;
}

