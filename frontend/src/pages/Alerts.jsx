import React, { useState, useMemo } from "react";
import { BellRing, CheckCircle2, AlertTriangle } from "lucide-react";

const initialAlerts = [
  {
    id: "ALT-104",
    severity: "CRITICAL",
    batteryId: "BAT-NL01N5922-004",
    code: "CELL_TEMP_HIGH",
    message: "Cell 02 temperature crossed 44°C threshold",
    time: "2026-12-31 15:22:10",
    acknowledged: false,
  },
  {
    id: "ALT-103",
    severity: "WARNING",
    batteryId: "BAT-NL01N5922-002",
    code: "DELTA_V_DRIFT",
    message: "Cell voltage delta exceeded 25 mV during discharge",
    time: "2026-12-31 14:48:03",
    acknowledged: false,
  },
  {
    id: "ALT-102",
    severity: "INFO",
    batteryId: "BAT-NL01N5922-001",
    code: "COMM_IDLE",
    message: "Pack entered offline telemetry mode",
    time: "2026-12-31 01:39:08",
    acknowledged: true,
  },
];

const severityBadge = {
  CRITICAL:
    "bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30",
  WARNING:
    "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30",
  INFO:
    "bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30",
};

export default function Alerts({ globalSearch = "" }) {
  const [alerts, setAlerts] = useState(initialAlerts);
  const [severityFilter, setSeverityFilter] = useState("ALL");

  const filtered = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return alerts.filter((a) => {
      const matchSev = severityFilter === "ALL" || a.severity === severityFilter;
      const matchQ =
        !q ||
        a.id.toLowerCase().includes(q) ||
        a.batteryId.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.message.toLowerCase().includes(q);
      return matchSev && matchQ;
    });
  }, [alerts, severityFilter, globalSearch]);

  const acknowledgeAlert = (id) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a))
    );
  };

  const activeCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <div className="space-y-5 text-slate-900 dark:text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Alerts &amp; Alarms
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Active BMS fault triggers, thermal warnings, and acknowledgment log
          </p>
        </div>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-[#293c55] bg-white dark:bg-[#101c2e] text-xs sm:text-sm font-medium outline-none cursor-pointer self-start sm:self-auto"
        >
          <option value="ALL" className="dark:bg-[#101c2e]">All Severities</option>
          <option value="CRITICAL" className="dark:bg-[#101c2e]">Critical</option>
          <option value="WARNING" className="dark:bg-[#101c2e]">Warning</option>
          <option value="INFO" className="dark:bg-[#101c2e]">Info</option>
        </select>
      </div>

      <section className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#293c55] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BellRing className="w-4 h-4 text-rose-500" />
            <h2 className="text-sm font-semibold">Alarm Feed</h2>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
            {activeCount} Unacknowledged
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-[#293c55]">
          {filtered.map((a) => (
            <div
              key={a.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-[#192940] transition-colors"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${severityBadge[a.severity]}`}>
                    {a.severity}
                  </span>
                  <span className="text-xs font-semibold">{a.batteryId}</span>
                  <span className="text-xs text-slate-400">· {a.code}</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200">{a.message}</p>
                <p className="text-[11px] text-slate-400">{a.time}</p>
              </div>

              {a.acknowledged ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  Acknowledged
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => acknowledgeAlert(a.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Acknowledge
                </button>
              )}
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="px-5 py-8 text-center text-sm text-slate-400">
              No alarms match your filter.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}