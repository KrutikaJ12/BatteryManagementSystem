
import React, { useState, useEffect } from "react";
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams,
} from "react-router-dom";

import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Reports from "./pages/Reports";

import BatteryOperationsDashboard from "./modules/battery/pages/BatteryOperationsDashboard";
import BatteryDetails from "./modules/battery/pages/BatteryDetails";

function BatteryDetailsRoute() {
  const { batteryId } = useParams();
  const navigate = useNavigate();

  return (
    <BatteryDetails
      batteryId={batteryId}
      onBack={() => navigate("/")}
    />
  );
}

function MainLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activePage, setActivePage] = useState("dashboard");
  const [search, setSearch] = useState("");

  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("theme");
    return saved ? saved === "dark" : true;
  });

  const navigate = useNavigate();

  useEffect(() => {
    const root = document.documentElement;

    if (darkMode) {
      root.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [darkMode]);

  const handleOpenBattery = (batteryId) => {
    if (batteryId == null) return;
    navigate(`/batteries/${batteryId}`);
  };

  return (
    <div className="flex flex-col h-screen bg-slate-100 dark:bg-[#0b1220] text-slate-900 dark:text-slate-100 font-sans transition-colors">
      <Header
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        search={search}
        setSearch={setSearch}
      />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          isOpen={isSidebarOpen}
          activePage={activePage}
          setActivePage={setActivePage}
        />

        <main className="flex-1 p-5 sm:p-6 overflow-y-auto">
          {activePage === "dashboard" && (
            <BatteryOperationsDashboard
              onOpenBattery={handleOpenBattery}
            />
          )}

          {activePage === "reports" && (
            <Reports globalSearch={search} />
          )}

          {activePage !== "dashboard" && activePage !== "reports" && (
            <div className="bg-white dark:bg-[#131d31] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
              <h2 className="text-lg font-semibold capitalize mb-1">
                {activePage}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {activePage} module ready hai.
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />} />
      <Route path="/batteries/:batteryId" element={<BatteryDetailsRoute />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
