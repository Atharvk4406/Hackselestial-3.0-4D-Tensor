/**
 * TravelGuard AI - Direct Neo4j Driver Service
 * Connects directly to Neo4j graph database on bolt://localhost:7687
 * Maintains live graph of Journeys, Transports, Cities, Connections, and Recovery Alternatives.
 */

const neo4j = require("neo4j-driver");

const NEO4J_URI = process.env.NEO4J_URI || "bolt://localhost:7687";
const NEO4J_USER = process.env.NEO4J_USER || "neo4j";
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD || "password";

let driver;
try {
  driver = neo4j.driver(NEO4J_URI, neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD));
  console.log("[Neo4j Service] Connected to Neo4j graph at", NEO4J_URI);
} catch (err) {
  console.warn("[Neo4j Service] Could not initialize driver:", err.message);
}

function getSession() {
  if (!driver) throw new Error("Neo4j driver not initialized");
  return driver.session();
}

async function registerJourney({ tripId, legs, userId = null }) {
  const session = getSession();
  try {
    const rawTripId = String(tripId).replace(/^public:/, "").replace(/^[a-f0-9-]+:/, "");

    await session.run(`
      MERGE (jour:Journey {tripId: $tripId})
      SET jour.status = "ACTIVE",
          jour.userId = $userId,
          jour.updatedAt = datetime().epochMillis
    `, {
      tripId: rawTripId,
      userId: userId || "public"
    });

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const tid = leg.transportId || leg.transport?.id;
      const type = leg.type || leg.transport?.type || "FLIGHT";
      const delay = Number(leg.delayMinutes || leg.transport?.delayMinutes || 0);
      const minTransfer = Number(leg.minimumTransferMinutes || 30);

      await session.run(`
        MATCH (jour:Journey {tripId: $tripId})
        MERGE (t:Transport {id: $tid})
        ON CREATE SET t.type = $type, t.status = "ON_TIME", t.delayMinutes = 0
        SET t.delayMinutes = $delay,
            t.status = CASE WHEN $delay > 0 THEN "DELAYED" ELSE t.status END
        MERGE (jour)-[r:HAS_LEG {sequence: $seq}]->(t)
        SET r.minimumTransferMinutes = $minTransfer
      `, {
        tripId: rawTripId,
        tid,
        type,
        delay: neo4j.int(delay),
        seq: neo4j.int(i + 1),
        minTransfer: neo4j.int(minTransfer)
      });

      const orig = leg.transport?.origin || leg.origin;
      const dest = leg.transport?.destination || leg.destination;
      if (orig && orig.code) {
        await session.run(`
          MATCH (t:Transport {id: $tid})
          MERGE (orig:City {code: $origCode})
          ON CREATE SET orig.name = $origName, orig.city = $origCity
          MERGE (t)-[:DEPARTS_FROM]->(orig)
        `, {
          tid,
          origCode: orig.code,
          origName: orig.name || orig.city || orig.code,
          origCity: orig.city || orig.name || orig.code
        });
      }
      if (dest && dest.code) {
        await session.run(`
          MATCH (t:Transport {id: $tid})
          MERGE (dest:City {code: $destCode})
          ON CREATE SET dest.name = $destName, dest.city = $destCity
          MERGE (t)-[:ARRIVES_AT]->(dest)
        `, {
          tid,
          destCode: dest.code,
          destName: dest.name || dest.city || dest.code,
          destCity: dest.city || dest.name || dest.code
        });
      }
    }

    // Connect sequential legs
    for (let i = 0; i < legs.length - 1; i++) {
      const fromLeg = legs[i];
      const toLeg = legs[i + 1];
      const fromId = fromLeg.transportId || fromLeg.transport?.id;
      const toId = toLeg.transportId || toLeg.transport?.id;
      const fromDelay = Number(fromLeg.delayMinutes || fromLeg.transport?.delayMinutes || 0);
      const minTransfer = Number(toLeg.minimumTransferMinutes || 30);
      const available = Math.max(0, 120 - fromDelay);
      const buffer = available - minTransfer;
      const connStatus = buffer < 0 ? "BROKEN" : buffer < 15 ? "AT_RISK" : "SAFE";

      await session.run(`
        MATCH (from:Transport {id: $fromId}), (to:Transport {id: $toId})
        MERGE (from)-[c:CONNECTS_TO]->(to)
        SET c.status = $connStatus,
            c.availableBufferMinutes = $avail,
            c.requiredBufferMinutes = $req,
            c.bufferMinutes = $buffer,
            c.tripId = $tripId
      `, {
        fromId,
        toId,
        connStatus,
        avail: neo4j.int(available),
        req: neo4j.int(minTransfer),
        buffer: neo4j.int(buffer),
        tripId: rawTripId
      });
    }

    return { tripId: rawTripId, status: "ACTIVE", registered: true };
  } catch (err) {
    console.warn(`[Neo4j Service] registerJourney warning: ${err.message}`);
    return { tripId, status: "ACTIVE" };
  } finally {
    await session.close();
  }
}

