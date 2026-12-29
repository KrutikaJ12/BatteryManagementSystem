SET NOCOUNT ON;
SET XACT_ABORT ON;

/*
 Optional migration only for installations where AssetBatteryMaster.AssetID still
 represents the currently installed battery and AssetBatteryAssignment has not
 yet been populated. Review the SELECT first, then run the INSERT section.
*/
IF COL_LENGTH(N'dbo.AssetBatteryMaster',N'AssetID') IS NULL
BEGIN
    PRINT 'AssetBatteryMaster.AssetID does not exist; no legacy assignment migration is needed.';
    RETURN;
END;

SELECT m.CustomerID,m.BatteryID,m.AssetID,m.BatterySerialNo
FROM dbo.AssetBatteryMaster m
WHERE m.IsActive=1 AND m.AssetID IS NOT NULL
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.AssetBatteryAssignment a
      WHERE a.CustomerID=m.CustomerID AND a.BatteryID=m.BatteryID
        AND a.IsActive=1 AND a.RemovedDateTimeUtc IS NULL
  );

/* Uncomment after reviewing the SELECT above.
INSERT dbo.AssetBatteryAssignment
(
    CustomerID,BatteryID,AssetID,AssignedDateTimeUtc,
    SOCAtAssignment,SOHAtAssignment,AssignmentReason,AssignedBy,IsActive,CreatedDateTimeUtc
)
SELECT
    m.CustomerID,m.BatteryID,m.AssetID,SYSUTCDATETIME(),
    l.StateOfChargePercent,l.StateOfHealthPercent,N'LEGACY_MIGRATION',NULL,1,SYSUTCDATETIME()
FROM dbo.AssetBatteryMaster m
LEFT JOIN dbo.BatteryLiveStatus l ON l.BatteryID=m.BatteryID
WHERE m.IsActive=1 AND m.AssetID IS NOT NULL
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.AssetBatteryAssignment a
      WHERE a.CustomerID=m.CustomerID AND a.BatteryID=m.BatteryID
        AND a.IsActive=1 AND a.RemovedDateTimeUtc IS NULL
  )
  AND NOT EXISTS
  (
      SELECT 1 FROM dbo.AssetBatteryAssignment a2
      WHERE a2.CustomerID=m.CustomerID AND a2.AssetID=m.AssetID
        AND a2.IsActive=1 AND a2.RemovedDateTimeUtc IS NULL
  );
*/
