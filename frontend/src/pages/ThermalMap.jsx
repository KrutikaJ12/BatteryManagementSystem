import React, { useState, useMemo } from "react";
import { Thermometer } from "lucide-react";

const thermalPacks = {
  "BAT-NL01N5922-001": [23.3, 23.8, 24.1, 24.9, 23.6, 23.4],
  "BAT-NL01N5922-004": [34.2, 39.6, 44.2, 37.8, 35.1, 33.9],
  "BAT-NL01N5922-009": [24.8, 25.0, 25.2, 24.9, 25.1, 24.7],
};

function zoneClasses(temp) {
  if (temp >= 40) {
    return "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300";
  }
  if (temp >= 33) {
    return "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  return "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
}

export default function ThermalMap() {
  const packIds = Object.keys(thermalPacks);
  const [selectedPack, setSelectedPack] = useState(packIds[0]);

  const sensors = thermalPacks[selectedPack] || [];
  const stats = useMemo(() => {
    if (!sensors.length) return { min: 0, max: 0, avg: 0 };
    const min = Math.min(...sensors);
    const max = Math.max(...sensors);
    const avg = sensors.reduce((a, b) => a + b, 0) / sensors.length;
    return {
      min: min.toFixed(1),
      max: max.toFixed(1),
      avg: avg.toFixed(1),
    };
  }, [sensors]);

  return (
    <div className="space-y-5 text-slate-900 dark:text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Thermal Map
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Sensor-by-sensor pack temperature distribution and hotspot zones
          </p>
        </div>

        <select
          value={selectedPack}
          onChange={(e) => setSelectedPack(e.target.value)}
          className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-[#293c55] bg-white dark:bg-[#101c2e] text-xs sm:text-sm font-medium outline-none cursor-pointer self-start sm:self-auto"
        >
          {packIds.map((id) => (
            <option key={id} value={id} className="dark:bg-[#101c2e]">
              {id}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">Min Sensor</p>
          <p className="text-2xl font-bold mt-1">{stats.min}°C</p>
        </div>
        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">Average Temp</p>
          <p className="text-2xl font-bold mt-1">{stats.avg}°C</p>
        </div>
        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">Peak Hotspot</p>
          <p className="text-2xl font-bold mt-1 text-rose-500">{stats.max}°C</p>
        </div>
      </div>

      <section className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Thermometer className="w-4 h-4 text-amber-500" />
          <h2 className="text-sm font-semibold">Sensor Zones — {selectedPack}</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {sensors.map((temp, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-4 text-center transition-transform hover:-translate-y-0.5 ${zoneClasses(
                temp
              )}`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                T{idx + 1}
              </p>
              <p className="text-2xl font-bold mt-2">{temp.toFixed(1)}°C</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}