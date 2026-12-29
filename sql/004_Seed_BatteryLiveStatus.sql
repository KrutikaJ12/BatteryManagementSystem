SET NOCOUNT ON;
SET XACT_ABORT ON;

/* One-time synchronization after the battery-centric schema is introduced. */
;WITH Latest AS
(
    SELECT
        t.*,
        ROW_NUMBER() OVER(PARTITION BY t.BatteryID ORDER BY t.EventDateTimeUtc DESC,t.BatteryTelemetryID DESC) AS rn
    FROM dbo.AssetBatteryTelemetry t
    WHERE t.BatteryID IS NOT NULL
), A AS
(
    SELECT BatteryID,AssetID,
           ROW_NUMBER() OVER(PARTITION BY BatteryID ORDER BY AssignedDateTimeUtc DESC,BatteryAssignmentID DESC) AS rn
    FROM dbo.AssetBatteryAssignment
    WHERE IsActive=1 AND RemovedDateTimeUtc IS NULL
), SourceData AS
(
    SELECT
        m.BatteryID,m.CustomerID,
        a.AssetID AS CurrentAssetID,
        t.StateOfChargePercent,t.StateOfHealthPercent,
        t.PackVoltageV,t.PackCurrentA,t.PackPowerKW,
        t.BatteryTemperatureC,t.CellVoltageMinV,t.CellVoltageMaxV,t.CellVoltageDeltaV,
        t.IsCharging,t.ChargerConnected,t.CycleCount,t.HasWarning,t.HasCriticalFault,
        t.EventDateTimeUtc
    FROM dbo.AssetBatteryMaster m
    LEFT JOIN Latest t ON t.BatteryID=m.BatteryID AND t.rn=1
    LEFT JOIN A a ON a.BatteryID=m.BatteryID AND a.rn=1
    WHERE m.IsActive=1
)
MERGE dbo.BatteryLiveStatus AS target
USING SourceData AS src
ON target.BatteryID=src.BatteryID
WHEN MATCHED THEN UPDATE SET
    CustomerID=src.CustomerID,
    CurrentAssetID=src.CurrentAssetID,
    StateOfChargePercent=src.StateOfChargePercent,
    StateOfHealthPercent=src.StateOfHealthPercent,
    PackVoltageV=src.PackVoltageV,
    PackCurrentA=src.PackCurrentA,
    PackPowerKW=src.PackPowerKW,
    BatteryTemperatureC=src.BatteryTemperatureC,
    CellVoltageMinV=src.CellVoltageMinV,
    CellVoltageMaxV=src.CellVoltageMaxV,
    CellVoltageDeltaV=src.CellVoltageDeltaV,
    IsCharging=src.IsCharging,
    ChargerConnected=src.ChargerConnected,
    CycleCount=src.CycleCount,
    HasWarning=src.HasWarning,
    HasCriticalFault=src.HasCriticalFault,
    LastBmsDateTimeUtc=src.EventDateTimeUtc,
    UpdatedDateTimeUtc=SYSUTCDATETIME()
WHEN NOT MATCHED THEN INSERT
(
    BatteryID,CustomerID,CurrentAssetID,
    StateOfChargePercent,StateOfHealthPercent,
    PackVoltageV,PackCurrentA,PackPowerKW,BatteryTemperatureC,
    CellVoltageMinV,CellVoltageMaxV,CellVoltageDeltaV,
    IsCharging,ChargerConnected,CycleCount,HasWarning,HasCriticalFault,
    LastBmsDateTimeUtc,UpdatedDateTimeUtc
)
VALUES
(
    src.BatteryID,src.CustomerID,src.CurrentAssetID,
    src.StateOfChargePercent,src.StateOfHealthPercent,
    src.PackVoltageV,src.PackCurrentA,src.PackPowerKW,src.BatteryTemperatureC,
    src.CellVoltageMinV,src.CellVoltageMaxV,src.CellVoltageDeltaV,
    src.IsCharging,src.ChargerConnected,src.CycleCount,src.HasWarning,src.HasCriticalFault,
    src.EventDateTimeUtc,SYSUTCDATETIME()
);

/* Recalculate operational status using each customer's policy/defaults. */
UPDATE l
SET BatteryOperationalStatus = CASE
    WHEN ISNULL(l.HasCriticalFault,0)=1 OR ISNULL(l.ActiveFaultCount,0)>0 THEN N'FAULTED'
    WHEN ISNULL(l.IsCharging,0)=1 THEN N'CHARGING'
    WHEN l.CurrentAssetID IS NOT NULL AND l.StateOfChargePercent IS NOT NULL AND l.StateOfChargePercent <= COALESCE(p.SwapRequiredSOC,15) THEN N'SWAP_REQUIRED'
    WHEN l.CurrentAssetID IS NOT NULL AND l.StateOfChargePercent IS NOT NULL AND l.StateOfChargePercent <= COALESCE(p.SwapSoonSOC,25) THEN N'LOW_SOC'
    WHEN l.CurrentAssetID IS NOT NULL THEN N'IN_USE'
    WHEN l.StateOfChargePercent >= COALESCE(p.ReadyBatteryMinSOC,85)
         AND (l.StateOfHealthPercent IS NULL OR l.StateOfHealthPercent >= COALESCE(p.MinimumAllowedSOH,70)) THEN N'READY'
    ELSE N'WAITING_FOR_CHARGE' END,
    UpdatedDateTimeUtc=SYSUTCDATETIME()
FROM dbo.BatteryLiveStatus l
LEFT JOIN dbo.BatteryOperationalPolicy p ON p.CustomerID=l.CustomerID;
