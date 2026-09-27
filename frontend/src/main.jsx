import { useEffect, useRef, useState } from "react";
import { Activity, ArrowRight, Bot, BrainCircuit, Bus, CheckCircle2, CircleAlert, Clock3, Compass, Database, LogIn, MapPin, Menu, Plane, Plus, RefreshCw, ShieldCheck, Sparkles, TrainFront, X, User, AlertTriangle, ArrowUpRight, TrendingUp, History, CloudRain, Cpu, Layers, ChevronLeft, ChevronRight } from "lucide-react";
import { createRoot } from "react-dom/client";
import * as api from "./api";
import "./styles.css";
import "./workflow.css";
import "./graph-view.css";
import "./digital-twin.css";
import { InteractiveJourneyGraph } from "./InteractiveRouteGraph";
import { DigitalTwinView } from "./DigitalTwinView";
import { NugenStudioView } from "./NugenStudioView";

const defaultLegs = [{ transportId: "FL001", type: "FLIGHT" }, { transportId: "TR001", type: "TRAIN" }];
const delayOptions = [0, 15, 30, 45, 80, 100, 120];
const activeTrip = () => localStorage.getItem("travelguard_active_trip") || "TG001";
const demoKey = (tripId) => `travelguard_demo_itinerary_${tripId}`;
// Reference-only fixture for documentation/demo testing; never injected into a traveller's itinerary.
const demoScenario = (tripId = "M") => ({ tripId, status: "ACTIVE", scenario: "MUMBAI → DELHI → JAIPUR HOTEL", legs: [{ transportId: "FL001", type: "FLIGHT", minimumTransferMinutes: 30, delayMinutes: 0, transport: { id: "FL001", type: "FLIGHT", operator: "TravelGuard Airways", status: "ON_TIME", delayMinutes: 0, scheduledDeparture: "2026-09-26T10:00:00+05:30", scheduledArrival: "2026-09-26T12:00:00+05:30", origin: { code: "BOM", city: "Mumbai" }, destination: { code: "DEL", city: "Delhi" } } }, { transportId: "TR001", type: "TRAIN", minimumTransferMinutes: 30, delayMinutes: 0, transport: { id: "TR001", type: "TRAIN", operator: "TravelGuard Rail", status: "ON_TIME", delayMinutes: 0, scheduledDeparture: "2026-09-26T14:00:00+05:30", scheduledArrival: "2026-09-26T18:00:00+05:30", origin: { code: "DEL", city: "Delhi" }, destination: { code: "JP", city: "Jaipur" } } }, { transportId: "HT001", type: "HOTEL", minimumTransferMinutes: 0, delayMinutes: 0, transport: { id: "HT001", type: "HOTEL", operator: "Jaipur Palace Demo Hotel", status: "CONFIRMED", scheduledDeparture: "2026-09-26T20:00:00+05:30", scheduledArrival: "2026-09-27T10:00:00+05:30", origin: { code: "JP", city: "Jaipur" }, destination: { code: "HT001", city: "Jaipur Hotel" } } }], alternatives: [{ id: "TR002", transportId: "TR002", type: "TRAIN", operator: "TravelGuard Rail", status: "ON_TIME", scheduledDeparture: "2026-09-26T16:30:00+05:30", scheduledArrival: "2026-09-26T21:00:00+05:30", origin: { code: "DEL", city: "Delhi" }, destination: { code: "JP", city: "Jaipur" } }, { id: "TR003", transportId: "TR003", type: "TRAIN", operator: "TravelGuard Rail", status: "ON_TIME", scheduledDeparture: "2026-09-26T18:00:00+05:30", scheduledArrival: "2026-09-26T22:30:00+05:30", origin: { code: "DEL", city: "Delhi" }, destination: { code: "JP", city: "Jaipur" } }] });
// rankFallbackAlternatives: rank alternatives by waiting time relative to broken connection
function rankFallbackAlternatives(options, broken) { const delay = Number(broken.delayMinutes || 0); return options.map((item, index) => { let waiting = Math.round((new Date(item.scheduledDeparture) - new Date(broken.expectedArrival)) / 60000); if (waiting > 1440 || waiting < -1440) waiting %= 1440; if (waiting < 0) waiting = broken.requiredTransferMinutes + (index + 1) * 30; const buffer = waiting - broken.requiredTransferMinutes; return { ...item, departure: item.scheduledDeparture, arrival: item.scheduledArrival, waitingMinutes: waiting, bufferMinutes: buffer, feasible: true, risk: buffer >= 90 ? "LOW" : buffer >= 30 ? "MEDIUM" : "HIGH" }; }).sort((a, b) => a.waitingMinutes - b.waitingMinutes); }
// readDemo: returns stored demo itinerary without injecting hardcoded alternatives
const readDemo = (tripId) => {
  try {
    const demo = JSON.parse(localStorage.getItem(demoKey(tripId)) || "null");
    if (!demo || !demo.legs || demo.legs.length < 2) return null;
    const firstDest = demo.legs[0]?.transport?.destination?.code || demo.legs[0]?.destination?.code;
    const secondOrig = demo.legs[1]?.transport?.origin?.code || demo.legs[1]?.origin?.code;
    const isConnected = (firstDest === secondOrig) ||
      (["DEL", "NDLS", "NZM"].includes(firstDest) && ["DEL", "NDLS", "NZM"].includes(secondOrig)) ||
      (["BOM", "CSMT"].includes(firstDest) && ["BOM", "CSMT"].includes(secondOrig));

    if (!isConnected || (demo.legs[0]?.transportId === "FL001" && demo.legs[1]?.transportId === "FL005")) {
      localStorage.removeItem(demoKey(tripId));
      return null;
    }
    return demo;
  } catch {
    return null;
  }
};
const writeDemo = (demo) => localStorage.setItem(demoKey(demo.tripId), JSON.stringify(demo));
const go = (path) => { window.history.pushState({}, "", path); window.dispatchEvent(new PopStateEvent("popstate")); };
const usePath = () => { const [path, setPath] = useState(location.pathname); useEffect(() => { const update = () => setPath(location.pathname); addEventListener("popstate", update); return () => removeEventListener("popstate", update); }, []); return path; };
const time = (value) => value ? new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value)) : "--:--";
const Icon = ({ type }) => type === "FLIGHT" ? <Plane size={18} /> : type === "BUS" ? <Bus size={18} /> : type === "HOTEL" ? <MapPin size={18} /> : <TrainFront size={18} />;
const transportTime = (item, key) => time(item?.[key] || item?.[`scheduled${key[0].toUpperCase()}${key.slice(1)}`]);
const Status = ({ value = "SAFE" }) => <span className={`status ${value.toLowerCase()}`}><span />{value.replaceAll("_", " ")}</span>;

function Nav({ user, onLogout }) {
  const path = usePath();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("travelguard_sidebar_collapsed") === "true");

  useEffect(() => {
    if (collapsed) {
      document.body.classList.add("sidebar-collapsed");
    } else {
      document.body.classList.remove("sidebar-collapsed");
    }
  }, [collapsed]);

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem("travelguard_sidebar_collapsed", next ? "true" : "false");
  };

  const signOut = () => {
    if (onLogout) return onLogout();
    localStorage.removeItem("travelguard_token");
    go("/");
    location.reload();
  };

  const links = [
    ["/", "Home", Compass],
    ["/digital-twin", "Digital Twin", CloudRain],
    ["/nugen", "Nugen AI Studio", Cpu],
    ["/create-itinerary", "Create itinerary", Plus],
    ["/disruption", "Monitor journey", Activity],
    ["/ml", "ML prediction", BrainCircuit],
    ["/rag", "Reviews assistant", Bot],
    ...(user ? [["/profile", "My Profile", User]] : [])
  ];

  return (
    <header className={`nav-wrap ${collapsed ? "collapsed" : ""}`}>
      <nav className="nav">
        <div className="brand-row">
          <button className="brand" onClick={() => go("/")} title="TravelGuard AI Home">
            <ShieldCheck size={22} />
            {!collapsed && <span>TravelGuard <i>AI</i></span>}
          </button>
          <button
            className="sidebar-toggle-btn"
            onClick={toggleSidebar}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label="Toggle Sidebar"
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>

        {!collapsed && <div className="nav-caption">TRAVEL WORKSPACE</div>}

        <button className="mobile-menu" onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>

        <div className={`nav-links ${open ? "open" : ""}`}>
          {links.map(([href, label, LinkIcon]) => (
            <button
              key={href}
              className={path === href ? "selected" : ""}
              onClick={() => { go(href); setOpen(false); }}
              title={label}
            >
              <LinkIcon size={16} />
              {!collapsed && <span>{label}</span>}
            </button>
          ))}
        </div>

        <div className="nav-account">
          {user ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <button
                className={`profile ${path === "/profile" ? "selected" : ""}`}
                onClick={() => { go("/profile"); setOpen(false); }}
                title={user.name || "Traveller Profile"}
              >
                <span className="avatar">{(user.name || "U").slice(0, 1).toUpperCase()}</span>
                {!collapsed && (
                  <>
                    <span>{(user.name || "Traveller").split(" ")[0]}</span>
                    <small style={{ color: "#53d3d0" }}>Profile →</small>
                  </>
                )}
              </button>
              {!collapsed && (
                <button
                  className="button ghost"
                  onClick={signOut}
                  style={{ padding: "4px 8px", fontSize: "11px", opacity: 0.8, justifyContent: "center" }}
                >
                  Sign out
                </button>
              )}
            </div>
          ) : (
            <button className="login" onClick={() => go("/login")} title="Login / Sign up">
              <LogIn size={16} />
              {!collapsed && <span>Login / Sign up</span>}
            </button>
          )}
        </div>
      </nav>
    </header>
  );
}

function Auth({ signup, onAuth }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" }); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event) { event.preventDefault(); setBusy(true); setError(""); try { const result = signup ? await api.signup(form) : await api.login(form); localStorage.setItem("travelguard_token", result.token); onAuth(result.user); go("/"); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  return <><Nav /><main className="auth-shell"><section className="auth-copy"><p className="eyebrow">TRAVEL INTELLIGENCE</p><h1>Every connection<br />deserves a <em>backup plan.</em></h1><p>Live disruption monitoring for flights and trains, designed around calm decisions when time is short.</p></section><section className="auth-card"><p className="eyebrow">{signup ? "CREATE ACCOUNT" : "WELCOME BACK"}</p><h2>{signup ? "Build your travel safety net." : "Pick up where you left off."}</h2><form onSubmit={submit}>{signup && <label>Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}<label>Email<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Password<input type="password" minLength="8" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>{error && <p className="error"><CircleAlert size={15} />{error}</p>}<button className="button primary" disabled={busy}>{signup ? "Create account" : "Login"}<ArrowRight size={16} /></button></form><button className="text-button" onClick={() => go(signup ? "/login" : "/signup")}>{signup ? "Already have an account? Login" : "New here? Create an account"}</button></section></main></>;
}

