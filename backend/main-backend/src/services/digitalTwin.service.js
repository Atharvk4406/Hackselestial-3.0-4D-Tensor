/**
 * TravelGuard AI - AetherTwin™ Weather-Driven Digital Twin Engine
 * Multi-Modal Digital Twin for Hospitality & Travel Solutions
 * 
 * Simulates real-world entities, cascading disruptions, what-if counterfactuals,
 * station congestion, hospitality ripple effects, and preventative rerouting.
 */

const weatherService = require("./weather.service");
const socialService = require("./socialSignals.service");
const mlService = require("./ml.service");

// Initial baseline virtual entities
const DIGITAL_TWIN_ENTITIES = {
  hubs: {
    BOM: {
      code: "BOM",
      city: "Mumbai",
      type: "MULTIMODAL_HUB",
      airportName: "Chhatrapati Shivaji Maharaj International (BOM)",
      stationName: "Chhatrapati Shivaji Maharaj Terminus (CSMT)",
      normalCapacityFlightsPerHour: 48,
      normalCapacityTrainsPerHour: 32,
      runwayElevationMeters: 11,
      floodRiskZone: "HIGH_MONSOON",
      coordinates: { lat: 19.0760, lon: 72.8777 }
    },
    DEL: {
      code: "DEL",
      city: "Delhi",
      type: "MULTIMODAL_HUB",
      airportName: "Indira Gandhi International (DEL)",
      stationName: "New Delhi Railway Station (NDLS)",
      normalCapacityFlightsPerHour: 75,
      normalCapacityTrainsPerHour: 40,
      runwayElevationMeters: 237,
      floodRiskZone: "LOW_FOG_PRONE",
      coordinates: { lat: 28.6139, lon: 77.2090 }
    },
    JP: {
      code: "JP",
      city: "Jaipur",
      type: "REGIONAL_TOURISM_HUB",
      airportName: "Jaipur International Airport (JAI)",
      stationName: "Jaipur Junction (JP)",
      normalCapacityFlightsPerHour: 18,
      normalCapacityTrainsPerHour: 22,
      runwayElevationMeters: 390,
      floodRiskZone: "LOW_HEAT_PRONE",
      coordinates: { lat: 26.9124, lon: 75.7873 }
    },
    BLR: {
      code: "BLR",
      city: "Bengaluru",
      type: "TECH_CORRIDOR_HUB",
      airportName: "Kempegowda International Airport (BLR)",
      stationName: "KSR Bengaluru City Junction (SBC)",
      normalCapacityFlightsPerHour: 45,
      normalCapacityTrainsPerHour: 28,
      runwayElevationMeters: 915,
      floodRiskZone: "MODERATE",
      coordinates: { lat: 12.9716, lon: 77.5946 }
    }
  },
  hotels: {
    HT001: {
      id: "HT001",
      name: "Jaipur Palace Demo Hotel",
      city: "Jaipur",
      hub: "JP",
      totalRooms: 120,
      baseOccupancyRate: 78,
      standardCheckInStart: "14:00",
      guaranteedHoldUntil: "21:00",
      strandedEmergencyBufferRooms: 15
    },
    HT002: {
      id: "HT002",
      name: "Mumbai SeaView Grand",
      city: "Mumbai",
      hub: "BOM",
      totalRooms: 240,
      baseOccupancyRate: 88,
      standardCheckInStart: "14:00",
      guaranteedHoldUntil: "21:00",
      strandedEmergencyBufferRooms: 30
    },
    HT003: {
      id: "HT003",
      name: "Delhi Aerocity Suites",
      city: "Delhi",
      hub: "DEL",
      totalRooms: 310,
      baseOccupancyRate: 82,
      standardCheckInStart: "14:00",
      guaranteedHoldUntil: "22:00",
      strandedEmergencyBufferRooms: 45
    }
  },
  attractions: {
    ATTR001: {
      id: "ATTR001",
      name: "Amer Fort & Palace",
      city: "Jaipur",
      hub: "JP",
      type: "HISTORICAL_MONUMENT",
      normalDailyFootfall: 6500,
      weatherSensitivity: "HIGH_OUTDOOR"
    },
    ATTR002: {
      id: "ATTR002",
      name: "Gateway of India & Marine Drive",
      city: "Mumbai",
      hub: "BOM",
      type: "COASTAL_PROMENADE",
      normalDailyFootfall: 14000,
      weatherSensitivity: "CRITICAL_COASTAL_SQUALL"
    },
    ATTR003: {
      id: "ATTR003",
      name: "Red Fort & Chandni Chowk Heritage",
      city: "Delhi",
      hub: "DEL",
      type: "HISTORICAL_MARKET",
      normalDailyFootfall: 11000,
      weatherSensitivity: "MODERATE"
    }
  },
  corridors: [
    { from: "BOM", to: "DEL", type: "FLIGHT", defaultDurationMin: 125, frequencyPerHour: 6 },
    { from: "DEL", to: "JP", type: "TRAIN", defaultDurationMin: 270, frequencyPerHour: 2 },
    { from: "DEL", to: "JP", type: "BUS", defaultDurationMin: 330, frequencyPerHour: 3 },
    { from: "BOM", to: "BLR", type: "FLIGHT", defaultDurationMin: 105, frequencyPerHour: 5 },
    { from: "DEL", to: "BLR", type: "FLIGHT", defaultDurationMin: 165, frequencyPerHour: 4 }
  ]
};

