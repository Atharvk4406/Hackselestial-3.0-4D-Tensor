const neo4j = require("neo4j-driver");
const fs = require("fs");
const path = require("path");

const driver = neo4j.driver("bolt://localhost:7687", neo4j.auth.basic("neo4j", "password"));

async function sync() {
  const session = driver.session();
  try {
    console.log("Starting Neo4j Graph Synchronization for TravelGuard AI...");

    // 1. Setup Constraints
    await session.run(`CREATE CONSTRAINT city_code IF NOT EXISTS FOR (c:City) REQUIRE c.code IS UNIQUE`);
    await session.run(`CREATE CONSTRAINT transport_id IF NOT EXISTS FOR (t:Transport) REQUIRE t.id IS UNIQUE`);
    await session.run(`CREATE CONSTRAINT journey_tripId IF NOT EXISTS FOR (j:Journey) REQUIRE j.tripId IS UNIQUE`);

    // 2. Load transport services from data-provider
    let transports = [];
    try {
      const axios = require("axios");
      const resp = await axios.get("http://localhost:5001/api/transports");
      transports = resp.data.data || [];
    } catch (_) {
      // fallback to reading flights.json directly
      try {
        const flights = JSON.parse(fs.readFileSync(path.join(__dirname, "../data-provider/flights.json"), "utf8"));
        transports = flights.map(f => ({ ...f, type: "FLIGHT" }));
      } catch (_) {}
    }

    console.log(`Syncing ${transports.length} transport services to Neo4j...`);

    for (const t of transports) {
      const orig = t.origin || { code: "ORG", name: "Origin", city: "Origin" };
      const dest = t.destination || { code: "DST", name: "Destination", city: "Destination" };

      await session.run(`
        MERGE (orig:City {code: $origCode})
        ON CREATE SET orig.name = $origName, orig.city = $origCity
        MERGE (dest:City {code: $destCode})
        ON CREATE SET dest.name = $destName, dest.city = $destCity
        MERGE (t:Transport {id: $id})
        SET t.type = $type,
            t.operator = $operator,
            t.serviceNumber = $serviceNumber,
            t.scheduledDeparture = $dep,
            t.scheduledArrival = $arr,
            t.durationMinutes = $duration,
            t.delayMinutes = $delay,
            t.status = $status
        MERGE (t)-[:DEPARTS_FROM]->(orig)
        MERGE (t)-[:ARRIVES_AT]->(dest)
      `, {
        origCode: orig.code || "ORG",
        origName: orig.name || orig.city || "Origin",
        origCity: orig.city || orig.name || "Origin",
        destCode: dest.code || "DST",
        destName: dest.name || dest.city || "Destination",
        destCity: dest.city || dest.name || "Destination",
        id: t.id,
        type: t.type || "FLIGHT",
        operator: t.operator || "TravelGuard",
        serviceNumber: t.serviceNumber || t.id,
        dep: t.scheduledDeparture || "2026-09-26T10:00:00+05:30",
        arr: t.scheduledArrival || "2026-09-26T12:00:00+05:30",
        durationMinutes: neo4j.int(t.durationMinutes || 120),
        delay: neo4j.int(t.delayMinutes || 0),
        status: t.status || "ON_TIME"
      });
    }

    // 3. Sync all user itineraries from itinerary-store.json
    const storePath = path.join(__dirname, "backend/main-backend/data/itinerary-store.json");
    if (fs.existsSync(storePath)) {
      const store = JSON.parse(fs.readFileSync(storePath, "utf8"));
      const journeys = Object.values(store);
      console.log(`Syncing ${journeys.length} journeys from itinerary-store.json...`);

      for (const j of journeys) {
        if (!j || !j.tripId) continue;

        await session.run(`
          MERGE (jour:Journey {tripId: $tripId})
          SET jour.status = $status,
              jour.userId = $userId,
              jour.createdAt = $createdAt,
              jour.updatedAt = $updatedAt
        `, {
          tripId: j.tripId,
          status: j.status || "ACTIVE",
          userId: j.userId || "public",
          createdAt: j.createdAt || new Date().toISOString(),
          updatedAt: j.updatedAt || new Date().toISOString()
        });

        // Link legs
        const legs = j.legs || [];
        for (let i = 0; i < legs.length; i++) {
          const leg = legs[i];
          const tid = leg.transportId;
          const delay = Number(leg.delayMinutes || 0);

          await session.run(`
            MATCH (jour:Journey {tripId: $tripId})
            MERGE (t:Transport {id: $tid})
            ON CREATE SET t.type = $type, t.status = "ON_TIME", t.delayMinutes = 0
            SET t.delayMinutes = $delay,
                t.status = CASE WHEN $delay > 0 THEN "DELAYED" ELSE t.status END
            MERGE (jour)-[r:HAS_LEG {sequence: $seq}]->(t)
            SET r.minimumTransferMinutes = $minTransfer
          `, {
            tripId: j.tripId,
            tid,
            type: leg.type || "FLIGHT",
            delay: neo4j.int(delay),
            seq: neo4j.int(i + 1),
            minTransfer: neo4j.int(leg.minimumTransferMinutes || 30)
          });
        }

        // Link connections between consecutive legs
        for (let i = 0; i < legs.length - 1; i++) {
          const fromLeg = legs[i];
          const toLeg = legs[i + 1];
          const fromDelay = Number(fromLeg.delayMinutes || 0);
          const minTransfer = Number(toLeg.minimumTransferMinutes || 30);

          // Calculate connection health
          const isBroken = fromDelay >= 60 || j.status === "DISRUPTED";
          const isAtRisk = !isBroken && fromDelay >= 30;
          const connStatus = isBroken ? "BROKEN" : isAtRisk ? "AT_RISK" : "SAFE";
          const availableBuffer = Math.max(0, 120 - fromDelay);

          await session.run(`
            MATCH (from:Transport {id: $fromId}), (to:Transport {id: $toId})
            MERGE (from)-[c:CONNECTS_TO]->(to)
            SET c.status = $connStatus,
                c.availableBufferMinutes = $avail,
                c.requiredBufferMinutes = $req,
                c.marginMinutes = $margin,
                c.tripId = $tripId
          `, {
            fromId: fromLeg.transportId,
            toId: toLeg.transportId,
            connStatus,
            avail: neo4j.int(availableBuffer),
            req: neo4j.int(minTransfer),
            margin: neo4j.int(availableBuffer - minTransfer),
            tripId: j.tripId
          });

          // Add recovery alternatives for broken or disrupted connections
          if (isBroken || j.status === "RECOVERED") {
            const alts = [
              { id: `ALT-TR-${toLeg.transportId}`, type: "TRAIN", operator: "Express Rail Alternative", wait: 45, risk: "LOW" },
              { id: `ALT-BUS-${toLeg.transportId}`, type: "BUS", operator: "Intercity Coach Express", wait: 75, risk: "LOW" },
              { id: `ALT-SF-${toLeg.transportId}`, type: "TRAIN", operator: "FastLink Transit", wait: 120, risk: "MEDIUM" }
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
                fromId: fromLeg.transportId,
                altId: a.id,
                type: a.type,
                operator: a.operator,
                rank: neo4j.int(k + 1),
                wait: neo4j.int(a.wait),
                risk: a.risk
              });
            }
          }
        }

        // Link recovered selection if applicable
        if (j.selectedRecovery?.transportId) {
          await session.run(`
            MATCH (jour:Journey {tripId: $tripId})
            MERGE (rec:Transport {id: $recId})
            MERGE (jour)-[:RECOVERED_VIA]->(rec)
          `, {
            tripId: j.tripId,
            recId: j.selectedRecovery.transportId
          });
        }
      }
    }

    // Verify node and relationship counts
    const countResult = await session.run(`
      MATCH (n)
      OPTIONAL MATCH ()-[r]->()
      RETURN count(DISTINCT n) AS nodes, count(r) AS rels
    `);
    const record = countResult.records[0];
    console.log(`Neo4j Synchronization COMPLETE!`);
    console.log(`Total Nodes in Neo4j: ${record.get("nodes")}`);
    console.log(`Total Relationships in Neo4j: ${record.get("rels")}`);

  } catch (err) {
    console.error("Error syncing to Neo4j:", err);
  } finally {
    await session.close();
    await driver.close();
  }
}

sync();
