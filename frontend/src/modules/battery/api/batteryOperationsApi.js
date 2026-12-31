
const BASE = "/api/battery-operations";
const AUTH_BASE = "/api/auth";

const TOKEN_KEY = "battery-operations-access-token";

function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY);
}

async function request(base, path, options = {}) {
  const token = getAccessToken();

  const response = await fetch(`${base}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(import.meta.env.DEV && import.meta.env.VITE_DEV_CUSTOMER_ID
        ? { "x-dev-customer-id": import.meta.env.VITE_DEV_CUSTOMER_ID }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  let body = {};

  try {
    body = await response.json();
  } catch {
    // Ignore empty or non-JSON responses.
  }

  if (!response.ok) {
    throw new Error(
      body.message || `Request failed (${response.status})`
    );
  }

  return body;
}

function qs(params) {
  const p = new URLSearchParams();

  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      p.set(key, value);
    }
  });

  const text = p.toString();
  return text ? `?${text}` : "";
}

export const authApi = {
  login: (credentials) =>
    request(AUTH_BASE, "/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    }),

  logout: () =>
    request(AUTH_BASE, "/logout", {
      method: "POST",
    }),
};

export const batteryOperationsApi = {
  summary: (params) => request(BASE, `/summary${qs(params)}`),

  batteries: (params) => request(BASE, `/batteries${qs(params)}`),

  swapQueue: (params) => request(BASE, `/swap-queue${qs(params)}`),

  replacements: (assetId, params) =>
    request(BASE, `/assets/${assetId}/replacements${qs(params)}`),

  swap: (payload) =>
    request(BASE, "/swaps", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  battery: (batteryId) =>
    request(BASE, `/batteries/${batteryId}`),

  telemetry: (batteryId, params) =>
    request(BASE, `/batteries/${batteryId}/telemetry${qs(params)}`),
};