/**
 * Calculates cascading propagation from weather parameters
 */
function calculateCascades(weatherParams) {
  const {
    hub = "BOM",
    rainfallIntensity = 0,    // mm/h (0 - 150)
    windSpeed = 15,           // km/h (0 - 120)
    visibilityKm = 10,        // km (0.1 - 10)
    temperatureC = 28,        // °C (-5 - 50)
    waterloggingCm = 0,       // cm (0 - 60)
    stormDurationHours = 2    // hrs (1 - 24)
  } = weatherParams;

  // 1. DIRECT TRANSPORT IMPACT
  // Flight delay calculation
  let flightDelay = 0;
  let flightCancelProb = 0.01;
  let runwayCapacityReductionPct = 0;

  // Rainfall factor
  if (rainfallIntensity > 70) {
    flightDelay += 55 + (rainfallIntensity - 70) * 0.8;
    flightCancelProb += 0.28;
    runwayCapacityReductionPct += 50;
  } else if (rainfallIntensity > 25) {
    flightDelay += 20 + (rainfallIntensity - 25) * 0.6;
    flightCancelProb += 0.08;
    runwayCapacityReductionPct += 25;
  } else if (rainfallIntensity > 5) {
    flightDelay += rainfallIntensity * 0.5;
  }

  // Wind factor (crosswind / squall)
  if (windSpeed > 65) {
    flightDelay += 35 + (windSpeed - 65) * 0.7;
    flightCancelProb += 0.18;
    runwayCapacityReductionPct += 30;
  } else if (windSpeed > 40) {
    flightDelay += (windSpeed - 40) * 0.5;
    runwayCapacityReductionPct += 15;
  }

  // Fog / Low Visibility factor (CAT III operations)
  if (visibilityKm < 0.2) {
    flightDelay += 75;
    flightCancelProb += 0.35;
    runwayCapacityReductionPct += 65;
  } else if (visibilityKm < 0.8) {
    flightDelay += 40;
    flightCancelProb += 0.12;
    runwayCapacityReductionPct += 40;
  } else if (visibilityKm < 2.0) {
    flightDelay += 15;
    runwayCapacityReductionPct += 15;
  }

  // Train delay & Track flooding calculation
  let trainDelay = 0;
  let trainCancelProb = 0.01;
  let railSpeedCapKmh = 130;

  if (waterloggingCm > 25) {
    trainDelay += 120 + waterloggingCm * 1.5;
    trainCancelProb += 0.55;
    railSpeedCapKmh = 15; // Caution order
  } else if (waterloggingCm > 10) {
    trainDelay += 50 + waterloggingCm * 2.0;
    trainCancelProb += 0.15;
    railSpeedCapKmh = 35;
  } else if (waterloggingCm > 0) {
    trainDelay += waterloggingCm * 3.0;
    railSpeedCapKmh = 60;
  }

  // Extreme Heat track expansion factor (> 44°C)
  if (temperatureC > 44) {
    trainDelay += (temperatureC - 44) * 8.0;
    railSpeedCapKmh = Math.min(railSpeedCapKmh, 75);
  }

  // 2. SECONDARY EFFECT: STATION & TERMINAL CONGESTION
  const stationCongestionScore = Math.min(5, Math.max(1, Math.round(
    1 + (flightDelay / 25) * 0.9 + (waterloggingCm / 10) * 1.1 + (runwayCapacityReductionPct / 30)
  )));

  const passengerQueueMultiplier = 1.0 + (flightDelay / 60) * 0.7 + (stationCongestionScore - 1) * 0.35;
  const securityQueueWaitMinutes = Math.round(15 * passengerQueueMultiplier);
  const baggageCarouselDelayMinutes = Math.round(Math.min(90, flightDelay * 0.45));

  // 3. TERTIARY EFFECT: MULTIMODAL CONNECTION BUFFER COLLAPSE
  // Benchmark connection: BOM -> DEL Flight connecting to DEL -> JP Train (Scheduled transfer window = 120 min, Min required = 45 min)
  const scheduledTransferBufferMinutes = 120;
  const minimumTransferRequiredMinutes = 45;
  const cascadingPreviousLegDelay = Math.round(flightDelay);
  const remainingTransferBuffer = scheduledTransferBufferMinutes - cascadingPreviousLegDelay;
  
  let connectionHealth = "SAFE";
  if (remainingTransferBuffer < 0) {
    connectionHealth = "BROKEN";
  } else if (remainingTransferBuffer < minimumTransferRequiredMinutes) {
    connectionHealth = "CRITICAL_RISK";
  } else if (remainingTransferBuffer < minimumTransferRequiredMinutes + 20) {
    connectionHealth = "AT_RISK";
  }

  // 4. HOSPITALITY RIPPLE EFFECT
  const hotelLateArrivalLikelihood = remainingTransferBuffer < 30 ? 0.92 : remainingTransferBuffer < 60 ? 0.65 : 0.15;
  const hotelStrandedSurgeDemandPct = Math.min(100, Math.round(
    (flightCancelProb * 120) + (flightDelay > 45 ? (flightDelay - 45) * 0.8 : 0)
  ));

  // Automated policy response triggered by Digital Twin
  const automatedHoldActive = remainingTransferBuffer < 45 || flightDelay > 30;
  const noShowPenaltyWaived = flightCancelProb > 0.15 || flightDelay > 45;

  // 5. ATTRACTION & DESTINATION TOURISM CASCADE
  let attractionStatus = "NORMAL_OPEN";
  let attractionCapacityCutPct = 0;
  if (rainfallIntensity > 60 || windSpeed > 60 || waterloggingCm > 15) {
    attractionStatus = "EMERGENCY_SUSPENDED";
    attractionCapacityCutPct = 100;
  } else if (rainfallIntensity > 20 || temperatureC > 42 || visibilityKm < 0.5) {
    attractionStatus = "ADVISORY_RESTRICTED";
    attractionCapacityCutPct = 45;
  }

  // Probabilistic Bounds (90% Confidence Interval)
  const expectedDelay = Math.round(flightDelay * 0.6 + trainDelay * 0.4);
  const delayStdDev = Math.round(expectedDelay * 0.28 + 6);
  const confidenceLower = Math.max(0, expectedDelay - Math.round(1.645 * delayStdDev));
  const confidenceUpper = expectedDelay + Math.round(1.645 * delayStdDev);

  return {
    hub,
    weatherInput: {
      rainfallIntensity,
      windSpeed,
      visibilityKm,
      temperatureC,
      waterloggingCm,
      stormDurationHours
    },
    transportImpact: {
      flightDelayMinutes: Math.round(flightDelay),
      trainDelayMinutes: Math.round(trainDelay),
      overallEstimatedDelayMinutes: expectedDelay,
      confidenceInterval90: {
        lowerBoundMinutes: confidenceLower,
        expectedMinutes: expectedDelay,
        upperBoundMinutes: confidenceUpper
      },
      flightCancellationProbability: Number(Math.min(0.99, flightCancelProb).toFixed(2)),
      trainCancellationProbability: Number(Math.min(0.99, trainCancelProb).toFixed(2)),
      runwayCapacityReductionPct: Math.min(95, runwayCapacityReductionPct),
      railSpeedCapKmh
    },
    hubCongestion: {
      congestionLevel: stationCongestionScore,
      securityQueueWaitMinutes,
      baggageCarouselDelayMinutes,
      terminalOvercrowdingRisk: stationCongestionScore >= 4 ? "CRITICAL" : stationCongestionScore >= 3 ? "HIGH" : "MODERATE"
    },
    connectionCascade: {
      upstreamLegDelay: cascadingPreviousLegDelay,
      nominalTransferBufferMinutes: scheduledTransferBufferMinutes,
      effectiveRemainingBufferMinutes: remainingTransferBuffer,
      connectionStatus: connectionHealth,
      secondaryMissProbability: connectionHealth === "BROKEN" ? 0.99 : connectionHealth === "CRITICAL_RISK" ? 0.78 : connectionHealth === "AT_RISK" ? 0.42 : 0.05
    },
    hospitalityRipple: {
      hotelLateArrivalProbability: Number(hotelLateArrivalLikelihood.toFixed(2)),
      emergencyDemandSurgePct: hotelStrandedSurgeDemandPct,
      automatedGuaranteedHoldActivated: automatedHoldActive,
      holdExtensionHours: automatedHoldActive ? 4 : 0,
      penaltyWaiverStatus: noShowPenaltyWaived ? "AUTOMATIC_WAIVER_APPLIED" : "STANDARD_POLICY",
      estimatedStrandedGuestsInHub: Math.round(hotelStrandedSurgeDemandPct * 6.5)
    },
    destinationImpact: {
      attractionStatus,
      capacityCurtailedPct: attractionCapacityCutPct,
      outdoorSafetyScore: Math.max(10, Math.round(100 - (rainfallIntensity * 0.5 + waterloggingCm * 1.2 + (temperatureC > 38 ? (temperatureC - 38) * 4 : 0)))),
      recommendedAlternativeAction: attractionStatus === "EMERGENCY_SUSPENDED"
        ? "Re-route to indoor cultural heritage center or reschedule ticket with zero rebooking fee"
        : "Carry weather protection; morning slot recommended before peak squall"
    }
  };
}

