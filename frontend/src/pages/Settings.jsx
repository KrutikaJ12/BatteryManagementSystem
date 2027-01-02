import React, { useState } from "react";
import { Settings as SettingsIcon, Save, Check } from "lucide-react";

export default function Settings() {
  const [pollIntervalSec, setPollIntervalSec] = useState(30);
  const [lowSocThreshold, setLowSocThreshold] = useState(20);
  const [maxTempThreshold, setMaxTempThreshold] = useState(45);
  const [autoSwapAlerts, setAutoSwapAlerts] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-5 text-slate-900 dark:text-slate-100 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Configure polling intervals, BMS alert thresholds, and swap notifications
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-[#293c55]">
          <SettingsIcon className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-semibold">Telemetry &amp; Thresholds</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Polling Interval (sec)
            </label>
            <input
              type="number"
              min={5}
              max={300}
              value={pollIntervalSec}
              onChange={(e) => setPollIntervalSec(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Low SOC Alert (%)
            </label>
            <input
              type="number"
              min={5}
              max={50}
              value={lowSocThreshold}
              onChange={(e) => setLowSocThreshold(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Max Temp Alert (°C)
            </label>
            <input
              type="number"
              min={30}
              max={80}
              value={maxTempThreshold}
              onChange={(e) => setMaxTempThreshold(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 pt-1 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={autoSwapAlerts}
            onChange={(e) => setAutoSwapAlerts(e.target.checked)}
            className="h-4 w-4 accent-blue-600"
          />
          <span>Highlight EVs in Swap Queue when SOC drops below Low SOC threshold</span>
        </label>

        <div className="pt-2 flex items-center gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{saved ? "Saved" : "Save Settings"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}