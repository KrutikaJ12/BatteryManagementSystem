SET NOCOUNT ON;
GO

CREATE OR ALTER PROCEDURE dbo.usp_BatteryOps_GetDashboardSummary
    @CustomerID BIGINT,
    @SiteID BIGINT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @OfflineAfterMinutes INT = 30;
    SELECT @OfflineAfterMinutes = OfflineAfterMinutes
    FROM dbo.BatteryOperationalPolicy
    WHERE CustomerID=@CustomerID;

    ;WITH B AS
    (
        SELECT
            m.BatteryID,
            l.SiteID,
            l.CurrentAssetID,
            l.StateOfChargePercent,
            l.StateOfHealthPercent,
            l.BatteryOperationalStatus,
            l.HasCriticalFault,
            l.ActiveFaultCount,
            l.LastBmsDateTimeUtc,
            CASE
              WHEN l.LastBmsDateTimeUtc IS NULL
                   OR l.LastBmsDateTimeUtc < DATEADD(MINUTE,-@OfflineAfterMinutes,SYSUTCDATETIME())
              THEN N'OFFLINE'
              ELSE COALESCE(l.BatteryOperationalStatus,N'OFFLINE')
            END AS EffectiveStatus
        FROM dbo.AssetBatteryMaster m
        LEFT JOIN dbo.BatteryLiveStatus l ON l.BatteryID=m.BatteryID
        WHERE m.CustomerID=@CustomerID
          AND m.IsActive=1
          AND (@SiteID IS NULL OR l.SiteID=@SiteID)
    )
    SELECT
        COUNT(*) AS TotalBatteries,
        SUM(CASE WHEN EffectiveStatus=N'IN_USE' THEN 1 ELSE 0 END) AS InUse,
        SUM(CASE WHEN EffectiveStatus=N'READY' THEN 1 ELSE 0 END) AS Ready,
        SUM(CASE WHEN EffectiveStatus=N'CHARGING' THEN 1 ELSE 0 END) AS Charging,
        SUM(CASE WHEN EffectiveStatus=N'LOW_SOC' THEN 1 ELSE 0 END) AS LowSOC,
        SUM(CASE WHEN EffectiveStatus=N'SWAP_REQUIRED' THEN 1 ELSE 0 END) AS SwapRequired,
        SUM(CASE WHEN EffectiveStatus=N'WAITING_FOR_CHARGE' THEN 1 ELSE 0 END) AS WaitingForCharge,
        SUM(CASE WHEN EffectiveStatus=N'FAULTED' THEN 1 ELSE 0 END) AS Faulted,
        SUM(CASE WHEN EffectiveStatus=N'OFFLINE' THEN 1 ELSE 0 END) AS Offline,
        CAST(AVG(CAST(StateOfChargePercent AS DECIMAL(18,4))) AS DECIMAL(6,2)) AS AverageSOC,
        CAST(AVG(CAST(StateOfHealthPercent AS DECIMAL(18,4))) AS DECIMAL(6,2)) AS AverageSOH
    FROM B;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_BatteryOps_GetLivePool
    @CustomerID BIGINT,
    @SiteID BIGINT = NULL,
    @Status NVARCHAR(30) = NULL,
    @Search NVARCHAR(100) = NULL,
    @PageNumber INT = 1,
    @PageSize INT = 50
