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
import Chart from "react-apexcharts";
const statusOptions = [
  "",
  "IN_USE",

  "CHARGING",
  "LOW_SOC",
  "SWAP_REQUIRED",
  "WAITING_FOR_CHARGE",
  "FAULTED",
  "OFFLINE",
];

const statusBadge = {
  OFFLINE:
    "bg-slate-200/80 text-slate-700 border border-slate-300/70 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30",
  IN_USE:
    "bg-blue-500/15 text-blue-700 border border-blue-500/30 dark:text-blue-400",
  READY:
    "bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 dark:text-emerald-400",
  CHARGING:
    "bg-cyan-500/15 text-cyan-700 border border-cyan-500/30 dark:text-cyan-400",
  LOW_SOC:
    "bg-amber-500/15 text-amber-700 border border-amber-500/30 dark:text-amber-400",
  FAULTED:
    "bg-rose-500/15 text-rose-700 border border-rose-500/30 dark:text-rose-400",
  SWAP_REQUIRED:
    "bg-rose-500/15 text-rose-700 border border-rose-500/30 dark:text-rose-400",
  WAITING_FOR_CHARGE:
    "bg-orange-500/15 text-orange-700 border border-orange-500/30 dark:text-orange-400",
};

const getValue = (value, fallback = "—") =>
  value === null || value === undefined || value === "" ? fallback : value;

const formatStatus = (status) =>
  status ? status.replaceAll("_", " ") : "UNKNOWN";

