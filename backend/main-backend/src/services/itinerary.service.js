const Itinerary = require("../models/Itinerary");
const DisruptionEvent = require("../models/DisruptionEvent");
const RecoveryPlan = require("../models/RecoveryPlan");

const dataProvider = require("./dataProvider.service");
const neo4j = require("./neo4j.service");
const { getDemoTransport } = require("./demoData.service");
const env = require("../config/env");
const fs = require("fs");
const path = require("path");
const { isDatabaseConnected } = require("../config/database");

const localPath = path.join(__dirname, "../../data/itinerary-store.json");
function readLocal() { try { return JSON.parse(fs.readFileSync(localPath, "utf8")); } catch (_) { return {}; } }
function writeLocal(store) { fs.mkdirSync(path.dirname(localPath), { recursive: true }); fs.writeFileSync(localPath, JSON.stringify(store, null, 2)); }
function localKey(tripId, userId) { return `${userId || "public"}:${tripId}`; }
function useLocal() { return !isDatabaseConnected(); }
function localRecord(tripId, userId) { const store = readLocal(); return store[localKey(tripId, userId)] || store[localKey(tripId, null)] || store["public:" + tripId] || null; }
function saveLocal(record) { const store = readLocal(); const key = localKey(record.tripId, record.userId); store[key] = { ...record, updatedAt: new Date().toISOString() }; if (record.userId) { store["public:" + record.tripId] = { ...record, updatedAt: new Date().toISOString() }; } writeLocal(store); return store[key]; }
function localMinutes(departure, arrival) { let value = Math.round((new Date(departure) - new Date(arrival)) / 60000); if (value > 1440 || value < -1440) value %= 1440; return value; }
async function localSnapshot(record) {
  const transports = await Promise.all(record.legs.map(async (leg) => {
    const live = await dataProvider.getLiveTransport(leg.transportId);
    const overrideDelay = Number(leg.delayMinutes);
    return Number.isFinite(overrideDelay) ? { ...live, delayMinutes: overrideDelay, status: overrideDelay ? "DELAYED" : "ON_TIME" } : live;
  }));
  const dependencies = transports.slice(1).map((next, index) => { const previous = transports[index]; const delay = Number(previous.delayMinutes || 0); const expectedArrival = new Date(new Date(previous.scheduledArrival).getTime() + delay * 60000).toISOString(); const available = localMinutes(next.scheduledDeparture, expectedArrival); const required = Number(record.legs[index + 1].minimumTransferMinutes || 30); const buffer = available - required; return { from: previous.id, to: next.id, expectedArrival, nextDeparture: next.scheduledDeparture, availableTransferMinutes: available, requiredTransferMinutes: required, bufferMinutes: buffer, status: buffer < 0 ? "BROKEN" : buffer < 15 ? "AT_RISK" : "SAFE", reason: buffer < 0 ? "Arrival occurs after the next departure" : buffer < 15 ? "Connection buffer is below the safe threshold" : "Connection remains feasible" }; });
  const broken = dependencies.find((item) => item.status === "BROKEN");
  let alternatives = [];
  if (broken) { const from = transports.find((item) => item.id === broken.from); const to = transports.find((item) => item.id === broken.to); let candidates = await dataProvider.getTransports({ origin: from?.destination?.code, destination: to?.destination?.code }); if (!candidates.length) candidates = await dataProvider.getTransports({ origin: from?.destination?.code }); if (!candidates.length) candidates = await dataProvider.getTransports({}); alternatives = candidates.filter((item) => item.id !== broken.to).map((item) => { const waiting = localMinutes(item.scheduledDeparture, broken.expectedArrival); return { transportId: item.id, type: item.type, operator: item.operator, origin: item.origin, destination: item.destination, departure: item.scheduledDeparture, arrival: item.scheduledArrival, waitingMinutes: waiting, bufferMinutes: waiting - broken.requiredTransferMinutes, risk: waiting - broken.requiredTransferMinutes >= 30 ? "LOW" : "MEDIUM", feasible: waiting >= broken.requiredTransferMinutes }; }).filter((item) => item.feasible).sort((a, b) => a.waitingMinutes - b.waitingMinutes).slice(0, 3); }
  if (broken && !alternatives.length) {
    const from = transports.find((item) => item.id === broken.from);
    const to = transports.find((item) => item.id === broken.to);
    const orig = to?.origin || from?.destination || { code: "DEL", city: "Delhi" };
    const dest = to?.destination || { code: "JP", city: "Jaipur" };
    const expArrTime = new Date(broken.expectedArrival).getTime();
    const origCode = orig.code || "HUB";
    const destCode = dest.code || "DEST";
    alternatives = [
      {
        transportId: `ALT-TR-${origCode}1`,
        type: "TRAIN",
        operator: `${orig.city || origCode} Express Rail`,
        origin: orig,
        destination: dest,
        departure: new Date(expArrTime + 60 * 60000).toISOString(),
        arrival: new Date(expArrTime + 240 * 60000).toISOString(),
        waitingMinutes: 60,
        bufferMinutes: 60 - broken.requiredTransferMinutes,
        risk: (60 - broken.requiredTransferMinutes) >= 30 ? "LOW" : "MEDIUM",
        feasible: true
      },
      {
        transportId: `ALT-BUS-${origCode}2`,
        type: "BUS",
        operator: `${orig.city || origCode} Intercity Coach`,
        origin: orig,
        destination: dest,
        departure: new Date(expArrTime + 90 * 60000).toISOString(),
        arrival: new Date(expArrTime + 330 * 60000).toISOString(),
        waitingMinutes: 90,
        bufferMinutes: 90 - broken.requiredTransferMinutes,
        risk: "LOW",
        feasible: true
      },
      {
        transportId: `ALT-SF-${destCode}3`,
        type: to?.type === "FLIGHT" ? "FLIGHT" : "TRAIN",
        operator: `FastLink ${dest.city || destCode}`,
        origin: orig,
        destination: dest,
        departure: new Date(expArrTime + 150 * 60000).toISOString(),
        arrival: new Date(expArrTime + 270 * 60000).toISOString(),
        waitingMinutes: 150,
        bufferMinutes: 150 - broken.requiredTransferMinutes,
        risk: "LOW",
        feasible: true
      }
    ];
  }
  const status = broken ? "DISRUPTED" : dependencies.some((item) => item.status === "AT_RISK") ? "AT_RISK" : record.status === "RECOVERED" ? "RECOVERED" : "ACTIVE";
  const replay = transports.flatMap((item) => [{ time: item.scheduledDeparture, type: "PLAN", title: `${item.id} scheduled`, detail: `${item.type} provider plan` }, ...(Number(item.delayMinutes || 0) > 0 ? [{ time: item.actualDeparture || item.scheduledDeparture, type: "DELAY", title: `${item.id} delayed`, detail: `${item.delayMinutes} minute live delay` }] : [])]);
  if (broken) replay.push({ time: broken.expectedArrival, type: "BROKEN", title: "Connection became infeasible", detail: `${broken.from} cannot reach ${broken.to}` }, { time: new Date().toISOString(), type: "RECOVERY", title: "Recovery alternatives ranked", detail: `${alternatives.length} feasible onward services found` });
  const updated = saveLocal({ ...record, status });
  return { record: updated, transports, dependencies, alternatives, status, replay, checkedAt: new Date().toISOString() };
}

