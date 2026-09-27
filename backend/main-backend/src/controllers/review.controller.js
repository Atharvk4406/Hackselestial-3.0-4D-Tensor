const reviewService = require("../services/review.service");

async function ask(req, res, next) {
  try {
    const result = await reviewService.ask(req.body || {});
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
}

function list(req, res) {
  res.json({ success: true, data: reviewService.retrieve(req.params.transportId) });
}

module.exports = { ask, list };
