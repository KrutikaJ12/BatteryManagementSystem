SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

/*
  Battery Operations foundation.
  Assumes the battery-centric tables already exist:
    dbo.AssetBatteryMaster
    dbo.AssetBatteryAssignment
    dbo.BatteryLiveStatus
    dbo.BatterySwapEvent
    dbo.BatteryChargingSession
    dbo.AssetBatteryTelemetry
    dbo.AssetBatteryAlarmEvent
*/

IF OBJECT_ID(N'dbo.BatteryOperationalPolicy', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BatteryOperationalPolicy
    (
        PolicyID                BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        CustomerID              BIGINT NOT NULL,
        SwapSoonSOC             DECIMAL(6,2) NOT NULL CONSTRAINT DF_BatteryPolicy_SwapSoon DEFAULT (25.00),
        SwapRequiredSOC         DECIMAL(6,2) NOT NULL CONSTRAINT DF_BatteryPolicy_SwapRequired DEFAULT (15.00),
        ReadyBatteryMinSOC      DECIMAL(6,2) NOT NULL CONSTRAINT DF_BatteryPolicy_ReadySOC DEFAULT (85.00),
        MinimumAllowedSOH       DECIMAL(6,2) NOT NULL CONSTRAINT DF_BatteryPolicy_MinSOH DEFAULT (70.00),
        OfflineAfterMinutes     INT NOT NULL CONSTRAINT DF_BatteryPolicy_Offline DEFAULT (30),
        MaxAllowedTemperatureC  DECIMAL(8,2) NULL,
        MaxCellVoltageDeltaV    DECIMAL(8,4) NULL,
        UpdatedDateTimeUtc      DATETIME2(0) NOT NULL CONSTRAINT DF_BatteryPolicy_Updated DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT UQ_BatteryOperationalPolicy_Customer UNIQUE(CustomerID),
        CONSTRAINT CK_BatteryPolicy_SOC CHECK
        (
            SwapRequiredSOC >= 0 AND SwapRequiredSOC <= 100
            AND SwapSoonSOC >= SwapRequiredSOC AND SwapSoonSOC <= 100
            AND ReadyBatteryMinSOC >= 0 AND ReadyBatteryMinSOC <= 100
            AND MinimumAllowedSOH >= 0 AND MinimumAllowedSOH <= 100
        )
    );
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_BatteryOps_ApplyTelemetry
    @CustomerID              BIGINT,
    @AssetID                 BIGINT,
    @BatteryID               BIGINT,
    @BatteryTelemetryID      BIGINT,
    @EventDateTimeUtc        DATETIME2(0),
    @SOC                     DECIMAL(6,2) = NULL,
    @SOH                     DECIMAL(6,2) = NULL,
    @PackVoltageV            DECIMAL(12,3) = NULL,
    @PackCurrentA            DECIMAL(12,3) = NULL,
    @PackPowerKW             DECIMAL(12,3) = NULL,
    @BatteryTemperatureC     DECIMAL(8,2) = NULL,
    @CellVoltageMinV         DECIMAL(8,4) = NULL,
    @CellVoltageMaxV         DECIMAL(8,4) = NULL,
    @CellVoltageDeltaV       DECIMAL(8,4) = NULL,
    @IsCharging              BIT = NULL,
    @ChargerConnected        BIT = NULL,
    @CycleCount              INT = NULL,
    @HasWarning              BIT = NULL,
    @HasCriticalFault        BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE
        @SwapSoonSOC         DECIMAL(6,2) = 25.00,
        @SwapRequiredSOC     DECIMAL(6,2) = 15.00,
        @ReadyMinSOC         DECIMAL(6,2) = 85.00,
        @MinSOH              DECIMAL(6,2) = 70.00,
        @Status              NVARCHAR(30),
        @ActiveFaultCount    INT = 0,
        @CurrentAssetID      BIGINT = NULL,
        @CanAutoOpenCharging BIT = 1;

    SELECT
        @SwapSoonSOC     = SwapSoonSOC,
        @SwapRequiredSOC = SwapRequiredSOC,
        @ReadyMinSOC     = ReadyBatteryMinSOC,
        @MinSOH          = MinimumAllowedSOH
    FROM dbo.BatteryOperationalPolicy
    WHERE CustomerID = @CustomerID;

    SELECT TOP (1) @CurrentAssetID = a.AssetID
    FROM dbo.AssetBatteryAssignment AS a
    WHERE a.CustomerID = @CustomerID
      AND a.BatteryID = @BatteryID
      AND a.IsActive = 1
      AND a.RemovedDateTimeUtc IS NULL
    ORDER BY a.AssignedDateTimeUtc DESC, a.BatteryAssignmentID DESC;

    SELECT @ActiveFaultCount = COUNT(*)
    FROM dbo.AssetBatteryAlarmEvent AS ae
    WHERE ae.CustomerID = @CustomerID
      AND ae.BatteryID = @BatteryID
      AND ae.IsActive = 1;

    /* If ChargerID is mandatory and has no default, the listener cannot invent it. */
    IF EXISTS
    (
        SELECT 1
        FROM sys.columns c
        WHERE c.object_id=OBJECT_ID(N'dbo.BatteryChargingSession')
          AND c.name=N'ChargerID'
          AND c.is_nullable=0
          AND c.default_object_id=0
    )
        SET @CanAutoOpenCharging=0;

    /*
      Order matters: safety > charging > swap requirement > normal use > pool state.
      SOH is optional because the supplied DBC currently does not expose an SOH signal.
    */
    SET @Status = CASE
        WHEN ISNULL(@HasCriticalFault, 0) = 1 OR @ActiveFaultCount > 0 THEN N'FAULTED'
        WHEN ISNULL(@IsCharging, 0) = 1 THEN N'CHARGING'
        WHEN @CurrentAssetID IS NOT NULL AND @SOC IS NOT NULL AND @SOC <= @SwapRequiredSOC THEN N'SWAP_REQUIRED'
        WHEN @CurrentAssetID IS NOT NULL AND @SOC IS NOT NULL AND @SOC <= @SwapSoonSOC THEN N'LOW_SOC'
        WHEN @CurrentAssetID IS NOT NULL THEN N'IN_USE'
        WHEN @SOC IS NOT NULL AND @SOC >= @ReadyMinSOC AND (@SOH IS NULL OR @SOH >= @MinSOH) THEN N'READY'
        ELSE N'WAITING_FOR_CHARGE'
    END;

    UPDATE dbo.BatteryLiveStatus WITH (UPDLOCK, ROWLOCK)
    SET
        CurrentAssetID            = @CurrentAssetID,
        BatteryOperationalStatus  = @Status,
        StateOfChargePercent      = COALESCE(@SOC, StateOfChargePercent),
        StateOfHealthPercent      = COALESCE(@SOH, StateOfHealthPercent),
        PackVoltageV              = COALESCE(@PackVoltageV, PackVoltageV),
        PackCurrentA              = COALESCE(@PackCurrentA, PackCurrentA),
        PackPowerKW               = COALESCE(@PackPowerKW, PackPowerKW),
        BatteryTemperatureC       = COALESCE(@BatteryTemperatureC, BatteryTemperatureC),
        CellVoltageMinV           = COALESCE(@CellVoltageMinV, CellVoltageMinV),
        CellVoltageMaxV           = COALESCE(@CellVoltageMaxV, CellVoltageMaxV),
        CellVoltageDeltaV         = COALESCE(@CellVoltageDeltaV, CellVoltageDeltaV),
        IsCharging                = COALESCE(@IsCharging, IsCharging),
        ChargerConnected          = COALESCE(@ChargerConnected, ChargerConnected),
        CycleCount                = COALESCE(@CycleCount, CycleCount),
        HasWarning                = COALESCE(@HasWarning, HasWarning),
        HasCriticalFault          = COALESCE(@HasCriticalFault, HasCriticalFault),
        ActiveFaultCount          = @ActiveFaultCount,
        LastBmsDateTimeUtc        = CASE
                                      WHEN LastBmsDateTimeUtc IS NULL OR @EventDateTimeUtc >= LastBmsDateTimeUtc
                                      THEN @EventDateTimeUtc ELSE LastBmsDateTimeUtc END,
        UpdatedDateTimeUtc        = SYSUTCDATETIME()
    WHERE BatteryID = @BatteryID
      AND CustomerID = @CustomerID
      AND (LastBmsDateTimeUtc IS NULL OR @EventDateTimeUtc >= LastBmsDateTimeUtc);

    IF @@ROWCOUNT = 0
       AND NOT EXISTS (SELECT 1 FROM dbo.BatteryLiveStatus WHERE BatteryID=@BatteryID)
    BEGIN
        INSERT dbo.BatteryLiveStatus
        (
            BatteryID, CustomerID, CurrentAssetID, BatteryOperationalStatus,
            StateOfChargePercent, StateOfHealthPercent,
            PackVoltageV, PackCurrentA, PackPowerKW,
            BatteryTemperatureC,
            CellVoltageMinV, CellVoltageMaxV, CellVoltageDeltaV,
            IsCharging, ChargerConnected, CycleCount,
            HasWarning, HasCriticalFault, ActiveFaultCount,
            LastBmsDateTimeUtc, UpdatedDateTimeUtc
        )
        VALUES
        (
            @BatteryID, @CustomerID, @CurrentAssetID, @Status,
            @SOC, @SOH,
            @PackVoltageV, @PackCurrentA, @PackPowerKW,
            @BatteryTemperatureC,
            @CellVoltageMinV, @CellVoltageMaxV, @CellVoltageDeltaV,
            @IsCharging, @ChargerConnected, @CycleCount,
            @HasWarning, @HasCriticalFault, @ActiveFaultCount,
            @EventDateTimeUtc, SYSUTCDATETIME()
        );
    END;

    /* Charging lifecycle. One open session per battery. */
    IF @IsCharging = 1 AND @CanAutoOpenCharging=1
    BEGIN
        IF NOT EXISTS
        (
            SELECT 1
            FROM dbo.BatteryChargingSession WITH (UPDLOCK, HOLDLOCK)
            WHERE CustomerID = @CustomerID
              AND BatteryID = @BatteryID
              AND EndDateTimeUtc IS NULL
        )
        BEGIN
            INSERT dbo.BatteryChargingSession
            (
                CustomerID, BatteryID, SiteID,
                StartDateTimeUtc, EndDateTimeUtc,
                StartSOC, EndSOC, StartSOH, EndSOH,
                EnergyAddedKWh, MaximumTemperatureC, MaximumCellDeltaV,
                CompletionReason, CreatedDateTimeUtc
            )
            SELECT
                @CustomerID, @BatteryID, bls.SiteID,
                @EventDateTimeUtc, NULL,
                @SOC, NULL, @SOH, NULL,
                NULL, @BatteryTemperatureC, @CellVoltageDeltaV,
                NULL, SYSUTCDATETIME()
            FROM dbo.BatteryLiveStatus AS bls
            WHERE bls.BatteryID = @BatteryID;
        END
        ELSE
        BEGIN
            UPDATE dbo.BatteryChargingSession
            SET
                MaximumTemperatureC = CASE
                    WHEN @BatteryTemperatureC IS NULL THEN MaximumTemperatureC
                    WHEN MaximumTemperatureC IS NULL OR @BatteryTemperatureC > MaximumTemperatureC THEN @BatteryTemperatureC
                    ELSE MaximumTemperatureC END,
                MaximumCellDeltaV = CASE
                    WHEN @CellVoltageDeltaV IS NULL THEN MaximumCellDeltaV
                    WHEN MaximumCellDeltaV IS NULL OR @CellVoltageDeltaV > MaximumCellDeltaV THEN @CellVoltageDeltaV
                    ELSE MaximumCellDeltaV END
            WHERE CustomerID = @CustomerID
              AND BatteryID = @BatteryID
              AND EndDateTimeUtc IS NULL;
        END;
    END
    ELSE IF @IsCharging = 0
    BEGIN
        UPDATE dbo.BatteryChargingSession
        SET
            EndDateTimeUtc = @EventDateTimeUtc,
            EndSOC = COALESCE(@SOC, EndSOC),
            EndSOH = COALESCE(@SOH, EndSOH),
            MaximumTemperatureC = CASE
                WHEN @BatteryTemperatureC IS NULL THEN MaximumTemperatureC
                WHEN MaximumTemperatureC IS NULL OR @BatteryTemperatureC > MaximumTemperatureC THEN @BatteryTemperatureC
                ELSE MaximumTemperatureC END,
            MaximumCellDeltaV = CASE
                WHEN @CellVoltageDeltaV IS NULL THEN MaximumCellDeltaV
                WHEN MaximumCellDeltaV IS NULL OR @CellVoltageDeltaV > MaximumCellDeltaV THEN @CellVoltageDeltaV
                ELSE MaximumCellDeltaV END,
            CompletionReason = COALESCE(CompletionReason, N'BMS_CHARGING_STOPPED')
        WHERE CustomerID = @CustomerID
          AND BatteryID = @BatteryID
          AND EndDateTimeUtc IS NULL;
    END;
END;
GO
