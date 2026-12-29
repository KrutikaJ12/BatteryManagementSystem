SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

CREATE OR ALTER PROCEDURE dbo.usp_BatteryOps_PerformSwap
    @CustomerID BIGINT,
    @AssetID BIGINT,
    @InstalledBatteryID BIGINT,
    @UserID BIGINT = NULL,
    @SwapReason NVARCHAR(100) = N'LOW_SOC',
    @Remarks NVARCHAR(500) = NULL,
    @AllowNonReadyBattery BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE
        @Now DATETIME2(0)=SYSUTCDATETIME(),
        @RemovedBatteryID BIGINT=NULL,
        @RemovedSOC DECIMAL(6,2)=NULL,
        @RemovedSOH DECIMAL(6,2)=NULL,
        @InstalledSOC DECIMAL(6,2)=NULL,
        @InstalledSOH DECIMAL(6,2)=NULL,
        @InstalledStatus NVARCHAR(30)=NULL,
        @SiteID BIGINT=NULL,
        @Result INT;

    BEGIN TRANSACTION;
    BEGIN TRY
        EXEC @Result=sys.sp_getapplock
            @Resource=CONCAT(N'BatterySwap:Asset:',@AssetID),
            @LockMode=N'Exclusive', @LockOwner=N'Transaction', @LockTimeout=5000;
        IF @Result < 0 THROW 51100, 'Could not lock asset for battery swap.', 1;

        EXEC @Result=sys.sp_getapplock
            @Resource=CONCAT(N'BatterySwap:Battery:',@InstalledBatteryID),
            @LockMode=N'Exclusive', @LockOwner=N'Transaction', @LockTimeout=5000;
        IF @Result < 0 THROW 51101, 'Could not lock replacement battery for battery swap.', 1;

        IF NOT EXISTS
        (
            SELECT 1 FROM dbo.AssetMaster
            WHERE CustomerID=@CustomerID AND AssetID=@AssetID AND Status=N'Active'
        ) THROW 51102, 'Asset does not exist, is inactive, or belongs to another customer.', 1;

        IF NOT EXISTS
        (
            SELECT 1 FROM dbo.AssetBatteryMaster
            WHERE CustomerID=@CustomerID AND BatteryID=@InstalledBatteryID AND IsActive=1
        ) THROW 51103, 'Replacement battery does not exist, is inactive, or belongs to another customer.', 1;

        IF EXISTS
        (
            SELECT 1 FROM dbo.AssetBatteryAssignment
            WHERE CustomerID=@CustomerID AND BatteryID=@InstalledBatteryID
              AND IsActive=1 AND RemovedDateTimeUtc IS NULL
              AND AssetID<>@AssetID
        ) THROW 51104, 'Replacement battery is already installed in another asset.', 1;

        SELECT TOP(1)
            @RemovedBatteryID=a.BatteryID,
            @RemovedSOC=l.StateOfChargePercent,
            @RemovedSOH=l.StateOfHealthPercent,
            @SiteID=l.SiteID
        FROM dbo.AssetBatteryAssignment a WITH (UPDLOCK,HOLDLOCK)
        LEFT JOIN dbo.BatteryLiveStatus l ON l.BatteryID=a.BatteryID
        WHERE a.CustomerID=@CustomerID AND a.AssetID=@AssetID
          AND a.IsActive=1 AND a.RemovedDateTimeUtc IS NULL
        ORDER BY a.AssignedDateTimeUtc DESC, a.BatteryAssignmentID DESC;

        IF @RemovedBatteryID=@InstalledBatteryID
            THROW 51105, 'The selected battery is already installed in this asset.', 1;

        SELECT
            @InstalledSOC=StateOfChargePercent,
            @InstalledSOH=StateOfHealthPercent,
            @InstalledStatus=BatteryOperationalStatus,
            @SiteID=COALESCE(@SiteID,SiteID)
        FROM dbo.BatteryLiveStatus WITH (UPDLOCK,HOLDLOCK)
        WHERE CustomerID=@CustomerID AND BatteryID=@InstalledBatteryID;

        IF @AllowNonReadyBattery=0
           AND ISNULL(@InstalledStatus,N'') NOT IN (N'READY',N'AVAILABLE')
            THROW 51106, 'Replacement battery is not READY/AVAILABLE.', 1;

        IF @RemovedBatteryID IS NOT NULL
        BEGIN
            UPDATE dbo.AssetBatteryAssignment
            SET RemovedDateTimeUtc=@Now,
                SOCAtRemoval=@RemovedSOC,
                SOHAtRemoval=@RemovedSOH,
                RemovalReason=@SwapReason,
                RemovedBy=@UserID,
                IsActive=0
            WHERE CustomerID=@CustomerID AND AssetID=@AssetID
              AND BatteryID=@RemovedBatteryID
              AND IsActive=1 AND RemovedDateTimeUtc IS NULL;
        END;

        INSERT dbo.AssetBatteryAssignment
        (
            CustomerID,BatteryID,AssetID,
            AssignedDateTimeUtc,RemovedDateTimeUtc,
            SOCAtAssignment,SOCAtRemoval,SOHAtAssignment,SOHAtRemoval,
            AssignmentReason,RemovalReason,AssignedBy,RemovedBy,IsActive,CreatedDateTimeUtc
        )
        VALUES
        (
            @CustomerID,@InstalledBatteryID,@AssetID,
            @Now,NULL,
            @InstalledSOC,NULL,@InstalledSOH,NULL,
            N'SWAP',NULL,@UserID,NULL,1,@Now
        );

        INSERT dbo.BatterySwapEvent
        (
            CustomerID,AssetID,RemovedBatteryID,InstalledBatteryID,
            SwapDateTimeUtc,RemovedBatterySOC,InstalledBatterySOC,
            RemovedBatterySOH,InstalledBatterySOH,
            SwapReason,SiteID,PerformedBy,Remarks,CreatedDateTimeUtc
        )
        VALUES
        (
            @CustomerID,@AssetID,@RemovedBatteryID,@InstalledBatteryID,
            @Now,@RemovedSOC,@InstalledSOC,
            @RemovedSOH,@InstalledSOH,
            @SwapReason,@SiteID,@UserID,@Remarks,@Now
        );

        IF @RemovedBatteryID IS NOT NULL
        BEGIN
            UPDATE dbo.BatteryLiveStatus
            SET CurrentAssetID=NULL,
                BatteryOperationalStatus=CASE
                    WHEN ISNULL(HasCriticalFault,0)=1 OR ISNULL(ActiveFaultCount,0)>0 THEN N'FAULTED'
                    WHEN ISNULL(IsCharging,0)=1 THEN N'CHARGING'
                    ELSE N'WAITING_FOR_CHARGE' END,
                UpdatedDateTimeUtc=@Now
            WHERE CustomerID=@CustomerID AND BatteryID=@RemovedBatteryID;
        END;

        UPDATE dbo.BatteryLiveStatus
        SET CurrentAssetID=@AssetID,
            SiteID=COALESCE(SiteID,@SiteID),
            BatteryOperationalStatus=N'IN_USE',
            UpdatedDateTimeUtc=@Now
        WHERE CustomerID=@CustomerID AND BatteryID=@InstalledBatteryID;

        UPDATE dbo.AssetLiveStatus
        SET BatteryID=@InstalledBatteryID, UpdatedDateTimeUtc=@Now
        WHERE CustomerID=@CustomerID AND AssetID=@AssetID;

        /* Keep the old AssetBatteryMaster.AssetID column synchronized if it still exists.
           It is legacy/denormalized and is no longer authoritative. */
        IF COL_LENGTH(N'dbo.AssetBatteryMaster',N'AssetID') IS NOT NULL
        BEGIN
            EXEC sys.sp_executesql
              N'UPDATE dbo.AssetBatteryMaster SET AssetID=NULL WHERE CustomerID=@C AND BatteryID=@Old;\n                UPDATE dbo.AssetBatteryMaster SET AssetID=@A WHERE CustomerID=@C AND BatteryID=@New;',
              N'@C BIGINT,@A BIGINT,@Old BIGINT,@New BIGINT',
              @C=@CustomerID,@A=@AssetID,@Old=@RemovedBatteryID,@New=@InstalledBatteryID;
        END;

        DECLARE @SwapID BIGINT=SCOPE_IDENTITY();
        COMMIT TRANSACTION;

        SELECT TOP(1)
            e.BatterySwapEventID, e.AssetID, e.RemovedBatteryID, e.InstalledBatteryID,
            e.SwapDateTimeUtc, e.RemovedBatterySOC, e.InstalledBatterySOC,
            e.RemovedBatterySOH, e.InstalledBatterySOH, e.SwapReason, e.SiteID, e.PerformedBy, e.Remarks
        FROM dbo.BatterySwapEvent e
        WHERE e.CustomerID=@CustomerID AND e.AssetID=@AssetID
        ORDER BY e.BatterySwapEventID DESC;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
