import React, { useState, useMemo, useEffect, useCallback } from "react";
import { RefreshCw, Search, BatteryCharging, ArrowLeftRight } from "lucide-react";

const defaultBatteryPool = [
  {
    id: "ID 1",
    batteryId: "BAT-NL01N5922-001",
    serial: "NL01N5922001",
    bmsId: "BMS-001",
    status: "OFFLINE",
    asset: "—",
    soc: 51,
    soh: "—",
    packV: "49.4 V",
    packA: "0.0 A",
    temp: "23.3°C",
    cellDelta: "0.001 V",
    lastBms: "23/12/2026, 01:39:08",
  },
];

const defaultSwapQueue = [];

const statusBadge = {
  OFFLINE:
    "bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300/60 dark:border-slate-700",
  IN_USE:
    "bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30",
  READY:
    "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30",
  CHARGING:
    "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30",
  LOW_SOC:
    "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30",
  FAULTED:
    "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30",
};

const Dashboard = ({ globalSearch = "" }) => {
  const [batteries, setBatteries] = useState(defaultBatteryPool);
  const [swapQueue, setSwapQueue] = useState(defaultSwapQueue);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);

  const combinedSearch = (search || globalSearch).trim().toLowerCase();

  const fetchOperations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/battery-operations");
      if (!res.ok) throw new Error("API not available");
      const data = await res.json();
      if (Array.isArray(data?.batteries) && data.batteries.length > 0) {
        setBatteries(data.batteries);
      }
      if (Array.isArray(data?.swapQueue)) {
        setSwapQueue(data.swapQueue);
      }
    } catch {
      // Keep current/default pool data if backend endpoint isn't wired yet
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOperations();
  }, [fetchOperations]);

  const stats = useMemo(() => {
    const total = batteries.length;
    const inUse = batteries.filter((b) => b.status === "IN_USE").length;
    const ready = batteries.filter((b) => b.status === "READY").length;
    const charging = batteries.filter((b) => b.status === "CHARGING").length;
    const lowSoc = batteries.filter(
      (b) => b.status === "LOW_SOC" || Number(b.soc) < 20
    ).length;
    const swapRequired = swapQueue.length;
    const faulted = batteries.filter((b) => b.status === "FAULTED").length;
    const offline = batteries.filter((b) => b.status === "OFFLINE").length;

    return [
      { label: "Batteries", value: total },
      { label: "In use", value: inUse },
      { label: "Ready", value: ready },
      { label: "Charging", value: charging },
      { label: "Low SOC", value: lowSoc },
      { label: "Swap required", value: swapRequired },
      { label: "Faulted", value: faulted },
      { label: "Offline", value: offline },
    ];
  }, [batteries, swapQueue]);

  const filteredPool = useMemo(() => {
    return batteries.filter((b) => {
      const matchesStatus = statusFilter === "ALL" || b.status === statusFilter;
      const matchesQuery =
        !combinedSearch ||
        b.batteryId.toLowerCase().includes(combinedSearch) ||
        (b.serial || "").toLowerCase().includes(combinedSearch) ||
        (b.bmsId || "").toLowerCase().includes(combinedSearch) ||
        (b.asset || "").toLowerCase().includes(combinedSearch);
      return matchesStatus && matchesQuery;
    });
  }, [batteries, statusFilter, combinedSearch]);

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Battery Operations
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live battery pool, swap readiness, charging and BMS health
          </p>
        </div>

        <button
          onClick={fetchOperations}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131d31] text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800/70 disabled:opacity-60 cursor-pointer transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {stats.map((item) => (
          <div
            key={item.label}
            className="bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3.5 shadow-sm"
          >
            <p className="text-2xl font-bold leading-none">{item.value}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {item.label}
            </p>
          </div>
        ))}
      </div>

      {/* Swap Queue */}
      <section className="bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="w-4 h-4 text-slate-400" />
            <div>
              <h2 className="text-sm font-semibold">Swap queue</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                EVs whose installed battery needs attention
              </p>
            </div>
          </div>

          <span className="inline-flex items-center justify-center min-w-6 h-6 px-2 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
            {swapQueue.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3 font-medium">Asset</th>
                <th className="px-5 py-3 font-medium">Current battery</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">SOC</th>
                <th className="px-5 py-3 font-medium">Recommended</th>
                <th className="px-5 py-3 font-medium">Ready SOC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {swapQueue.length === 0 ? (
                <tr>
                  <td
                    colSpan="6"
                    className="px-5 py-8 text-center text-sm text-emerald-600 dark:text-emerald-400 font-medium"
                  >
                    No battery swap is currently required.
                  </td>
                </tr>
              ) : (
                swapQueue.map((row) => (
                  <tr
                    key={row.asset}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5 font-medium">{row.asset}</td>
                    <td className="px-5 py-3.5">{row.currentBattery}</td>
                    <td className="px-5 py-3.5">{row.status}</td>
                    <td className="px-5 py-3.5">{row.soc}%</td>
                    <td className="px-5 py-3.5">{row.recommended}</td>
                    <td className="px-5 py-3.5">{row.readySoc}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search battery ID, serial, BMS ID or asset"
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131d31] text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131d31] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40 sm:w-44 cursor-pointer"
        >
          <option value="ALL">All statuses</option>
          <option value="OFFLINE">Offline</option>
          <option value="IN_USE">In use</option>
          <option value="READY">Ready</option>
          <option value="CHARGING">Charging</option>
          <option value="LOW_SOC">Low SOC</option>
          <option value="FAULTED">Faulted</option>
        </select>
      </div>

      {/* Battery Pool Table */}
      <section className="bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <BatteryCharging className="w-4 h-4 text-emerald-500" />
          <h2 className="text-sm font-semibold">Battery pool</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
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
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredPool.map((b) => (
                <tr
                  key={b.batteryId}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-5 py-3.5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {b.batteryId}
                    </div>
                    <div className="text-[11px] text-slate-400">{b.id}</div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                        statusBadge[b.status] || statusBadge.OFFLINE
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                    {b.asset}
                  </td>
                  <td className="px-5 py-3.5 font-medium">{b.soc}%</td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                    {b.soh}
                  </td>
                  <td className="px-5 py-3.5">{b.packV}</td>
                  <td className="px-5 py-3.5">{b.packA}</td>
                  <td className="px-5 py-3.5">{b.temp}</td>
                  <td className="px-5 py-3.5">{b.cellDelta}</td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {b.lastBms}
                  </td>
                </tr>
              ))}

              {filteredPool.length === 0 && (
                <tr>
                  <td
                    colSpan="10"
                    className="px-5 py-8 text-center text-slate-400"
                  >
                    No batteries match your search or status filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;