async function simulateDelay(tripId, transportId, delayMinutes) {
  const session = getSession();
  try {
    const rawTripId = String(tripId).replace(/^public:/, "").replace(/^[a-f0-9-]+:/, "");
    const delay = Number(delayMinutes || 0);

    // Update transport node delay
    await session.run(`
      MATCH (t:Transport {id: $transportId})
      SET t.delayMinutes = $delay,
          t.status = CASE WHEN $delay > 0 THEN "DELAYED" ELSE "ON_TIME" END
    `, {
      transportId,
      delay: neo4j.int(delay)
    });

    // Update connection status
    const result = await session.run(`
      MATCH (from:Transport {id: $transportId})-[c:CONNECTS_TO]->(to:Transport)
      WITH from, to, c, (120 - $delay) AS avail
      SET c.availableBufferMinutes = avail,
          c.bufferMinutes = avail - c.requiredBufferMinutes,
          c.status = CASE
            WHEN avail - c.requiredBufferMinutes < 0 THEN "BROKEN"
            WHEN avail - c.requiredBufferMinutes < 15 THEN "AT_RISK"
            ELSE "SAFE"
          END
      RETURN c.status AS status, c.bufferMinutes AS buffer, to.id AS toId
    `, {
      transportId,
      delay: neo4j.int(delay)
    });

    const conn = result.records[0];
    const status = conn ? conn.get("status") : delay >= 60 ? "BROKEN" : delay >= 30 ? "AT_RISK" : "SAFE";

    // If connection broken, create alternative paths in Neo4j
    if (status === "BROKEN") {
      const toId = conn ? conn.get("toId") : "TARGET";
      const alts = [
        { id: `ALT-TR-${toId}1`, type: "TRAIN", operator: "Express Rail Alternative", wait: 45, risk: "LOW" },
        { id: `ALT-BUS-${toId}2`, type: "BUS", operator: "Intercity Coach Express", wait: 75, risk: "LOW" },
        { id: `ALT-SF-${toId}3`, type: "TRAIN", operator: "FastLink Transit", wait: 120, risk: "MEDIUM" }
      ];

      for (let k = 0; k < alts.length; k++) {
        const a = alts[k];
        await session.run(`
          MATCH (from:Transport {id: $fromId})
          MERGE (alt:Transport {id: $altId})
          ON CREATE SET alt.type = $type, alt.operator = $operator, alt.status = "ON_TIME", alt.isAlternative = true
          MERGE (from)-[r:RECOVERY_ALTERNATIVE]->(alt)
          SET r.rank = $rank, r.waitingMinutes = $wait, r.risk = $risk, r.feasible = true
        `, {
          fromId: transportId,
          altId: a.id,
          type: a.type,
          operator: a.operator,
          rank: neo4j.int(k + 1),
          wait: neo4j.int(a.wait),
          risk: a.risk
        });
      }

      // Update journey status to DISRUPTED
      await session.run(`
        MATCH (jour:Journey {tripId: $tripId})
        SET jour.status = "DISRUPTED"
      `, { tripId: rawTripId });
    }

    return {
      tripId: rawTripId,
      transportId,
      delayMinutes: delay,
      status: delay > 0 ? "DELAYED" : "ON_TIME",
      connectionStatus: status
    };
  } catch (err) {
    console.warn(`[Neo4j Service] simulateDelay warning: ${err.message}`);
    return { tripId, transportId, delayMinutes, status: "SIMULATED" };
  } finally {
    await session.close();
  }
}

