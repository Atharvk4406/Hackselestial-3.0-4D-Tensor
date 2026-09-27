const express = require("express");
const digitalTwinService = require("../services/digitalTwin.service");
const weatherService = require("../services/weather.service");
const socialService = require("../services/socialSignals.service");

const router = express.Router();

// GET full Digital Twin state
router.get("/state", async (req, res, next) => {
  try {
    const state = await digitalTwinService.getDigitalTwinState();
    res.json({ success: true, data: state });
  } catch (error) {
    next(error);
  }
});

// GET live weather for all hubs or single hub
router.get("/weather", async (req, res, next) => {
  try {
    const { hub, refresh } = req.query;
    if (hub) {
      const data = await weatherService.getLiveWeather(hub.toUpperCase());
      return res.json({ success: true, data });
    }
    const data = await weatherService.getAllHubsWeather(refresh === "true");
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

// GET live social signals and sentiment metrics
router.get("/social-signals", async (req, res, next) => {
  try {
    const weatherMap = await weatherService.getAllHubsWeather();
    const data = socialService.getDynamicSignals(weatherMap);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

// POST run What-If / Counterfactual simulation
router.post("/simulate", async (req, res, next) => {
  try {
    const simulationResult = await digitalTwinService.simulateScenario(req.body);
    res.json({ success: true, data: simulationResult });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