/**
 * Returns complete current Digital Twin state (combining live weather, social signals, and virtual entities)
 */
async function getDigitalTwinState() {
  const weatherMap = await weatherService.getAllHubsWeather();
  const socialFeed = socialService.getDynamicSignals(weatherMap);

  const hubStates = {};
  for (const hubKey of Object.keys(DIGITAL_TWIN_ENTITIES.hubs)) {
    const hubStatic = DIGITAL_TWIN_ENTITIES.hubs[hubKey];
    const liveW = weatherMap[hubKey] || {};
    
    // Evaluate twin cascade under live conditions
    const cascade = calculateCascades({
      hub: hubKey,
      rainfallIntensity: liveW.precipitationMm || 0,
      windSpeed: liveW.windSpeedKmh || 12,
      visibilityKm: liveW.visibilityKm || 8,
      temperatureC: liveW.temperatureC || 26,
      waterloggingCm: (liveW.precipitationMm || 0) > 40 ? 15 : 0,
      stormDurationHours: 2
    });

    hubStates[hubKey] = {
      ...hubStatic,
      weather: liveW,
      liveTwinMetrics: cascade
    };
  }

  return {
    version: "2.4.0-aether-twin",
    engine: "TravelGuard AetherTwin™ AI Simulation Subsystem",
    lastSynchronized: new Date().toISOString(),
    hubs: hubStates,
    hotels: DIGITAL_TWIN_ENTITIES.hotels,
    attractions: DIGITAL_TWIN_ENTITIES.attractions,
    corridors: DIGITAL_TWIN_ENTITIES.corridors,
    socialSentimentSummary: socialFeed.metrics,
    recentSocialSignals: socialFeed.signals.slice(0, 5),
    trendingHashtags: socialFeed.trendingHashtags
  };
}