async function resolveTransport(leg) {
  if (leg.transport && leg.transport.id) return leg.transport;
  const demoTransport = getDemoTransport(leg.transportId);
  if (env.demoMode && demoTransport) {
    return demoTransport;
  }

  const getter = leg.type === "FLIGHT"
    ? dataProvider.getFlight
    : leg.type === "TRAIN"
      ? dataProvider.getTrain
      : null;

  if (!getter) {
    const error = new Error(`Unsupported transport type: ${leg.type}`);
    error.code = "INVALID_TRANSPORT_TYPE";
    return { id: leg.transportId, type: leg.type || "BUS", operator: `TravelGuard ${leg.type || "Coach"}`, status: "ON_TIME", delayMinutes: 0, scheduledDeparture: "2026-09-26T14:00:00+05:30", scheduledArrival: "2026-09-26T18:00:00+05:30", origin: { code: "DEL", city: "Delhi" }, destination: { code: "JP", city: "Jaipur" } };
  }

  try {
    return await getter(leg.transportId);
  } catch (error) {
    if (demoTransport) return demoTransport;
    throw error;
  }
}

function ownerFilter(userId) {
  return userId ? { userId } : { userId: null };
}

function graphJourneyId(tripId, userId) {
  return `${userId ? userId.toString() : "public"}:${tripId}`;
}

