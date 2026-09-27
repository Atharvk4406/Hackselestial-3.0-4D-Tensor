const API_BASE = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5000/api`;

function token() {
  return localStorage.getItem("travelguard_token");
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token()) headers.Authorization = `Bearer ${token()}`;
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) {
    const error = new Error(body.error?.message || "TravelGuard service unavailable");
    error.status = response.status;
    error.code = body.error?.code;
    throw error;
  }
  return body.data;
}

export const signup = (payload) => request("/auth/signup", { method: "POST", body: JSON.stringify(payload) });
export const login = (payload) => request("/auth/login", { method: "POST", body: JSON.stringify(payload) });
export const me = () => request("/auth/me");
export const logout = () => request("/auth/logout", { method: "POST" });
export const getTransports = (filters = {}) => request(`/transports/search?${new URLSearchParams(filters)}`);
export const getTransport = (id) => request(`/transports/${id}`);
export const getItinerary = (tripId) => request(`/itineraries/${tripId}`);
export const listItineraries = () => request("/itineraries");
export const createItinerary = (tripId, legs) => request("/itineraries", { method: "POST", body: JSON.stringify({ tripId, legs }) });
export const getDependencies = (tripId) => request(`/itineraries/${tripId}/dependencies`);
export const checkDisruption = (tripId) => request(`/itineraries/${tripId}/check-disruption`, { method: "POST" });
export const monitorItinerary = async (tripId) => { const result = await request(`/itineraries/${tripId}/monitor`, { method: "POST" }); return result; };
export const getAffected = (tripId) => request(`/itineraries/${tripId}/affected`);
export const getRecovery = (tripId) => request(`/itineraries/${tripId}/recovery`);
export const simulateDelay = (tripId, transportId, delayMinutes) => request(`/itineraries/${tripId}/simulate-delay`, { method: "POST", body: JSON.stringify({ transportId, delayMinutes }) });
export const selectRecovery = (tripId, transportId) => request(`/itineraries/${tripId}/recovery/select`, { method: "POST", body: JSON.stringify({ transportId }) });
export const predictDelay = (payload) => request("/predictions/delay", { method: "POST", body: JSON.stringify(payload) });
export const askReviews = (payload) => request("/reviews/ask", { method: "POST", body: JSON.stringify(payload) });
export const askReviewsChat = ({ transportId, question, history = [] }) =>
  request("/reviews/ask", { method: "POST", body: JSON.stringify({ transportId, question, history }) });
export const getReviews = (transportId) => request(`/reviews/${transportId}`);
export const getProfile = () => request("/auth/profile");

// Weather-Driven Digital Twin APIs
export const getDigitalTwinState = () => request("/digital-twin/state");
export const getLiveWeather = (hub) => request(`/digital-twin/weather${hub ? `?hub=${hub}` : ""}`);
export const getSocialSignals = () => request("/digital-twin/social-signals");
export const simulateDigitalTwin = (payload) => request("/digital-twin/simulate", { method: "POST", body: JSON.stringify(payload) });

// Nugen Intelligence APIs
export const getNugenStatus = (apiKey) => request("/nugen/alignment/status", apiKey ? { headers: { Authorization: `Bearer ${apiKey}` } } : {});
export const startNugenAlignment = (payload, apiKey) => request("/nugen/alignment/create", { method: "POST", body: JSON.stringify(payload), ...(apiKey ? { headers: { Authorization: `Bearer ${apiKey}` } } : {}) });
export const askNugenModel = (payload, apiKey) => request("/nugen/inference", { method: "POST", body: JSON.stringify(payload), ...(apiKey ? { headers: { Authorization: `Bearer ${apiKey}` } } : {}) });
