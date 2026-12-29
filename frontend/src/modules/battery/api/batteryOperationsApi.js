const BASE = "/api/battery-operations";

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(import.meta.env.DEV && import.meta.env.VITE_DEV_CUSTOMER_ID
        ? { "x-dev-customer-id": import.meta.env.VITE_DEV_CUSTOMER_ID }
        : {}),
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!response.ok) {
    let body = {};
    try {
      body = await response.json();
    } catch {
      /* ignore */
    }
    throw new Error(body.message || `Request failed (${response.status})`);
  }
  return response.json();
}

function qs(params) {
  const p = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") p.set(k, v);
  });
  const text = p.toString();
  return text ? `?${text}` : "";
}

export const batteryOperationsApi = {
  summary: (params) => request(`/summary${qs(params)}`),
  batteries: (params) => request(`/batteries${qs(params)}`),
  swapQueue: (params) => request(`/swap-queue${qs(params)}`),
  replacements: (assetId, params) =>
    request(`/assets/${assetId}/replacements${qs(params)}`),
  swap: (payload) =>
    request("/swaps", { method: "POST", body: JSON.stringify(payload) }),
  battery: (batteryId) => request(`/batteries/${batteryId}`),
  telemetry: (batteryId, params) =>
    request(`/batteries/${batteryId}/telemetry${qs(params)}`),
};
