const express = require("express");
const nugenService = require("../services/nugen.service");

const router = express.Router();

// POST create / start alignment project
router.post("/alignment/create", async (req, res, next) => {
  try {
    const result = await nugenService.createAlignmentProject(req.body);
    res.json({ success: true, data: result.data, live: result.live });
  } catch (error) {
    next(error);
  }
});

// GET alignment status and benchmark metrics
router.get("/alignment/status", async (req, res, next) => {
  try {
    const apiKey = req.headers.authorization?.replace("Bearer ", "");
    const result = await nugenService.getAlignmentStatus(apiKey);
    res.json({ success: true, data: result.data, corpus: result.corpus, live: result.live });
  } catch (error) {
    next(error);
  }
});

// POST inference with domain-aligned model
router.post("/inference", async (req, res, next) => {
  try {
    const apiKey = req.headers.authorization?.replace("Bearer ", "");
    const result = await nugenService.generateDomainInference({
      prompt: req.body.prompt,
      query: req.body.query,
      history: req.body.history,
      modelId: req.body.model,
      apiKey
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
