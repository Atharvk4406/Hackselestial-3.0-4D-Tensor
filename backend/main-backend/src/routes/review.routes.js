const express = require("express");
const controller = require("../controllers/review.controller");
const router = express.Router();
router.post("/ask", controller.ask);
router.get("/:transportId", controller.list);
module.exports = router;
