const service = require("../services/batteryOperations.service");
const { getTenantContext } = require("../utils/tenantContext");
const {
  intParam,
  bigintParam,
  optionalBigint,
  cleanStatus,
  optionalDate,
} = require("../utils/validation");

function wrap(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (e) {
      next(e);
    }
  };
}

exports.summary = wrap(async (req, res) => {
  const { customerId } = getTenantContext(req);
  const siteId = optionalBigint(req.query.siteId, "siteId");
  res.json(await service.dashboardSummary(customerId, siteId));
});

exports.livePool = wrap(async (req, res) => {
  const { customerId } = getTenantContext(req);
  const q = {
    siteId: optionalBigint(req.query.siteId, "siteId"),
    status: cleanStatus(req.query.status),
    search: req.query.search
      ? String(req.query.search).trim().slice(0, 100)
      : null,
    pageNumber: intParam(req.query.pageNumber, 1, 1, 1000000),
    pageSize: intParam(req.query.pageSize, 50, 1, 200),
  };
  res.json(await service.livePool(customerId, q));
});

exports.swapQueue = wrap(async (req, res) => {
  const { customerId } = getTenantContext(req);
  const siteId = optionalBigint(req.query.siteId, "siteId");
  res.json({ items: await service.swapQueue(customerId, siteId) });
});

exports.replacements = wrap(async (req, res) => {
  const { customerId } = getTenantContext(req);
  const assetId = bigintParam(req.params.assetId, "assetId");
  const siteId = optionalBigint(req.query.siteId, "siteId");
  const top = intParam(req.query.top, 20, 1, 100);
  res.json({
    items: await service.replacementCandidates(
      customerId,
      assetId,
      siteId,
      top,
    ),
  });
});

exports.performSwap = wrap(async (req, res) => {
  const { customerId, userId } = getTenantContext(req);
  const command = {
    assetId: bigintParam(req.body.assetId, "assetId"),
    installedBatteryId: bigintParam(
      req.body.installedBatteryId,
      "installedBatteryId",
    ),
    swapReason: req.body.swapReason
      ? String(req.body.swapReason).trim().slice(0, 100)
      : "LOW_SOC",
    remarks: req.body.remarks
      ? String(req.body.remarks).trim().slice(0, 500)
      : null,
    allowNonReadyBattery: req.body.allowNonReadyBattery === true,
  };
  if (!userId) {
    return res.status(401).json({
      success: false,
      message: "Authenticated user ID is required.",
    });
  }
  const result = await service.performSwap(customerId, userId, command);
  res.status(201).json(result);
});

exports.batteryDetails = wrap(async (req, res) => {
  const { customerId } = getTenantContext(req);
  const batteryId = bigintParam(req.params.batteryId, "batteryId");
  const data = await service.batteryDetails(customerId, batteryId);
  if (!data.battery)
    return res.status(404).json({ message: "Battery not found." });
  res.json(data);
});

exports.batteryTelemetry = wrap(async (req, res) => {
  const { customerId } = getTenantContext(req);
  const batteryId = bigintParam(req.params.batteryId, "batteryId");
  const q = {
    fromUtc: optionalDate(req.query.fromUtc, "fromUtc"),
    toUtc: optionalDate(req.query.toUtc, "toUtc"),
    top: intParam(req.query.top, 500, 1, 5000),
  };
  res.json({ items: await service.batteryTelemetry(customerId, batteryId, q) });
});
