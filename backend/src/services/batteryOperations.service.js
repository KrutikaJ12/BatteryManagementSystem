const { sql, getPool } = require('../config/database');

function num(v) {
  return v == null ? null : Number(v);
}

function normalizeBattery(row) {
  if (!row) return row;
  return {
    ...row,
    BatteryID: num(row.BatteryID),
    CurrentAssetID: num(row.CurrentAssetID),
    StateOfChargePercent: num(row.StateOfChargePercent),
    StateOfHealthPercent: num(row.StateOfHealthPercent),
    PackVoltageV: num(row.PackVoltageV),
    PackCurrentA: num(row.PackCurrentA),
    PackPowerKW: num(row.PackPowerKW),
    BatteryTemperatureC: num(row.BatteryTemperatureC),
    CellVoltageMinV: num(row.CellVoltageMinV),
    CellVoltageMaxV: num(row.CellVoltageMaxV),
    CellVoltageDeltaV: num(row.CellVoltageDeltaV)
  };
}

async function dashboardSummary(customerId, siteId) {
  const pool = await getPool();
  const r = await pool.request()
    .input('CustomerID', sql.BigInt, customerId)
    .input('SiteID', sql.BigInt, siteId)
    .execute('dbo.usp_BatteryOps_GetDashboardSummary');
  return r.recordset?.[0] || {};
}

async function livePool(customerId, q) {
  const pool = await getPool();
  const r = await pool.request()
    .input('CustomerID', sql.BigInt, customerId)
    .input('SiteID', sql.BigInt, q.siteId)
    .input('Status', sql.NVarChar(30), q.status)
    .input('Search', sql.NVarChar(100), q.search)
    .input('PageNumber', sql.Int, q.pageNumber)
    .input('PageSize', sql.Int, q.pageSize)
    .execute('dbo.usp_BatteryOps_GetLivePool');

  const items = (r.recordset || []).map(normalizeBattery);
  return {
    items,
    totalRows: items.length ? Number(items[0].TotalRows || 0) : 0,
    pageNumber: q.pageNumber,
    pageSize: q.pageSize
  };
}

async function swapQueue(customerId, siteId) {
  const pool = await getPool();
  const r = await pool.request()
    .input('CustomerID', sql.BigInt, customerId)
    .input('SiteID', sql.BigInt, siteId)
    .execute('dbo.usp_BatteryOps_GetSwapQueue');
  return (r.recordset || []).map((x) => ({
    ...x,
    AssetID: num(x.AssetID),
    CurrentBatteryID: num(x.CurrentBatteryID),
    RecommendedBatteryID: num(x.RecommendedBatteryID),
    CurrentSOC: num(x.CurrentSOC),
    CurrentSOH: num(x.CurrentSOH),
    RecommendedSOC: num(x.RecommendedSOC),
    RecommendedSOH: num(x.RecommendedSOH),
    BatteryTemperatureC: num(x.BatteryTemperatureC),
    CellVoltageDeltaV: num(x.CellVoltageDeltaV)
  }));
}

async function replacementCandidates(customerId, assetId, siteId, top) {
  const pool = await getPool();
  const r = await pool.request()
    .input('CustomerID', sql.BigInt, customerId)
    .input('AssetID', sql.BigInt, assetId)
    .input('SiteID', sql.BigInt, siteId)
    .input('Top', sql.Int, top)
    .execute('dbo.usp_BatteryOps_GetReplacementCandidates');
  return (r.recordset || []).map(normalizeBattery);
}

async function performSwap(customerId, userId, command) {
  const pool = await getPool();
  const r = await pool.request()
    .input('CustomerID', sql.BigInt, customerId)
    .input('AssetID', sql.BigInt, command.assetId)
    .input('InstalledBatteryID', sql.BigInt, command.installedBatteryId)
    .input('UserID', sql.BigInt, userId)
    .input('SwapReason', sql.NVarChar(100), command.swapReason || 'LOW_SOC')
    .input('Remarks', sql.NVarChar(500), command.remarks || null)
    .input('AllowNonReadyBattery', sql.Bit, command.allowNonReadyBattery === true)
    .execute('dbo.usp_BatteryOps_PerformSwap');
  return r.recordset?.[0] || null;
}

async function batteryDetails(customerId, batteryId) {
  const pool = await getPool();
  const r = await pool.request()
    .input('CustomerID', sql.BigInt, customerId)
    .input('BatteryID', sql.BigInt, batteryId)
    .execute('dbo.usp_BatteryOps_GetBatteryDetails');

  return {
    battery: normalizeBattery(r.recordsets?.[0]?.[0] || null),
    assignments: r.recordsets?.[1] || [],
    chargingSessions: r.recordsets?.[2] || [],
    alarms: r.recordsets?.[3] || []
  };
}

async function batteryTelemetry(customerId, batteryId, q) {
  const pool = await getPool();
  const r = await pool.request()
    .input('CustomerID', sql.BigInt, customerId)
    .input('BatteryID', sql.BigInt, batteryId)
    .input('FromUtc', sql.DateTime2, q.fromUtc)
    .input('ToUtc', sql.DateTime2, q.toUtc)
    .input('Top', sql.Int, q.top)
    .execute('dbo.usp_BatteryOps_GetBatteryTelemetry');
  return (r.recordset || []).map(normalizeBattery);
}

module.exports = {
  dashboardSummary,
  livePool,
  swapQueue,
  replacementCandidates,
  performSwap,
  batteryDetails,
  batteryTelemetry
};