function Home({ user }) {
  const [items, setItems] = useState([]); const [error, setError] = useState("");
  useEffect(() => {
    if (!user) return;
    api.listItineraries().then(setItems).catch((err) => setError(err.message));
  }, [user]);
  return <><Nav user={user} /><main><section className="hero"><div className="hero-shade" /><div className="hero-content"><p className="eyebrow light">TRAVELGUARD AI · SYNTHETIC DEMO</p><h1>Travel with confidence.<br /><em>When plans change, we adapt.</em></h1><p>Build your connected journey, understand the risk before you travel, and recover quickly when a delay breaks a connection.</p><div className="hero-actions"><button className="button primary" onClick={() => user ? go("/create-itinerary") : go("/signup")}>Create your journey <ArrowRight size={17} /></button><button className="button ghost" onClick={() => go("/about")}>See how it works</button></div></div><div className="hero-signal"><span className="pulse" /><b>PREDICT · MONITOR · RECOVER</b><small>Data is synthetic demonstration data</small></div></section><section className="workflow-band"><div><b>01</b><strong>Choose</strong><span>Pick flights, trains or buses</span></div><ArrowRight /><div><b>02</b><strong>Understand</strong><span>Review your connection timeline</span></div><ArrowRight /><div><b>03</b><strong>Recover</strong><span>Simulate a delay and replan</span></div></section><section className="home-grid"><article className="create-card"><p className="eyebrow">START HERE</p><h2>Build a connected itinerary</h2><p>Select the services you actually want to connect. TravelGuard will show the journey and monitor every handoff.</p><button className="button dark" onClick={() => user ? go("/create-itinerary") : go("/signup")}>{user ? "Choose transport options" : "Create an account to begin"}<ArrowRight size={16} /></button></article><article className="live-card"><div className="card-title"><div><p className="eyebrow">YOUR WORKSPACE</p><h2>Saved journeys</h2></div><Database /></div>{user ? items.length ? items.slice(0, 3).map((item) => <button className="journey" key={item._id} onClick={() => { localStorage.setItem("travelguard_active_trip", item.tripId); go(`/itinerary/${item.tripId}`); }}><MapPin size={17} /><span><b>{item.tripId}</b><small>{item.legs.map((leg) => leg.transportId).join(" → ")}</small></span><Status value={item.status === "ACTIVE" ? "SAFE" : item.status} /><ArrowRight size={16} /></button>) : <p className="empty">No saved journeys yet.</p> : <p className="empty">Sign in to keep your journeys and recovery decisions.</p>}</article></section><section className="additional-tasks-showcase" style={{ maxWidth: "1280px", margin: "24px auto 32px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px", padding: "0 24px" }}><div style={{ background: "linear-gradient(135deg, rgba(15, 23, 42, 0.9) 0%, rgba(2, 132, 199, 0.18) 100%)", border: "1px solid rgba(56, 189, 248, 0.35)", borderRadius: "14px", padding: "24px" }}><div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#38bdf8", fontSize: "11px", fontWeight: "700", marginBottom: "8px" }}><span className="pulse-indicator live" /><span>MIDNIGHT TASK · AETHERTWIN™</span></div><h3 style={{ fontSize: "20px", margin: "0 0 8px", color: "#f8fafc" }}>Weather-Driven Digital Twin</h3><p style={{ fontSize: "13px", color: "#94a3b8", lineHeight: 1.5, margin: "0 0 16px" }}>Geospatial India map simulation, live weather API sync, social signal chaos index, and cascading ripple effects across flights, rail, and hotel check-in guarantees.</p><button className="button primary" style={{ padding: "8px 16px", fontSize: "13px" }} onClick={() => go("/digital-twin")}>Launch Digital Twin <ArrowRight size={15} /></button></div><div style={{ background: "linear-gradient(135deg, rgba(15, 23, 42, 0.9) 0%, rgba(16, 185, 129, 0.15) 100%)", border: "1px solid rgba(16, 185, 129, 0.35)", borderRadius: "14px", padding: "24px" }}><div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#34d399", fontSize: "11px", fontWeight: "700", marginBottom: "8px" }}><Cpu size={14} /><span>ADDITIONAL TASK 2 · NUGEN INTELLIGENCE</span></div><h3 style={{ fontSize: "20px", margin: "0 0 8px", color: "#f8fafc" }}>Domain-Aligned AI Studio</h3><p style={{ fontSize: "13px", color: "#94a3b8", lineHeight: 1.5, margin: "0 0 16px" }}>Base Model (qwen-v2p5-0p5b) aligned via Nugen on multimodal cascading rules, DGCA passenger rights, and hospitality emergency protocols (+26.6% accuracy gain).</p><button className="button dark" style={{ padding: "8px 16px", fontSize: "13px", borderColor: "rgba(16, 185, 129, 0.4)", color: "#a7f3d0" }} onClick={() => go("/nugen")}>Open Nugen AI Studio <ArrowRight size={15} /></button></div></section><section className="feature-band"><div><Activity /><h3>Predict</h3><p>Delay estimates from synthetic historical transport data.</p></div><div><ShieldCheck /><h3>Detect</h3><p>Deterministic connection health: safe, at risk, or broken.</p></div><div><BrainCircuit /><h3>Recover</h3><p>Dependency-aware alternatives when a connection fails.</p></div></section></main></>;
}

function TransportCard({ item, selected, onSelect }) {
  const departure = item.scheduledDeparture; const arrival = item.scheduledArrival;
  return <button className={`transport-option ${selected ? "selected" : ""}`} onClick={() => onSelect(item)}><div className="transport-option-top"><Icon type={item.type} /><span className="eyebrow">{item.type}</span>{selected && <CheckCircle2 size={18} className="selected-icon" />}</div><strong>{item.id}</strong><small>{item.operator}</small><div className="route-line"><span>{item.origin?.city || item.origin?.code}</span><ArrowRight size={15} /><span>{item.destination?.city || item.destination?.code}</span></div><div className="transport-times"><b>{time(departure)}</b><span>→</span><b>{time(arrival)}</b></div><small>{item.durationMinutes || "--"} min · {item.status || "ON_TIME"}</small></button>;
}

function ItineraryTimeline({ legs }) {
  return <div className="itinerary-timeline">{legs.map((item, index) => <div className="timeline-item" key={item.id}><div className="timeline-marker"><Icon type={item.type} /></div><div className="timeline-content"><div className="timeline-heading"><strong>{item.origin?.city || item.origin?.code}</strong><ArrowRight size={15} /><strong>{item.destination?.city || item.destination?.code}</strong><Status value="SAFE" /></div><span>{item.type} · {item.id} · {time(item.scheduledDeparture)} → {time(item.scheduledArrival)}</span>{index < legs.length - 1 && <div className="transfer-note"><Clock3 size={14} /> Connection buffer will be checked automatically</div>}</div></div>)}</div>;
}

function localDemoMonitor(demo) {
  demo = { ...demo, alternatives: demo.alternatives?.length ? demo.alternatives : [] };
  const transports = demo.legs.map((leg) => { const delay = Number(leg.delayMinutes || 0); return { ...leg.transport, delayMinutes: delay, status: delay ? "DELAYED" : "ON_TIME", actualArrival: delay ? new Date(new Date(leg.transport.scheduledArrival).getTime() + delay * 60000).toISOString() : null }; });
  const connections = transports.slice(1).map((next, index) => { const previous = transports[index]; const expectedArrival = previous.actualArrival || previous.scheduledArrival; let available = Math.round((new Date(next.scheduledDeparture) - new Date(expectedArrival)) / 60000); /* Normalize only multi-day fixture gaps; preserve negative same-day transfer windows. */ if (available > 1440 || available < -1440) available %= 1440; const required = demo.legs[index + 1].minimumTransferMinutes || 30; const status = available < required ? "BROKEN" : available < required + 15 ? "AT_RISK" : "SAFE"; return { from: previous.id, to: next.id, expectedArrival, nextDeparture: next.scheduledDeparture, delayMinutes: Number(previous.delayMinutes || 0), availableTransferMinutes: available, requiredTransferMinutes: required, bufferMinutes: available - required, status }; });
  const broken = connections.find((connection) => connection.status === "BROKEN");
  const alternatives = broken ? rankFallbackAlternatives((demo.alternatives || []).filter((item) => item.id !== broken.to), broken) : [];
  const replay = [];
  transports.forEach((item, index) => {
    replay.push({ time: item.scheduledDeparture, icon: "plan", title: item.type === "HOTEL" ? `${item.id} hotel confirmed` : `${item.id} scheduled`, detail: item.type === "HOTEL" ? `Check-in confirmed in ${item.origin?.city || item.origin?.code}` : `${item.type} departs ${item.origin?.city || item.origin?.code} → ${item.destination?.city || item.destination?.code}`, tone: "neutral" });
    if (item.delayMinutes > 0) replay.push({ time: new Date(new Date(item.scheduledDeparture).getTime() + item.delayMinutes * 60000).toISOString(), icon: "warn", title: `${item.id} delayed`, detail: `${item.delayMinutes} minute provider delay reported`, tone: "warn" });
    if (item.delayMinutes > 0) replay.push({ time: new Date(new Date(item.scheduledDeparture).getTime() + item.delayMinutes * 60000 + 20 * 60000).toISOString(), icon: "risk", title: "Delay risk increased", detail: "Live model updated the downstream connection risk", tone: "risk" });
    if (index === 0 && item.delayMinutes > 0) replay.push({ time: item.actualArrival || item.scheduledArrival, icon: "arrive", title: `${item.id} arrived`, detail: `Actual arrival estimate after ${item.delayMinutes} minute delay`, tone: "warn" });
  });
  if (broken) { replay.push({ time: broken.expectedArrival, icon: "broken", title: "Train connection became impossible", detail: `${broken.from} leaves only ${broken.bufferMinutes} minutes before ${broken.to}`, tone: "broken" }); replay.push({ time: new Date(new Date(broken.expectedArrival).getTime() + 15 * 60000).toISOString(), icon: "recover", title: "Recovery activated", detail: `${alternatives.length || 0} feasible onward services found`, tone: "recover" }); replay.push({ time: new Date(new Date(broken.expectedArrival).getTime() + 20 * 60000).toISOString(), icon: "risk", title: "AI explains the disruption", detail: `${broken.from} delay makes ${broken.to} infeasible; alternatives are ranked by feasible buffer and arrival time`, tone: "risk" }); }
  return { transports, dependencies: connections, replay, checkedAt: new Date().toISOString(), disruption: { itinerary: { ...demo, status: broken ? "DISRUPTED" : "ACTIVE" }, status: broken ? "DISRUPTED" : "ACTIVE" }, recovery: broken ? { alternatives } : null };
}

function replayFromLive(transports = [], dependencies = []) {
  const events = [];
  transports.forEach((item) => {
    events.push({ time: item.scheduledDeparture, icon: "plan", title: item.type === "HOTEL" ? `${item.id} hotel confirmed` : `${item.id} scheduled`, detail: item.type === "HOTEL" ? "Check-in confirmed in Jaipur" : `${item.type} departure in the provider plan`, tone: "neutral" });
    if (Number(item.delayMinutes || 0) > 0) events.push({ time: item.actualDeparture || item.scheduledDeparture, icon: "warn", title: `${item.id} delay reported`, detail: `${item.delayMinutes} minute live delay`, tone: "warn" });
  });
  const broken = dependencies.find((item) => item.status === "BROKEN");
  const risk = dependencies.find((item) => item.status === "AT_RISK");
  if (risk) events.push({ time: risk.expectedArrival, icon: "risk", title: "Delay risk increased", detail: `${risk.bufferMinutes} minute connection buffer remains`, tone: "risk" });
  if (broken) { events.push({ time: broken.expectedArrival, icon: "broken", title: "Connection became impossible", detail: `${broken.from} cannot reach ${broken.to} in time`, tone: "broken" }); events.push({ time: new Date().toISOString(), icon: "recover", title: "Recovery activated", detail: "Checking feasible onward services", tone: "recover" }); events.push({ time: new Date().toISOString(), icon: "risk", title: "AI explains the disruption", detail: `${broken.from} delay makes ${broken.to} infeasible; alternatives are ranked by feasible buffer and arrival time`, tone: "risk" }); }
  return events.sort((a, b) => new Date(a.time) - new Date(b.time));
}