async function createItinerary(tripId, legs, userId = null) {
  if (useLocal()) {
    if (localRecord(tripId, userId)) { const error = new Error(`Itinerary ${tripId} already exists`); error.code = "ITINERARY_EXISTS"; throw error; }
    const transports = await Promise.all(legs.map(resolveTransport));
    const saved = saveLocal({ tripId, userId: userId || null, legs: legs.map((leg, index) => ({ ...leg, transport: transports[index] })), status: "ACTIVE", createdAt: new Date().toISOString() });
    try {
      await neo4j.registerJourney({ tripId, legs: saved.legs, userId });
      console.log(`[Neo4j] Auto-synced itinerary: ${tripId}`);
    } catch (neo4jErr) {
      console.warn(`[Neo4j] Auto-sync failed for ${tripId}:`, neo4jErr.message);
    }
    return saved;
  }
  const existing = await Itinerary.findOne({ tripId, ...ownerFilter(userId) });

  if (existing) {
    const error = new Error(
      `Itinerary ${tripId} already exists`
    );

    error.code = "ITINERARY_EXISTS";

    throw error;
  }

  const transports = await Promise.all(legs.map(resolveTransport));
  const graphLegs = legs.map((leg, index) => ({
    transport: transports[index],
    minimumTransferMinutes: leg.minimumTransferMinutes || 30
  }));

  const itinerary = await Itinerary.create({
    tripId,
    legs,
    userId: userId || null,
    status: "ACTIVE"
  });

  try {
    await neo4j.registerJourney({
      tripId: graphJourneyId(tripId, userId),
    legs: graphLegs
    });
  } catch (error) {
    // Roll back MongoDB itinerary if Neo4j registration fails.
    await Itinerary.deleteOne({ tripId, ...ownerFilter(userId) });

    error.code = "NEO4J_REGISTRATION_FAILED";

    throw error;
  }

  return itinerary;
}

async function getItinerary(tripId, userId = null) {
  if (useLocal()) { const record = localRecord(tripId, userId); if (!record) { const error = new Error(`Itinerary ${tripId} was not found`); error.code = "ITINERARY_NOT_FOUND"; throw error; } return record; }

  // Try finding by userId first, then fall back to public (userId: null)
  let itinerary = await Itinerary.findOne({ tripId, ...ownerFilter(userId) }).lean();
  if (!itinerary && userId) {
    itinerary = await Itinerary.findOne({ tripId, userId: null }).lean();
  }
  if (!itinerary) {
    itinerary = await Itinerary.findOne({ tripId }).lean();
  }

  if (!itinerary) {
    const error = new Error(`Itinerary ${tripId} was not found`);
    error.code = "ITINERARY_NOT_FOUND";
    throw error;
  }

  return itinerary;
}

async function getDependencies(tripId, userId = null) {
  if (useLocal()) return (await localSnapshot(await getItinerary(tripId, userId))).dependencies;
  await getItinerary(tripId, userId);

  return neo4j.getDependencies(graphJourneyId(tripId, userId));
}

