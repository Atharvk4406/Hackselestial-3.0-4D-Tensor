/**
 * Sync all itineraries from local JSON store to Neo4j graph
 * Run with: node src/sync_all_itineraries.js
 */

const fs = require("fs");
const path = require("path");
const neo4j = require("./services/neo4j.service");

const localPath = path.join(__dirname, "../data/itinerary-store.json");

async function syncAll() {
  console.log("🔄 Starting sync of all itineraries to Neo4j...\n");

  let store = {};
  try {
    store = JSON.parse(fs.readFileSync(localPath, "utf8"));
  } catch (e) {
    console.error("❌ Could not read itinerary-store.json:", e.message);
    process.exit(1);
  }

  const entries = Object.values(store);
  // Deduplicate by tripId
  const seen = new Set();
  const unique = entries.filter((r) => {
    if (!r || !r.tripId || seen.has(r.tripId)) return false;
    seen.add(r.tripId);
    return true;
  });

  console.log(`📦 Found ${unique.length} unique itineraries to sync\n`);

  let success = 0;
  let fail = 0;

  for (const record of unique) {
    try {
      const result = await neo4j.registerJourney({
        tripId: record.tripId,
        legs: record.legs || [],
        userId: record.userId || null,
      });
      console.log(`  ✅ ${record.tripId} → Neo4j (status: ${result.status})`);
      success++;
    } catch (err) {
      console.error(`  ❌ ${record.tripId} → FAILED: ${err.message}`);
      fail++;
    }
  }

  console.log(`\n🏁 Sync complete: ${success} succeeded, ${fail} failed`);

  // Verify by counting nodes
  try {
    const session = neo4j.driver.session();
    const res = await session.run("MATCH (n) RETURN labels(n)[0] AS label, count(*) AS cnt ORDER BY label");
    console.log("\n📊 Neo4j node counts after sync:");
    res.records.forEach((r) => console.log(`   ${r.get("label")}: ${r.get("cnt")}`));
    await session.close();
  } catch (e) {
    console.warn("Could not count nodes:", e.message);
  }

  process.exit(0);
}

syncAll();