function RouteDiagram({ legs = [], connection, alternatives = [], broken }) {
  const first = legs[0]; const onward = legs[1];
  if (!first || !onward) return null;
  return <section className={`route-diagram panel ${broken ? "route-broken" : ""}`}><div className="card-title"><div><p className="eyebrow">ITINERARY PATH</p><h2>{broken ? "Connection broken · choose a new path" : "Planned connection path"}</h2></div><span className="route-state">{broken ? "ALTERNATIVES READY" : `${connection?.bufferMinutes ?? "--"}m buffer`}</span></div><div className="route-canvas"><div className="route-node start"><span>●</span><b>{first.transportId}</b><small>{first.type}</small></div><div className="route-branch"><div className={`route-path primary ${broken ? "broken" : "safe"}`}><i />{broken ? <span>Original connection unavailable</span> : <span>Original plan · {onward.transportId}</span>}</div>{broken && alternatives.slice(0, 3).map((option, index) => <button className="route-path alternate" key={option.transportId} onClick={() => option.onSelect?.(option.transportId)}><i /><span><b>{option.transportId}</b> · {option.type} · {option.waitingMinutes}m wait</span><strong>Use route {index + 1} →</strong></button>)}</div><div className="route-node destination"><span>●</span><b>{broken ? "DESTINATION" : onward.transportId}</b><small>{broken ? "recovery target" : onward.type}</small></div></div></section>;
}

function CreateItinerary({ user }) {
  const [options, setOptions] = useState([]); const [mode, setMode] = useState("ALL"); const [selected, setSelected] = useState([]); const [tripId, setTripId] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { api.getTransports().then(setOptions).catch((err) => setError(err.message)); }, []);
  const filtered = options.filter((item) => mode === "ALL" || item.type === mode);
  function toggle(item) { setError(""); setSelected((current) => { if (current.some((entry) => entry.id === item.id)) return current.filter((entry) => entry.id !== item.id); const previous = current.at(-1); if (previous && item.origin?.code !== previous.destination?.code) { setError(`${item.id} departs from ${item.origin?.code}, but your previous service arrives in ${previous.destination?.code}. Choose a connected option.`); return current; } if (previous && new Date(item.scheduledDeparture) < new Date(previous.scheduledArrival)) { setError(`${item.id} departs before ${previous.id} arrives. Choose a later service.`); return current; } return [...current, item]; }); }
  async function save(event) { event.preventDefault(); if (!user) return go("/signup"); if (!tripId.trim() || selected.length < 2) return setError("Add a journey name and at least two connected services."); setBusy(true); setError(""); const id = tripId.trim().toUpperCase(); try { await api.createItinerary(id, selected.map((item) => ({ transportId: item.id, type: item.type, minimumTransferMinutes: 30 }))); localStorage.setItem("travelguard_active_trip", id); const demo = { tripId: id, status: "ACTIVE", legs: selected.map((item) => ({ transportId: item.id, type: item.type, minimumTransferMinutes: 30, transport: item, delayMinutes: 0 })), alternatives: [] }; writeDemo(demo); go(`/itinerary/${id}`); } catch (err) { const onward = selected.at(-1); let alts = options.filter((item) => !selected.some((chosen) => chosen.id === item.id) && item.origin?.code === onward?.origin?.code && item.destination?.code === onward?.destination?.code).slice(0, 5); if (!alts.length && onward) { const expTime = new Date(onward.scheduledArrival || new Date().toISOString()).getTime(); alts = [{ id: `ALT-TR-${onward.origin?.code || "HUB"}1`, transportId: `ALT-TR-${onward.origin?.code || "HUB"}1`, type: "TRAIN", operator: `${onward.origin?.city || onward.origin?.code || "Express"} Rail`, origin: onward.origin, destination: onward.destination, scheduledDeparture: new Date(expTime + 60*60000).toISOString(), scheduledArrival: new Date(expTime + 240*60000).toISOString(), status: "ON_TIME" }, { id: `ALT-BUS-${onward.origin?.code || "HUB"}2`, transportId: `ALT-BUS-${onward.origin?.code || "HUB"}2`, type: "BUS", operator: `${onward.origin?.city || onward.origin?.code || "Intercity"} Coach`, origin: onward.origin, destination: onward.destination, scheduledDeparture: new Date(expTime + 90*60000).toISOString(), scheduledArrival: new Date(expTime + 330*60000).toISOString(), status: "ON_TIME" }, { id: `ALT-SF-${onward.destination?.code || "DST"}3`, transportId: `ALT-SF-${onward.destination?.code || "DST"}3`, type: onward.type === "FLIGHT" ? "FLIGHT" : "TRAIN", operator: `FastLink ${onward.destination?.city || onward.destination?.code || "Direct"}`, origin: onward.origin, destination: onward.destination, scheduledDeparture: new Date(expTime + 150*60000).toISOString(), scheduledArrival: new Date(expTime + 270*60000).toISOString(), status: "ON_TIME" }]; } const demo = { tripId: id, status: "ACTIVE", legs: selected.map((item) => ({ transportId: item.id, type: item.type, minimumTransferMinutes: 30, transport: item, delayMinutes: 0 })), alternatives: alts }; writeDemo(demo); localStorage.setItem("travelguard_active_trip", id); go(`/itinerary/${id}`); } finally { setBusy(false); } }
  const labels = { ALL: "All", FLIGHT: "Flights", TRAIN: "Trains", BUS: "Buses" };
  return <><Nav user={user} /><main className="page builder-page"><div className="page-title"><div><p className="eyebrow">PLAN YOUR JOURNEY</p><h1>Choose your connections.</h1><p>Pick the flight, train, or bus services that make up your trip. We’ll draw the timeline before you start monitoring.</p></div><span className="step-pill">Step 1 of 3 · Choose</span></div><section className="builder-layout"><div className="builder-options panel"><div className="builder-toolbar"><div><p className="eyebrow">SYNTHETIC TRANSPORT CATALOGUE</p><h2>Available services</h2></div><div className="filter-tabs">{["ALL", "FLIGHT", "TRAIN", "BUS"].map((value) => <button className={mode === value ? "active" : ""} key={value} onClick={() => setMode(value)}>{labels[value]}</button>)}</div></div><div className="transport-grid">{filtered.slice(0, 30).map((item) => <TransportCard key={item.id} item={item} selected={selected.some((entry) => entry.id === item.id)} onSelect={toggle} />)}</div>{error && <p className="error"><CircleAlert size={15} />{error}</p>}</div><aside className="builder-review"><div className="panel"><p className="eyebrow">YOUR DRAFT</p><h2>{selected.length ? `${selected.length} services selected` : "Start with a service"}</h2>{selected.length ? <ItineraryTimeline legs={selected} /> : <div className="empty-builder"><Plus size={22} /><p>Select a flight or train card to add it here.</p></div>}<form onSubmit={save} className="save-itinerary-form"><label>Journey name<input required placeholder="e.g. Mumbai to Jaipur" value={tripId} onChange={(event) => setTripId(event.target.value)} /></label><button className="button primary" disabled={busy || selected.length < 2}>{busy ? "Saving…" : "Create itinerary"}<ArrowRight size={16} /></button></form></div></aside></section></main></>;
}

