import React, { useState, useMemo } from "react";
import { Calendar, Download, AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

const cycleData = [
  { time: "8:00 AM", soc: 35, voltage: 20, temp: 12 },
  { time: "9:00 AM", soc: 58, voltage: 38, temp: 26 },
  { time: "10:30 AM", soc: 52, voltage: 34, temp: 22 },
  { time: "12:00 PM", soc: 84.2, voltage: 54, temp: 44 },
  { time: "2:00 PM", soc: 62, voltage: 41, temp: 31 },
  { time: "4:00 PM", soc: 69, voltage: 49, temp: 35 },
  { time: "8:00 PM", soc: 88, voltage: 72, temp: 48 },
];

const allReports = [
  { id: "BMS-101", vehicle: "EV Bus #12", voltage: "86.7", temp: "42 °C", soh: "90%", status: "Healthy" },
  { id: "BMS-102", vehicle: "EV Bus #12", voltage: "84.8", temp: "42 °C", soh: "90%", status: "Elevated Temp" },
  { id: "BMS-103", vehicle: "Forklift #04", voltage: "89.5", temp: "42 °C", soh: "96%", status: "Healthy" },
  { id: "BMS-104", vehicle: "Forklift #04", voltage: "74.4", temp: "42 °C", soh: "96%", status: "Charging" },
  { id: "BMS-105", vehicle: "Forklift #04", voltage: "84.3", temp: "42 °C", soh: "90%", status: "Healthy" },
];

const badgeStyles = {
  Healthy:
    "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30",
  "Elevated Temp":
    "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30",
  Charging:
    "bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30",
};

const Reports = ({ globalSearch = "" }) => {
  const [dateRange, setDateRange] = useState("Last 30 Days");
  const [packFilter, setPackFilter] = useState("All");
  const [alertFilter, setAlertFilter] = useState("All");

  const filteredReports = useMemo(() => {
    return allReports.filter((row) => {
      const matchSearch =
        row.id.toLowerCase().includes(globalSearch.toLowerCase()) ||
        row.vehicle.toLowerCase().includes(globalSearch.toLowerCase());
      const matchPack = packFilter === "All" || row.id === packFilter;
      const matchAlert =
        alertFilter === "All" ||
        (alertFilter === "Elevated" && row.status === "Elevated Temp") ||
        (alertFilter === "Healthy" && row.status === "Healthy");
      return matchSearch && matchPack && matchAlert;
    });
  }, [globalSearch, packFilter, alertFilter]);

  const handleExportCSV = () => {
    const header = "Report ID,Vehicle / Asset,Voltage (V),Temperature,Health (SoH),Status\n";
    const rows = filteredReports
      .map((r) => `${r.id},${r.vehicle},${r.voltage},${r.temp},${r.soh},${r.status}`)
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bms-reports.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">
          Battery Reports & Analytics
        </h1>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-xs font-medium">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="Last 7 Days" className="dark:bg-slate-900">Last 7 Days</option>
              <option value="Last 30 Days" className="dark:bg-slate-900">Last 30 Days</option>
              <option value="Last 90 Days" className="dark:bg-slate-900">Last 90 Days</option>
            </select>
          </div>

          <select
            value={packFilter}
            onChange={(e) => setPackFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-xs font-medium focus:outline-none cursor-pointer"
          >
            <option value="All" className="dark:bg-slate-900">Pack ID: All</option>
            {allReports.map((r) => (
              <option key={r.id} value={r.id} className="dark:bg-slate-900">
                {r.id}
              </option>
            ))}
          </select>

          <select
            value={alertFilter}
            onChange={(e) => setAlertFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-xs font-medium focus:outline-none cursor-pointer"
          >
            <option value="All" className="dark:bg-slate-900">Alert Level: All</option>
            <option value="Healthy" className="dark:bg-slate-900">Healthy</option>
            <option value="Elevated" className="dark:bg-slate-900">Elevated Temp</option>
          </select>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Reports Generated
          </p>
          <p className="text-2xl font-bold mt-2">1,248</p>
          <p className="text-xs font-medium text-emerald-500 mt-2">+14 today</p>
        </div>

        <div className="bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Avg. SoC (State of Charge)
          </p>
          <p className="text-2xl font-bold mt-2">84.2%</p>
          <div className="w-full h-2 bg-slate-200 dark:bg-slate-700/70 rounded-full overflow-hidden mt-3">
            <div className="h-full w-[84.2%] rounded-full bg-gradient-to-r from-blue-500 to-emerald-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Peak Cell Temp
          </p>
          <p className="text-2xl font-bold mt-2">42.8 °C</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Normal (max 45 °C)
          </p>
        </div>

        <div className="bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Critical Alerts
          </p>
          <div className="flex items-center gap-3 mt-2">
            <p className="text-2xl font-bold">2</p>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/15 text-rose-500 border border-rose-500/30">
              <AlertTriangle className="w-3 h-3" />
              Alert
            </span>
          </div>
        </div>
      </div>

      {/* Chart + Table Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Charge & Discharge Cycle Chart */}
        <div className="lg:col-span-5 bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col">
          <h3 className="text-sm font-semibold mb-4">
            Battery Charge & Discharge Cycle History
          </h3>
          <div className="flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cycleData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="socGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="voltGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
                <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "10px",
                    color: "#f8fafc",
                    fontSize: "12px",
                  }}
                />
                <Area type="monotone" dataKey="soc" name="SoC %" stroke="#38bdf8" strokeWidth={2} fill="url(#socGrad)" />
                <Area type="monotone" dataKey="voltage" name="Load %" stroke="#f59e0b" strokeWidth={2} fill="url(#voltGrad)" />
                <Area type="monotone" dataKey="temp" name="Thermal %" stroke="#a855f7" strokeWidth={2} fill="url(#tempGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Battery Pack Reports Table */}
        <div className="lg:col-span-7 bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold">Recent Battery Pack Reports</h3>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-xs">
                <tr>
                  <th className="px-4 py-3 font-medium">Report ID</th>
                  <th className="px-4 py-3 font-medium">Vehicle / Asset</th>
                  <th className="px-4 py-3 font-medium">Voltage (V)</th>
                  <th className="px-4 py-3 font-medium">Temperature</th>
                  <th className="px-4 py-3 font-medium">Health (SoH)</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredReports.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3 font-semibold text-xs sm:text-sm">
                      {row.id}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 text-xs sm:text-sm">
                      {row.vehicle}
                    </td>
                    <td className="px-4 py-3 text-xs sm:text-sm">{row.voltage}</td>
                    <td className="px-4 py-3 text-xs sm:text-sm">{row.temp}</td>
                    <td className="px-4 py-3 text-xs sm:text-sm">{row.soh}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${badgeStyles[row.status]}`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {filteredReports.length === 0 && (
                  <tr>
                    <td colSpan="6" className="px-4 py-8 text-center text-slate-400 text-xs">
                      No matching reports found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Previous</span>
            <button className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold">
              1
            </span>
            <button className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reports;