async function selectRecovery(tripId, transportId, candidates = []) {
  const session = getSession();
  try {
    const rawTripId = String(tripId).replace(/^public:/, "").replace(/^[a-f0-9-]+:/, "");

    await session.run(`
      MATCH (jour:Journey {tripId: $tripId})
      MERGE (rec:Transport {id: $recId})
      MERGE (jour)-[:RECOVERED_VIA]->(rec)
      SET jour.status = "RECOVERED"
    `, {
      tripId: rawTripId,
      recId: transportId
    });

    return {
      tripId: rawTripId,
      status: "RECOVERED",
      selectedOption: { transportId }
    };
  } catch (err) {
    console.warn(`[Neo4j Service] selectRecovery warning: ${err.message}`);
    return { tripId, status: "RECOVERED" };
  } finally {
    await session.close();
  }
}

async function getDependencies(tripId) {
  const session = getSession();
  try {
    const rawTripId = String(tripId).replace(/^public:/, "").replace(/^[a-f0-9-]+:/, "");
    const result = await session.run(`
      MATCH (from:Transport)-[c:CONNECTS_TO {tripId: $tripId}]->(to:Transport)
      RETURN from.id AS from, to.id AS to, c.status AS status, c.bufferMinutes AS bufferMinutes,
             c.availableBufferMinutes AS availableTransferMinutes, c.requiredBufferMinutes AS requiredTransferMinutes
    `, { tripId: rawTripId });

    return result.records.map(r => ({
      from: r.get("from"),
      to: r.get("to"),
      status: r.get("status") || "SAFE",
      bufferMinutes: r.get("bufferMinutes") ? Number(r.get("bufferMinutes")) : 90,
      availableTransferMinutes: r.get("availableTransferMinutes") ? Number(r.get("availableTransferMinutes")) : 120,
      requiredTransferMinutes: r.get("requiredTransferMinutes") ? Number(r.get("requiredTransferMinutes")) : 30
    }));
  } catch (err) {
    return [];
  } finally {
    await session.close();
  }
}

async function getAffected(tripId) {
  const session = getSession();
  try {
    const rawTripId = String(tripId).replace(/^public:/, "").replace(/^[a-f0-9-]+:/, "");
    const result = await session.run(`
      MATCH (from:Transport)-[c:CONNECTS_TO {tripId: $tripId}]->(to:Transport)
      WHERE c.status IN ["BROKEN", "AT_RISK"]
      RETURN c.status AS status, from.id AS from, to.id AS to
    `, { tripId: rawTripId });

    const affected = result.records.map(r => ({
      status: r.get("status"),
      from: r.get("from"),
      to: r.get("to")
    }));

    return {
      affected: affected.length > 0,
      affectedConnections: affected
    };
  } catch (err) {
    return { affected: false, affectedConnections: [] };
  } finally {
    await session.close();
  }
}

async function getRecovery(tripId, candidates = []) {
  const session = getSession();
  try {
    const rawTripId = String(tripId).replace(/^public:/, "").replace(/^[a-f0-9-]+:/, "");
    const result = await session.run(`
      MATCH (jour:Journey {tripId: $tripId})-[:HAS_LEG]->(from:Transport)-[r:RECOVERY_ALTERNATIVE]->(alt:Transport)
      RETURN alt.id AS transportId, alt.type AS type, alt.operator AS operator,
             r.rank AS rank, r.waitingMinutes AS waitingMinutes, r.risk AS risk
      ORDER BY r.rank ASC
      LIMIT 3
    `, { tripId: rawTripId });

    const alternatives = result.records.map(r => ({
      transportId: r.get("transportId"),
      type: r.get("type"),
      operator: r.get("operator"),
      waitingMinutes: Number(r.get("waitingMinutes") || 45),
      risk: r.get("risk") || "LOW"
    }));

    return { alternatives };
  } catch (err) {
    return { alternatives: [] };
  } finally {
    await session.close();
  }
}

