/**
 * Migrate all itineraries from local JSON store → MongoDB Atlas
 * Run with: node src/migrate_to_mongo.js
 */

require("dotenv").config();
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const MONGODB_URI = process.env.MONGODB_URI;
const localPath = path.join(__dirname, "../data/itinerary-store.json");

// Inline Itinerary schema (same as model)
const itinerarySchema = new mongoose.Schema({
  tripId: { type: String, required: true },
  userId: { type: String, default: null },
  legs: { type: Array, default: [] },
  status: { type: String, default: "ACTIVE" },
  selectedRecovery: { type: Object, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

async function migrate() {
  console.log("🔄 Connecting to MongoDB Atlas...");
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  console.log("✅ Connected!\n");

  const Itinerary = mongoose.model("Itinerary", itinerarySchema);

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

  console.log(`📦 Found ${unique.length} unique itineraries to migrate\n`);

  let inserted = 0, skipped = 0, failed = 0;

  for (const record of unique) {
    try {
      const exists = await Itinerary.findOne({ tripId: record.tripId });
      if (exists) {
        console.log(`  ⏩ ${record.tripId} → already exists, skipping`);
        skipped++;
        continue;
      }
      await Itinerary.create({
        tripId: record.tripId,
        userId: record.userId || null,
        legs: record.legs || [],
        status: record.status || "ACTIVE",
        selectedRecovery: record.selectedRecovery || null,
        createdAt: record.createdAt ? new Date(record.createdAt) : new Date(),
        updatedAt: record.updatedAt ? new Date(record.updatedAt) : new Date()
      });
      console.log(`  ✅ ${record.tripId} → MongoDB Atlas`);
      inserted++;
    } catch (err) {
      console.error(`  ❌ ${record.tripId} → FAILED: ${err.message}`);
      failed++;
    }
  }

  console.log(`\n🏁 Migration complete:`);
  console.log(`   ✅ Inserted: ${inserted}`);
  console.log(`   ⏩ Skipped:  ${skipped}`);
  console.log(`   ❌ Failed:   ${failed}`);

  const total = await Itinerary.countDocuments();
  console.log(`\n📊 Total itineraries in MongoDB Atlas: ${total}`);

  await mongoose.disconnect();
  process.exit(0);
}

migrate().catch((e) => {
  console.error("Migration error:", e.message);
  process.exit(1);
});
