const express = require("express");
const router = express.Router();

const {
  productoController,
  compraController,
  reabastecerController,
  logController,
  webhookController,
} = require("../controllers");

router.get("/productos", productoController.index);
router.get("/productos/stats", productoController.stats);

router.post("/compras", compraController.create);

router.post("/reabastecer", reabastecerController.update);

router.get("/logs", logController.index);

router.post("/webhook/stock-update", webhookController.stockUpdate);

module.exports = router;