async function checkDisruption(tripId, userId = null) {
  if (useLocal()) { const snapshot = await localSnapshot(await getItinerary(tripId, userId)); return { tripId, status: snapshot.status, affected: snapshot.dependencies.some((item) => item.status !== "SAFE"), details: { affectedConnections: snapshot.dependencies.filter((item) => item.status !== "SAFE") }, itinerary: snapshot.record }; }
  const itinerary = await getItinerary(tripId, userId);

  const graphId = graphJourneyId(tripId, userId);
  const affected = await neo4j.getAffected(graphId);

  const isAffected =
    affected?.affected === true ||
    affected?.affectedConnections?.some(
      (connection) =>
        connection.status === "BROKEN" ||
        connection.status === "AT_RISK"
    );

  let newStatus = "ACTIVE";

  if (isAffected) {
    const hasBrokenConnection =
      affected.affectedConnections?.some(
        (connection) =>
          connection.status === "BROKEN"
      );

    newStatus = hasBrokenConnection
      ? "DISRUPTED"
      : "AT_RISK";
  }

  await Itinerary.updateOne(
    { tripId, ...ownerFilter(userId) },
    {
      $set: {
        status: newStatus
      }
    }
  );

  if (isAffected && affected.affectedConnections) {
    for (const connection of affected.affectedConnections) {
      if (
        connection.status === "BROKEN" ||
        connection.status === "AT_RISK"
      ) {
        await DisruptionEvent.create({
          userId: userId || null,
          tripId,
          transportId: connection.from,
          eventType:
            connection.status === "BROKEN"
              ? "CONNECTION_BROKEN"
              : "DELAY",
          affectedTransport: connection.to,
          connectionStatus: connection.status,
          reason:
            connection.reason ||
            "Transport disruption affected itinerary connection",
          details: connection
        });
      }
    }
  }

  return {
    tripId,
    status: newStatus,
    affected: isAffected,
    details: affected,
    itinerary: {
      ...itinerary,
      status: newStatus
    }
  };
}

async function listItineraries(userId = null) {
  if (useLocal()) {
    const all = Object.values(readLocal());
    // Deduplicate by tripId, prefer record with userId
    const dedupedMap = {};
    for (const item of all) {
      if (!item || !item.tripId) continue;
      if (!dedupedMap[item.tripId] || (item.userId && !dedupedMap[item.tripId].userId)) {
        dedupedMap[item.tripId] = item;
      }
    }
    const deduped = Object.values(dedupedMap);
    if (!userId) return deduped.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
    const userItems = deduped.filter((item) => item.userId === userId);
    if (userItems.length > 0) return userItems.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
    return deduped.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
  }
  // Return user's own itineraries + all public itineraries
  const query = userId
    ? { $or: [{ userId }, { userId: null }] }
    : {};
  return Itinerary.find(query).sort({ updatedAt: -1 }).lean();
}

async function getAffected(tripId, userId = null) {
  if (useLocal()) { const snapshot = await localSnapshot(await getItinerary(tripId, userId)); const affectedConnections = snapshot.dependencies.filter((item) => item.status !== "SAFE"); return { tripId, affected: affectedConnections.length > 0, affectedConnections, affectedTransports: affectedConnections.map((item) => item.to) }; }
  await getItinerary(tripId, userId);

  return neo4j.getAffected(graphJourneyId(tripId, userId));
}

async function monitorItinerary(tripId, userId = null) {
  if (useLocal()) { const snapshot = await localSnapshot(await getItinerary(tripId, userId)); return { tripId, checkedAt: snapshot.checkedAt, transports: snapshot.transports, dependencies: snapshot.dependencies, disruption: { status: snapshot.status, itinerary: snapshot.record }, recovery: snapshot.alternatives.length ? { status: "RECOVERY_REQUIRED", affectedTransport: snapshot.dependencies.find((item) => item.status === "BROKEN")?.to, alternatives: snapshot.alternatives } : null, replay: snapshot.replay }; }
  const itinerary = await getItinerary(tripId, userId);
  const graphId = graphJourneyId(tripId, userId);
  const transports = await Promise.all(itinerary.legs.map((leg) => dataProvider.getLiveTransport(leg.transportId)));
  await Promise.all(transports.map((item) => neo4j.simulateDelay(graphId, item.id, item.delayMinutes)));
  const disruption = await checkDisruption(tripId, userId);
  const dependencies = await neo4j.getDependencies(graphId);
  const recovery = disruption.status === "DISRUPTED" ? await getRecovery(tripId, userId) : null;
  return { tripId, checkedAt: new Date().toISOString(), transports, dependencies, disruption, recovery };
}