/**
 * Executes What-If / Counterfactual scenario
 */
async function simulateScenario(params) {
  const result = calculateCascades(params);

  // If a specific itinerary is provided or requested, simulate downstream cascade on that itinerary
  let itineraryImpact = null;
  if (params.itineraryLegs && Array.isArray(params.itineraryLegs)) {
    itineraryImpact = evaluateItineraryAgainstCascade(params.itineraryLegs, result);
  }

  // Generate automated Digital Twin Preventative Rerouting advice
  const reroutingRecommendations = [];
  if (result.connectionCascade.connectionStatus === "BROKEN" || result.connectionCascade.connectionStatus === "CRITICAL_RISK") {
    reroutingRecommendations.push({
      strategy: "PROACTIVE_SWAP",
      title: "Switch downstream connection to resilient later Express link",
      action: "Reroute from DEL->JP Train (TR001) to Express TR002 / TR003 (+150 min buffer)",
      confidence: 0.94,
      savedBufferMinutes: 110,
      costDelta: "0 (DGCA/IRCTC Disruption Waiver Protocol)"
    });
    reroutingRecommendations.push({
      strategy: "HOSPITALITY_SAFEGUARD",
      title: "Automated Hotel Late-Checkin Assurance",
      action: "Send automated push token to Jaipur Palace Demo Hotel (HT001) guaranteeing room hold until 02:00 AM",
      confidence: 0.99,
      penaltyRisk: "ZERO"
    });
  }

  return {
    success: true,
    simulationId: `sim_${Date.now()}`,
    timestamp: new Date().toISOString(),
    scenarioName: params.scenarioPreset || "Custom Counterfactual Simulation",
    result,
    itineraryImpact,
    reroutingRecommendations
  };
}