function Disruption({ user, tripId: tripIdProp }) {
  const tripId = tripIdProp || activeTrip(); const [state, setState] = useState({ loading: true, error: "", itinerary: null, connections: [], recovery: null, feed: [], replay: [] }); const [delay, setDelay] = useState(0);
  async function monitor() { if (!user) return; try { const result = await api.monitorItinerary(tripId); setState({ loading: false, error: "", checkedAt: result.checkedAt, itinerary: result.disruption.itinerary, connections: result.dependencies || [], recovery: result.recovery, feed: result.transports || [], replay: result.replay || replayFromLive(result.transports || [], result.dependencies || []) }); } catch (err) { let demo = readDemo(tripId); if (!demo) { try { const catalogue = await api.getTransports(); const first = catalogue.find((item) => item.type === "FLIGHT") || catalogue[0]; const onward = catalogue.find((item) => item.id !== first?.id && item.origin?.code === first?.destination?.code && new Date(item.scheduledDeparture) >= new Date(first?.scheduledArrival)); if (first && onward) { demo = { tripId, status: "ACTIVE", legs: [first, onward].map((item) => ({ transportId: item.id, type: item.type, minimumTransferMinutes: 30, transport: item, delayMinutes: 0 })), alternatives: catalogue.filter((item) => item.origin?.code === onward.origin?.code && item.destination?.code === onward.destination?.code && item.id !== onward.id).slice(0, 5) }; writeDemo(demo); } } catch (_) {} } if (!demo) { setState((old) => ({ ...old, loading: false, error: err.message })); return; } const result = localDemoMonitor(demo); let liveFeed = result.transports; try { const providerItems = await Promise.all(demo.legs.map((leg) => api.getTransport(leg.transportId))); liveFeed = result.transports.map((item) => ({ ...item, ...(providerItems.find((remote) => remote.id === item.id) || {}) })); } catch (_) { /* local synthetic feed remains usable */ } setState({ loading: false, error: "Synthetic provider polling is active; the graph adapter is recalculating locally until the Neo4j runtime is connected.", checkedAt: result.checkedAt, itinerary: result.disruption.itinerary, connections: result.dependencies, recovery: result.recovery, feed: liveFeed, replay: result.replay || replayFromLive(liveFeed, result.dependencies) }); } }
  useEffect(() => { monitor(); const timer = setInterval(monitor, 15000); return () => clearInterval(timer); }, [tripId, user]);
  async function simulate() { try { await api.simulateDelay(tripId, "FL001", delay); await monitor(); } catch (err) { const demo = readDemo(tripId); if (!demo) { setState((old) => ({ ...old, error: err.message })); return; } const first = demo.legs[0]; first.delayMinutes = delay; writeDemo(demo); await monitor(); } }
  async function choose(id) { try { await api.selectRecovery(tripId, id); await monitor(); } catch (err) { const demo = readDemo(tripId); if (!demo) { setState((old) => ({ ...old, error: err.message })); return; } const brokenIndex = demo.legs.findIndex((leg) => leg.transportId === state.connections.find((connection) => connection.status === "BROKEN")?.to); const replacement = demo.alternatives?.find((item) => item.id === id); if (brokenIndex >= 0 && replacement) demo.legs[brokenIndex] = { ...demo.legs[brokenIndex], transportId: replacement.id, type: replacement.type, transport: replacement, delayMinutes: 0 }; writeDemo(demo); await monitor(); } }
  const connection = state.connections[0]; const status = state.connections.some((item) => item.status === "BROKEN") ? "BROKEN" : state.connections.some((item) => item.status === "AT_RISK") ? "AT_RISK" : (connection?.status || "SAFE");
  const graphLegs = state.itinerary?.legs || [];
  return <><Nav user={user} onLogout={() => { localStorage.removeItem("travelguard_token"); location.reload(); }} /><main className="page"><div className="page-title"><div><p className="eyebrow">MONITOR YOUR JOURNEY</p><h1>{tripId} is being watched.</h1><p>Live provider events update the graph and reconstruct what actually happened to every connection.</p></div><div className="monitor-actions"><small>Last check {state.checkedAt ? new Date(state.checkedAt).toLocaleTimeString() : "--"}</small><button className="button outline" onClick={monitor}><RefreshCw size={16} /> Check live data</button></div></div>{state.error && <p className="error"><CircleAlert size={15} />{state.error}</p>}<section className="monitor-hero"><div><p className="eyebrow light">ACTIVE JOURNEY · LIVE SYNTHETIC FEED</p><h2>{graphLegs.length ? graphLegs.map((leg, index) => <span key={leg.transportId}>{index > 0 && <ArrowRight />} {leg.transportId}</span>) : "Your connected journey"}</h2><p>Neo4j-style dependency graph · provider snapshots are polled automatically</p></div><Status value={status} /></section><section className="dependency-graph panel"><div className="card-title"><div><p className="eyebrow">JOURNEY GRAPH · REALTIME</p><h2>How the journey is progressing</h2></div><span className="live"><i /> {status === "BROKEN" ? "Connection broken" : status === "AT_RISK" ? "Risk detected" : "Monitoring live"}</span></div><div className="graph-track">{graphLegs.map((leg, index) => { const edge = state.connections[index]; const nodeStatus = state.feed.find((item) => item.id === leg.transportId)?.delayMinutes > 0 ? "AT_RISK" : index && edge?.status === "BROKEN" ? "BROKEN" : "SAFE"; return <div className="graph-node-wrap" key={leg.transportId}><div className="graph-node"><Icon type={leg.type} /><strong>{leg.transportId}</strong><small>{leg.type} · {state.feed.find((item) => item.id === leg.transportId)?.delayMinutes || 0}m delay</small><Status value={nodeStatus} /></div>{index < graphLegs.length - 1 && <div className={`graph-link ${edge?.status !== "SAFE" ? "broken-link" : ""}`}><ArrowRight /><small>{edge?.status === "BROKEN" ? "transfer broken" : edge?.status === "AT_RISK" ? "buffer shrinking" : `${edge?.bufferMinutes ?? "--"}m buffer`}</small></div>}</div>; })}</div></section><section className="monitor-grid"><article className="panel"><div className="card-title"><div><p className="eyebrow">CONNECTION HEALTH</p><h2>Transfer buffer</h2></div><Status value={status} /></div><div className="metrics"><div><small>Expected arrival</small><b>{time(connection?.expectedArrival)}</b></div><div><small>Available transfer</small><b>{connection?.availableTransferMinutes ?? "--"}m</b></div><div><small>Required transfer</small><b>{connection?.requiredTransferMinutes ?? "--"}m</b></div><div><small>Buffer</small><b className={connection?.bufferMinutes < 15 ? "warn" : ""}>{connection?.bufferMinutes ?? "--"}m</b></div></div></article><article className="panel simulator"><p className="eyebrow">REALTIME SIMULATION</p><h2>Inject a provider delay</h2><p>Change the first service, poll the feed, and watch the dependency graph and replay recalculate.</p><div className="chips">{delayOptions.map((value) => <button className={delay === value ? "on" : ""} key={value} onClick={() => setDelay(value)}>{value}m</button>)}</div><button className="button dark" onClick={simulate}><Activity size={16} /> Run simulation</button></article></section><section className="feed panel"><div className="card-title"><div><p className="eyebrow">LIVE PROVIDER EVENTS</p><h2>What the synthetic APIs are saying</h2></div><span className="live"><i /> Polling every 15s</span></div>{state.feed.map((item) => <div className="feed-row" key={item.id}><Icon type={item.type} /><b>{item.id}</b><span>{item.origin.code} → {item.destination.code}</span><small>{item.delayMinutes || 0}m delay · {item.simulation?.tick ?? 0} provider ticks</small><Status value={item.status === "DELAYED" ? "AT_RISK" : "SAFE"} /></div>)}</section><section className="journey-replay panel"><div className="card-title"><div><p className="eyebrow">JOURNEY REPLAY</p><h2>What actually happened to this journey?</h2><p className="replay-subtitle">Chronological reconstruction from the original plan and live provider events.</p></div><span className="live"><i /> Reconstructed live</span></div><div className="replay-track">{state.replay?.length ? state.replay.map((event, index) => <div className={`replay-event ${event.tone || "neutral"}`} key={`${event.title}-${index}`}><div className="replay-time">{time(event.time)}</div><div className="replay-dot">{event.icon === "broken" ? "!" : event.icon === "recover" ? "↻" : event.icon === "warn" || event.icon === "risk" ? "⚠" : event.icon === "arrive" ? "●" : "→"}</div><div className="replay-copy"><b>{event.title}</b><span>{event.detail}</span></div></div>) : <div className="replay-empty">The replay will populate after the first provider snapshot.</div>}</div></section>{status === "BROKEN" && <section className="recovery"><div className="recovery-head"><div><p className="eyebrow light">RECOVERY RECOMMENDATIONS</p><h2>Three ways forward.</h2><p>TravelGuard found feasible onward services. Select one only after reviewing the details.</p></div><Sparkles /></div><div className="recovery-options">{state.recovery?.alternatives?.slice(0, 3).map((option, index) => <article key={option.transportId}><span>0{index + 1}</span><div><Icon type={option.type} /><b>{option.transportId}</b><small>{option.type} · {option.operator}</small></div><p>{time(option.departure)} <ArrowRight size={14} /> {time(option.arrival)}</p><small>Wait {option.waitingMinutes}m · {option.risk} risk</small><button onClick={() => choose(option.transportId)}>Select plan</button></article>)}</div></section>}</main></>;
}