function DistributionChart({
  title,
  subtitle,
  labels,
  values,
  type = "donut",
  colors,
}) {
  const total = values.reduce((sum, value) => sum + value, 0);

  const options = {
    chart: {
      type,
      toolbar: { show: false },
      fontFamily: "inherit",
    },
    colors,
    labels,
    legend: {
      position: "bottom",
      fontSize: "12px",
    },
    dataLabels: {
      enabled: total > 0,
    },
    stroke: {
      width: 2,
      colors: ["transparent"],
    },
    plotOptions: {
      pie: {
        donut: {
          size: "68%",
          labels: {
            show: true,
            total: {
              show: true,
              label: "Batteries",
              formatter: (w) =>
                w.globals.seriesTotals.reduce((a, b) => a + b, 0),
            },
          },
        },
      },
      bar: {
        borderRadius: 5,
        columnWidth: "45%",
      },
    },
    xaxis: {
      categories: labels,
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: {
        formatter: (value) => Math.round(value),
      },
    },
    grid: {
      borderColor: "#94a3b8",
      strokeDashArray: 4,
    },
    tooltip: {
      y: {
        formatter: (value) => `${value} batteries`,
      },
    },
  };

  return (
    <section className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl shadow-sm p-4">
      <div className="mb-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          {title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {subtitle}
        </p>
      </div>

      {total === 0 ? (
        <div className=" h-45 xl:h-65  flex items-center justify-center text-sm text-slate-400">
          No data available
        </div>
      ) : (
        <Chart
          type={type}
          options={options}
          series={
            type === "bar"
              ? [{ name: "Batteries", data: values }]
              : values
          }
          height={220}
        />
      )}
    </section>
  );
}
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

  const refresh = useCallback(async () => {
    setError("");
    setRefreshing(true);
    setLoadingPool(true);
    setLoadingQueue(true);

    try {
      const [summaryResponse, poolResponse, queueResponse] = await Promise.all([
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

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const timer = setInterval(refresh, 30000);
    return () => clearInterval(timer);
  }, [refresh]);

  const stats = useMemo(() => {
    const count = (status) =>
      pool.filter((battery) => battery.status === status).length;

    const lowSocCount = pool.filter(
      (battery) =>
        battery.status === "LOW_SOC" ||
        (battery.soc != null && Number(battery.soc) < 20),
    ).length;

    return [
      {
        label: "Batteries",
        value: getValue(
          summary.totalBatteries ?? summary.TotalBatteries,
          pool.length,
        ),
        icon: BatteryFull,
        color: "text-blue-600 dark:text-blue-400",
        bg: "bg-blue-500/10 group-hover:bg-white/20",
        cornerGradient:
          "linear-gradient(225deg, rgba(37,99,235,0.92) 0%, rgba(79,70,229,0.45) 45%, rgba(79,70,229,0) 78%)",
      },
      {
        label: "In use",
        value: getValue(summary.inUse ?? summary.InUseCount, count("IN_USE")),
        icon: Activity,
        color: "text-indigo-600 dark:text-indigo-400",
        bg: "bg-indigo-500/10 group-hover:bg-white/20",
        cornerGradient:
          "linear-gradient(225deg, rgba(79,70,229,0.92) 0%, rgba(59,130,246,0.45) 45%, rgba(59,130,246,0) 78%)",
      },
      {
        label: "Charging",
        value: getValue(
          summary.charging ?? summary.ChargingCount,
          count("CHARGING"),
        ),
        icon: Zap,
        color: "text-cyan-600 dark:text-cyan-400",
        bg: "bg-cyan-500/10 group-hover:bg-white/20",
        cornerGradient:
          "linear-gradient(225deg, rgba(8,145,178,0.92) 0%, rgba(59,130,246,0.45) 45%, rgba(59,130,246,0) 78%)",
      },
      {
        label: "Low SOC",
        value: getValue(summary.lowSoc ?? summary.LowSocCount, lowSocCount),
        icon: AlertTriangle,
        color: "text-amber-600 dark:text-amber-400",
        bg: "bg-amber-500/10 group-hover:bg-white/20",
        cornerGradient:
          "linear-gradient(225deg, rgba(245,158,11,0.92) 0%, rgba(249,115,22,0.45) 45%, rgba(249,115,22,0) 78%)",
      },
      {
        label: "Swap required",
        value: getValue(
          summary.swapRequired ?? summary.SwapRequiredCount,
          swapQueue.length,
        ),
        icon: ArrowLeftRight,
        color: "text-rose-600 dark:text-rose-400",
        bg: "bg-rose-500/10 group-hover:bg-white/20",
        cornerGradient:
          "linear-gradient(225deg, rgba(244,63,94,0.92) 0%, rgba(249,115,22,0.45) 45%, rgba(249,115,22,0) 78%)",
      },
      {
        label: "Faulted",
        value: getValue(
          summary.faulted ?? summary.FaultedCount,
          count("FAULTED"),
        ),
        icon: AlertTriangle,
        color: "text-red-600 dark:text-red-400",
        bg: "bg-red-500/10 group-hover:bg-white/20",
        cornerGradient:
          "linear-gradient(225deg, rgba(220,38,38,0.92) 0%, rgba(219,39,119,0.45) 45%, rgba(219,39,119,0) 78%)",
      },
      {
        label: "Offline",
        value: getValue(
          summary.offline ?? summary.OfflineCount,
          count("OFFLINE"),
        ),
        icon: WifiOff,
        color: "text-slate-600 dark:text-slate-400",
        bg: "bg-slate-500/10 group-hover:bg-white/20",
        cornerGradient:
          "linear-gradient(225deg, rgba(71,85,105,0.95) 0%, rgba(15,23,42,0.5) 45%, rgba(15,23,42,0) 78%)",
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
    <div className="space-y-5 text-slate-900 dark:text-slate-100">
      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Battery Operations
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Live battery pool, swap readiness, charging and BMS health
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#17263c] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 disabled:opacity-60 cursor-pointer transition-colors self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-400">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* KPI CARDS WITH RIGHT-CENTERED ICON & TOP-CORNER GRADIENT */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="group relative overflow-hidden bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] hover:border-transparent rounded-xl px-4 py-4 shadow-sm dark:shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 ease-out cursor-pointer"
            >
              <div
                style={{ backgroundImage: item.cornerGradient }}
                className="pointer-events-none absolute -inset-px opacity-0 group-hover:opacity-100 transition-opacity duration-300"
              />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <div>
                  <p className="text-2xl font-bold leading-none text-slate-900 dark:text-white group-hover:text-white transition-colors duration-300">
                    {item.value}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 group-hover:text-white/95 mt-2 transition-colors duration-300">
                    {item.label}
                  </p>
                </div>

                <div
                  className={`w-10 h-10 rounded-lg shrink-0 ${item.bg} ${item.color} group-hover:text-white flex items-center justify-center transition-colors duration-300`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* SWAP QUEUE */}
      {/* <section className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl shadow-sm dark:shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#293c55] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Swap queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                EVs whose installed battery needs attention
              </p>
            </div>
          </div>

          <span className="inline-flex items-center justify-center min-w-6 h-6 px-2 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
            {swapQueue.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left min-w-[700px]">
            <thead className="bg-slate-50 dark:bg-[#17263c] text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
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

            <tbody className="divide-y divide-slate-100 dark:divide-[#293c55]">
              {loadingQueue ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-8 text-center text-slate-500 dark:text-slate-400"
                  >
                    Loading swap queue...
                  </td>
                </tr>
              ) : swapQueue.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-8 text-center text-sm text-emerald-600 dark:text-emerald-400 font-medium"
                  >
                    No battery swap is currently required.
                  </td>
                </tr>
              ) : (
                swapQueue.map((row, index) => (
                  <tr
                    key={row.asset ?? row.AssetID ?? index}
                    className="hover:bg-slate-50 dark:hover:bg-[#192940] transition-colors"
                  >
                    <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                      {getValue(row.asset ?? row.AssetName ?? row.AssetID)}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {getValue(row.currentBattery ?? row.BatterySerialNo)}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {formatStatus(row.status ?? row.Status)}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {getValue(row.soc ?? row.StateOfChargePercent)}%
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {getValue(row.recommended ?? row.RecommendedBattery)}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {getValue(row.readySoc ?? row.ReadySOC)}%
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => setSwapItem(row)}
                        className="px-3 py-1.5 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-700 dark:text-blue-400 hover:bg-blue-500/25 text-xs font-semibold transition-colors cursor-pointer"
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
      </section> */}

      {/* BATTERY STATISTICS CHARTS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <DistributionChart
          title="Battery SOC Distribution"
          subtitle={`Average SOC: ${summary.AverageSOC ?? "—"}%`}
          labels={["0–25%", "25–50%", "50–75%", "75–100%"]}
          values={[
            Number(summary.SOC_0_25 ?? 0),
            Number(summary.SOC_25_50 ?? 0),
            Number(summary.SOC_50_75 ?? 0),
            Number(summary.SOC_75_100 ?? 0),
          ]}
          colors={["#ef4444", "#f59e0b", "#3b82f6", "#10b981"]}
        />

        <DistributionChart
          title="Battery SOH Distribution"
          subtitle={`Average SOH: ${summary.AverageSOH ?? "—"}%`}
          labels={["0–25%", "25–50%", "50–75%", "75–100%"]}
          values={[
            Number(summary.SOH_0_25 ?? 0),
            Number(summary.SOH_25_50 ?? 0),
            Number(summary.SOH_50_75 ?? 0),
            Number(summary.SOH_75_100 ?? 0),
          ]}
          colors={["#ef4444", "#f59e0b", "#3b82f6", "#10b981"]}
        />

        <DistributionChart
          title="Battery Temperature Distribution"
          subtitle="Number of batteries in each temperature range"
          type="bar"
          labels={["0–15°C", "15–30°C", "30–45°C", "Above 45°C"]}
          values={[
            Number(summary.Temperature_0_15 ?? 0),
            Number(summary.Temperature_15_30 ?? 0),
            Number(summary.Temperature_30_45 ?? 0),
            Number(summary.Temperature_Above45 ?? 0),
          ]}
          colors={["#3b82f6", "#10b981", "#f59e0b", "#ef4444"]}
        />

        <DistributionChart
          title="Charging Status"
          subtitle="Current charging state across the battery pool"
          labels={["Charging", "Not Charging", "Unknown"]}
          values={[
            Number(summary.ChargingCount ?? 0),
            Number(summary.NotChargingCount ?? 0),
            Number(summary.ChargingUnknownCount ?? 0),
          ]}
          colors={["#06b6d4", "#64748b", "#f59e0b"]}
        />
      </div>

      {/* SEARCH AND FILTER */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filter.search}
            onChange={(event) => handleSearch(event.target.value)}
            placeholder="Search battery ID, serial, BMS ID or asset"
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#293c55] bg-white dark:bg-[#101c2e] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
          />
        </div>

        <select
          value={filter.status}
          onChange={(event) => handleStatusChange(event.target.value)}
          className="px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#293c55] bg-white dark:bg-[#101c2e] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 sm:w-52 cursor-pointer"
        >
          {statusOptions.map((status) => (
            <option key={status} value={status} className="dark:bg-[#101c2e]">
              {status ? formatStatus(status) : "All statuses"}
            </option>
          ))}
        </select>
      </div>

      {/* BATTERY POOL */}
      <section className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl shadow-sm dark:shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#293c55] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BatteryCharging className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Battery pool
            </h2>
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            {pool.length} batteries loaded
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left min-w-[1050px]">
            <thead className="bg-slate-50 dark:bg-[#17263c] text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3 font-medium">Battery</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Machine No.</th>
                <th className="px-5 py-3 font-medium">SOC</th>
                <th className="px-5 py-3 font-medium">SOH</th>
                <th className="px-5 py-3 font-medium">Pack V</th>
                <th className="px-5 py-3 font-medium">Pack A</th>
                <th className="px-5 py-3 font-medium">Temp</th>
                <th className="px-5 py-3 font-medium">Cell Δ</th>
                <th className="px-5 py-3 font-medium">Last BMS</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-[#293c55]">
              {loadingPool ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-5 py-8 text-center text-slate-500 dark:text-slate-400"
                  >
                    Loading battery pool...
                  </td>
                </tr>
              ) : pool.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-5 py-8 text-center text-slate-500 dark:text-slate-400"
                  >
                    No batteries match your search or status filter.
                  </td>
                </tr>
              ) : (
                pool.map((battery) => (
                  <tr
                    key={battery.batteryId ?? battery.BatteryID}
                    onClick={() =>
                      onOpenBattery?.(battery.batteryId ?? battery.BatteryID)
                    }
                    className="hover:bg-slate-50 dark:hover:bg-[#192940] transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {getValue(battery.batteryId ?? battery.BatterySerialNo)}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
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

                    <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                      {getValue(battery.asset ?? battery.AssetName)}
                    </td>

                    <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                      {getValue(battery.soc ?? battery.StateOfChargePercent)}%
                    </td>

                    <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                      {getValue(battery.soh ?? battery.StateOfHealthPercent)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                      {getValue(battery.packV ?? battery.PackVoltageV)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                      {getValue(battery.packA ?? battery.PackCurrentA)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                      {getValue(battery.temp ?? battery.BatteryTemperatureC)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                      {getValue(battery.cellDelta ?? battery.CellVoltageDeltaV)}
                    </td>

                    <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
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