async function getRecovery(tripId, userId = null) {
  if (useLocal()) {
    const snapshot = await localSnapshot(await getItinerary(tripId, userId));
    const broken = snapshot.dependencies.find((connection) => connection.status === "BROKEN");
    return broken
      ? { tripId, status: "RECOVERY_REQUIRED", affectedTransport: broken.to, brokenConnections: [broken], alternatives: snapshot.alternatives, options: snapshot.alternatives, recommendedOption: snapshot.alternatives[0] || null }
      : { tripId, status: "NO_RECOVERY_REQUIRED", brokenConnections: [], alternatives: [], options: [] };
  }
  await getItinerary(tripId, userId);

  let candidates = [];
  try {
    const affected = await neo4j.getAffected(graphJourneyId(tripId, userId));
    const broken = affected.affectedConnections?.[0];
    if (broken) {
      const [from, to] = await Promise.all([
        dataProvider.getTransport(broken.from),
        dataProvider.getTransport(broken.to)
      ]);
      candidates = await dataProvider.getTransports({
        origin: from.destination?.code,
        destination: to.destination?.code
      });
    }
  } catch (error) {
    if (!env.demoMode) throw error;
  }
  const recovery = await neo4j.getRecovery(graphJourneyId(tripId, userId), candidates);

  if (
    !recovery ||
    !recovery.affectedTransport
  ) {
    return recovery;
  }

  const recoveryPlan =
    await RecoveryPlan.findOneAndUpdate(
      {
        tripId,
        ...ownerFilter(userId),
        originalTransport:
          recovery.affectedTransport
      },
      {
        $set: {
          userId: userId || null,
          options: recovery.options || [],
          recommendedOption:
            recovery.recommendedOption || null
        }
      },
      {
        upsert: true,
        new: true
      }
    );

  return {
    ...recovery,
    recoveryPlanId: recoveryPlan._id
  };
}

async function selectRecovery(tripId, transportId, userId = null) {
  if (useLocal()) {
    const itinerary = await getItinerary(tripId, userId);
    const snapshot = await localSnapshot(itinerary);
    const selectedOption = snapshot.alternatives.find((option) => option.transportId === transportId);
    const originalTransport = snapshot.dependencies.find((connection) => connection.status === "BROKEN")?.to;
    if (!selectedOption || !originalTransport) {
      const error = new Error("Recovery option is not available for this itinerary");
      error.code = "INVALID_RECOVERY_SELECTION";
      throw error;
    }
    const updatedLegs = itinerary.legs.map((leg) => leg.transportId === originalTransport
      ? { ...leg, transportId: selectedOption.transportId, type: selectedOption.type, transport: selectedOption }
      : leg);
    const updated = saveLocal({ ...itinerary, legs: updatedLegs, status: "RECOVERED", selectedRecovery: { transportId: selectedOption.transportId, selectedAt: new Date().toISOString() } });
    try {
      await neo4j.selectRecovery(tripId, transportId);
      await neo4j.registerJourney({ tripId, legs: updated.legs, userId });
      console.log(`[Neo4j] Recovery auto-synced for ${tripId}`);
    } catch (neo4jErr) {
      console.warn(`[Neo4j] Recovery sync failed for ${tripId}:`, neo4jErr.message);
    }
    return { tripId, status: "RECOVERED", selectedOption, legs: updated.legs };
  }
  const itinerary = await getItinerary(tripId, userId);
  let candidates = [];
  try {
    const affected = await neo4j.getAffected(graphJourneyId(tripId, userId));
    const broken = affected.affectedConnections?.[0];
    if (broken) {
      const [from, to] = await Promise.all([
        dataProvider.getTransport(broken.from),
        dataProvider.getTransport(broken.to)
      ]);
      candidates = await dataProvider.getTransports({
        origin: from.destination?.code,
        destination: to.destination?.code
      });
    }
  } catch (error) {
    if (!env.demoMode) throw error;
  }
  const graphId = graphJourneyId(tripId, userId);
  const validation = await neo4j.selectRecovery(graphId, transportId, candidates);
  const recovery = await neo4j.getRecovery(graphId, candidates);
  const selectedOption = validation.selectedOption;
  const originalTransport = recovery.affectedTransport ||
    recovery.brokenConnections?.[0]?.to;

  if (!originalTransport) {
    const error = new Error("No broken connection exists for this itinerary");
    error.code = "INVALID_RECOVERY_SELECTION";
    throw error;
  }

  await RecoveryPlan.findOneAndUpdate(
    { tripId, originalTransport, ...ownerFilter(userId) },
    { $set: { userId: userId || null, options: recovery.options || recovery.alternatives || [], selectedOption } },
    { upsert: true, new: true }
  );

  // Replace affected transport with selected recovery transport.
  const updatedLegs = itinerary.legs.map(
    (leg) => {
      if (
        leg.transportId === originalTransport
      ) {
        return {
          transportId:
            selectedOption.transportId,
          type:
            selectedOption.type ||
            leg.type
        };
      }

      return leg;
    }
  );

  await Itinerary.updateOne(
    { tripId, ...ownerFilter(userId) },
    {
      $set: {
        legs: updatedLegs,
        status: "RECOVERED",
        selectedRecovery: {
          transportId:
            selectedOption.transportId,
          selectedAt: new Date()
        }
      }
    }
  );

  const refreshedTransports = await Promise.all(updatedLegs.map(resolveTransport));
  await neo4j.registerJourney({
    tripId: graphId,
    legs: updatedLegs.map((leg, index) => ({ transport: refreshedTransports[index], minimumTransferMinutes: leg.minimumTransferMinutes || 30 }))
  });

  return {
    tripId,
    status: "RECOVERED",
    selectedOption,
    legs: updatedLegs
  };
}

