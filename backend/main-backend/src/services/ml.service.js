const axios = require("axios");
const env = require("../config/env");

const client = axios.create({
  baseURL: env.mlServiceUrl,
  timeout: env.serviceTimeoutMs
});

function handleServiceError(error) {
  if (error.response) {
    return new Error(
      error.response.data?.error?.message ||
        "ML Service request failed"
    );
  }

  if (error.code === "ECONNABORTED") {
    return new Error("ML Service request timed out");
  }

  return new Error("ML Service unavailable");
}

async function predictDelay(payload) {
  try {
    const response = await client.post(
      "/predict-delay",
      payload
    );

    return response.data.prediction || response.data.data;
  } catch (error) {
    // Keep the product useful when the optional Python model is offline. This
    // deterministic baseline uses the same feature contract and is explicitly
    // labelled so it can be replaced by the trained model later.
    const current = Number(payload.currentDelayMinutes || payload.delayMinutes || 0);
    const historical = Number(payload.historicalAverageDelayMinutes || 8);
    const congestion = Number(payload.congestionScore || 0.35);
    const weather = Number(payload.weatherRisk || 0.15);
    const departureHour = payload.plannedDeparture ? new Date(payload.plannedDeparture).getHours() : 12;
    const peakPenalty = departureHour >= 7 && departureHour <= 10 || departureHour >= 16 && departureHour <= 20 ? 5 : 0;
    const predictedDelayMinutes = Math.max(0, Math.round(current * 0.8 + historical * 0.7 + congestion * 12 + weather * 10 + peakPenalty));
    const probability = Math.min(0.98, Math.max(0.05, (predictedDelayMinutes + historical) / 100));
    return {
      predictedDelayMinutes,
      probability: Number(probability.toFixed(2)),
      riskLevel: probability > 0.65 ? "HIGH" : probability > 0.35 ? "MEDIUM" : "LOW",
      model: "synthetic-delay-baseline-v1",
      synthetic: true,
      explanation: "Offline-safe estimate from current delay, historical route reliability, congestion and weather risk."
    };
  }
}

module.exports = {
  predictDelay
};
