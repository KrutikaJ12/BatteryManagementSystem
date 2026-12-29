# Battery Operations Module v1

This package is the first operational implementation after converting the EV platform to a battery-centric model.

## What it implements

- Physical battery live status (`BatteryLiveStatus`) updated from each BMS telemetry event.
- Battery operational states: `IN_USE`, `LOW_SOC`, `SWAP_REQUIRED`, `CHARGING`, `READY`, `WAITING_FOR_CHARGE`, `FAULTED`, `OFFLINE`.
- Customer policy thresholds for swap/readiness/offline behavior.
- Live battery pool API and React dashboard.
- Swap queue with recommended replacement battery.
- Transactional battery swap using `AssetBatteryAssignment` as the authoritative asset↔battery relationship.
- Battery detail/lifetime view.
- Automatic charging-session open/close where the charging-session schema allows it.

## Critical architectural rule

`AssetBatteryAssignment` is authoritative. `AssetBatteryMaster.AssetID` is legacy/denormalized only and should not be used by new application logic.

## SQL deployment order

1. `001_BatteryOperations_Live_and_Policy.sql`
2. `002_BatteryOperations_Read_APIs.sql`
3. `003_BatteryOperations_Swap.sql`
4. `004_Seed_BatteryLiveStatus.sql`
5. Optional: `005_Optional_Seed_Assignments_From_Legacy.sql`

The policy table defaults are:

- Swap soon: 25%
- Swap required: 15%
- Replacement battery ready: 85%
- Minimum SOH: 70% (ignored when SOH is unavailable)
- BMS offline threshold: 30 minutes

Insert a customer-specific policy row to override them.

## Node.js endpoints

Mount `src/routes/batteryOperations.routes.js` under `/api/battery-operations` behind your existing JWT middleware.

- `GET /api/battery-operations/summary`
- `GET /api/battery-operations/batteries`
- `GET /api/battery-operations/swap-queue`
- `GET /api/battery-operations/assets/:assetId/replacements`
- `POST /api/battery-operations/swaps`
- `GET /api/battery-operations/batteries/:batteryId`
- `GET /api/battery-operations/batteries/:batteryId/telemetry`

The API never accepts `CustomerID` from React. It reads it from `req.user` set by authentication.

### Swap request

```json
{
  "assetId": 105,
  "installedBatteryId": 42,
  "swapReason": "LOW_SOC",
  "remarks": "Replaced at shift change"
}
```

`usp_BatteryOps_PerformSwap` locks the asset and replacement battery, validates availability, closes the old assignment, opens the new one, writes `BatterySwapEvent`, updates both live battery rows, and updates `AssetLiveStatus.BatteryID` in one SQL transaction.

## React integration

Use:

```jsx
import BatteryOperationsDashboard from './modules/battery/pages/BatteryOperationsDashboard';

<BatteryOperationsDashboard
  onOpenBattery={(row) => navigate(`/battery/${row.BatteryID}`)}
/>
```

Add a route for `BatteryDetails.jsx` for the physical-battery lifetime view.

## TCP listener integration

Use the companion `MultiVendorAssetIngestion_AtlantaEL400_BatteryOps_v17.zip`.

The key listener changes are:

1. Resolve BatteryID from the active `AssetBatteryAssignment`, not `AssetBatteryMaster.AssetID`.
2. Continue storing BMS telemetry even when no assignment exists, but keep `BatteryID=NULL` instead of attributing it to the wrong battery.
3. After a linked battery telemetry row is written, execute `dbo.usp_BatteryOps_ApplyTelemetry` in the same SQL transaction to refresh `BatteryLiveStatus` and charging lifecycle.

## Important first-use check

Every EV currently in service needs one active `AssetBatteryAssignment`. If you converted from the earlier schema and have not populated assignments yet, review `005_Optional_Seed_Assignments_From_Legacy.sql`.
# BatteryManagementSystem
