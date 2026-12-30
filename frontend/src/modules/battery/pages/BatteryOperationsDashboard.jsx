
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshCw,
  Search,
  BatteryCharging,
  ArrowLeftRight,
  BatteryFull,
  Activity,
  Zap,
  AlertTriangle,
  WifiOff,
} from "lucide-react";

import { batteryOperationsApi } from "../api/batteryOperationsApi";
import BatterySwapDialog from "../components/BatterySwapDialog";

const statusOptions = [
  "",
  "IN_USE",
  "READY",
  "CHARGING",
  "LOW_SOC",
  "SWAP_REQUIRED",
  "WAITING_FOR_CHARGE",
  "FAULTED",
  "OFFLINE",
];

const statusBadge = {
  OFFLINE:
    "bg-slate-500/15 text-slate-400 border border-slate-500/30",
  IN_USE:
    "bg-blue-500/15 text-blue-400 border border-blue-500/30",
  READY:
    "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30",
  CHARGING:
    "bg-cyan-500/15 text-cyan-400 border border-cyan-500/30",
  LOW_SOC:
    "bg-amber-500/15 text-amber-400 border border-amber-500/30",
  FAULTED:
    "bg-rose-500/15 text-rose-400 border border-rose-500/30",
  SWAP_REQUIRED:
    "bg-rose-500/15 text-rose-400 border border-rose-500/30",
  WAITING_FOR_CHARGE:
    "bg-orange-500/15 text-orange-400 border border-orange-500/30",
};

const getValue = (value, fallback = "—") =>
  value === null || value === undefined || value === ""
    ? fallback
    : value;

const formatStatus = (status) =>
  status ? status.replaceAll("_", " ") : "UNKNOWN";