function evaluateItineraryAgainstCascade(legs, cascadeResult) {
  const simulatedLegs = legs.map((leg, index) => {
    let delay = Number(leg.delayMinutes || 0);
    // Apply cascade delay if leg touches the affected hub
    const matchesOrigin = leg.origin?.code === cascadeResult.hub || leg.transport?.origin?.code === cascadeResult.hub;
    const matchesDest = leg.destination?.code === cascadeResult.hub || leg.transport?.destination?.code === cascadeResult.hub;

    if (matchesOrigin || matchesDest) {
      if (leg.type === "FLIGHT") {
        delay = Math.max(delay, cascadeResult.transportImpact.flightDelayMinutes);
      } else if (leg.type === "TRAIN" || leg.type === "BUS") {
        delay = Math.max(delay, cascadeResult.transportImpact.trainDelayMinutes);
      }
    }

    return {
      ...leg,
      simulatedDelayMinutes: delay,
      impactedByWeather: delay > 0
    };
  });

  return {
    legs: simulatedLegs,
    disruptionDetected: simulatedLegs.some(l => l.simulatedDelayMinutes >= 30),
    maxDelayEncountered: Math.max(...simulatedLegs.map(l => l.simulatedDelayMinutes || 0), 0)
  };
}

module.exports = {
  DIGITAL_TWIN_ENTITIES,
  getDigitalTwinState,
  calculateCascades,
  simulateScenario
};