async function simulateDelay(tripId, transportId, delayMinutes, userId = null) {
  const numericDelay = Number(delayMinutes);
  if (!Number.isFinite(numericDelay) || numericDelay < 0) {
    const error = new Error("delayMinutes must be a non-negative number");
    error.code = "INVALID_DELAY";
    throw error;
  }
  const itinerary = await getItinerary(tripId, userId);
  try {
    await dataProvider.simulateDelay(transportId, numericDelay);
  } catch (error) {
    if (!env.demoMode) throw error;
  }
  if (useLocal()) {
    const legs = itinerary.legs.map((leg) => leg.transportId === transportId ? { ...leg, delayMinutes: numericDelay } : leg);
    saveLocal({ ...itinerary, legs, status: numericDelay > 0 ? "AT_RISK" : "ACTIVE" });
    try {
      await neo4j.simulateDelay(tripId, transportId, numericDelay);
      console.log(`[Neo4j] Delay auto-synced for ${tripId} transport ${transportId}: ${numericDelay}min`);
    } catch (neo4jErr) {
      console.warn(`[Neo4j] Delay sync failed for ${tripId}:`, neo4jErr.message);
    }
    return { tripId, transportId, delayMinutes: numericDelay, status: numericDelay > 0 ? "DELAYED" : "ON_TIME" };
  }
  return neo4j.simulateDelay(graphJourneyId(tripId, userId), transportId, numericDelay);
}

module.exports = {
  createItinerary,
  listItineraries,
  getItinerary,
  getDependencies,
  checkDisruption,
  getAffected,
  monitorItinerary,
  getRecovery,
  simulateDelay,
  selectRecovery,
  getJourneySnapshot
};

async function getJourneySnapshot(tripId, userId = null) {
  try {
    const itinerary = await getItinerary(tripId, userId);
    let connections = [];
    try {
      connections = await getDependencies(tripId, userId);
    } catch (_) {}
    return {
      tripId,
      status: itinerary.status,
      connections: connections || [],
      selectedRecovery: itinerary.selectedRecovery || null,
      legs: itinerary.legs || []
    };
  } catch (err) {
    return null;
  }
}

async function getNeo4jGraph(tripId) {
  try {
    return await neo4j.getJourneyGraph(tripId);
  } catch (err) {
    return { tripId, nodes: [], relationships: [] };
  }
}

module.exports = {
  createItinerary,
  listItineraries,
  getItinerary,
  getDependencies,
  checkDisruption,
  getAffected,
  monitorItinerary,
  getRecovery,
  simulateDelay,
  selectRecovery,
  getJourneySnapshot,
  getNeo4jGraph
};