export default function BatteryOperationsDashboard({ onOpenBattery }) {
  const [summary, setSummary] = useState({});
  const [pool, setPool] = useState([]);
  const [swapQueue, setSwapQueue] = useState([]);

  const [loadingPool, setLoadingPool] = useState(true);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState("");
  const [swapItem, setSwapItem] = useState(null);

  const [filter, setFilter] = useState({
    status: "",
    search: "",
    pageNumber: 1,
    pageSize: 50,
  });

  // Fetch dashboard data from backend
  const refresh = useCallback(async () => {
    setError("");
    setRefreshing(true);
    setLoadingPool(true);
    setLoadingQueue(true);

    try {
      const [summaryResponse, poolResponse, queueResponse] =
        await Promise.all([
          batteryOperationsApi.summary(),
          batteryOperationsApi.batteries(filter),
          batteryOperationsApi.swapQueue(),
        ]);

      setSummary(summaryResponse || {});
      setPool(poolResponse?.items || []);
      setSwapQueue(queueResponse?.items || []);
    } catch (err) {
      setError(err?.message || "Unable to load battery operations data.");
    } finally {
      setLoadingPool(false);
      setLoadingQueue(false);
      setRefreshing(false);
    }
  }, [filter]);

  // Initial load and filter changes
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Automatic refresh every 30 seconds
  useEffect(() => {
    const timer = setInterval(refresh, 30000);

    return () => clearInterval(timer);
  }, [refresh]);

  // Dashboard statistics
  const stats = useMemo(() => {
    const count = (status) =>
      pool.filter((battery) => battery.status === status).length;

    const lowSocCount = pool.filter(
      (battery) =>
        battery.status === "LOW_SOC" ||
        (battery.soc != null && Number(battery.soc) < 20)
    ).length;

    return [
      {
        label: "Batteries",
        value: getValue(
          summary.totalBatteries ?? summary.TotalBatteries,
          pool.length
        ),
        icon: BatteryFull,
        color: "text-blue-400",
        bg: "bg-blue-500/10",
      },
      {
        label: "In use",
        value: getValue(summary.inUse ?? summary.InUseCount, count("IN_USE")),
        icon: Activity,
        color: "text-indigo-400",
        bg: "bg-indigo-500/10",
      },
      {
        label: "Ready",
        value: getValue(summary.ready ?? summary.ReadyCount, count("READY")),
        icon: BatteryFull,
        color: "text-emerald-400",
        bg: "bg-emerald-500/10",
      },
      {
        label: "Charging",
        value: getValue(
          summary.charging ?? summary.ChargingCount,
          count("CHARGING")
        ),
        icon: Zap,
        color: "text-cyan-400",
        bg: "bg-cyan-500/10",
      },
      {
        label: "Low SOC",
        value: getValue(
          summary.lowSoc ?? summary.LowSocCount,
          lowSocCount
        ),
        icon: AlertTriangle,
        color: "text-amber-400",
        bg: "bg-amber-500/10",
      },
      {
        label: "Swap required",
        value: getValue(
          summary.swapRequired ?? summary.SwapRequiredCount,
          swapQueue.length
        ),
        icon: ArrowLeftRight,
        color: "text-rose-400",
        bg: "bg-rose-500/10",
      },
      {
        label: "Faulted",
        value: getValue(
          summary.faulted ?? summary.FaultedCount,
          count("FAULTED")
        ),
        icon: AlertTriangle,
        color: "text-red-400",
        bg: "bg-red-500/10",
      },
      {
        label: "Offline",
        value: getValue(
          summary.offline ?? summary.OfflineCount,
          count("OFFLINE")
        ),
        icon: WifiOff,
        color: "text-slate-400",
        bg: "bg-slate-500/10",
      },
    ];
  }, [pool, swapQueue, summary]);

  const handleSearch = (value) => {
    setFilter((previous) => ({
      ...previous,
      search: value,
      pageNumber: 1,
    }));
  };

  const handleStatusChange = (value) => {
    setFilter((previous) => ({
      ...previous,
      status: value,
      pageNumber: 1,
    }));
  };

  const handleSwapCompleted = () => {
    setSwapItem(null);
    refresh();
  };

  return (
    <div className="space-y-5 text-slate-100">

      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Battery Operations
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live battery pool, swap readiness, charging and BMS health
          </p>
        </div>

        <button
          onClick={refresh}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-[#17263c] text-sm font-medium text-slate-200 hover:bg-slate-700/70 disabled:opacity-60 cursor-pointer transition-colors"
        >
          <RefreshCw
            className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="bg-[#101c2e] border border-[#293c55] rounded-xl px-4 py-4 shadow-lg"
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`w-9 h-9 rounded-lg ${item.bg} ${item.color} flex items-center justify-center`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <p className="text-2xl font-bold text-white mt-3">
                {item.value}
              </p>

              <p className="text-xs text-slate-400 mt-1">
                {item.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* SWAP QUEUE */}
      <section className="bg-[#101c2e] border border-[#293c55] rounded-xl shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#293c55] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="w-4 h-4 text-cyan-400" />

            <div>
              <h2 className="text-sm font-semibold text-white">
                Swap queue
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                EVs whose installed battery needs attention
              </p>
            </div>
          </div>

          <span className="inline-flex items-center justify-center min-w-6 h-6 px-2 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            {swapQueue.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left min-w-[700px]">
            <thead className="bg-[#17263c] text-slate-400 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3 font-medium">Asset</th>
                <th className="px-5 py-3 font-medium">Current battery</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">SOC</th>
                <th className="px-5 py-3 font-medium">Recommended</th>
                <th className="px-5 py-3 font-medium">Ready SOC</th>
                <th className="px-5 py-3 font-medium">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#293c55]">
              {loadingQueue ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Loading swap queue...
                  </td>
                </tr>
              ) : swapQueue.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-8 text-center text-sm text-emerald-400"
                  >
                    No battery swap is currently required.
                  </td>
                </tr>
              ) : (
                swapQueue.map((row, index) => (
                  <tr
                    key={row.asset ?? row.AssetID ?? index}
                    className="hover:bg-[#192940] transition-colors"
                  >
                    <td className="px-5 py-3.5 font-medium text-white">
                      {getValue(row.asset ?? row.AssetName ?? row.AssetID)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-300">
                      {getValue(row.currentBattery ?? row.BatterySerialNo)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-300">
                      {formatStatus(row.status ?? row.Status)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-300">
                      {getValue(row.soc ?? row.StateOfChargePercent)}%
                    </td>

                    <td className="px-5 py-3.5 text-slate-300">
                      {getValue(row.recommended ?? row.RecommendedBattery)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-300">
                      {getValue(row.readySoc ?? row.ReadySOC)}%
                    </td>

                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => setSwapItem(row)}
                        className="px-3 py-1.5 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-400 hover:bg-blue-500/25 text-xs font-semibold transition-colors"
                      >
                        Swap
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* SEARCH AND FILTER */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />

          <input
            type="text"
            value={filter.search}
            onChange={(event) => handleSearch(event.target.value)}
            placeholder="Search battery ID, serial, BMS ID or asset"
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#293c55] bg-[#101c2e] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
          />
        </div>

        <select
          value={filter.status}
          onChange={(event) => handleStatusChange(event.target.value)}
          className="px-4 py-2.5 text-sm rounded-xl border border-[#293c55] bg-[#101c2e] text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 sm:w-52 cursor-pointer"
        >
          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {status ? formatStatus(status) : "All statuses"}
            </option>
          ))}
        </select>
      </div>

      {/* BATTERY POOL */}
      <section className="bg-[#101c2e] border border-[#293c55] rounded-xl shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#293c55] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BatteryCharging className="w-4 h-4 text-emerald-400" />

            <h2 className="text-sm font-semibold text-white">
              Battery pool
            </h2>
          </div>

          <span className="text-xs text-slate-400">
            {pool.length} batteries loaded
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left min-w-[1050px]">
            <thead className="bg-[#17263c] text-slate-400 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3 font-medium">Battery</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Asset</th>
                <th className="px-5 py-3 font-medium">SOC</th>
                <th className="px-5 py-3 font-medium">SOH</th>
                <th className="px-5 py-3 font-medium">Pack V</th>
                <th className="px-5 py-3 font-medium">Pack A</th>
                <th className="px-5 py-3 font-medium">Temp</th>
                <th className="px-5 py-3 font-medium">Cell Δ</th>
                <th className="px-5 py-3 font-medium">Last BMS</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#293c55]">
              {loadingPool ? (
                <tr>
                  <td colSpan={10} className="px-5 py-8 text-center text-slate-400">
                    Loading battery pool...
                  </td>
                </tr>
              ) : pool.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-8 text-center text-slate-400">
                    No batteries match your search or status filter.
                  </td>
                </tr>
              ) : (
                pool.map((battery) => (
                  <tr
                    key={battery.batteryId ?? battery.BatteryID}
                    onClick={() => onOpenBattery?.(
                      battery.batteryId ?? battery.BatteryID
                    )}
                    className="hover:bg-[#192940] transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-white">
                        {getValue(
                          battery.batteryId ?? battery.BatterySerialNo
                        )}
                      </div>

                      <div className="text-[11px] text-slate-500 mt-1">
                        {getValue(battery.id ?? battery.BatteryID)}
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase ${
                          statusBadge[battery.status ?? battery.Status] ||
                          statusBadge.OFFLINE
                        }`}
                      >
                        {formatStatus(battery.status ?? battery.Status)}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 text-slate-400">
                      {getValue(battery.asset ?? battery.AssetName)}
                    </td>

                    <td className="px-5 py-3.5 font-semibold text-white">
                      {getValue(
                        battery.soc ?? battery.StateOfChargePercent
                      )}%
                    </td>

                    <td className="px-5 py-3.5 text-slate-400">
                      {getValue(
                        battery.soh ?? battery.StateOfHealthPercent
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-slate-300">
                      {getValue(battery.packV ?? battery.PackVoltageV)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-300">
                      {getValue(battery.packA ?? battery.PackCurrentA)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-300">
                      {getValue(
                        battery.temp ?? battery.BatteryTemperatureC
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-slate-300">
                      {getValue(
                        battery.cellDelta ?? battery.CellVoltageDeltaV
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap">
                      {getValue(battery.lastBms ?? battery.LastBmsDateTimeUtc)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* BATTERY SWAP DIALOG */}
      <BatterySwapDialog
        item={swapItem}
        onClose={() => setSwapItem(null)}
        onCompleted={handleSwapCompleted}
      />
    </div>
  );
}
