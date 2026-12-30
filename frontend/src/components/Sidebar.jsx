import React from "react";
import {
  LayoutDashboard,
  FileBarChart2,
  Activity,
  BellRing,
  Thermometer,
  Settings,
} from "lucide-react";

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "reports", label: "Reports", icon: FileBarChart2 },
  { id: "telemetry", label: "Pack Telemetry", icon: Activity },
  { id: "alerts", label: "Alerts & Alarms", icon: BellRing },
  { id: "thermal", label: "Thermal Map", icon: Thermometer },
  { id: "settings", label: "Settings", icon: Settings },
];

const Sidebar = ({ isOpen, activePage, setActivePage }) => {
  return (
    <aside
      className={`shrink-0 flex flex-col justify-between overflow-hidden whitespace-nowrap border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] transition-all duration-300 ease-in-out ${
        isOpen ? "w-60 p-3" : "w-0 p-0 border-r-0"
      }`}
    >
      <div>
        <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Navigation
        </div>

        <nav className="flex flex-col gap-1">
          {navItems.map(({ id, label, icon: Icon }) => {
            const isActive = activePage === id;
            return (
              <button
                key={id}
                onClick={() => setActivePage(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-all ${
                  isActive
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-white" : "text-slate-400"
                  }`}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Live Status */}
      <div className="px-3 py-2.5 border-t border-slate-200 dark:border-slate-800/80 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span>Connected · Live</span>
      </div>
    </aside>
  );
};

export default Sidebar;