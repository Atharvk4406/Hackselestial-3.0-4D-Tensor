import React, { useState, useEffect } from "react";
import {
  CloudRain,
  Wind,
  Eye,
  Thermometer,
  ShieldCheck,
  AlertTriangle,
  Flame,
  Zap,
  RefreshCw,
  Sliders,
  Plane,
  TrainFront,
  Building2,
  MapPin,
  TrendingDown,
  TrendingUp,
  MessageSquare,
  Sparkles,
  ArrowRight,
  Activity,
  Layers,
  Compass,
  CheckCircle2,
  Clock,
  ExternalLink
} from "lucide-react";
import * as api from "./api";

// Hub coordinates mapped to SVG viewport (width: 700, height: 750)
const SVG_NODES = {
  DEL: { x: 310, y: 160, city: "Delhi", label: "DEL / NDLS", name: "Indira Gandhi Intl & NDLS" },
  JP:  { x: 255, y: 225, city: "Jaipur", label: "JP / JAI", name: "Jaipur Intl & Junction" },
  BOM: { x: 205, y: 445, city: "Mumbai", label: "BOM / CSMT", name: "Chhatrapati Shivaji Intl & CSMT" },
  BLR: { x: 305, y: 620, city: "Bengaluru", label: "BLR / SBC", name: "Kempegowda Intl & SBC" },
  MAA: { x: 375, y: 635, city: "Chennai", label: "MAA / MAS", name: "Chennai Intl & Central" },
  CCU: { x: 560, y: 315, city: "Kolkata", label: "CCU / HWH", name: "Netaji Subhash Intl & Howrah" },
  GOI: { x: 220, y: 535, city: "Goa", label: "GOI", name: "Goa Dabolim / Mopa" },
  VNS: { x: 450, y: 255, city: "Varanasi", label: "VNS / BSB", name: "Lal Bahadur Shastri & Varanasi Jn" }
};

const CORRIDOR_LINKS = [
  { from: "BOM", to: "DEL", type: "FLIGHT", label: "BOM ↔ DEL Air Corridor" },
  { from: "DEL", to: "JP",  type: "TRAIN",  label: "DEL ↔ JP Rail Line" },
  { from: "BOM", to: "BLR", type: "FLIGHT", label: "BOM ↔ BLR Tech Route" },
  { from: "DEL", to: "BLR", type: "FLIGHT", label: "DEL ↔ BLR Express" },
  { from: "DEL", to: "VNS", type: "TRAIN",  label: "DEL ↔ VNS Vande Bharat" },
  { from: "BOM", to: "GOI", type: "FLIGHT", label: "BOM ↔ GOI Coastal Hop" },
  { from: "DEL", to: "CCU", type: "FLIGHT", label: "DEL ↔ CCU Trunk Route" },
  { from: "BLR", to: "MAA", type: "TRAIN",  label: "BLR ↔ MAA Shatabdi" }
];

