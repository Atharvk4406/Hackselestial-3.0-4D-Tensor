import { useState, useMemo } from "react";
import {
  Plane,
  TrainFront,
  Bus,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  GitFork,
  Sparkles,
  Zap,
  Activity,
  Layers,
  MapPin,
  Clock3,
  RotateCcw
} from "lucide-react";
import "./graph-view.css";

function fmtTime(iso) {
  if (!iso) return "--:--";
  try { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }); }
  catch { return "--:--"; }
}

// Positions N city-nodes spread horizontally across the SVG canvas (fixed y=230)
function nodePositions(count, svgW = 1000) {
  const margin = 120;
  const usable = svgW - 2 * margin;
  return Array.from({ length: count }, (_, i) => ({
    x: margin + Math.round((usable / Math.max(count - 1, 1)) * i),
    y: 230,
  }));
}

// Quadratic bezier arc: bow < 0 arcs upward, bow > 0 downward
function arcPath(x1, y1, x2, y2, bow) {
  const b = bow !== undefined ? bow : -90;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2 + b;
  return `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
}

// Fan-out bows for up to 3 alternative arcs
const ALT_BOWS = [-135, -80, -40];

// ─── SvgMapPin ────────────────────────────────────────────────────────────────
export function SvgMapPin({ x, y, color = "#ef4444", label, sublabel, pulse = false, badgeText = "" }) {
  return (
    <g transform={`translate(${x}, ${y})`} className="map-pin-shape">
      <ellipse cx="0" cy="3" rx="7" ry="3" fill="#000000" opacity="0.4" />
      <circle cx="0" cy="3" r="3.5" fill="#0f172a" />
      {pulse && (
        <circle cx="0" cy="-26" r="24" fill={color} opacity="0.25">
          <animate attributeName="r" values="16;28;16" dur="2s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.4;0.05;0.4" dur="2s" repeatCount="indefinite" />
        </circle>
      )}
      <path
        d="M 0,-6 C -1,-10 -16,-22 -16,-34 C -16,-43 -9,-50 0,-50 C 9,-50 16,-43 16,-34 C 16,-22 1,-10 0,-6 Z"
        fill={color} filter="drop-shadow(0 4px 6px rgba(0,0,0,0.3))"
      />
      <circle cx="0" cy="-34" r="6" fill="#ffffff" />
      {label && (
        <g transform="translate(0, 18)">
          <rect x={-label.length * 4.5 - 10} y="-1" width={label.length * 9 + 20} height="20" rx="5"
            fill="rgba(7, 21, 38, 0.92)" stroke={color} strokeWidth="1.2" />
          <text x="0" y="13" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold"
            fontFamily="'DM Sans', sans-serif">{label}</text>
        </g>
      )}
      {sublabel && (
        <text x="0" y="48" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="'DM Mono', monospace">
          {sublabel}
        </text>
      )}
      {badgeText && (
        <g transform="translate(0, -56)">
          <rect x={-badgeText.length * 3.8 - 6} y="-8" width={badgeText.length * 7.6 + 12} height="16" rx="4" fill={color} />
          <text x="0" y="4" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="bold"
            fontFamily="'DM Mono', monospace">{badgeText}</text>
        </g>
      )}
    </g>
  );
}

// ─── Main InteractiveJourneyGraph ─────────────────────────────────────────────
export function InteractiveJourneyGraph({
  tripId = "TG001",
  legs = [],
  connections = [],
  alternatives = [],
  delayMinutes = 0,
  onDelayChange,
  onSelectRecovery,
  selectedRecoveryId = null,
  isSimulating = false,
}) {
  const [viewMode, setViewMode] = useState("MAP");
  const [hoveredAlt, setHoveredAlt] = useState(null);

  const effectiveDelay = Number(delayMinutes || 0);

  // ── Derive status from live backend connections ──
  const brokenConnection = selectedRecoveryId ? null : connections.find(c => c.status === "BROKEN");
  const atRiskConnection  = !brokenConnection ? connections.find(c => c.status === "AT_RISK") : null;
  const hasLiveConnections = connections && connections.length > 0;

  const isBroken   = selectedRecoveryId ? false
    : hasLiveConnections ? Boolean(brokenConnection) : effectiveDelay > 90;
  const isAtRisk   = !isBroken && !selectedRecoveryId
    && (hasLiveConnections ? Boolean(atRiskConnection) : effectiveDelay > 60);
  const isRecovered = Boolean(selectedRecoveryId);

  const activeConnection  = connections[0] || null;
  const availableBuffer   = activeConnection?.availableTransferMinutes ?? Math.max(0, 120 - effectiveDelay);
  const requiredBuffer    = activeConnection?.requiredTransferMinutes  ?? 30;
  const bufferMargin      = activeConnection?.bufferMinutes            ?? (availableBuffer - requiredBuffer);

  // ── Build ordered list of city-stop nodes from legs ──
  // Result: [origin, hub1, hub2, ..., destination]
  const cityNodes = useMemo(() => {
    if (!legs.length) return [];
    const nodes = [];
    legs.forEach((leg, idx) => {
      if (idx === 0) {
        nodes.push({
          city: leg.transport?.origin?.city || leg.transport?.origin?.code || "Origin",
          code: leg.transport?.origin?.code || "ORG",
          role: "origin",
        });
      }
      nodes.push({
        city: leg.transport?.destination?.city || leg.transport?.destination?.code || `Stop${idx + 1}`,
        code: leg.transport?.destination?.code || `S${idx + 1}`,
        role: idx === legs.length - 1 ? "destination" : "hub",
        legIdx: idx,
      });
    });
    return nodes;
  }, [legs]);

  const positions = useMemo(() => nodePositions(cityNodes.length), [cityNodes.length]);

  // Which leg index (0-based) is the broken one?
  const brokenLegIdx = useMemo(() => {
    if (!brokenConnection) return -1;
    return legs.findIndex(leg => leg.transportId === brokenConnection.to);
  }, [brokenConnection, legs]);

  // Recovery alternatives
  const recoveryList = useMemo(() => {
    if (alternatives && alternatives.length > 0) return alternatives.slice(0, 3);
    return [];
  }, [alternatives]);

  const originNode     = cityNodes[0]                        || { city: "Origin",      code: "ORG" };
  const destNode       = cityNodes[cityNodes.length - 1]     || { city: "Destination", code: "DST" };
  const hubNode        = cityNodes[1]                        || { city: "Hub",         code: "HUB" };
  const preBrokenNode  = brokenLegIdx >= 0 ? cityNodes[brokenLegIdx]     : hubNode;
  const postBrokenNode = brokenLegIdx >= 0 ? cityNodes[brokenLegIdx + 1] : destNode;

  // ── Build trip route label ──
  const routeLabel = cityNodes.map(n => n.city).join(" → ");

  return (
    <section className="graph-canvas-section">
      {/* ── Header ── */}
      <div className="graph-canvas-header">
        <div>
          <p className="eyebrow light">SIMULATED ROUTE GRAPH · DYNAMIC RECOVERY</p>
          <h2>
            <GitFork size={24} style={{ color: "#2dd4bf" }} />
            {tripId}: {routeLabel || "Loading…"}
          </h2>
        </div>
        <div className="view-toggle-group">
          <button type="button" className={`view-toggle-btn ${viewMode === "MAP" ? "active" : ""}`}
            onClick={() => setViewMode("MAP")}>
            <MapPin size={15} /> Route Map Canvas
          </button>
          <button type="button" className={`view-toggle-btn ${viewMode === "NEO4J" ? "active" : ""}`}
            onClick={() => setViewMode("NEO4J")}>
            <Layers size={15} /> Neo4j Knowledge Graph
          </button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════ MAP VIEW ══════════════════════════════════════════ */}
      {viewMode === "MAP" ? (
        <div className="svg-canvas-wrapper">
          <svg viewBox="0 0 1000 460" className="route-svg" preserveAspectRatio="xMidYMid meet">
            <defs>
              <pattern id="gridPattern" width="30" height="30" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.2" fill="rgba(255, 255, 255, 0.08)" />
              </pattern>
              <linearGradient id="safeGrad"  x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%"   stopColor="#10b981" />
                <stop offset="100%" stopColor="#14b8a6" />
              </linearGradient>
              <linearGradient id="riskGrad"  x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%"   stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
            </defs>

            {/* Background dot grid */}
            <rect width="1000" height="460" fill="url(#gridPattern)" />

            {/* ── Draw each leg as a curved arc ── */}
            {legs.map((leg, legIdx) => {
              const fromPos = positions[legIdx];
              const toPos   = positions[legIdx + 1];
              if (!fromPos || !toPos) return null;

              const conn      = connections[legIdx];
              const legStatus = conn?.status || "SAFE";
              const legDelay  = legIdx === 0 ? effectiveDelay : 0;

              // Broken: either backend says so, or local delay-based fallback for 2-leg trips
              const isLegBroken = legStatus === "BROKEN"
                || (!hasLiveConnections && legIdx === 0 && isBroken && legs.length === 2);
              const isLegAtRisk = !isLegBroken
                && (legStatus === "AT_RISK"
                  || (!hasLiveConnections && legIdx === 0 && isAtRisk));

              const bow   = -90;
              const pathD = arcPath(fromPos.x, fromPos.y, toPos.x, toPos.y, bow);
              const midX  = (fromPos.x + toPos.x) / 2;
              const midY  = (fromPos.y + toPos.y) / 2 + bow;

              const showAltsHere = isLegBroken || (isRecovered && brokenLegIdx === legIdx);

              return (
                <g key={`leg-${legIdx}`}>
                  {/* Main arc */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={isLegBroken ? "#ef4444" : isLegAtRisk ? "url(#riskGrad)" : "url(#safeGrad)"}
                    strokeWidth={isLegBroken ? "3" : "3.5"}
                    strokeDasharray={isLegBroken ? "7 5" : "none"}
                    opacity={isLegBroken ? "0.65" : "1"}
                    className={isLegBroken ? "route-path-warning" : isLegAtRisk ? "route-path-warning" : "route-path-safe"}
                  />

                  {/* Label bubble at arc midpoint */}
                  <g transform={`translate(${midX}, ${midY - 10})`}>
                    <rect x="-87" y="-16" width="178" height="30" rx="8"
                      fill="rgba(10, 29, 49, 0.97)"
                      stroke={isLegBroken ? "#ef4444" : isLegAtRisk ? "#f59e0b" : "#14b8a6"}
                      strokeWidth="1.4"
                      filter="drop-shadow(0 4px 8px rgba(0,0,0,0.5))"
                    />
                    <text x="-72" y="3" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="'DM Sans', sans-serif">
                      {leg.transportId} · {leg.type}
                    </text>
                    <text x="64" y="3" fill={legDelay > 0 ? "#fbbf24" : "#a7f3d0"} fontSize="9.5" fontFamily="'DM Mono', monospace">
                      {legDelay > 0 ? `+${legDelay}m` : "On Time"}
                    </text>
                  </g>

                  {/* Buffer / status text below the arc */}
                  {conn && (
                    <text x={midX} y={midY + 30} textAnchor="middle"
                      fill={isLegBroken ? "#fca5a5" : isLegAtRisk ? "#fde68a" : "#6ee7b7"}
                      fontSize="10" fontFamily="'DM Mono', monospace">
                      {isLegBroken
                        ? `BROKEN: ${conn.availableTransferMinutes}m < ${conn.requiredTransferMinutes}m req`
                        : isLegAtRisk
                        ? `AT RISK: ${conn.availableTransferMinutes}m transfer`
                        : `Buffer: ${conn.bufferMinutes >= 0 ? "+" : ""}${conn.bufferMinutes}m`}
                    </text>
                  )}

                  {/* X marker at broken hub */}
                  {isLegBroken && !isRecovered && (
                    <g transform={`translate(${toPos.x - 55}, ${toPos.y - 10})`}>
                      <circle cx="0" cy="0" r="13" fill="#7f1d1d" stroke="#ef4444" strokeWidth="2" />
                      <text x="0" y="5" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="bold">&#x2715;</text>
                    </g>
                  )}

                  {/* Alternative arcs fan out from the SAME pair of nodes as the broken leg */}
                  {showAltsHere && recoveryList.map((alt, altIdx) => {
                    const altId      = alt.transportId || alt.id;
                    const isSelected = selectedRecoveryId === altId;
                    const isHovered  = hoveredAlt === altId;
                    const altBow     = ALT_BOWS[altIdx] !== undefined ? ALT_BOWS[altIdx] : -60;
                    const altPathD   = arcPath(fromPos.x, fromPos.y, toPos.x, toPos.y, altBow);
                    const altMidX    = (fromPos.x + toPos.x) / 2;
                    const altMidY    = (fromPos.y + toPos.y) / 2 + altBow;
                    const depTime    = fmtTime(alt.departure);
                    const starPrefix = altIdx === 0 ? "\u2605 " : "";

                    return (
                      <g key={altId}>
                        <path
                          d={altPathD}
                          fill="none"
                          stroke={isSelected ? "#10b981" : isHovered ? "#38bdf8" : "#0284c7"}
                          strokeWidth={isSelected ? "4.5" : "2.5"}
                          className={isSelected ? "route-path-recovered" : "route-path-alternate"}
                          style={{ cursor: "pointer" }}
                          onClick={() => onSelectRecovery?.(altId)}
                        />
                        <g
                          transform={`translate(${altMidX}, ${altMidY})`}
                          style={{ cursor: "pointer" }}
                          onMouseEnter={() => setHoveredAlt(altId)}
                          onMouseLeave={() => setHoveredAlt(null)}
                          onClick={() => onSelectRecovery?.(altId)}
                        >
                          <rect x="-100" y="-15" width="200" height="30" rx="8"
                            fill={isSelected ? "rgba(6, 78, 59, 0.95)" : "rgba(8, 32, 54, 0.95)"}
                            stroke={isSelected ? "#10b981" : "#38bdf8"}
                            strokeWidth={isSelected ? "2" : "1.2"}
                            filter="drop-shadow(0 4px 10px rgba(0,0,0,0.5))"
                          />
                          <text x="-85" y="4" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="'DM Sans', sans-serif">
                            {starPrefix}{altId} · {alt.type || "ALT"} ({depTime})
                          </text>
                          <text x="70" y="4" fill="#38bdf8" fontSize="10" fontWeight="bold" fontFamily="'DM Mono', monospace">
                            {isSelected ? "ACTIVE" : "SELECT \u2192"}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* ── Map pins at each city-stop ── */}
            {cityNodes.map((node, idx) => {
              const pos      = positions[idx];
              if (!pos) return null;
              const isOrigin = idx === 0;
              const isDest   = idx === cityNodes.length - 1;

              // Color depends on the connection STATUS arriving at this node
              const incomingConn = connections[idx - 1];
              const hubStatus    = incomingConn?.status || "SAFE";

              const color = isOrigin ? "#10b981"
                : isDest
                  ? (isRecovered ? "#10b981" : isBroken ? "#ef4444" : "#0284c7")
                : hubStatus === "BROKEN" ? "#ef4444"
                : hubStatus === "AT_RISK" ? "#f59e0b"
                : "#0284c7";

              const badge = isOrigin ? "START"
                : isDest
                  ? (isRecovered ? "RECOVERED" : "DESTINATION")
                : hubStatus === "BROKEN" ? "DISRUPTED"
                : hubStatus === "AT_RISK" ? "TIGHT"
                : "HUB";

              const sublabel = isOrigin ? "Origin"
                : isDest
                  ? (isRecovered ? "Recovered via Alternate" : "Final Destination")
                : hubStatus === "BROKEN" ? "Transfer Deficit"
                : "Transfer Hub";

              return (
                <SvgMapPin
                  key={`pin-${idx}`}
                  x={pos.x}
                  y={pos.y}
                  color={color}
                  label={`${node.city.toUpperCase().slice(0, 8)} (${node.code})`}
                  sublabel={sublabel}
                  badgeText={badge}
                  pulse={!isOrigin && !isDest && (hubStatus === "BROKEN" || hubStatus === "AT_RISK")}
                />
              );
            })}

            {/* Empty state */}
            {cityNodes.length === 0 && (
              <g transform="translate(500, 230)">
                <rect x="-140" y="-25" width="280" height="50" rx="10" fill="rgba(8,32,54,0.95)" stroke="#334155" strokeWidth="1" />
                <text x="0" y="6" textAnchor="middle" fill="#64748b" fontSize="13" fontFamily="'DM Sans', sans-serif">
                  Loading itinerary from backend\u2026
                </text>
              </g>
            )}
          </svg>
        </div>

      ) : (
        /* ═══════════════════════════════════════ NEO4J VIEW ══════════════════════════════════════════ */
        <div className="neo4j-view-container">
          <div className="neo4j-nodes-canvas">
            <svg viewBox="0 0 720 380" style={{ width: "100%", height: "auto" }}>
              <defs>
                {["neoArrow", "neoArrowRed", "neoArrowGreen"].map((id, i) => (
                  <marker key={id} id={id} viewBox="0 0 10 10" refX="20" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 0 1 L 9 5 L 0 9 z" fill={i === 1 ? "#ef4444" : i === 2 ? "#10b981" : "#38bdf8"} />
                  </marker>
                ))}
              </defs>

              {legs.map((leg, idx) => {
                const spacing  = Math.min(165, 580 / Math.max(legs.length, 1));
                const sx       = 60 + idx * spacing + spacing / 2;
                const serviceY = 200;
                const cityY    = 95;
                const originX  = sx - spacing / 3;
                const destX    = sx + spacing / 3;

                const conn      = connections[idx];
                const legBroken = conn?.status === "BROKEN";
                const legRisk   = conn?.status === "AT_RISK";
                const svcColor  = legBroken ? "#ef4444" : legRisk ? "#f59e0b" : "#38bdf8";
                const typeLabel = `:${leg.type.charAt(0) + leg.type.slice(1).toLowerCase()}`;
                const origCode  = leg.transport?.origin?.code      || "?";
                const dstCode   = leg.transport?.destination?.code || "?";

                return (
                  <g key={`neo-${idx}`}>
                    {/* Service node */}
                    <circle cx={sx} cy={serviceY} r="28"
                      fill={legBroken ? "#450a0a" : legRisk ? "#78350f" : "#0f375c"}
                      stroke={svcColor} strokeWidth="2"
                    />
                    <text x={sx} y={serviceY - 5}  textAnchor="middle" fill="#cbd5e1" fontSize="8.5">{typeLabel}</text>
                    <text x={sx} y={serviceY + 8}  textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold">{leg.transportId}</text>

                    {/* Delay badge on first leg only */}
                    {idx === 0 && effectiveDelay > 0 && (
                      <g>
                        <rect x={sx + 20} y={serviceY - 40} width="44" height="16" rx="4" fill="#f59e0b" />
                        <text x={sx + 21} y={serviceY - 28} fill="#000" fontSize="9" fontWeight="bold">+{effectiveDelay}m</text>
                      </g>
                    )}

                    {/* Origin city node */}
                    <circle cx={originX} cy={cityY} r="22" fill="#064e3b" stroke="#10b981" strokeWidth="1.8" />
                    <text x={originX} y={cityY - 4} textAnchor="middle" fill="#a7f3d0" fontSize="8">:City</text>
                    <text x={originX} y={cityY + 8} textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="bold">{origCode}</text>

                    {/* DEPARTS edge */}
                    <line x1={originX + 22} y1={cityY + 10} x2={sx - 20} y2={serviceY - 14}
                      stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" markerEnd="url(#neoArrow)" />
                    <text x={(originX + sx) / 2 - 18} y={(cityY + serviceY) / 2}
                      fill="#93c5fd" fontSize="7.5" fontFamily="'DM Mono', monospace">DEPARTS</text>

                    {/* Destination city node */}
                    <circle cx={destX} cy={cityY} r="22"
                      fill={legBroken ? "#7f1d1d" : "#1e3a8a"}
                      stroke={legBroken ? "#ef4444" : "#60a5fa"} strokeWidth="1.8"
                    />
                    <text x={destX} y={cityY - 4} textAnchor="middle" fill="#bfdbfe" fontSize="8">:City</text>
                    <text x={destX} y={cityY + 8} textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="bold">{dstCode}</text>

                    {/* ARRIVES edge */}
                    <line x1={sx + 20} y1={serviceY - 14} x2={destX - 22} y2={cityY + 10}
                      stroke={legBroken ? "#ef4444" : "#38bdf8"} strokeWidth="1.5" strokeDasharray="3 2"
                      markerEnd={legBroken ? "url(#neoArrowRed)" : "url(#neoArrow)"}
                    />
                    <text x={(sx + destX) / 2 + 5} y={(serviceY + cityY) / 2}
                      fill={legBroken ? "#fca5a5" : "#93c5fd"} fontSize="7.5" fontFamily="'DM Mono', monospace">ARRIVES</text>

                    {/* DEPENDS_ON edge between consecutive service nodes */}
                    {idx < legs.length - 1 && (
                      <>
                        <line x1={sx + 28} y1={serviceY} x2={sx + spacing - 28} y2={serviceY}
                          stroke={legBroken ? "#ef4444" : "#10b981"}
                          strokeWidth={legBroken ? "2.5" : "2"}
                          strokeDasharray={legBroken ? "5 4" : "none"}
                          markerEnd={legBroken ? "url(#neoArrowRed)" : "url(#neoArrowGreen)"}
                        />
                        <text x={sx + spacing / 2} y={serviceY - 8} textAnchor="middle"
                          fill={legBroken ? "#fca5a5" : "#6ee7b7"} fontSize="7.5" fontFamily="'DM Mono', monospace">
                          {legBroken ? "[:BROKEN]" : "[:DEPENDS_ON]"}
                        </text>
                      </>
                    )}

                    {/* Recovery alternative nodes */}
                    {(legBroken || (isRecovered && brokenLegIdx === idx)) &&
                      recoveryList.slice(0, 2).map((alt, aIdx) => {
                        const altId  = alt.transportId || alt.id;
                        const altY   = 305 + aIdx * 55;
                        const altX   = sx + spacing / 2;
                        const isSel  = selectedRecoveryId === altId;
                        return (
                          <g key={altId}>
                            <path d={`M ${sx} ${serviceY + 28} Q ${sx - 20} ${altY - 20} ${altX - 28} ${altY}`}
                              fill="none" stroke={isSel ? "#10b981" : "#0284c7"} strokeWidth="2" />
                            <text x={(sx + altX) / 2 - 25} y={(serviceY + altY) / 2 + 5}
                              fill="#34d399" fontSize="7.5" fontFamily="'DM Mono', monospace">[:RECOVERY]</text>
                            <circle cx={altX} cy={altY} r="22"
                              fill={isSel ? "#064e3b" : "#0c2340"}
                              stroke={isSel ? "#10b981" : "#0ea5e9"} strokeWidth="2"
                            />
                            <text x={altX} y={altY - 4} textAnchor="middle" fill="#a7f3d0" fontSize="8">:Alt</text>
                            <text x={altX} y={altY + 8} textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="bold">{altId}</text>
                          </g>
                        );
                      })}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Cypher Query Inspector */}
          <div className="neo4j-sidebar">
            <h4 style={{ margin: 0, color: "#fff", display: "flex", alignItems: "center", gap: 6 }}>
              <Activity size={16} color="#38bdf8" /> Live Neo4j Cypher State
            </h4>
            <div className="cypher-box">
              <span className="cypher-keyword">MATCH</span>{" "}
              (j:<span className="cypher-node">Journey</span> &#123;tripId: &quot;{tripId}&quot;&#125;)-[:<span className="cypher-rel">HAS_LEG</span>]-&gt;(jl)<br />
              <span className="cypher-keyword">MATCH</span>{" "}
              (jl)-[:<span className="cypher-rel">USES_SERVICE</span>]-&gt;(s:<span className="cypher-node">TransportService</span>)<br />
              <span className="cypher-keyword">WHERE</span> s.id IN [{legs.map(l => `"${l.transportId}"`).join(", ")}]<br />
              <span className="cypher-keyword">MATCH</span>{" "}
              (jl1)-[r:<span className="cypher-rel">DEPENDS_ON</span>]-&gt;(jl2)<br />
              <span className="cypher-keyword">WHERE</span> r.bufferMinutes &lt; r.requiredTransfer<br />
              <span className="cypher-keyword">SET</span> r.status = <span style={{ color: "#f87171" }}>&quot;{isBroken ? "BROKEN" : isAtRisk ? "AT_RISK" : "SAFE"}&quot;</span><br />
              {isBroken && (
                <>
                  <span className="cypher-keyword">MATCH</span>{" "}
                  (alt:<span className="cypher-node">TransportService</span>{" "}
                  &#123;origin: &quot;{preBrokenNode?.code}&quot;, destination: &quot;{postBrokenNode?.code}&quot;&#125;)<br />
                  <span className="cypher-keyword">WHERE</span> alt.departure &gt; now() + {requiredBuffer}m<br />
                  <span className="cypher-keyword">RETURN</span> alt{" "}
                  <span className="cypher-keyword">ORDER BY</span> alt.departure{" "}
                  <span className="cypher-keyword">ASC LIMIT</span> 3
                </>
              )}
            </div>

            <div style={{ color: "#94a3b8", fontSize: "12px", lineHeight: "1.5", marginTop: 8 }}>
              <b>Graph Engine:</b>{" "}
              <span style={{ color: isBroken ? "#f87171" : isRecovered ? "#4ade80" : "#38bdf8" }}>
                {isBroken
                  ? `Connection severed at ${preBrokenNode?.code}; ${recoveryList.length} alternate paths queried.`
                  : isRecovered
                  ? `Recovered with alternate (${selectedRecoveryId}).`
                  : `Active chain: ${legs.map(l => l.transportId).join(" \u2192 ")}`}
              </span>
            </div>

            {/* Live connection analysis table */}
            {connections.length > 0 && (
              <div style={{ marginTop: 12, fontSize: 11 }}>
                <b style={{ color: "#94a3b8" }}>Connection analysis:</b>
                <table style={{ width: "100%", marginTop: 6, borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      {["Connection", "Available", "Required", "Status"].map(h => (
                        <th key={h} style={{ textAlign: h === "Connection" ? "left" : "right", color: "#475569", fontWeight: 500, paddingBottom: 4 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {connections.map(conn => (
                      <tr key={`${conn.from}-${conn.to}`}>
                        <td style={{ color: "#94a3b8", paddingBottom: 3 }}>{conn.from} → {conn.to}</td>
                        <td style={{ textAlign: "right", color: conn.availableTransferMinutes < conn.requiredTransferMinutes ? "#ef4444" : "#10b981" }}>{conn.availableTransferMinutes}m</td>
                        <td style={{ textAlign: "right", color: "#64748b" }}>{conn.requiredTransferMinutes}m</td>
                        <td style={{ textAlign: "right" }}>
                          <span style={{ color: conn.status === "BROKEN" ? "#ef4444" : conn.status === "AT_RISK" ? "#f59e0b" : "#10b981", fontWeight: 600, fontSize: 10 }}>
                            {conn.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═════════════════════════════════ SIMULATION CONTROLS ════════════════════════════════════════ */}
      <div className="sim-controls-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h3 style={{ margin: 0, color: "#fff", display: "flex", alignItems: "center", gap: 8, fontSize: "18px" }}>
              <Clock3 size={18} color="#14b8a6" /> Real-time Delay Simulation
            </h3>
            <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: "13px" }}>
              Drag the slider to inject a delay on{" "}
              <b style={{ color: "#e2e8f0" }}>
                {legs[0]?.transportId || "first service"} ({legs[0]?.type || "transport"})
              </b>{" "}
              and watch the graph update itinerary-specific alternate paths dynamically.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" className="button outline" style={{ padding: "6px 12px", fontSize: "12px" }}
              onClick={() => onDelayChange?.(0)}>
              <RotateCcw size={13} /> Reset to 0m
            </button>
          </div>
        </div>

        <div className="sim-slider-row">
          <span style={{ color: "#64748b", fontSize: "12px" }}>0m (On Time)</span>
          <input type="range" min="0" max="150" step="5" value={effectiveDelay}
            onChange={e => onDelayChange?.(Number(e.target.value))} />
          <span style={{ color: "#64748b", fontSize: "12px" }}>150m (Severe)</span>
          <div className="sim-val-badge">+{effectiveDelay} min</div>
        </div>

        <div className="sim-presets">
          <span style={{ color: "#64748b", fontSize: "12px", alignSelf: "center", marginRight: 4 }}>Presets:</span>
          {[
            { val: 0,   label: "0m (Normal)" },
            { val: 20,  label: "+20m" },
            { val: 40,  label: "+40m" },
            { val: 60,  label: "+60m" },
            { val: 80,  label: "+80m (Tight)" },
            { val: 100, label: "+100m (Disruption)", disrupt: true },
            { val: 120, label: "+120m (Critical)",  disrupt: true },
          ].map(chip => (
            <button key={chip.val} type="button"
              className={`sim-chip ${chip.disrupt ? "disrupt" : ""} ${effectiveDelay === chip.val ? "active" : ""}`}
              onClick={() => onDelayChange?.(chip.val)}>
              {chip.label}
            </button>
          ))}
        </div>

        {/* Status banner */}
        <div style={{
          padding: "12px 16px", borderRadius: "8px",
          background: isBroken ? "rgba(239,68,68,0.12)" : isAtRisk ? "rgba(245,158,11,0.12)" : "rgba(16,185,129,0.12)",
          border: `1px solid ${isBroken ? "rgba(239,68,68,0.35)" : isAtRisk ? "rgba(245,158,11,0.35)" : "rgba(16,185,129,0.35)"}`,
          display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12,
          transition: "background 0.4s, border-color 0.4s",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {isBroken ? <Zap size={20} color="#ef4444" />
              : isAtRisk ? <AlertTriangle size={20} color="#f59e0b" />
              : <CheckCircle2 size={20} color="#10b981" />}
            <div>
              <strong style={{ color: isBroken ? "#fca5a5" : isAtRisk ? "#fde68a" : "#a7f3d0", fontSize: "14px" }}>
                {isBroken
                  ? `ITINERARY DISRUPTED \u00b7 ${brokenConnection?.to || legs[1]?.transportId || "Connection"} Broken`
                  : isAtRisk
                  ? `CONNECTION AT RISK \u00b7 Low Buffer at ${hubNode.code}`
                  : isRecovered
                  ? `ROUTE RECOVERED \u00b7 Travelling via ${selectedRecoveryId}`
                  : `ALL CONNECTIONS FEASIBLE \u00b7 On Track`}
              </strong>
              <div style={{ color: "#94a3b8", fontSize: "12px", marginTop: 2 }}>
                {legs[0]?.transportId} delay: +{effectiveDelay}m \u00b7 {hubNode.code} buffer:{" "}
                <b style={{ color: availableBuffer < requiredBuffer ? "#ef4444" : "#10b981" }}>
                  {availableBuffer}m available
                </b>{" "}
                ({requiredBuffer}m required)
                {hasLiveConnections && <span style={{ color: "#38bdf8", marginLeft: 8 }}>\u00b7 Live data</span>}
              </div>
            </div>
          </div>
          {isBroken && (
            <span style={{ background: "#dc2626", color: "#fff", padding: "4px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: "bold" }}>
              {recoveryList.length || "\u2026"} ALTERNATIVE PATHS READY
            </span>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════ RECOVERY CARDS ═══════════════════════════════════════════ */}
      {(isBroken || isRecovered) && (
        <div className="alternatives-container">
          <div className="alternatives-header">
            <div>
              <p className="eyebrow light">NEO4J RECOVERY RECOMMENDATIONS</p>
              <h3>
                <Sparkles size={18} color="#38bdf8" />{" "}
                Feasible Alternate Paths from {preBrokenNode?.code || hubNode.code} to {postBrokenNode?.code || destNode.code}
              </h3>
            </div>
            <span style={{ color: "#94a3b8", fontSize: "12px" }}>Select any path to update your itinerary</span>
          </div>
          <div className="alternatives-grid">
            {recoveryList.length === 0 ? (
              <div style={{ gridColumn: "1/-1", textAlign: "center", color: "#64748b", padding: "24px",
                background: "rgba(15,23,42,0.5)", borderRadius: "12px", border: "1px dashed #334155" }}>
                <p style={{ margin: 0, fontSize: "14px" }}>Loading alternate paths from backend…</p>
                <small>Querying for {preBrokenNode?.code || hubNode.code} → {postBrokenNode?.code || destNode.code}</small>
              </div>
            ) : recoveryList.map((alt, index) => {
              const altId     = alt.transportId || alt.id;
              const isSelected = selectedRecoveryId === altId;
              const depTime   = fmtTime(alt.departure);
              const arrTime   = fmtTime(alt.arrival);
              const depOrigin = alt.origin?.code      || preBrokenNode?.code || hubNode.code;
              const arrDest   = alt.destination?.code || postBrokenNode?.code || destNode.code;
              const riskColor = alt.risk === "LOW" ? "#34d399" : alt.risk === "HIGH" ? "#f87171" : "#fbbf24";
              return (
                <div key={altId}
                  className={`alt-card ${isSelected ? "selected-plan" : ""}`}
                  onMouseEnter={() => setHoveredAlt(altId)}
                  onMouseLeave={() => setHoveredAlt(null)}
                >
                  <div className="alt-card-top">
                    <div className="alt-card-id">
                      {alt.type === "BUS" ? <Bus size={18} /> : alt.type === "FLIGHT" ? <Plane size={18} /> : <TrainFront size={18} />}
                      <span>{altId}</span>
                      <small style={{ color: "#94a3b8", fontWeight: "normal" }}>{alt.operator || alt.type}</small>
                    </div>
                    {index === 0 && <span className="alt-badge-rec">RECOMMENDED</span>}
                  </div>
                  <div className="alt-card-route">
                    <div>
                      <small style={{ color: "#64748b", display: "block" }}>Departure ({depOrigin})</small>
                      <strong style={{ color: "#fff", fontSize: "16px" }}>{depTime}</strong>
                    </div>
                    <ArrowRight size={15} color="#38bdf8" />
                    <div>
                      <small style={{ color: "#64748b", display: "block" }}>Arrival ({arrDest})</small>
                      <strong style={{ color: "#fff", fontSize: "16px" }}>{arrTime}</strong>
                    </div>
                  </div>
                  <div className="alt-card-meta">
                    <span>Wait: <b>{alt.waitingMinutes || "--"}m</b></span>
                    <span style={{ color: riskColor, fontWeight: "600" }}>
                      {alt.risk || "OK"} Risk · {alt.feasible !== false ? "✓ Feasible" : "⚠ Check"}
                    </span>
                  </div>
                  <button type="button" className="alt-card-btn" onClick={() => onSelectRecovery?.(altId)}>
                    {isSelected
                      ? <><CheckCircle2 size={16} /> Currently Active Route</>
                      : <>Select this Path <ArrowRight size={15} /></>}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
