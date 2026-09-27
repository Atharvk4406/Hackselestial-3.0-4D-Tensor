const auth = require("../services/auth.service");
const itineraryService = require("../services/itinerary.service");

async function signup(req, res, next) {
  try { res.status(201).json({ success: true, data: await auth.signup(req.body) }); } catch (error) { next(error); }
}
async function login(req, res, next) {
  try { res.json({ success: true, data: await auth.login(req.body) }); } catch (error) { next(error); }
}
async function me(req, res, next) {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: { code: "AUTH_REQUIRED", message: "Sign in to continue" } });
    res.json({ success: true, data: { user: auth.publicUser(req.user) } });
  } catch (error) { next(error); }
}
async function logout(req, res, next) {
  try { await auth.logout(req.authToken); res.json({ success: true, data: { message: "Signed out" } }); } catch (error) { next(error); }
}

async function profile(req, res, next) {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: { code: "AUTH_REQUIRED", message: "Sign in to view profile" } });
    const userId = req.user._id || req.user.id;
    const itineraries = await itineraryService.listItineraries(userId);

    // Build journey history with status snapshots
    const journeyHistory = [];
    for (const itin of itineraries.slice(0, 20)) {
      let snapshot = null;
      try {
        snapshot = await itineraryService.getJourneySnapshot(itin.tripId, userId);
      } catch (_) { /* best-effort snapshot */ }
      journeyHistory.push({
        tripId: itin.tripId,
        status: itin.status,
        legs: (itin.legs || []).map((l) => ({
          transportId: l.transportId,
          type: l.type,
          origin: l.transport?.origin,
          destination: l.transport?.destination,
          scheduledDeparture: l.transport?.scheduledDeparture,
          scheduledArrival: l.transport?.scheduledArrival,
          delayMinutes: Number(l.delayMinutes || 0),
        })),
        selectedRecovery: itin.selectedRecovery || null,
        connections: snapshot?.connections || [],
        createdAt: itin.createdAt || new Date().toISOString(),
        updatedAt: itin.updatedAt || new Date().toISOString(),
      });
    }

    // Stats
    const totalJourneys = itineraries.length;
    const disrupted = itineraries.filter((i) => i.status === "DISRUPTED" || i.status === "RECOVERED").length;
    const recovered = itineraries.filter((i) => i.status === "RECOVERED").length;
    const active = itineraries.filter((i) => i.status === "ACTIVE").length;
    const totalDelays = journeyHistory.reduce((acc, j) => acc + (j.legs || []).reduce((s, l) => s + Number(l.delayMinutes || 0), 0), 0);
    const stats = { totalJourneys, active, disrupted, recovered, totalDelays };

    res.json({
      success: true,
      data: {
        user: auth.publicUser(req.user),
        stats,
        journeyHistory,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { signup, login, me, logout, profile };
