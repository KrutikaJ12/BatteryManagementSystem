import React, { useState, useRef, useEffect } from "react";
import {
  Menu,
  Search,
  Sun,
  Moon,
  Bell,
  User,
  Settings,
  LogOut,
  BatteryCharging,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import mheLogo from '../assets/mheLogo.jpeg'
import mhelogo from "../assets/mhelogo-no-bg.png"

const Header = ({
  onToggleSidebar,
  darkMode,
  onToggleDarkMode,
  search,
  setSearch,
}) => {
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;

    try {
      setLoggingOut(true);
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout error:", error);
      // AuthContext clears local login state even if the API request fails.
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const displayName = user?.fullName || user?.userName || "User";
  const displayEmail = user?.emailId || user?.userName || "";

  return (
    <header className="h-16 shrink-0 sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0f172a]/95 backdrop-blur-md text-slate-800 dark:text-slate-100 transition-colors">
      {/* Left: Hamburger + Brand */}
      <div className="flex items-center gap-3 min-w-0">
        {/* <button
          onClick={onToggleSidebar}
          aria-label="Toggle Sidebar"
          className="p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button> */}

        <div className="flex items-center gap-2.5 min-w-0">
          {/* <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <BatteryCharging className="w-5 h-5" />
          </div> */}

          {/* <div className="leading-tight truncate">
            <h2 className="text-sm sm:text-base font-semibold tracking-tight truncate">
              Battery Management System
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
              Live Telemetry & Reports
            </p>
          </div> */}
          <div className="flex items-center min-w-0">
            <img
              src={mhelogo}
              alt="MHE Mobility"
              className="h-10 w-auto max-w-45 object-contain"
            />
          </div>
        </div>
      </div>

      {/* Right: Search + Theme + Notifications + Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3" ref={dropdownRef}>
        <div className="relative hidden md:block">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="w-52 lg:w-64 pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>

        {/* Theme Switch */}
        <button
          onClick={onToggleDarkMode}
          aria-label="Toggle Light/Dark Mode"
          className="flex items-center gap-1 p-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 cursor-pointer transition-colors"
        >
          <span
            className={`p-1 rounded-full transition-colors ${
              !darkMode ? "bg-white text-amber-500 shadow-sm" : "text-slate-400"
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
          </span>

          <span
            className={`p-1 rounded-full transition-colors ${
              darkMode
                ? "bg-slate-700 text-blue-300 shadow-sm"
                : "text-slate-400"
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
          </span>
        </button>

        {/* Notifications */}
        <button
          aria-label="Notifications"
          className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
        </button>

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center shadow-sm">
              <User className="w-4 h-4" />
            </span>

            <span className="text-sm font-medium hidden sm:inline max-w-28 truncate">
              {displayName}
            </span>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1.5 z-50">
              <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                <p className="text-sm font-semibold truncate">{displayName}</p>

                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {displayEmail}
                </p>
              </div>

              <button
                onClick={() => setProfileOpen(false)}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-slate-400" />
                <span>Settings</span>
              </button>

              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-4 h-4" />
                <span>{loggingOut ? "Logging out..." : "Logout"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