AS
BEGIN
    SET NOCOUNT ON;
    SET @PageNumber = CASE WHEN @PageNumber < 1 THEN 1 ELSE @PageNumber END;
    SET @PageSize = CASE WHEN @PageSize < 1 THEN 50 WHEN @PageSize > 200 THEN 200 ELSE @PageSize END;

    DECLARE @OfflineAfterMinutes INT = 30;
    SELECT @OfflineAfterMinutes=OfflineAfterMinutes
    FROM dbo.BatteryOperationalPolicy WHERE CustomerID=@CustomerID;

    ;WITH Base AS
    (
        SELECT
            m.BatteryID,
            m.BatterySerialNo,
            m.BMSIdentifier,
            m.BatteryChemistry,
            m.RatedCapacityAh,
            l.SiteID,
            l.CurrentAssetID,
            l.StateOfChargePercent,
            l.StateOfHealthPercent,
            l.PackVoltageV,
            l.PackCurrentA,
            l.PackPowerKW,
            l.BatteryTemperatureC,
            l.CellVoltageMinV,
            l.CellVoltageMaxV,
            l.CellVoltageDeltaV,
            l.IsCharging,
            l.ChargerConnected,
            l.CycleCount,
            l.HasWarning,
            l.HasCriticalFault,
            l.ActiveFaultCount,
            l.LastBmsDateTimeUtc,
            CASE
              WHEN l.LastBmsDateTimeUtc IS NULL
                   OR l.LastBmsDateTimeUtc < DATEADD(MINUTE,-@OfflineAfterMinutes,SYSUTCDATETIME())
              THEN N'OFFLINE'
              ELSE COALESCE(l.BatteryOperationalStatus,N'OFFLINE')
            END AS EffectiveStatus
        FROM dbo.AssetBatteryMaster m
        LEFT JOIN dbo.BatteryLiveStatus l ON l.BatteryID=m.BatteryID
        WHERE m.CustomerID=@CustomerID
          AND m.IsActive=1
          AND (@SiteID IS NULL OR l.SiteID=@SiteID)
          AND
          (
              NULLIF(LTRIM(RTRIM(@Search)),N'') IS NULL
              OR m.BatterySerialNo LIKE N'%' + @Search + N'%'
              OR m.BMSIdentifier LIKE N'%' + @Search + N'%'
              OR CONVERT(NVARCHAR(30),m.BatteryID) LIKE N'%' + @Search + N'%'
              OR CONVERT(NVARCHAR(30),l.CurrentAssetID) LIKE N'%' + @Search + N'%'
          )
    ), Filtered AS
    (
        SELECT *, COUNT(*) OVER() AS TotalRows
        FROM Base
        WHERE @Status IS NULL OR @Status=N'' OR EffectiveStatus=@Status
    )
    SELECT *
    FROM Filtered
    ORDER BY
        CASE EffectiveStatus
          WHEN N'SWAP_REQUIRED' THEN 1
          WHEN N'FAULTED' THEN 2
          WHEN N'LOW_SOC' THEN 3
          WHEN N'CHARGING' THEN 4
          WHEN N'READY' THEN 5
          WHEN N'IN_USE' THEN 6
          ELSE 7 END,
        StateOfChargePercent ASC,
        BatteryID ASC
    OFFSET (@PageNumber-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_BatteryOps_GetReplacementCandidates
    @CustomerID BIGINT,
    @AssetID BIGINT,
    @SiteID BIGINT = NULL,
    @Top INT = 20
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ReadyMinSOC DECIMAL(6,2)=85.00, @MinSOH DECIMAL(6,2)=70.00;
    SELECT @ReadyMinSOC=ReadyBatteryMinSOC, @MinSOH=MinimumAllowedSOH
    FROM dbo.BatteryOperationalPolicy WHERE CustomerID=@CustomerID;

    SET @Top = CASE WHEN @Top < 1 THEN 20 WHEN @Top > 100 THEN 100 ELSE @Top END;

    SELECT TOP (@Top)
        m.BatteryID,
        m.BatterySerialNo,
        m.BatteryChemistry,
        m.RatedCapacityAh,
        l.SiteID,
        l.StateOfChargePercent,
        l.StateOfHealthPercent,
        l.BatteryTemperatureC,
        l.CellVoltageDeltaV,
        l.CycleCount,
        l.LastBmsDateTimeUtc,
        l.BatteryOperationalStatus,
        CAST(CASE WHEN @SiteID IS NOT NULL AND l.SiteID=@SiteID THEN 1 ELSE 0 END AS BIT) AS SameSite
    FROM dbo.AssetBatteryMaster m
    INNER JOIN dbo.BatteryLiveStatus l ON l.BatteryID=m.BatteryID
    WHERE m.CustomerID=@CustomerID
      AND m.IsActive=1
      AND l.CurrentAssetID IS NULL
      AND l.BatteryOperationalStatus IN (N'READY',N'AVAILABLE')
      AND ISNULL(l.IsCharging,0)=0
      AND ISNULL(l.HasCriticalFault,0)=0
      AND ISNULL(l.ActiveFaultCount,0)=0
      AND l.StateOfChargePercent >= @ReadyMinSOC
      AND (l.StateOfHealthPercent IS NULL OR l.StateOfHealthPercent >= @MinSOH)
      AND NOT EXISTS
      (
          SELECT 1 FROM dbo.AssetBatteryAssignment a
          WHERE a.BatteryID=m.BatteryID AND a.IsActive=1 AND a.RemovedDateTimeUtc IS NULL
      )
    ORDER BY
      CASE WHEN @SiteID IS NOT NULL AND l.SiteID=@SiteID THEN 0 ELSE 1 END,
      l.StateOfChargePercent DESC,
      CASE WHEN l.StateOfHealthPercent IS NULL THEN 1 ELSE 0 END,
      l.StateOfHealthPercent DESC,
      l.LastBmsDateTimeUtc DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_BatteryOps_GetSwapQueue
    @CustomerID BIGINT,
    @SiteID BIGINT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @SwapSoonSOC DECIMAL(6,2)=25.00,
            @ReadyMinSOC DECIMAL(6,2)=85.00,
            @MinSOH DECIMAL(6,2)=70.00;

    SELECT
      @SwapSoonSOC=SwapSoonSOC,
      @ReadyMinSOC=ReadyBatteryMinSOC,
      @MinSOH=MinimumAllowedSOH
    FROM dbo.BatteryOperationalPolicy WHERE CustomerID=@CustomerID;

    SELECT
        a.AssetID,
        a.BatteryID AS CurrentBatteryID,
        m.BatterySerialNo AS CurrentBatterySerialNo,
        l.SiteID,
        l.StateOfChargePercent AS CurrentSOC,
        l.StateOfHealthPercent AS CurrentSOH,
        l.BatteryTemperatureC,
        l.CellVoltageDeltaV,
        l.BatteryOperationalStatus,
        l.HasCriticalFault,
        l.ActiveFaultCount,
        l.LastBmsDateTimeUtc,
        r.BatteryID AS RecommendedBatteryID,
        r.BatterySerialNo AS RecommendedBatterySerialNo,
        r.StateOfChargePercent AS RecommendedSOC,
        r.StateOfHealthPercent AS RecommendedSOH,
        r.SiteID AS RecommendedSiteID
    FROM dbo.AssetBatteryAssignment a
    INNER JOIN dbo.AssetBatteryMaster m ON m.BatteryID=a.BatteryID
    LEFT JOIN dbo.BatteryLiveStatus l ON l.BatteryID=a.BatteryID
    OUTER APPLY
    (
        SELECT TOP (1)
            rm.BatteryID,
            rm.BatterySerialNo,
            rl.StateOfChargePercent,
            rl.StateOfHealthPercent,
            rl.SiteID
        FROM dbo.AssetBatteryMaster rm
        INNER JOIN dbo.BatteryLiveStatus rl ON rl.BatteryID=rm.BatteryID
        WHERE rm.CustomerID=@CustomerID
          AND rm.IsActive=1
          AND rl.CurrentAssetID IS NULL
          AND rl.BatteryOperationalStatus IN (N'READY',N'AVAILABLE')
          AND ISNULL(rl.IsCharging,0)=0
          AND ISNULL(rl.HasCriticalFault,0)=0
          AND ISNULL(rl.ActiveFaultCount,0)=0
          AND rl.StateOfChargePercent >= @ReadyMinSOC
          AND (rl.StateOfHealthPercent IS NULL OR rl.StateOfHealthPercent >= @MinSOH)
          AND NOT EXISTS
          (
              SELECT 1 FROM dbo.AssetBatteryAssignment ax
              WHERE ax.BatteryID=rm.BatteryID AND ax.IsActive=1 AND ax.RemovedDateTimeUtc IS NULL
          )
        ORDER BY
          CASE WHEN l.SiteID IS NOT NULL AND rl.SiteID=l.SiteID THEN 0 ELSE 1 END,
          rl.StateOfChargePercent DESC,
          CASE WHEN rl.StateOfHealthPercent IS NULL THEN 1 ELSE 0 END,
          rl.StateOfHealthPercent DESC,
          rl.LastBmsDateTimeUtc DESC
    ) r
    WHERE a.CustomerID=@CustomerID
      AND a.IsActive=1
      AND a.RemovedDateTimeUtc IS NULL
      AND (@SiteID IS NULL OR l.SiteID=@SiteID)
      AND
      (
          l.StateOfChargePercent <= @SwapSoonSOC
          OR l.BatteryOperationalStatus IN (N'LOW_SOC',N'SWAP_REQUIRED',N'FAULTED')
          OR ISNULL(l.HasCriticalFault,0)=1
      )
    ORDER BY
      CASE l.BatteryOperationalStatus WHEN N'FAULTED' THEN 0 WHEN N'SWAP_REQUIRED' THEN 1 ELSE 2 END,
      l.StateOfChargePercent ASC,
      a.AssetID;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_BatteryOps_GetBatteryDetails
    @CustomerID BIGINT,
    @BatteryID BIGINT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        m.*,
        l.CurrentAssetID,
        l.SiteID,
        l.BatteryOperationalStatus,
        l.StateOfChargePercent,
        l.StateOfHealthPercent,
        l.PackVoltageV,
        l.PackCurrentA,
        l.PackPowerKW,
        l.BatteryTemperatureC,
        l.CellVoltageMinV,
        l.CellVoltageMaxV,
        l.CellVoltageDeltaV,
        l.IsCharging,
        l.ChargerConnected,
        l.CycleCount,
        l.HasWarning,
        l.HasCriticalFault,
        l.ActiveFaultCount,
        l.LastBmsDateTimeUtc,
        a.BatteryAssignmentID,
        a.AssignedDateTimeUtc
    FROM dbo.AssetBatteryMaster m
    LEFT JOIN dbo.BatteryLiveStatus l ON l.BatteryID=m.BatteryID
    LEFT JOIN dbo.AssetBatteryAssignment a
      ON a.BatteryID=m.BatteryID AND a.IsActive=1 AND a.RemovedDateTimeUtc IS NULL
    WHERE m.CustomerID=@CustomerID AND m.BatteryID=@BatteryID;

    SELECT TOP (100)
        BatteryAssignmentID, AssetID, AssignedDateTimeUtc, RemovedDateTimeUtc,
        SOCAtAssignment, SOCAtRemoval, SOHAtAssignment, SOHAtRemoval,
        AssignmentReason, RemovalReason, AssignedBy, RemovedBy, IsActive
    FROM dbo.AssetBatteryAssignment
    WHERE CustomerID=@CustomerID AND BatteryID=@BatteryID
    ORDER BY AssignedDateTimeUtc DESC, BatteryAssignmentID DESC;

    SELECT TOP (100)
        ChargingSessionID, SiteID, StartDateTimeUtc, EndDateTimeUtc,
        StartSOC, EndSOC, StartSOH, EndSOH,
        EnergyAddedKWh, MaximumTemperatureC, MaximumCellDeltaV, CompletionReason
    FROM dbo.BatteryChargingSession
    WHERE CustomerID=@CustomerID AND BatteryID=@BatteryID
    ORDER BY StartDateTimeUtc DESC, ChargingSessionID DESC;

    SELECT TOP (100)
        BatteryAlarmEventID, AlarmCode, AlarmName, Severity,
        RaisedDateTimeUtc, ClearedDateTimeUtc, IsActive, Remarks
    FROM dbo.AssetBatteryAlarmEvent
    WHERE CustomerID=@CustomerID AND BatteryID=@BatteryID
    ORDER BY RaisedDateTimeUtc DESC, BatteryAlarmEventID DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_BatteryOps_GetBatteryTelemetry
    @CustomerID BIGINT,
    @BatteryID BIGINT,
    @FromUtc DATETIME2(0) = NULL,
    @ToUtc DATETIME2(0) = NULL,
    @Top INT = 500
AS
BEGIN
    SET NOCOUNT ON;
    SET @Top = CASE WHEN @Top < 1 THEN 500 WHEN @Top > 5000 THEN 5000 ELSE @Top END;

    SELECT TOP (@Top)
        BatteryTelemetryID, AssetID, EventDateTimeUtc,
        PackVoltageV, PackCurrentA, PackPowerKW,
        StateOfChargePercent, StateOfHealthPercent,
        BatteryTemperatureC, MinimumCellTemperatureC, MaximumCellTemperatureC,
        CellVoltageMinV, CellVoltageMaxV, CellVoltageDeltaV,
        IsCharging, ChargerConnected, CycleCount,
        BmsStatus, HasWarning, HasCriticalFault, FaultCode
    FROM dbo.AssetBatteryTelemetry
    WHERE CustomerID=@CustomerID
      AND BatteryID=@BatteryID
      AND (@FromUtc IS NULL OR EventDateTimeUtc>=@FromUtc)
      AND (@ToUtc IS NULL OR EventDateTimeUtc<@ToUtc)
    ORDER BY EventDateTimeUtc DESC, BatteryTelemetryID DESC;
END;
GO