export function DigitalTwinView({ activeTripId, onApplyToTrip }) {
  const [loading, setLoading] = useState(true);
  const [twinState, setTwinState] = useState(null);
  const [selectedHub, setSelectedHub] = useState("BOM");
  const [radarActive, setRadarActive] = useState(true);
  const [socialFeed, setSocialFeed] = useState(null);

  // What-If Simulation Control State
  const [simParams, setSimParams] = useState({
    hub: "BOM",
    rainfallIntensity: 75,
    windSpeed: 42,
    visibilityKm: 3.5,
    temperatureC: 28,
    waterloggingCm: 18,
    stormDurationHours: 4,
    scenarioPreset: "Monsoon Cloudburst (Mumbai)"
  });

  const [simResult, setSimResult] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const [activeTab, setActiveTab] = useState("SIMULATOR"); // "SIMULATOR" | "SOCIAL" | "ENTITIES"

  // Fetch initial digital twin state
  const loadState = async (refresh = false) => {
    setLoading(true);
    try {
      const state = await api.getDigitalTwinState();
      setTwinState(state);
      setSocialFeed({
        signals: state.recentSocialSignals || [],
        metrics: state.socialSentimentSummary || {},
        hashtags: state.trendingHashtags || []
      });

      // Default simulation run
      const sim = await api.simulateDigitalTwin(simParams);
      setSimResult(sim.result);
    } catch (err) {
      console.error("Failed to load digital twin state:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadState();
  }, []);

  // Run simulation whenever parameters change or preset clicked
  const handleRunSimulation = async (customParams = null) => {
    const paramsToRun = customParams || simParams;
    setSimulating(true);
    try {
      const res = await api.simulateDigitalTwin(paramsToRun);
      setSimResult(res.result);
    } catch (err) {
      console.error("Simulation run error:", err);
    } finally {
      setSimulating(false);
    }
  };

  // Scenario Presets
  const applyPreset = (presetKey) => {
    let p = {};
    if (presetKey === "MONSOON") {
      p = {
        hub: "BOM",
        rainfallIntensity: 110,
        windSpeed: 58,
        visibilityKm: 2.0,
        temperatureC: 26,
        waterloggingCm: 24,
        stormDurationHours: 6,
        scenarioPreset: "Monsoon Torrential Deluge (Mumbai BOM/CSMT)"
      };
      setSelectedHub("BOM");
    } else if (presetKey === "FOG") {
      p = {
        hub: "DEL",
        rainfallIntensity: 0,
        windSpeed: 8,
        visibilityKm: 0.18,
        temperatureC: 11,
        waterloggingCm: 0,
        stormDurationHours: 8,
        scenarioPreset: "Dense Winter Fog CAT-III (Delhi DEL/NDLS)"
      };
      setSelectedHub("DEL");
    } else if (presetKey === "HEATWAVE") {
      p = {
        hub: "JP",
        rainfallIntensity: 0,
        windSpeed: 16,
        visibilityKm: 9.5,
        temperatureC: 46.8,
        waterloggingCm: 0,
        stormDurationHours: 12,
        scenarioPreset: "Severe Heatwave & Rail Track Thermal Watch (Jaipur)"
      };
      setSelectedHub("JP");
    } else if (presetKey === "CYCLONE") {
      p = {
        hub: "BOM",
        rainfallIntensity: 85,
        windSpeed: 95,
        visibilityKm: 1.5,
        temperatureC: 25,
        waterloggingCm: 32,
        stormDurationHours: 10,
        scenarioPreset: "Coastal Cyclonic Gale & Surge (Western Seaboard)"
      };
      setSelectedHub("BOM");
    } else {
      p = {
        hub: "DEL",
        rainfallIntensity: 0,
        windSpeed: 14,
        visibilityKm: 10,
        temperatureC: 24,
        waterloggingCm: 0,
        stormDurationHours: 0,
        scenarioPreset: "Baseline Normal Operations (Clear Skies)"
      };
      setSelectedHub("DEL");
    }

    setSimParams(p);
    handleRunSimulation(p);
  };

  const selectedHubState = twinState?.hubs?.[selectedHub] || null;
  const currentSimResult = simResult || selectedHubState?.liveTwinMetrics || null;

  return (
    <div className="digital-twin-shell">
      {/* Top Banner & Telemetry bar */}
      <header className="twin-header-bar">
        <div className="twin-branding">
          <div className="twin-badge">
            <span className="pulse-indicator live" />
            <b>AETHERTWIN™</b>
            <span className="tag">DIGITAL TWIN V2.4</span>
          </div>
          <h1>Weather-Driven Multi-Modal Digital Twin</h1>
          <p>
            Real-time environmental synchronization, cascading network disruption modeling, and hospitality safeguard propagation across Indian travel corridors.
          </p>
        </div>

        <div className="twin-quick-actions">
          <button
            className={`twin-btn ${radarActive ? "active" : ""}`}
            onClick={() => setRadarActive(!radarActive)}
            title="Toggle Weather Radar Overlay"
          >
            <Layers size={15} />
            <span>Radar Layer {radarActive ? "ON" : "OFF"}</span>
          </button>

          <button
            className="twin-btn secondary"
            onClick={() => loadState(true)}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            <span>Sync Live Weather</span>
          </button>

          {onApplyToTrip && (
            <button
              className="twin-btn primary"
              onClick={() => onApplyToTrip(currentSimResult)}
            >
              <Zap size={15} />
              <span>Apply to Journey ({activeTripId || "TG001"})</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Dual-Pane Layout: Left Map & Nodes, Right Simulation & Telemetry */}
      <div className="twin-grid-layout">
        {/* Left Column: Interactive Geospatial Map */}
        <section className="twin-map-card">
          <div className="card-header-row">
            <div>
              <h3>Geospatial Transit & Weather Corridor Map</h3>
              <small>Click any hub node to inspect virtual telemetry & hospitality twin</small>
            </div>
            <div className="map-legend">
              <span className="legend-item"><i className="legend-dot safe" /> Safe</span>
              <span className="legend-item"><i className="legend-dot warning" /> At Risk</span>
              <span className="legend-item"><i className="legend-dot disrupted" /> Disrupted</span>
            </div>
          </div>

          <div className="svg-map-wrapper">
            <svg
              viewBox="0 0 700 750"
              className="india-geospatial-svg"
              aria-label="Interactive India Travel Network Map"
            >
              <defs>
                {/* Radar Pulse Gradients */}
                <radialGradient id="monsoonRadarGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.7" />
                  <stop offset="60%" stopColor="#3b82f6" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.0" />
                </radialGradient>

                <radialGradient id="stormRadarGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.8" />
                  <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0.0" />
                </radialGradient>

                <filter id="glowEffect" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* Stylized Subcontinent Backdrop Grid */}
              <path
                d="M 280 80 Q 320 60 360 85 L 420 130 Q 520 180 580 230 L 610 320 Q 560 370 500 390 L 440 480 Q 400 620 370 700 L 330 710 Q 280 640 240 540 L 190 460 Q 150 380 180 290 L 220 220 Z"
                className="subcontinent-outline"
              />

              {/* Weather Radar Overlays */}
              {radarActive && (
                <g className="weather-radar-layer">
                  {/* Dynamic Radar Cell at BOM */}
                  <circle
                    cx={SVG_NODES.BOM.x}
                    cy={SVG_NODES.BOM.y}
                    r={simParams.hub === "BOM" ? Math.max(35, simParams.rainfallIntensity * 0.9) : 40}
                    fill={simParams.hub === "BOM" && simParams.rainfallIntensity > 60 ? "url(#stormRadarGrad)" : "url(#monsoonRadarGrad)"}
                    className="radar-pulse-anim"
                  />
                  {/* Dynamic Radar Cell at DEL */}
                  <circle
                    cx={SVG_NODES.DEL.x}
                    cy={SVG_NODES.DEL.y}
                    r={simParams.hub === "DEL" && simParams.visibilityKm < 1 ? 65 : 30}
                    fill={simParams.hub === "DEL" && simParams.visibilityKm < 0.5 ? "url(#stormRadarGrad)" : "url(#monsoonRadarGrad)"}
                    className="radar-pulse-anim"
                    style={{ animationDelay: "1.2s" }}
                  />
                  {/* Dynamic Radar Cell at JP */}
                  {simParams.hub === "JP" && simParams.temperatureC > 42 && (
                    <circle
                      cx={SVG_NODES.JP.x}
                      cy={SVG_NODES.JP.y}
                      r={55}
                      fill="url(#stormRadarGrad)"
                      className="radar-pulse-anim"
                      style={{ animationDelay: "0.6s" }}
                    />
                  )}
                </g>
              )}

              {/* Transit Corridor Links */}
              <g className="corridor-lines">
                {CORRIDOR_LINKS.map((link, idx) => {
                  const src = SVG_NODES[link.from];
                  const dst = SVG_NODES[link.to];
                  if (!src || !dst) return null;

                  // Determine link disruption state from active simulation
                  const isAffected = (simParams.hub === link.from || simParams.hub === link.to) &&
                    (currentSimResult?.transportImpact?.overallEstimatedDelayMinutes || 0) >= 30;

                  const strokeColor = isAffected ? "#ef4444" : link.type === "FLIGHT" ? "#06b6d4" : "#10b981";

                  // Curved quadratic bezier arc for flights, straight dashed for trains
                  const midX = (src.x + dst.x) / 2;
                  const midY = (src.y + dst.y) / 2 - (link.type === "FLIGHT" ? 35 : 0);
                  const pathData = `M ${src.x} ${src.y} Q ${midX} ${midY} ${dst.x} ${dst.y}`;

                  return (
                    <g key={idx} className="corridor-group">
                      <path
                        d={pathData}
                        stroke={strokeColor}
                        strokeWidth={isAffected ? "3" : "2"}
                        strokeDasharray={link.type === "TRAIN" ? "4 4" : "none"}
                        fill="none"
                        opacity={isAffected ? "0.95" : "0.55"}
                        filter="url(#glowEffect)"
                      />
                      {/* Cascading Pulse Particle */}
                      <circle r="3.5" fill={isAffected ? "#f87171" : "#38bdf8"}>
                        <animateMotion path={pathData} dur={isAffected ? "4s" : "2.5s"} repeatCount="indefinite" />
                      </circle>
                    </g>
                  );
                })}
              </g>

              {/* Transit Node Markers */}
              <g className="hub-nodes">
                {Object.entries(SVG_NODES).map(([code, node]) => {
                  const isSelected = selectedHub === code;
                  const hubLive = twinState?.hubs?.[code];
                  const temp = hubLive?.weather?.temperatureC !== undefined ? Math.round(hubLive.weather.temperatureC) : 28;

                  let nodeStatus = "SAFE";
                  if (simParams.hub === code) {
                    nodeStatus = (currentSimResult?.transportImpact?.overallEstimatedDelayMinutes || 0) >= 45 ? "DISRUPTED" :
                      (currentSimResult?.transportImpact?.overallEstimatedDelayMinutes || 0) >= 20 ? "AT_RISK" : "SAFE";
                  }

                  const ringColor = nodeStatus === "DISRUPTED" ? "#ef4444" : nodeStatus === "AT_RISK" ? "#f59e0b" : "#10b981";

                  return (
                    <g
                      key={code}
                      transform={`translate(${node.x}, ${node.y})`}
                      className={`map-node ${isSelected ? "selected" : ""}`}
                      onClick={() => {
                        setSelectedHub(code);
                        setSimParams((prev) => ({ ...prev, hub: code }));
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      {/* Outer pulse when selected or disrupted */}
                      {(isSelected || nodeStatus === "DISRUPTED") && (
                        <circle r="22" stroke={ringColor} strokeWidth="1.5" fill="none" opacity="0.4" className="radar-pulse-anim" />
                      )}

                      {/* Main Node Circle */}
                      <circle
                        r="14"
                        fill="#0f172a"
                        stroke={ringColor}
                        strokeWidth="2.5"
                        filter="url(#glowEffect)"
                      />

                      {/* Weather / Hub Icon shorthand */}
                      <text
                        textAnchor="middle"
                        dy="4"
                        fill="#f8fafc"
                        fontSize="9"
                        fontWeight="bold"
                        fontFamily="'DM Mono', monospace"
                      >
                        {code}
                      </text>

                      {/* City label & live temp badge */}
                      <g transform="translate(18, -4)">
                        <rect x="0" y="-12" width="70" height="22" rx="4" fill="rgba(15, 23, 42, 0.85)" stroke="#334155" strokeWidth="1" />
                        <text x="6" y="2" fill="#e2e8f0" fontSize="10" fontWeight="600">
                          {node.city}
                        </text>
                        <text x="48" y="2" fill="#38bdf8" fontSize="10" fontFamily="'DM Mono', monospace">
                          {temp}°C
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Hub Summary Bar underneath Map */}
          {selectedHubState && (
            <div className="hub-telemetry-strip">
              <div className="telemetry-pill">
                <MapPin size={14} className="accent-icon" />
                <span><b>{selectedHubState.city}</b> ({selectedHub})</span>
              </div>
              <div className="telemetry-pill">
                <Thermometer size={14} />
                <span>{selectedHubState.weather?.temperatureC?.toFixed(1) || "28.0"}°C</span>
              </div>
              <div className="telemetry-pill">
                <CloudRain size={14} />
                <span>{selectedHubState.weather?.precipitationMm?.toFixed(1) || "0.0"} mm/h rain</span>
              </div>
              <div className="telemetry-pill">
                <Wind size={14} />
                <span>{selectedHubState.weather?.windSpeedKmh?.toFixed(0) || "14"} km/h</span>
              </div>
              <div className="telemetry-pill">
                <Eye size={14} />
                <span>{selectedHubState.weather?.visibilityKm || "8.5"} km vis</span>
              </div>
              <div className="telemetry-pill tag-status">
                <span className="dot" />
                <span>{selectedHubState.weather?.condition || "Operational"}</span>
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Interactive Digital Twin Controls, Cascade Graph, & Hospitality Telemetry */}
        <section className="twin-control-card">
          {/* Sub-tab navigation */}
          <div className="twin-tabs-row">
            <button
              className={`twin-tab ${activeTab === "SIMULATOR" ? "active" : ""}`}
              onClick={() => setActiveTab("SIMULATOR")}
            >
              <Sliders size={16} />
              <span>What-If Scenario Simulator</span>
            </button>

            <button
              className={`twin-tab ${activeTab === "SOCIAL" ? "active" : ""}`}
              onClick={() => setActiveTab("SOCIAL")}
            >
              <MessageSquare size={16} />
              <span>Real-World Social Signals</span>
              {socialFeed?.metrics?.chaosIndex > 50 && <span className="tab-alert-dot" />}
            </button>

            <button
              className={`twin-tab ${activeTab === "ENTITIES" ? "active" : ""}`}
              onClick={() => setActiveTab("ENTITIES")}
            >
              <Building2 size={16} />
              <span>Hospitality & City Entities</span>
            </button>
          </div>

          {/* TAB 1: WHAT-IF SIMULATOR */}
          {activeTab === "SIMULATOR" && (
            <div className="simulator-tab-content">
              {/* Presets Row */}
              <div className="preset-selector-box">
                <span className="box-title">DISRUPTION SCENARIO PRESETS</span>
                <div className="preset-buttons">
                  <button className="preset-btn" onClick={() => applyPreset("MONSOON")}>
                    🌧️ Mumbai Monsoon
                  </button>
                  <button className="preset-btn" onClick={() => applyPreset("FOG")}>
                    🌫️ Delhi CAT-III Fog
                  </button>
                  <button className="preset-btn" onClick={() => applyPreset("HEATWAVE")}>
                    🔥 Jaipur Extreme Heat
                  </button>
                  <button className="preset-btn" onClick={() => applyPreset("CYCLONE")}>
                    🌪️ Coastal Squall
                  </button>
                  <button className="preset-btn baseline" onClick={() => applyPreset("CLEAR")}>
                    ☀️ Baseline Normal
                  </button>
                </div>
              </div>

              {/* Interactive Control Sliders */}
              <div className="sliders-grid">
                <div className="slider-item">
                  <div className="slider-label">
                    <span><CloudRain size={14} /> Rain Intensity</span>
                    <b>{simParams.rainfallIntensity} mm/h</b>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="150"
                    value={simParams.rainfallIntensity}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      const updated = { ...simParams, rainfallIntensity: v };
                      setSimParams(updated);
                      handleRunSimulation(updated);
                    }}
                  />
                  <div className="slider-scale"><span>0 (Dry)</span><span>75 (Heavy)</span><span>150 (Cloudburst)</span></div>
                </div>

                <div className="slider-item">
                  <div className="slider-label">
                    <span><Eye size={14} /> Fog / Visibility</span>
                    <b>{simParams.visibilityKm} km</b>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="10.0"
                    step="0.1"
                    value={simParams.visibilityKm}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      const updated = { ...simParams, visibilityKm: v };
                      setSimParams(updated);
                      handleRunSimulation(updated);
                    }}
                  />
                  <div className="slider-scale"><span>0.1 (Blind Fog)</span><span>2.0 (Hazy)</span><span>10.0 (Clear)</span></div>
                </div>

                <div className="slider-item">
                  <div className="slider-label">
                    <span><Wind size={14} /> Wind Speed</span>
                    <b>{simParams.windSpeed} km/h</b>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="120"
                    value={simParams.windSpeed}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      const updated = { ...simParams, windSpeed: v };
                      setSimParams(updated);
                      handleRunSimulation(updated);
                    }}
                  />
                  <div className="slider-scale"><span>0 (Calm)</span><span>50 (Squall)</span><span>120 (Gale)</span></div>
                </div>

                <div className="slider-item">
                  <div className="slider-label">
                    <span><Layers size={14} /> Track Flooding Depth</span>
                    <b>{simParams.waterloggingCm} cm</b>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="60"
                    value={simParams.waterloggingCm}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      const updated = { ...simParams, waterloggingCm: v };
                      setSimParams(updated);
                      handleRunSimulation(updated);
                    }}
                  />
                  <div className="slider-scale"><span>0 (Dry)</span><span>15 (Caution)</span><span>60 (Submerged)</span></div>
                </div>
              </div>

              {/* CASCADING IMPACT PROPAGATION PIPELINE */}
              {currentSimResult && (
                <div className="cascade-propagation-matrix">
                  <div className="matrix-title-row">
                    <h4>Multi-Order Cascading Propagation</h4>
                    <span className={`status-pill ${currentSimResult.connectionCascade?.connectionStatus?.toLowerCase()}`}>
                      {currentSimResult.connectionCascade?.connectionStatus?.replace("_", " ")}
                    </span>
                  </div>

                  <div className="propagation-stages-row">
                    {/* Stage 1: Direct Transit Impact */}
                    <div className="stage-card">
                      <div className="stage-head">
                        <Plane size={15} />
                        <span>Direct Transport Impact</span>
                      </div>
                      <div className="stage-stat">
                        <b>+{currentSimResult.transportImpact?.flightDelayMinutes}m</b>
                        <small>Flight Delay</small>
                      </div>
                      <div className="stage-stat">
                        <b>+{currentSimResult.transportImpact?.trainDelayMinutes}m</b>
                        <small>Rail Caution Delay</small>
                      </div>
                      <div className="stage-meta">
                        Cancellation Prob: <b>{(currentSimResult.transportImpact?.flightCancellationProbability * 100).toFixed(0)}%</b>
                      </div>
                    </div>

                    <div className="propagation-arrow"><ArrowRight size={18} /></div>

                    {/* Stage 2: Station / Terminal Congestion */}
                    <div className="stage-card">
                      <div className="stage-head">
                        <Activity size={15} />
                        <span>Hub Queues & Load</span>
                      </div>
                      <div className="stage-stat">
                        <b>Level {currentSimResult.hubCongestion?.congestionLevel}/5</b>
                        <small>Terminal Congestion</small>
                      </div>
                      <div className="stage-stat">
                        <b>+{currentSimResult.hubCongestion?.securityQueueWaitMinutes}m</b>
                        <small>Security Queue Time</small>
                      </div>
                      <div className="stage-meta">
                        Overcrowding: <b>{currentSimResult.hubCongestion?.terminalOvercrowdingRisk}</b>
                      </div>
                    </div>

                    <div className="propagation-arrow"><ArrowRight size={18} /></div>

                    {/* Stage 3: Multimodal Connection Buffer */}
                    <div className="stage-card highlight">
                      <div className="stage-head">
                        <Clock size={15} />
                        <span>Transfer Buffer</span>
                      </div>
                      <div className="stage-stat">
                        <b style={{ color: currentSimResult.connectionCascade?.effectiveRemainingBufferMinutes < 0 ? "#ef4444" : "#10b981" }}>
                          {currentSimResult.connectionCascade?.effectiveRemainingBufferMinutes} min
                        </b>
                        <small>Available Buffer</small>
                      </div>
                      <div className="stage-stat">
                        <b>{(currentSimResult.connectionCascade?.secondaryMissProbability * 100).toFixed(0)}%</b>
                        <small>Missed Transfer Risk</small>
                      </div>
                      <div className="stage-meta">
                        Threshold: <b>45 min min required</b>
                      </div>
                    </div>

                    <div className="propagation-arrow"><ArrowRight size={18} /></div>

                    {/* Stage 4: Hospitality Ripple Effect */}
                    <div className="stage-card hospitality">
                      <div className="stage-head">
                        <Building2 size={15} />
                        <span>Hospitality Safeguards</span>
                      </div>
                      <div className="stage-stat">
                        <b style={{ color: currentSimResult.hospitalityRipple?.automatedGuaranteedHoldActivated ? "#06b6d4" : "#94a3b8" }}>
                          {currentSimResult.hospitalityRipple?.automatedGuaranteedHoldActivated ? "ACTIVE (Until 02:00)" : "Standard (21:00)"}
                        </b>
                        <small>Late Check-In Hold</small>
                      </div>
                      <div className="stage-stat">
                        <b>+{currentSimResult.hospitalityRipple?.emergencyDemandSurgePct}%</b>
                        <small>Stranded Room Demand</small>
                      </div>
                      <div className="stage-meta">
                        Penalty: <b>{currentSimResult.hospitalityRipple?.penaltyWaiverStatus === "AUTOMATIC_WAIVER_APPLIED" ? "100% WAIVED" : "Standard"}</b>
                      </div>
                    </div>
                  </div>

                  {/* Probabilistic Bounds & Uncertainty Card */}
                  <div className="uncertainty-forecast-strip">
                    <div className="uncertainty-title">
                      <Sparkles size={16} color="#38bdf8" />
                      <div>
                        <strong>Probabilistic Confidence Interval (90% CI)</strong>
                        <p>Simulated range across 1,000 synthetic Monte Carlo iterations of weather delay distribution.</p>
                      </div>
                    </div>

                    <div className="confidence-meter-box">
                      <div className="ci-bounds">
                        <span>Lower: <b>+{currentSimResult.transportImpact?.confidenceInterval90?.lowerBoundMinutes}m</b></span>
                        <span className="expected-pill">Expected: <b>+{currentSimResult.transportImpact?.confidenceInterval90?.expectedMinutes}m</b></span>
                        <span>Upper: <b>+{currentSimResult.transportImpact?.confidenceInterval90?.upperBoundMinutes}m</b></span>
                      </div>
                      <div className="ci-bar">
                        <div
                          className="ci-fill"
                          style={{
                            width: `${Math.min(100, (currentSimResult.transportImpact?.confidenceInterval90?.expectedMinutes || 0) * 0.8)}%`
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Preventative Rerouting Advice from Digital Twin */}
                  {currentSimResult.connectionCascade?.connectionStatus === "BROKEN" && (
                    <div className="digital-twin-reroute-advisory">
                      <div className="advisory-icon"><AlertTriangle size={20} color="#f59e0b" /></div>
                      <div className="advisory-text">
                        <strong>Digital Twin Preventative Rerouting Triggered:</strong>
                        <p>
                          Simulated delay (+{currentSimResult.transportImpact?.flightDelayMinutes}m) drops connection buffer in Delhi below zero (-{Math.abs(currentSimResult.connectionCascade?.effectiveRemainingBufferMinutes)}m).
                          The Digital Twin has calculated a seamless alternative: <b>Express Train TR003 at 18:00 (+150 min buffer)</b>, with automatic room hold tokens dispatched to <b>Jaipur Palace Demo Hotel</b>.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: REAL-WORLD SOCIAL SIGNALS */}
          {activeTab === "SOCIAL" && socialFeed && (
            <div className="social-tab-content">
              {/* Chaos Gauge & Sentiment Card */}
              <div className="social-metrics-row">
                <div className="chaos-gauge-box">
                  <div className="gauge-header">
                    <span>Traveler Anxiety & Chaos Index</span>
                    <span className={`chaos-tag ${socialFeed.metrics?.alertLevel?.toLowerCase()}`}>
                      {socialFeed.metrics?.alertLevel?.replace("_", " ")}
                    </span>
                  </div>
                  <div className="gauge-number-row">
                    <span className="big-number">{socialFeed.metrics?.chaosIndex || 42}%</span>
                    <div className="gauge-bar-outer">
                      <div
                        className="gauge-bar-inner"
                        style={{
                          width: `${socialFeed.metrics?.chaosIndex || 42}%`,
                          backgroundColor: socialFeed.metrics?.chaosIndex > 70 ? "#ef4444" : socialFeed.metrics?.chaosIndex > 40 ? "#f59e0b" : "#10b981"
                        }}
                      />
                    </div>
                  </div>
                  <small>Real-world social signal volume: {socialFeed.metrics?.totalMonitoredSignals?.toLocaleString()} posts analyzed</small>
                </div>

                <div className="trending-hashtags-box">
                  <span className="box-title">TRENDING DISRUPTION HASHTAGS</span>
                  <div className="hashtags-pills">
                    {socialFeed.hashtags?.map((h, i) => (
                      <span key={i} className="hashtag-pill">
                        <b>{h.tag}</b>
                        <small>{h.posts.toLocaleString()}</small>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Feed List */}
              <div className="social-signal-feed">
                <div className="feed-header-title">
                  <span>Live Verified Traveler Reactions & Disruption Reports</span>
                  <span className="live-ping">● LIVE STREAM</span>
                </div>

                <div className="feed-list-scroll">
                  {socialFeed.signals?.map((sig) => (
                    <div key={sig.id} className={`social-post-card ${sig.urgency?.toLowerCase()}`}>
                      <div className="post-top">
                        <div className="post-author-row">
                          <strong>{sig.author}</strong>
                          <span className="platform-tag">{sig.platform}</span>
                          <span className="hub-tag">Hub: {sig.hub}</span>
                        </div>
                        <span className={`urgency-badge ${sig.urgency?.toLowerCase()}`}>
                          {sig.urgency}
                        </span>
                      </div>

                      <p className="post-body">{sig.text}</p>

                      <div className="post-footer">
                        <span className="post-sentiment">
                          Sentiment Score: <b>{sig.sentiment > 0 ? `+${sig.sentiment}` : sig.sentiment}</b>
                        </span>
                        <span className="post-time">{new Date(sig.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: HOSPITALITY & DESTINATION ENTITIES */}
          {activeTab === "ENTITIES" && twinState && (
            <div className="entities-tab-content">
              <div className="entities-grid">
                {/* Hotels Column */}
                <div className="entity-column">
                  <h4 className="column-title"><Building2 size={16} /> Integrated Partner Hotels</h4>
                  <div className="entity-cards-list">
                    {Object.values(twinState.hotels || {}).map((hotel) => (
                      <div key={hotel.id} className="entity-item-card">
                        <div className="entity-title-row">
                          <strong>{hotel.name}</strong>
                          <span className="city-pill">{hotel.city}</span>
                        </div>
                        <div className="entity-metrics-line">
                          <span>Base Occupancy: <b>{hotel.baseOccupancyRate}%</b></span>
                          <span>Buffer Rooms: <b>{hotel.strandedEmergencyBufferRooms}</b></span>
                        </div>
                        <div className="entity-hold-badge">
                          <CheckCircle2 size={13} color="#10b981" />
                          <span>Digital Twin Late Arrival Auto-Hold: <b>Active until 02:00 AM</b></span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Attractions Column */}
                <div className="entity-column">
                  <h4 className="column-title"><Compass size={16} /> Destination Attractions & Tourism</h4>
                  <div className="entity-cards-list">
                    {Object.values(twinState.attractions || {}).map((attr) => (
                      <div key={attr.id} className="entity-item-card">
                        <div className="entity-title-row">
                          <strong>{attr.name}</strong>
                          <span className="city-pill">{attr.city}</span>
                        </div>
                        <div className="entity-metrics-line">
                          <span>Daily Footfall: <b>{attr.normalDailyFootfall?.toLocaleString()}</b></span>
                          <span>Weather Sensitivity: <b>{attr.weatherSensitivity}</b></span>
                        </div>
                        <div className="entity-status-line">
                          Status: <b style={{ color: "#10b981" }}>Open with Weather Safety Advisories</b>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
