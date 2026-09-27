const itineraryService = require("../services/itinerary.service");

function getUserId(req) {
  return req.user?.id || req.user?._id || null;
}

async function createItinerary(req, res, next) {
  try {
    const { tripId, legs } = req.body;

    if (!tripId || !Array.isArray(legs)) {
      const error = new Error("tripId and legs are required");
      error.code = "INVALID_ITINERARY";
      throw error;
    }

    const userId = getUserId(req);
    const itinerary = await itineraryService.createItinerary(tripId, legs, userId);

    res.status(201).json({
      success: true,
      data: itinerary
    });
  } catch (error) {
    next(error);
  }
}

async function getItinerary(req, res, next) {
  try {
    const itinerary = await itineraryService.getItinerary(
      req.params.tripId,
      getUserId(req)
    );

    res.json({
      success: true,
      data: itinerary
    });
  } catch (error) {
    next(error);
  }
}

async function getDependencies(req, res, next) {
  try {
    const data = await itineraryService.getDependencies(
      req.params.tripId,
      getUserId(req)
    );

    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
}

async function getStatus(req, res, next) {
  try {
    const itinerary = await itineraryService.getItinerary(
      req.params.tripId,
      getUserId(req)
    );

    res.json({
      success: true,
      data: {
        tripId: itinerary.tripId,
        status: itinerary.status
      }
    });
  } catch (error) {
    next(error);
  }
}

async function checkDisruption(req, res, next) {
  try {
    const data = await itineraryService.checkDisruption(
      req.params.tripId,
      getUserId(req)
    );

    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
}

async function monitorItinerary(req, res, next) {
  try {
    const data = await itineraryService.monitorItinerary(
      req.params.tripId,
      getUserId(req)
    );
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function listItineraries(req, res, next) {
  try {
    const itineraries = await itineraryService.listItineraries(getUserId(req));
    res.json({ success: true, data: itineraries });
  } catch (error) {
    next(error);
  }
}

async function simulateDelay(req, res, next) {
  try {
    const { transportId, delayMinutes } = req.body;
    if (!transportId || delayMinutes === undefined) {
      const error = new Error("transportId and delayMinutes are required");
      error.code = "INVALID_DELAY";
      throw error;
    }
    const data = await itineraryService.simulateDelay(
      req.params.tripId,
      transportId,
      delayMinutes,
      getUserId(req)
    );
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function getAffected(req, res, next) {
  try {
    const data = await itineraryService.getAffected(
      req.params.tripId,
      getUserId(req)
    );

    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
}

async function getRecovery(req, res, next) {
  try {
    const data = await itineraryService.getRecovery(
      req.params.tripId,
      getUserId(req)
    );

    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
}

async function selectRecovery(req, res, next) {
  try {
    const { transportId } = req.body;

    if (!transportId) {
      const error = new Error("transportId is required");
      error.code = "INVALID_RECOVERY_SELECTION";
      throw error;
    }

    const data = await itineraryService.selectRecovery(
      req.params.tripId,
      transportId,
      getUserId(req)
    );

    res.json({
      success: true,
      data
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createItinerary,
  listItineraries,
  getItinerary,
  getDependencies,
  getStatus,
  checkDisruption,
  monitorItinerary,
  simulateDelay,
  getAffected,
  getRecovery,
  selectRecovery
};