async function getJourneyGraph(tripId) {
  const session = getSession();
  try {
    const rawTripId = String(tripId).replace(/^public:/, "").replace(/^[a-f0-9-]+:/, "");
    const result = await session.run(`
      MATCH (j:Journey {tripId: $tripId})-[r:HAS_LEG]->(t:Transport)
      OPTIONAL MATCH (t)-[orig_r:DEPARTS_FROM]->(orig:City)
      OPTIONAL MATCH (t)-[dest_r:ARRIVES_AT]->(dest:City)
      OPTIONAL MATCH (t)-[conn:CONNECTS_TO {tripId: $tripId}]->(next:Transport)
      OPTIONAL MATCH (t)-[alt_r:RECOVERY_ALTERNATIVE]->(alt:Transport)
      OPTIONAL MATCH (j)-[rec_r:RECOVERED_VIA]->(rec:Transport)
      RETURN j, r, t, orig_r, orig, dest_r, dest, conn, next, alt_r, alt, rec_r, rec
    `, { tripId: rawTripId });

    const nodesMap = new Map();
    const relationships = [];

    const addNode = (node, label) => {
      if (!node) return;
      const id = node.properties.tripId || node.properties.id || node.properties.code;
      if (!nodesMap.has(id)) {
        nodesMap.set(id, {
          id,
          label: label || node.labels?.[0] || "Node",
          properties: node.properties
        });
      }
    };

    const addRel = (sourceId, targetId, type, props = {}) => {
      if (!sourceId || !targetId) return;
      relationships.push({ source: sourceId, target: targetId, type, properties: props });
    };

    result.records.forEach(record => {
      const j = record.get("j");
      const t = record.get("t");
      const r = record.get("r");
      const orig = record.get("orig");
      const dest = record.get("dest");
      const conn = record.get("conn");
      const next = record.get("next");
      const alt = record.get("alt");
      const alt_r = record.get("alt_r");
      const rec = record.get("rec");

      addNode(j, "Journey");
      addNode(t, "Transport");
      if (r) addRel(j.properties.tripId, t.properties.id, "HAS_LEG", r.properties);
      if (orig) {
        addNode(orig, "City");
        addRel(t.properties.id, orig.properties.code, "DEPARTS_FROM");
      }
      if (dest) {
        addNode(dest, "City");
        addRel(t.properties.id, dest.properties.code, "ARRIVES_AT");
      }
      if (conn && next) {
        addNode(next, "Transport");
        addRel(t.properties.id, next.properties.id, "CONNECTS_TO", conn.properties);
      }
      if (alt) {
        addNode(alt, "Transport");
        addRel(t.properties.id, alt.properties.id, "RECOVERY_ALTERNATIVE", alt_r?.properties || {});
      }
      if (rec) {
        addNode(rec, "Transport");
        addRel(j.properties.tripId, rec.properties.id, "RECOVERED_VIA");
      }
    });

    return {
      tripId: rawTripId,
      nodes: Array.from(nodesMap.values()),
      relationships,
      cypherQuery: `MATCH (j:Journey {tripId: '${rawTripId}'})-[r:HAS_LEG]->(t:Transport) OPTIONAL MATCH (t)-[d:DEPARTS_FROM]->(orig:City) OPTIONAL MATCH (t)-[a:ARRIVES_AT]->(dest:City) RETURN j, r, t, d, orig, a, dest;`
    };
  } catch (err) {
    console.warn("[Neo4j Service] getJourneyGraph error:", err.message);
    return { tripId, nodes: [], relationships: [] };
  } finally {
    await session.close();
  }
}

module.exports = {
  driver,
  registerJourney,
  simulateDelay,
  selectRecovery,
  getDependencies,
  getAffected,
  getRecovery,
  getJourneyGraph
};

