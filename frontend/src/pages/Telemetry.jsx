import React, { useState, useMemo } from "react";
import { Activity, RefreshCw, Zap, Thermometer, Gauge } from "lucide-react";

const telemetryPacks = [
  {
    packId: "BAT-NL01N5922-001",
    asset: "EV Bus #12",
    packV: "49.4 V",
    packA: "18.6 A",
    powerKw: "0.92 kW",
    soc: 78,
    temp: "31.4°C",
    deltaV: "0.008 V",
    lastUpdate: "31/12/2026, 15:40:12",
  },
  {
    packId: "BAT-NL01N5922-004",
    asset: "Forklift #04",
    packV: "47.8 V",
    packA: "-32.4 A",
    powerKw: "-1.55 kW",
    soc: 42,
    temp: "38.9°C",
    deltaV: "0.024 V",
    lastUpdate: "31/12/2026, 15:40:09",
  },
  {
    packId: "BAT-NL01N5922-009",
    asset: "EV Van #07",
    packV: "51.2 V",
    packA: "0.0 A",
    powerKw: "0.00 kW",
    soc: 96,
    temp: "25.1°C",
    deltaV: "0.003 V",
    lastUpdate: "31/12/2026, 15:40:05",
  },
];

export default function Telemetry({ globalSearch = "" }) {
  const [selectedPack, setSelectedPack] = useState(telemetryPacks[0].packId);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return telemetryPacks;
    return telemetryPacks.filter(
      (p) =>
        p.packId.toLowerCase().includes(q) || p.asset.toLowerCase().includes(q)
    );
  }, [globalSearch]);

  const active =
    telemetryPacks.find((p) => p.packId === selectedPack) || telemetryPacks[0];

  const handleRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 450);
  };

  return (
    <div className="space-y-5 text-slate-900 dark:text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Telemetry
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time pack voltage, current, power flow, and cell spread
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedPack}
            onChange={(e) => setSelectedPack(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-[#293c55] bg-white dark:bg-[#101c2e] text-xs sm:text-sm font-medium outline-none cursor-pointer"
          >
            {telemetryPacks.map((p) => (
              <option key={p.packId} value={p.packId} className="dark:bg-[#101c2e]">
                {p.packId}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex h-9 items-center gap-2 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#17263c] text-xs sm:text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Pack Voltage</span>
            <Zap className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-bold mt-2">{active.packV}</p>
        </div>

        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Pack Current</span>
            <Gauge className="w-4 h-4 text-cyan-500" />
          </div>
          <p className="text-2xl font-bold mt-2">{active.packA}</p>
        </div>

        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Power</span>
            <Activity className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold mt-2">{active.powerKw}</p>
        </div>

        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Max Temp</span>
            <Thermometer className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold mt-2">{active.temp}</p>
        </div>
      </div>

      {/* Live Stream Table */}
      <section className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#293c55] flex items-center gap-2">
          <Activity className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-semibold">Live Pack Stream</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left min-w-[760px]">
            <thead className="bg-slate-50 dark:bg-[#17263c] text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3 font-medium">Battery</th>
                <th className="px-5 py-3 font-medium">Asset</th>
                <th className="px-5 py-3 font-medium">SOC</th>
                <th className="px-5 py-3 font-medium">Pack V</th>
                <th className="px-5 py-3 font-medium">Pack A</th>
                <th className="px-5 py-3 font-medium">Power</th>
                <th className="px-5 py-3 font-medium">Temp</th>
                <th className="px-5 py-3 font-medium">Cell Δ</th>
                <th className="px-5 py-3 font-medium">Last Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#293c55]">
              {filtered.map((p) => (
                <tr
                  key={p.packId}
                  onClick={() => setSelectedPack(p.packId)}
                  className={`cursor-pointer transition-colors ${
                    p.packId === selectedPack
                      ? "bg-blue-500/10"
                      : "hover:bg-slate-50 dark:hover:bg-[#192940]"
                  }`}
                >
                  <td className="px-5 py-3.5 font-semibold">{p.packId}</td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">{p.asset}</td>
                  <td className="px-5 py-3.5 font-medium">{p.soc}%</td>
                  <td className="px-5 py-3.5">{p.packV}</td>
                  <td className="px-5 py-3.5">{p.packA}</td>
                  <td className="px-5 py-3.5">{p.powerKw}</td>
                  <td className="px-5 py-3.5">{p.temp}</td>
                  <td className="px-5 py-3.5">{p.deltaV}</td>
                  <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {p.lastUpdate}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}