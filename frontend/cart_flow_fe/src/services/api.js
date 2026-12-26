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

const inFlightGetRequests = new Map();
const inFlightRefreshes = new Map();

async function refreshAccessToken(scope) {
  if (inFlightRefreshes.has(scope)) {
    return inFlightRefreshes.get(scope);
  }

  const refreshPromise = (async () => {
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
  })().finally(() => {
    inFlightRefreshes.delete(scope);
  });

  inFlightRefreshes.set(scope, refreshPromise);
  return refreshPromise;
}

async function executeApiRequest(
  endpoint,
  { method = 'GET', body, authScope = 'customer', isMultipart = false, _retried = false } = {}
) {
  const multipart = isMultipart || (typeof FormData !== 'undefined' && body instanceof FormData);
  const headers = {};
  if (!multipart && body !== undefined) {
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
        : multipart
          ? body
          : JSON.stringify(body),
  });

  if (res.status === 401 && authScope && !_retried) {
    const refreshed = await refreshAccessToken(authScope);
    if (refreshed) {
      return executeApiRequest(endpoint, {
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

export function apiRequest(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isDedupeable = method === 'GET' && options.body === undefined && !options._retried;

  if (!isDedupeable) {
    return executeApiRequest(endpoint, options);
  }

  const dedupeKey = `${options.authScope || 'public'}:${endpoint}`;
  if (inFlightGetRequests.has(dedupeKey)) {
    return inFlightGetRequests.get(dedupeKey);
  }

  const requestPromise = executeApiRequest(endpoint, options).finally(() => {
    inFlightGetRequests.delete(dedupeKey);
  });
  inFlightGetRequests.set(dedupeKey, requestPromise);
  return requestPromise;
}