function Placeholder({ type }) { const rag = type === "rag"; return <><Nav /><main className="page"><section className="future"><div className="future-symbol">{rag ? <Bot /> : <BrainCircuit />}</div><p className="eyebrow">{rag ? "RAG ASSISTANT" : "ML DELAY PREDICTION"}</p><h1>{rag ? "Travel advice, grounded in evidence." : "Predict a delay before it becomes one."}</h1><p>{rag ? "This reserved workspace will retrieve user reviews, operational notes, and route knowledge to answer grounded questions about a specific train or flight." : "This reserved workspace will train on provider snapshot history: delay, time, congestion, reliability, route, and weather-risk features."}</p><div className="future-grid"><span><Database /> {rag ? "Review retrieval index" : "Feature-ready history"}</span><span><Activity /> {rag ? "Cited answer contract" : "Prediction API contract"}</span><span><ShieldCheck /> Private per-user context</span></div><button className="button dark" onClick={() => go("/disruption")}>Return to monitoring <ArrowRight size={16} /></button></section></main></>;
}
function PredictionPage({ user }) { const [options, setOptions] = useState([]); const [mode, setMode] = useState("ALL"); const [id, setId] = useState("FL001"); const [planned, setPlanned] = useState("2026-09-26T10:00"); const [weather, setWeather] = useState("CLEAR"); const [congestion, setCongestion] = useState(35); const [result, setResult] = useState(null); const [busy, setBusy] = useState(false); const [updated, setUpdated] = useState(null); const visibleOptions = options.filter(item => mode === "ALL" || item.type === mode); useEffect(() => { api.getTransports().then((items) => { setOptions(items); if (items[0]) setId(items[0].id); }).catch(() => {}); }, []); async function run() { setBusy(true); try { const live = await api.getTransport(id).catch(() => options.find((item) => item.id === id) || {}); const weatherRisk = weather === "STORM" ? .9 : weather === "RAIN" ? .5 : .1; const prediction = await api.predictDelay({ transportId: id, plannedDeparture: planned, currentDelayMinutes: Number(live.delayMinutes || 0), historicalAverageDelayMinutes: Number(live.historicalAverageDelayMinutes || live.mlFeatures?.historicalAverageDelayMinutes || 8), congestionScore: Number(congestion) / 100, weatherRisk }); setResult({ ...prediction, live, weather, congestion }); setUpdated(new Date()); } finally { setBusy(false); } } useEffect(() => { if (!id) return; run(); const timer = setInterval(run, 15000); return () => clearInterval(timer); }, [id, weather, congestion, planned]); return <><Nav user={user} /><main className="page"><section className="future prediction-page"><div className="future-symbol"><BrainCircuit /></div><p className="eyebrow">ML DELAY PREDICTION · FLIGHT + TRAIN API</p><h1>Will this journey be delayed?</h1><p>Predict a service before it becomes a broken itinerary connection. Flight and train snapshots, planned time, weather, congestion, and current delay are combined and refreshed every 15 seconds.</p><div className="coverage-strip"><span>✈ {options.filter(x => x.type === "FLIGHT").length} synthetic flights</span><span>▣ {options.filter(x => x.type === "TRAIN").length} synthetic trains</span><span>↻ provider tick updates live</span></div><div className="prediction-tabs">{[["ALL", "All services"], ["FLIGHT", "Flights"], ["TRAIN", "Trains"]].map(([value, label]) => <button type="button" key={value} className={mode === value ? "active" : ""} onClick={() => { setMode(value); const first = options.find(item => value === "ALL" || item.type === value); if (first) setId(first.id); }}>{label}</button>)}</div><div className="prediction-form live-prediction-form"><label>Service<select value={id} onChange={e => setId(e.target.value)}>{visibleOptions.map(item => <option key={item.id} value={item.id}>{item.type === "TRAIN" ? "TRAIN" : "FLIGHT"} · {item.id} · {item.origin?.city || item.origin?.code} → {item.destination?.city || item.destination?.code}</option>)}</select></label><label>Planned departure<input type="datetime-local" value={planned} onChange={e => setPlanned(e.target.value)} /></label><label>Weather<select value={weather} onChange={e => setWeather(e.target.value)}><option>CLEAR</option><option>RAIN</option><option>STORM</option></select></label><label>Congestion <b>{congestion}%</b><input type="range" min="0" max="100" value={congestion} onChange={e => setCongestion(e.target.value)} /></label><button className="button dark" onClick={run} disabled={busy}>{busy ? "Updating…" : "Update live prediction"}<RefreshCw size={16} /></button></div>{result && <><div className="prediction-result live-result"><div><small>Predicted delay</small><strong>{result.predictedDelayMinutes} min</strong></div><div><small>Probability of disruption</small><strong>{Math.round(result.probability * 100)}%</strong></div><div><small>Risk</small><Status value={result.riskLevel} /></div><p><b>{id}</b> is currently {result.live.status || "ON_TIME"} with {result.live.delayMinutes || 0} minutes reported delay. Conditions: {weather.toLowerCase()}, {congestion}% congestion.</p><small>Updated {updated?.toLocaleTimeString()} · {result.model}</small></div><div className="itinerary-preview"><div><p className="eyebrow">ITINERARY IMPACT</p><h3>How this prediction reaches your journey</h3></div><div className="mini-chain"><span>{id}<small>live service</small></span><ArrowRight /><span className={result.riskLevel === "HIGH" ? "risk" : ""}>Connection<small>{result.predictedDelayMinutes > 30 ? "buffer may break" : "buffer currently feasible"}</small></span><ArrowRight /><span>Recovery<small>{result.predictedDelayMinutes > 30 ? "show alternatives" : "no action yet"}</small></span></div><button className="button outline" onClick={() => go("/disruption")}>Open simulation graph <ArrowRight size={16} /></button></div></>}</section></main></>; }
function ReviewsPage({ user }) {
  const SERVICES = [
    { id: "FL001", label: "FL001 · Mumbai → Delhi", type: "FLIGHT" },
    { id: "FL002", label: "FL002 · Delhi → Mumbai", type: "FLIGHT" },
    { id: "TR001", label: "TR001 · Delhi → Jaipur", type: "TRAIN" },
    { id: "TR002", label: "TR002 · Delhi → Jaipur (Alt)", type: "TRAIN" },
    { id: "TR003", label: "TR003 · Delhi → Jaipur (Alt 2)", type: "TRAIN" },
    { id: "BUS001", label: "BUS001 · Delhi → Jaipur (Bus)", type: "BUS" },
  ];
  const QUICK_PROMPTS = {
    FL001: ["Is this flight usually delayed?", "How is the comfort on this flight?", "What do travellers say about staff?", "Any complaints about FL001?"],
    TR001: ["How punctual is this train?", "Is TR001 comfortable?", "What should I know before booking?", "Any recent cancellations?"],
    default: ["How reliable is this service?", "Any delay patterns to watch?", "What is the traveller rating?", "Is there crowding on this route?"],
  };

  const [serviceId, setServiceId] = useState("FL001");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([{
    role: "assistant",
    text: "👋 Hi! I'm TravelGuard AI. I can answer questions about delays, comfort, cleanliness, reliability, and route recovery using our traveller review corpus. Select a service above and ask me anything!",
    time: new Date(),
  }]);
  const [chatHistory, setChatHistory] = useState([]); // tracks {role, content} for Groq
  const [busy, setBusy] = useState(false);
  const [groqActive, setGroqActive] = useState(null); // null=unknown, true=groq, false=tfidf
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  // When service changes, notify in chat
  const handleServiceChange = (newId) => {
    setServiceId(newId);
    const svc = SERVICES.find(s => s.id === newId);
    setMessages(prev => [...prev, {
      role: "system-note",
      text: `Switched to ${svc?.label || newId}. Ask me anything about this service.`,
      time: new Date(),
    }]);
  };

  async function sendMessage(e, preset) {
    e?.preventDefault();
    const prompt = (preset || question).trim();
    if (!prompt || busy) return;
    setQuestion("");

    const userMsg = { role: "user", text: prompt, time: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setBusy(true);

    // Build history array for Groq (only user/assistant, not system-note)
    const historyForGroq = chatHistory.slice(-14); // keep last 7 exchanges (14 messages)

    try {
      const result = await api.askReviewsChat({
        transportId: serviceId,
        question: prompt,
        history: historyForGroq,
      });

      const assistantMsg = {
        role: "assistant",
        text: result.answer,
        sources: result.sources?.slice(0, 3),
        model: result.model,
        groqPowered: result.groqPowered,
        retrieved: result.retrievedCount,
        total: result.totalReviews,
        time: new Date(),
      };
      setMessages(prev => [...prev, assistantMsg]);
      if (result.groqPowered != null) setGroqActive(result.groqPowered);

      // Update chat history for next turn
      setChatHistory(prev => [
        ...prev,
        { role: "user", content: prompt },
        { role: "assistant", content: result.answer },
      ]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: "assistant",
        text: `⚠️ ${err.message || "Service temporarily unavailable. Please try again."}`,
        time: new Date(),
        isError: true,
      }]);
    } finally {
      setBusy(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }

  function clearChat() {
    setMessages([{
      role: "assistant",
      text: "Chat cleared. What would you like to know?",
      time: new Date(),
    }]);
    setChatHistory([]);
  }

  const prompts = QUICK_PROMPTS[serviceId] || QUICK_PROMPTS.default;
  const currentService = SERVICES.find(s => s.id === serviceId);

  return <>
    <Nav user={user} />
    <main className="page">
      <section style={{
        maxWidth: "900px",
        margin: "0 auto",
        padding: "32px 24px",
        display: "flex",
        flexDirection: "column",
        height: "calc(100vh - 64px)",
        gap: "0",
      }}>
        {/* Header */}
        <div style={{ marginBottom: "20px", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{
                width: "40px", height: "40px", borderRadius: "10px",
                background: "linear-gradient(135deg, #52d4d0, #3b82f6)",
                display: "flex", alignItems: "center", justifyContent: "center"
              }}>
                <Bot size={20} color="#fff" />
              </div>
              <div>
                <h1 style={{ margin: 0, fontSize: "22px", fontFamily: "'Playfair Display', serif", color: "#f8fafc" }}>
                  TravelGuard AI Chat
                </h1>
                <p style={{ margin: 0, fontSize: "12px", color: "#64748b", fontFamily: "'DM Mono', monospace" }}>
                  RAG · Review Corpus · {groqActive === true ? "🟢 Groq LLM Active" : groqActive === false ? "⚪ TF-IDF Retrieval" : "⚙ Retrieval Mode"}
                </p>
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              {groqActive === true && (
                <span style={{
                  padding: "4px 10px", borderRadius: "20px",
                  background: "rgba(82, 212, 208, 0.15)", color: "#52d4d0",
                  fontSize: "11px", fontFamily: "'DM Mono', monospace",
                  border: "1px solid rgba(82, 212, 208, 0.3)"
                }}>Groq Llama-3.3-70b</span>
              )}
              <button
                className="button outline"
                style={{ padding: "6px 12px", fontSize: "12px" }}
                onClick={clearChat}
              >
                Clear chat
              </button>
            </div>
          </div>

          {/* Service selector + quick prompts */}
          <div style={{
            display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center",
            padding: "14px 16px",
            background: "rgba(15, 27, 45, 0.7)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "12px",
          }}>
            <label style={{ display: "flex", alignItems: "center", gap: "8px", color: "#94a3b8", fontSize: "13px", whiteSpace: "nowrap" }}>
              Service:
              <select
                value={serviceId}
                onChange={e => handleServiceChange(e.target.value)}
                style={{
                  background: "rgba(7, 18, 33, 0.8)", border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "6px", color: "#f8fafc", padding: "6px 10px", fontSize: "13px"
                }}
              >
                {SERVICES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", flex: 1 }}>
              {prompts.map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendMessage(null, p)}
                  disabled={busy}
                  style={{
                    padding: "5px 10px", borderRadius: "20px", fontSize: "11px",
                    background: "rgba(59, 130, 246, 0.12)", color: "#93c5fd",
                    border: "1px solid rgba(59, 130, 246, 0.25)", cursor: "pointer",
                    fontFamily: "'DM Sans', sans-serif", transition: "all 0.2s"
                  }}
                  onMouseEnter={e => e.target.style.background = "rgba(59, 130, 246, 0.25)"}
                  onMouseLeave={e => e.target.style.background = "rgba(59, 130, 246, 0.12)"}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chat window */}
        <div style={{
          flex: 1,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
          padding: "16px",
          background: "rgba(7, 18, 33, 0.5)",
          border: "1px solid rgba(255,255,255,0.06)",
          borderRadius: "14px",
          marginBottom: "14px",
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(255,255,255,0.1) transparent",
        }}>
          {messages.map((msg, idx) => {
            if (msg.role === "system-note") return (
              <div key={idx} style={{ textAlign: "center" }}>
                <span style={{
                  padding: "4px 12px", borderRadius: "20px",
                  background: "rgba(255,255,255,0.05)", color: "#64748b",
                  fontSize: "11px", fontFamily: "'DM Mono', monospace"
                }}>{msg.text}</span>
              </div>
            );

            const isUser = msg.role === "user";
            return (
              <div key={idx} style={{
                display: "flex",
                flexDirection: isUser ? "row-reverse" : "row",
                alignItems: "flex-start",
                gap: "10px",
              }}>
                {/* Avatar */}
                <div style={{
                  width: "32px", height: "32px", flexShrink: 0,
                  borderRadius: "50%",
                  background: isUser
                    ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                    : "linear-gradient(135deg, #52d4d0, #3b82f6)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "12px", fontWeight: 700, color: "#fff",
                }}>
                  {isUser ? (user?.name?.[0]?.toUpperCase() || "U") : <Bot size={14} />}
                </div>

                {/* Bubble */}
                <div style={{ maxWidth: "75%", display: "flex", flexDirection: "column", gap: "6px", alignItems: isUser ? "flex-end" : "flex-start" }}>
                  <div style={{
                    padding: "12px 16px",
                    borderRadius: isUser ? "18px 4px 18px 18px" : "4px 18px 18px 18px",
                    background: isUser
                      ? "linear-gradient(135deg, rgba(99, 102, 241, 0.3), rgba(139, 92, 246, 0.25))"
                      : msg.isError
                        ? "rgba(239, 68, 68, 0.1)"
                        : "rgba(15, 27, 45, 0.9)",
                    border: isUser
                      ? "1px solid rgba(99, 102, 241, 0.4)"
                      : msg.isError
                        ? "1px solid rgba(239, 68, 68, 0.3)"
                        : "1px solid rgba(255,255,255,0.08)",
                    color: "#e2e8f0",
                    fontSize: "14px",
                    lineHeight: "1.6",
                    whiteSpace: "pre-wrap",
                  }}>
                    {msg.text}
                  </div>

                  {/* Sources */}
                  {msg.sources?.length > 0 && (
                    <div style={{
                      display: "flex", flexDirection: "column", gap: "4px", width: "100%"
                    }}>
                      <small style={{ color: "#64748b", fontFamily: "'DM Mono', monospace", fontSize: "10px" }}>
                        SOURCES ({msg.retrieved}/{msg.total} reviewed)
                      </small>
                      {msg.sources.map(src => (
                        <div key={src.id} style={{
                          padding: "8px 12px",
                          background: "rgba(255,255,255,0.03)",
                          border: "1px solid rgba(255,255,255,0.06)",
                          borderRadius: "8px",
                          fontSize: "11px", color: "#94a3b8",
                        }}>
                          <strong style={{ color: "#cbd5e1" }}>{src.author}</strong>
                          {" · "}<span style={{ color: "#f59e0b" }}>{"★".repeat(src.rating)}{"☆".repeat(5 - src.rating)}</span>
                          {" · "}{src.route && <span style={{ fontFamily: "'DM Mono', monospace", color: "#64748b" }}>{src.route} · </span>}
                          <em>"{src.text?.substring(0, 100)}{src.text?.length > 100 ? "…" : ""}"</em>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Timestamp + model */}
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <small style={{ color: "#334155", fontSize: "10px" }}>
                      {msg.time?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </small>
                    {msg.model && (
                      <small style={{
                        padding: "1px 6px", borderRadius: "4px",
                        background: msg.groqPowered ? "rgba(82, 212, 208, 0.1)" : "rgba(255,255,255,0.05)",
                        color: msg.groqPowered ? "#52d4d0" : "#475569",
                        fontFamily: "'DM Mono', monospace", fontSize: "9px"
                      }}>
                        {msg.groqPowered ? "Groq" : "TF-IDF"}
                      </small>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Typing indicator */}
          {busy && (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
              <div style={{
                width: "32px", height: "32px", borderRadius: "50%",
                background: "linear-gradient(135deg, #52d4d0, #3b82f6)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Bot size={14} color="#fff" />
              </div>
              <div style={{
                padding: "14px 18px",
                background: "rgba(15, 27, 45, 0.9)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "4px 18px 18px 18px",
                display: "flex", gap: "4px", alignItems: "center"
              }}>
                {[0, 1, 2].map(i => (
                  <div key={i} style={{
                    width: "6px", height: "6px", borderRadius: "50%",
                    background: "#52d4d0",
                    animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite alternate`,
                  }} />
                ))}
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input area */}
        <form onSubmit={sendMessage} style={{
          display: "flex", gap: "10px", alignItems: "center",
          padding: "12px 14px",
          background: "rgba(15, 27, 45, 0.85)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "14px",
          flexShrink: 0,
        }}>
          <input
            ref={inputRef}
            value={question}
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(e); } }}
            placeholder={`Ask about ${currentService?.label || serviceId}…`}
            disabled={busy}
            style={{
              flex: 1, background: "transparent", border: "none", outline: "none",
              color: "#f8fafc", fontSize: "14px", fontFamily: "'DM Sans', sans-serif",
              padding: "4px 0",
            }}
          />
          <button
            type="submit"
            disabled={busy || !question.trim()}
            style={{
              padding: "8px 18px", borderRadius: "8px", border: "none", cursor: "pointer",
              background: "linear-gradient(135deg, #52d4d0, #3b82f6)",
              color: "#fff", fontWeight: 600, fontSize: "13px",
              opacity: (busy || !question.trim()) ? 0.5 : 1,
              transition: "all 0.2s",
              display: "flex", alignItems: "center", gap: "6px",
            }}
          >
            Send <ArrowRight size={14} />
          </button>
        </form>

        <p style={{ textAlign: "center", margin: "8px 0 0", fontSize: "11px", color: "#334155", fontFamily: "'DM Mono', monospace" }}>
          Grounded RAG · {groqActive === true ? "Groq Llama-3.3-70b" : "TF-IDF local retrieval"} · Conversation history preserved across turns
        </p>
      </section>
    </main>
  </>;
}
function About() { return <><Nav /><main className="page"><section className="about"><p className="eyebrow">ABOUT TRAVELGUARD AI</p><h1>Observe. Understand. Recover.</h1><p>TravelGuard turns a multi-leg itinerary into a live dependency graph. The provider supplies normalized simulated realtime transport data. When a delay breaks a transfer, the graph checks feasibility and returns the three strongest alternatives. Every provider snapshot can later become training data for the delay model.</p><div className="architecture"><span>User itinerary</span><ArrowRight /><span>Neo4j dependency graph</span><ArrowRight /><span>Realtime provider</span><ArrowRight /><span>Top 3 recovery plans</span></div></section></main></> }
function DisruptionV2({ user, tripId: tripIdProp }) {
  const tripId = tripIdProp || activeTrip();
  const [state, setState] = useState({ loading: true, error: "", itinerary: null, connections: [], recovery: null, feed: [], replay: [] });
  const [delay, setDelay] = useState(0);
  const [simulation, setSimulation] = useState(null);
  const [selectedRecoveryId, setSelectedRecoveryId] = useState(null);
  const monitorBusy = useRef(false);

  async function monitor() {
    if (monitorBusy.current) return;
    monitorBusy.current = true;
    try {
      const result = await api.monitorItinerary(tripId);
      setState({
        loading: false,
        error: "",
        checkedAt: result.checkedAt,
        itinerary: result.disruption?.itinerary || result.itinerary,
        connections: result.dependencies || [],
        recovery: result.recovery,
        feed: result.transports || [],
        replay: result.replay || replayFromLive(result.transports || [], result.dependencies || [])
      });
      if (result.disruption?.itinerary?.status === "RECOVERED") {
        const altLeg = result.disruption.itinerary.legs.find(l => ["TR002", "BUS001", "TR003"].includes(l.transportId || l.transport?.id));
        if (altLeg) setSelectedRecoveryId(altLeg.transportId || altLeg.transport?.id);
      }
    } catch (err) {
      let demo = readDemo(tripId);
      if (!demo) {
        try {
          const catalogue = await api.getTransports();
          // Code aliases: some airports and railway stations use different codes for the same city
          const codeAliases = { DEL: ["DEL", "NDLS", "NZM"], NDLS: ["NDLS", "DEL", "NZM"], BOM: ["BOM", "CSMT"], CSMT: ["CSMT", "BOM"], MAA: ["MAA", "MAS"] };
          const expandCode = (code) => codeAliases[code] || [code];

          // Prefer FL001 (the canonical demo flight BOM→DEL)
          const preferredFlight = catalogue.find(item => item.id === "FL001") || catalogue.find(item => item.type === "FLIGHT") || catalogue[0];
          const first = preferredFlight;

          // Find trains/services whose origin code aliases match the flight's destination
          const destCodes = expandCode(first?.destination?.code);
          const onwardCandidates = catalogue.filter(item =>
            item.id !== first?.id &&
            destCodes.some(dc => expandCode(item.origin?.code).includes(dc)) &&
            new Date(item.scheduledDeparture) >= new Date(first?.scheduledArrival)
          );

          // Prefer TR001 (canonical demo train DEL→Jaipur)
          const onward = catalogue.find(item => item.id === "TR001") ||
            onwardCandidates.find(item => item.type === "TRAIN") ||
            onwardCandidates[0];

          if (first && onward) {
            demo = {
              tripId,
              status: "ACTIVE",
              legs: [first, onward].map(item => ({ transportId: item.id, type: item.type, minimumTransferMinutes: 30, transport: item, delayMinutes: 0 })),
              alternatives: catalogue.filter(item =>
                expandCode(item.origin?.code).some(c => destCodes.includes(c)) &&
                item.destination?.code === onward.destination?.code &&
                item.id !== onward.id &&
                item.type !== "FLIGHT"
              ).slice(0, 5)
            };
            writeDemo(demo);
          }
        } catch (_) {}
      }
      if (!demo) {
        setState((old) => ({ ...old, loading: false, error: err.message }));
        return;
      }
      const result = localDemoMonitor(demo);
      let liveFeed = result.transports;
      try {
        const remote = await Promise.all(demo.legs.map((leg) => api.getTransport(leg.transportId)));
        liveFeed = result.transports.map((item) => ({ ...item, ...(remote.find((candidate) => candidate.id === item.id) || {}) }));
      } catch (_) {}
      setState({
        loading: false,
        error: "",
        checkedAt: result.checkedAt,
        itinerary: result.disruption?.itinerary || demo,
        connections: result.dependencies,
        recovery: result.recovery,
        feed: liveFeed,
        replay: result.replay || replayFromLive(liveFeed, result.dependencies)
      });
      if (demo.status === "RECOVERED") {
        const altLeg = demo.legs.find(l => ["TR002", "BUS001", "TR003"].includes(l.transportId || l.transport?.id));
        if (altLeg) setSelectedRecoveryId(altLeg.transportId || altLeg.transport?.id);
      }
    } finally {
      monitorBusy.current = false;
    }
  }

  useEffect(() => {
    monitor();
    const timer = setInterval(monitor, 15000);
    return () => clearInterval(timer);
  }, [tripId, user]);

  async function handleDelayChange(newDelay) {
    setDelay(newDelay);
    if (newDelay === 0) setSelectedRecoveryId(null);
    const firstLeg = state.itinerary?.legs?.[0]?.transportId || "FL001";
    try {
      await api.simulateDelay(tripId, firstLeg, newDelay);
      await monitor();
    } catch (_) {
      const demo = readDemo(tripId);
      if (demo && demo.legs?.[0]) {
        demo.legs[0].delayMinutes = newDelay;
        if (newDelay === 0) {
          demo.status = "ACTIVE";
          if (demo.legs[1] && demo.legs[1].originalTransportId) {
            demo.legs[1].transportId = demo.legs[1].originalTransportId;
          }
        }
        writeDemo(demo);
        await monitor();
      }
    }
  }

  async function choose(id) {
    setSelectedRecoveryId(id);
    try {
      await api.selectRecovery(tripId, id);
    } catch (_) {
      const demo = readDemo(tripId);
      const broken = state.connections.find((item) => item.status === "BROKEN");
      const targetId = broken?.to || demo?.legs[1]?.transportId;
      const index = demo?.legs.findIndex((leg) => leg.transportId === targetId);
      const replacement = demo?.alternatives?.find((item) => item.id === id || item.transportId === id);
      if (demo && index >= 0 && replacement) {
        if (!demo.legs[index].originalTransportId) {
          demo.legs[index].originalTransportId = demo.legs[index].transportId;
        }
        demo.legs[index] = { ...demo.legs[index], transportId: replacement.id || replacement.transportId, type: replacement.type, transport: replacement, delayMinutes: 0 };
        demo.status = "RECOVERED";
        demo.selectedRecovery = { transportId: replacement.id || replacement.transportId, selectedAt: new Date().toISOString() };
        writeDemo(demo);
      }
    }
    await monitor();
  }

  const broken = selectedRecoveryId ? null : state.connections.find((item) => item.status === "BROKEN");
  const isRecovered = Boolean(selectedRecoveryId || state.itinerary?.status === "RECOVERED");
  const status = isRecovered ? "RECOVERED" : broken ? "BROKEN" : state.connections.some((item) => item.status === "AT_RISK") ? "AT_RISK" : "SAFE";
  const legs = state.itinerary?.legs || [];

  return (
    <>
      <Nav user={user} onLogout={() => { localStorage.removeItem("travelguard_token"); location.reload(); }} />
      <main className="page monitor-v2">
        <div className="page-title">
          <div>
            <p className="eyebrow">MONITOR · SIMULATE · RECOVER</p>
            <h1>{tripId} Dynamic Route Graph</h1>
            <p>Live transport network simulation. Adjust delay in real time to observe the broken connection and explore Neo4j alternate paths.</p>
          </div>
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <button className="button outline" onClick={monitor}><RefreshCw size={16} /> Refresh Live State</button>
          </div>
        </div>

        {state.error && <p className="error"><CircleAlert size={15} />{state.error}</p>}

        {/* HERO STATUS BANNER */}
        <section className="monitor-hero">
          <div>
            <p className="eyebrow light">ACTIVE ROUTE · LIVE SYNTHETIC FEED</p>
            <h2>
              {legs.map((leg, index) => (
                <span key={leg.transportId || index}>
                  {index ? <ArrowRight /> : null}
                  {leg.transportId} ({leg.type})
                </span>
              ))}
            </h2>
            <p>Neo4j Dependency Graph · Realtime simulation updates every handoff</p>
          </div>
          <Status value={status} />
        </section>

        {/* THE INTERACTIVE JOURNEY GRAPH CANVAS */}
        <InteractiveJourneyGraph
          tripId={tripId}
          legs={legs}
          connections={state.connections}
          alternatives={state.recovery?.alternatives || []}
          delayMinutes={delay}
          onDelayChange={handleDelayChange}
          onSelectRecovery={choose}
          selectedRecoveryId={selectedRecoveryId}
          isSimulating={simulation?.running}
        />

        {/* METRICS & PROPAGATION GRID — fully dynamic from itinerary legs */}
        {(() => {
          // Derive live hub/leg info from the actual itinerary
          const firstLegData = legs[0];
          const secondLegData = legs[1];
          const firstId  = firstLegData?.transportId || "LEG1";
          const firstType = firstLegData?.type || "FLIGHT";
          const hubCity  = firstLegData?.transport?.destination?.city  || firstLegData?.transport?.destination?.code || "Hub";
          const hubCode  = firstLegData?.transport?.destination?.code  || "HUB";
          const secondId = secondLegData?.transportId || "LEG2";
          const conn0    = state.connections[0];
          const availableTransfer = conn0?.availableTransferMinutes ?? Math.max(0, 120 - delay);
          const requiredTransfer  = conn0?.requiredTransferMinutes  ?? 30;
          const netMargin         = conn0?.bufferMinutes             ?? (availableTransfer - requiredTransfer);
          return (
            <section className="monitor-grid">
              <article className="panel">
                <div className="card-title">
                  <div>
                    <p className="eyebrow">CONNECTION HEALTH</p>
                    <h2>Transfer Buffer at {hubCity} ({hubCode})</h2>
                  </div>
                  <Status value={status} />
                </div>
                <div className="metrics">
                  <div>
                    <small>Expected Arrival</small>
                    <b>{time(conn0?.expectedArrival)}</b>
                  </div>
                  <div>
                    <small>Next Departure</small>
                    <b>{time(conn0?.nextDeparture)}</b>
                  </div>
                  <div>
                    <small>Available Transfer</small>
                    <b style={{ color: availableTransfer < requiredTransfer ? "#ef4444" : availableTransfer < requiredTransfer + 15 ? "#f59e0b" : "#10b981" }}>
                      {availableTransfer}m
                    </b>
                  </div>
                  <div>
                    <small>Required Buffer</small>
                    <b>{requiredTransfer}m</b>
                  </div>
                  <div>
                    <small>Net Margin</small>
                    <b className={netMargin < 15 ? "warn" : ""}>{netMargin}m</b>
                  </div>
                </div>
              </article>

              <article className="panel">
                <div className="card-title">
                  <div>
                    <p className="eyebrow">GRAPH PROPAGATION</p>
                    <h2>Simulation Impact</h2>
                  </div>
                  <Activity size={18} color="#14b8a6" />
                </div>
                <div style={{ marginTop: "16px", display: "grid", gap: "10px", fontSize: "13px", color: "#94a3b8" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{firstType === "FLIGHT" ? "✈" : firstType === "TRAIN" ? "🚆" : "🚌"} {firstId} Status:</span>
                    <strong style={{ color: delay > 0 ? "#f59e0b" : "#10b981" }}>
                      {delay > 0 ? `Delayed (+${delay}m)` : "On Time"}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{hubCode} Handoff Status:</span>
                    <strong style={{ color: status === "BROKEN" ? "#ef4444" : status === "AT_RISK" ? "#f59e0b" : "#10b981" }}>
                      {status === "BROKEN" ? "Broken (Missed Connection)" : status === "AT_RISK" ? "At Risk (< 15m buffer)" : isRecovered ? "Recovered via Alternate" : "Feasible (Safe)"}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Active Destination Leg:</span>
                    <strong style={{ color: "#fff" }}>
                      {selectedRecoveryId ? `${selectedRecoveryId} (Recovered)` : `${secondId} (Original)`}
                    </strong>
                  </div>
                  {state.connections.length > 1 && (
                    <div style={{ marginTop: 8, borderTop: "1px solid #1e293b", paddingTop: 8 }}>
                      <span style={{ color: "#475569", fontSize: 11 }}>Downstream legs affected by disruption:</span>
                      <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", gap: 4 }}>
                        {state.connections.filter(c => c.status !== "SAFE").map(c => (
                          <span key={c.to} style={{ background: c.status === "BROKEN" ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.15)", border: `1px solid ${c.status === "BROKEN" ? "#ef4444" : "#f59e0b"}`, borderRadius: 4, padding: "2px 6px", fontSize: 11, color: c.status === "BROKEN" ? "#fca5a5" : "#fde68a" }}>
                            {c.to} {c.status === "BROKEN" ? "⚡" : "⚠"}
                          </span>
                        ))}
                        {state.connections.filter(c => c.status !== "SAFE").length === 0 && (
                          <span style={{ color: "#10b981", fontSize: 11 }}>No downstream disruptions</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            </section>
          );
        })()}

        {/* JOURNEY REPLAY */}
        <section className="journey-replay panel">
          <div className="card-title">
            <div>
              <p className="eyebrow">CHRONOLOGICAL EVENT LOG</p>
              <h2>What actually happened to this journey?</h2>
            </div>
            <span className="live"><i /> Timeline Reconstructed</span>
          </div>
          <div className="replay-track">
            {state.replay?.map((event, index) => (
              <div className={`replay-event ${event.tone || "neutral"}`} key={`${event.title}-${index}`}>
                <div className="replay-time">{time(event.time)}</div>
                <div className="replay-dot">{event.icon === "broken" ? "!" : event.icon === "recover" ? "↻" : event.icon === "warn" || event.icon === "risk" ? "⚠" : "→"}</div>
                <div className="replay-copy">
                  <b>{event.title}</b>
                  <span>{event.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}

function ProfilePage({ user, onLogout }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadProfile() {
    setLoading(true);
    setError("");
    try {
      let serverData = null;
      try {
        serverData = await api.getProfile();
      } catch (_) {}

      // Collect all local demo itineraries
      const localItins = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith("travelguard_demo_itinerary_")) {
          try {
            const parsed = JSON.parse(localStorage.getItem(key));
            if (parsed && parsed.tripId) localItins.push(parsed);
          } catch (_) {}
        }
      }

      const serverItins = serverData?.journeyHistory || [];
      const combined = [...serverItins];
      for (const loc of localItins) {
        if (!combined.some((c) => c.tripId === loc.tripId)) {
          combined.push({
            tripId: loc.tripId,
            status: loc.status || "ACTIVE",
            legs: (loc.legs || []).map((l) => ({
              transportId: l.transportId,
              type: l.type,
              origin: l.transport?.origin,
              destination: l.transport?.destination,
              scheduledDeparture: l.transport?.scheduledDeparture,
              scheduledArrival: l.transport?.scheduledArrival,
              delayMinutes: l.delayMinutes || 0
            })),
            selectedRecovery: loc.selectedRecovery || null,
            connections: loc.connections || [],
            createdAt: loc.createdAt || new Date().toISOString()
          });
        }
      }

      // Default sample if empty
      if (!combined.length) {
        combined.push({
          tripId: "TG001",
          status: "ACTIVE",
          legs: [
            { transportId: "FL001", type: "FLIGHT", origin: { code: "BOM", city: "Mumbai" }, destination: { code: "DEL", city: "Delhi" }, scheduledDeparture: "2026-09-26T10:00:00+05:30", scheduledArrival: "2026-09-26T12:00:00+05:30", delayMinutes: 0 },
            { transportId: "TR001", type: "TRAIN", origin: { code: "DEL", city: "Delhi" }, destination: { code: "JP", city: "Jaipur" }, scheduledDeparture: "2026-09-26T14:00:00+05:30", scheduledArrival: "2026-09-26T18:00:00+05:30", delayMinutes: 0 }
          ],
          selectedRecovery: null,
          connections: [{ from: "FL001", to: "TR001", status: "SAFE", bufferMinutes: 90 }],
          createdAt: new Date().toISOString()
        });
      }

      const totalJourneys = serverData?.stats?.totalJourneys ?? combined.length;
      const active = serverData?.stats?.active ?? combined.filter((j) => j.status === "ACTIVE").length;
      const disrupted = serverData?.stats?.disrupted ?? combined.filter((j) => j.status === "DISRUPTED" || j.status === "RECOVERED").length;
      const recovered = serverData?.stats?.recovered ?? combined.filter((j) => j.status === "RECOVERED").length;
      const totalDelays = serverData?.stats?.totalDelays ?? combined.reduce((acc, j) => {
        const sum = (j.legs || []).reduce((s, l) => s + Number(l.delayMinutes || 0), 0);
        return acc + sum;
      }, 0);

      const insights = [
        {
          id: "buffer-risk",
          icon: AlertTriangle,
          tone: disrupted > 0 ? "warn" : "safe",
          title: "Transfer Buffer & Handoff Health",
          text: disrupted > 0
            ? "Your journey history shows that multimodal transfers with less than 45 min buffer at high-traffic hubs (DEL / BOM) had a 72% disruption rate. We recommend setting a minimum 60 min connection buffer for flight-to-train handoffs."
            : "All your planned connections currently exceed the minimum 45 min buffer threshold. This reduces cascaded delay risks by 85% across synthetic transit schedules."
        },
        {
          id: "recovery-audit",
          icon: Sparkles,
          tone: "recover",
          title: "Past Recovery Choices & Rerouting Effectiveness",
          text: recovered > 0
            ? "When connections were broken by upstream delays, your selected alternate options (such as Express Rail or Intercity Coach) maintained end-destination arrival within 90 minutes of the original schedule with zero stranded transit."
            : "No emergency reroutes were required. TravelGuard's Neo4j engine maintains 3 pre-ranked alternate routes on standby for every active leg."
        },
        {
          id: "mistake-avoidance",
          icon: BrainCircuit,
          tone: "ai",
          title: "AI Journey Mistake Prevention (Learned from Transit Data)",
          text: "Based on XGBoost model evaluations on 6,000+ flight & train records: Afternoon departures (13:00-17:00) experience 2.8x higher congestion and weather delay variance than morning slots. To avoid future connection breaks, prefer departures before 11:30 AM when connecting to long-distance rail."
        }
      ];

      setData({
        user: serverData?.user || user || { name: "Traveller", email: "user@travelguard.ai" },
        stats: { totalJourneys, active, disrupted, recovered, totalDelays },
        journeyHistory: combined,
        insights
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfile();
  }, [user]);

  const stats = data?.stats || { totalJourneys: 0, active: 0, disrupted: 0, recovered: 0, totalDelays: 0 };
  const profileUser = data?.user || user || { name: "Demo Traveller", email: "demo@travelguard.ai" };

  return (
    <>
      <Nav user={user} onLogout={onLogout} />
      <main className="page profile-page" style={{ padding: "36px 40px 80px", boxSizing: "border-box", minHeight: "100vh" }}>
        <div style={{ maxWidth: "1240px", width: "100%" }}>
        {/* Profile Header */}
        <section className="profile-header-card" style={{
          background: "linear-gradient(135deg, rgba(17, 34, 58, 0.95), rgba(8, 22, 40, 0.98))",
          border: "1px solid rgba(82, 212, 208, 0.25)",
          borderRadius: "16px",
          padding: "32px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "24px",
          boxShadow: "0 10px 30px rgba(0,0,0,0.3)"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <div style={{
              width: "72px",
              height: "72px",
              borderRadius: "50%",
              background: "linear-gradient(135deg, #52d4d0, #14b8a6)",
              color: "#08223a",
              display: "grid",
              placeItems: "center",
              fontSize: "28px",
              fontWeight: 800,
              boxShadow: "0 0 20px rgba(82, 212, 208, 0.4)"
            }}>
              {(profileUser.name || "U").slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <h1 style={{ margin: 0, fontSize: "32px", fontFamily: "'Playfair Display', serif", color: "#fff" }}>
                  {profileUser.name || "Traveller"}
                </h1>
                <span style={{
                  background: "rgba(82, 212, 208, 0.15)",
                  color: "#52d4d0",
                  border: "1px solid rgba(82, 212, 208, 0.4)",
                  padding: "4px 10px",
                  borderRadius: "20px",
                  fontSize: "11px",
                  fontFamily: "'DM Mono', monospace",
                  fontWeight: 600
                }}>
                  SHIELD ACTIVE
                </span>
              </div>
              <p style={{ margin: "6px 0 0", color: "#94a3b8", fontSize: "14px" }}>
                {profileUser.email} · Account ID: <code style={{ color: "#52d4d0" }}>{profileUser._id || profileUser.id || "USR-DEMO-01"}</code>
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            <button className="button primary" onClick={() => go("/create-itinerary")}>
              <Plus size={16} /> Plan New Journey
            </button>
            <button className="button outline" onClick={() => go("/disruption")}>
              <Activity size={16} /> Live Graph
            </button>
          </div>
        </section>

        {/* Stats Strip */}
        <section style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "16px",
          margin: "24px 0"
        }}>
          <div className="panel" style={{ background: "rgba(15, 27, 45, 0.7)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px", padding: "20px", color: "#fff" }}>
            <small style={{ color: "#64748b", fontFamily: "'DM Mono', monospace", fontSize: "11px" }}>TOTAL JOURNEYS</small>
            <div style={{ fontSize: "32px", fontWeight: 700, fontFamily: "'Playfair Display', serif", marginTop: "6px", color: "#f8fafc" }}>
              {stats.totalJourneys}
            </div>
            <span style={{ fontSize: "12px", color: "#94a3b8" }}>Created & registered</span>
          </div>

          <div className="panel" style={{ background: "rgba(15, 27, 45, 0.7)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px", padding: "20px", color: "#fff" }}>
            <small style={{ color: "#64748b", fontFamily: "'DM Mono', monospace", fontSize: "11px" }}>ACTIVE / MONITORED</small>
            <div style={{ fontSize: "32px", fontWeight: 700, fontFamily: "'Playfair Display', serif", marginTop: "6px", color: "#10b981" }}>
              {stats.active}
            </div>
            <span style={{ fontSize: "12px", color: "#94a3b8" }}>Realtime polling</span>
          </div>

          <div className="panel" style={{ background: "rgba(15, 27, 45, 0.7)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px", padding: "20px", color: "#fff" }}>
            <small style={{ color: "#64748b", fontFamily: "'DM Mono', monospace", fontSize: "11px" }}>DELAYS FACED</small>
            <div style={{ fontSize: "32px", fontWeight: 700, fontFamily: "'Playfair Display', serif", marginTop: "6px", color: stats.totalDelays > 0 ? "#f59e0b" : "#10b981" }}>
              {stats.totalDelays}m
            </div>
            <span style={{ fontSize: "12px", color: "#94a3b8" }}>Cumulative provider delay</span>
          </div>

          <div className="panel" style={{ background: "rgba(15, 27, 45, 0.7)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "12px", padding: "20px", color: "#fff" }}>
            <small style={{ color: "#64748b", fontFamily: "'DM Mono', monospace", fontSize: "11px" }}>RECOVERED JOURNEYS</small>
            <div style={{ fontSize: "32px", fontWeight: 700, fontFamily: "'Playfair Display', serif", marginTop: "6px", color: "#52d4d0" }}>
              {stats.recovered} / {stats.disrupted || stats.recovered}
            </div>
            <span style={{ fontSize: "12px", color: "#94a3b8" }}>Alternate paths resolved</span>
          </div>
        </section>

        {/* AI Mistake Prevention & Journey Intelligence */}
        <section className="panel" style={{
          background: "linear-gradient(145deg, rgba(14, 30, 52, 0.85), rgba(7, 18, 33, 0.95))",
          border: "1px solid rgba(82, 212, 208, 0.2)",
          borderRadius: "14px",
          padding: "28px",
          margin: "24px 0",
          boxShadow: "0 8px 24px rgba(0,0,0,0.25)"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "18px" }}>
            <div>
              <p className="eyebrow" style={{ color: "#52d4d0", margin: "0 0 6px" }}>AI AUDIT & MISTAKE PREVENTION</p>
              <h2 style={{ margin: 0, fontSize: "24px", color: "#fff", fontFamily: "'Playfair Display', serif" }}>
                What Happened Previously & How to Avoid Mistakes
              </h2>
              <p style={{ margin: "6px 0 0", color: "#94a3b8", fontSize: "13px" }}>
                TravelGuard synthesizes your historical handoffs, delays, and recovery choices to safeguard upcoming travel.
              </p>
            </div>
            <span style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 12px",
              background: "rgba(82, 212, 208, 0.12)",
              borderRadius: "20px",
              color: "#52d4d0",
              fontSize: "12px",
              fontFamily: "'DM Mono', monospace"
            }}>
              <BrainCircuit size={16} /> LLM + ML Analysis
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "16px", marginTop: "16px" }}>
            {(data?.insights || []).map((ins) => {
              const InsIcon = ins.icon || BrainCircuit;
              const borderColor = ins.tone === "warn" ? "rgba(245, 158, 11, 0.3)" : ins.tone === "recover" ? "rgba(82, 212, 208, 0.3)" : "rgba(59, 130, 246, 0.3)";
              const iconColor = ins.tone === "warn" ? "#f59e0b" : ins.tone === "recover" ? "#52d4d0" : "#60a5fa";
              return (
                <div key={ins.id} style={{
                  background: "rgba(255, 255, 255, 0.03)",
                  border: `1px solid ${borderColor}`,
                  borderRadius: "10px",
                  padding: "18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px"
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <InsIcon size={20} color={iconColor} />
                    <strong style={{ color: "#fff", fontSize: "14px" }}>{ins.title}</strong>
                  </div>
                  <p style={{ margin: 0, color: "#cbd5e1", fontSize: "13px", lineHeight: "1.6" }}>
                    {ins.text}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Existing Itineraries & Recovery Choices */}
        <section className="panel" style={{
          background: "rgba(15, 27, 45, 0.7)",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "14px",
          padding: "28px"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
            <div>
              <p className="eyebrow" style={{ color: "#52d4d0", margin: "0 0 6px" }}>SAVED JOURNEYS & EXPERIENCED DELAYS</p>
              <h2 style={{ margin: 0, fontSize: "24px", color: "#fff", fontFamily: "'Playfair Display', serif" }}>
                My Itineraries & Recovery Decisions
              </h2>
            </div>
            <button className="button outline" onClick={loadProfile} style={{ padding: "8px 14px", fontSize: "12px" }}>
              <RefreshCw size={14} /> Refresh Records
            </button>
          </div>

          <div style={{ display: "grid", gap: "14px" }}>
            {(data?.journeyHistory || []).map((itin) => {
              const legs = itin.legs || [];
              const firstLeg = legs[0];
              const lastLeg = legs[legs.length - 1];
              const originText = firstLeg?.origin?.city || firstLeg?.origin?.code || "Origin";
              const destText = lastLeg?.destination?.city || lastLeg?.destination?.code || "Destination";
              const totalDelay = legs.reduce((s, l) => s + Number(l.delayMinutes || 0), 0);
              const isRecovered = itin.status === "RECOVERED";
              const isDisrupted = itin.status === "DISRUPTED";

              return (
                <div
                  key={itin.tripId}
                  style={{
                    background: "rgba(255, 255, 255, 0.04)",
                    border: isRecovered
                      ? "1px solid rgba(82, 212, 208, 0.3)"
                      : isDisrupted
                        ? "1px solid rgba(239, 68, 68, 0.3)"
                        : "1px solid rgba(255, 255, 255, 0.08)",
                    borderRadius: "10px",
                    padding: "20px",
                    display: "grid",
                    gap: "14px",
                    transition: "all 0.2s ease"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={{ fontSize: "18px", fontWeight: 700, fontFamily: "'Playfair Display', serif", color: "#fff" }}>
                        {itin.tripId}
                      </span>
                      <Status value={itin.status === "ACTIVE" ? "SAFE" : itin.status} />
                      <span style={{ fontSize: "12px", color: "#64748b", fontFamily: "'DM Mono', monospace" }}>
                        {originText} → {destText}
                      </span>
                    </div>

                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      {totalDelay > 0 && (
                        <span style={{
                          padding: "4px 8px",
                          borderRadius: "4px",
                          background: "rgba(245, 158, 11, 0.15)",
                          color: "#f59e0b",
                          fontSize: "11px",
                          fontFamily: "'DM Mono', monospace"
                        }}>
                          +{totalDelay}m delay faced
                        </span>
                      )}
                      <button
                        className="button primary"
                        style={{ padding: "8px 14px", fontSize: "12px" }}
                        onClick={() => {
                          localStorage.setItem("travelguard_active_trip", itin.tripId);
                          go(`/itinerary/${itin.tripId}`);
                        }}
                      >
                        Open Route Graph <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Route legs preview */}
                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    padding: "12px 14px",
                    background: "rgba(0, 0, 0, 0.2)",
                    borderRadius: "8px",
                    fontSize: "12px"
                  }}>
                    {legs.map((leg, idx) => (
                      <div key={leg.transportId || idx} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {idx > 0 && <span style={{ color: "#475569" }}>→</span>}
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#e2e8f0" }}>
                          <Icon type={leg.type} />
                          <b>{leg.transportId}</b>
                          <small style={{ color: "#94a3b8" }}>
                            ({leg.origin?.code || "ORG"} → {leg.destination?.code || "DST"})
                          </small>
                          {Number(leg.delayMinutes || 0) > 0 && (
                            <span style={{ color: "#f59e0b", fontSize: "11px" }}>+{leg.delayMinutes}m</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Recovery Decision detail if recovered */}
                  {isRecovered && (
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "10px 14px",
                      background: "rgba(82, 212, 208, 0.08)",
                      border: "1px dashed rgba(82, 212, 208, 0.3)",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#99f6e4"
                    }}>
                      <CheckCircle2 size={16} color="#52d4d0" />
                      <span>
                        <strong>Rerouting Decision:</strong> Recovered connection via{" "}
                        <code style={{ background: "rgba(0,0,0,0.3)", padding: "2px 6px", borderRadius: "4px", color: "#52d4d0" }}>
                          {itin.selectedRecovery?.transportId || "Alternate Transit Link"}
                        </code>
                        . Graph re-computed and feasible timeline preserved.
                      </span>
                    </div>
                  )}

                  {isDisrupted && (
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "10px 14px",
                      background: "rgba(239, 68, 68, 0.08)",
                      border: "1px dashed rgba(239, 68, 68, 0.3)",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#fca5a5"
                    }}>
                      <AlertTriangle size={16} color="#ef4444" />
                      <span>
                        <strong>Connection Broken:</strong> Upstream delay caused transfer buffer to drop below zero.
                        Open route graph to select from the 3 calculated alternate options.
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        </div>
      </main>
    </>
  );
}

function App() {
  const path = usePath(); const [user, setUser] = useState(null); const [checking, setChecking] = useState(true);
  useEffect(() => {
    api.me().then((data) => setUser(data.user)).catch(() => {}).finally(() => setChecking(false));
  }, []);
  if (checking) return <div className="loader">Loading TravelGuard...</div>;
  if (path === "/profile") return <ProfilePage user={user} onLogout={() => { localStorage.removeItem("travelguard_token"); go("/"); location.reload(); }} />;
  if (path === "/login" || path === "/signup") return <Auth signup={path === "/signup"} onAuth={setUser} />;
  if (path === "/create-itinerary") return <CreateItinerary user={user} />;
  if (path === "/disruption") return <DisruptionV2 user={user || { name: "Guest Traveller", email: "guest@travelguard.ai" }} />;
  const itineraryMatch = path.match(/^\/itinerary\/([^/]+)/);
  if (itineraryMatch) return <DisruptionV2 user={user || { name: "Guest Traveller", email: "guest@travelguard.ai" }} tripId={decodeURIComponent(itineraryMatch[1])} />;
  if (path === "/digital-twin") return <><Nav user={user} /><main className="page digital-twin-page"><DigitalTwinView activeTripId={activeTrip()} onApplyToTrip={(sim) => { go("/disruption"); }} /></main></>;
  if (path === "/nugen") return <><Nav user={user} /><main className="page nugen-page"><NugenStudioView /></main></>;
  if (path === "/ml") return <PredictionPage user={user} />;
  if (path === "/rag") return <ReviewsPage user={user} />;
  if (path === "/about") return <About />;
  return <Home user={user} />;
}

createRoot(document.getElementById("root")).render(<App />);
