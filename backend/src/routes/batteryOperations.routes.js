const express = require('express');
const c = require('../controllers/batteryOperations.controller');

const router = express.Router();

router.get('/summary', c.summary);
router.get('/batteries', c.livePool);
router.get('/swap-queue', c.swapQueue);
router.get('/assets/:assetId/replacements', c.replacements);
router.post('/swaps', c.performSwap);
router.get('/batteries/:batteryId', c.batteryDetails);
router.get('/batteries/:batteryId/telemetry', c.batteryTelemetry);

module.exports = router;
