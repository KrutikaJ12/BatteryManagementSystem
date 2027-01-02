  import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
  import { Download, Calendar as CalendarIcon, FileSpreadsheet, RefreshCw } from "lucide-react";
  import { batteryOperationsApi } from "../modules/battery/api/batteryOperationsApi";

  const PARAMETER_OPTIONS = [
    "Asset ID",
    "Opening SOC",
    "Closing SOC",
    "Minimum SOC",
    "Maximum SOC",
    "Average SOC",
    "Average SOH",
    "Energy Consumed (kWh)",
    "Energy Charged (kWh)",
    "Charging Minutes",
    "Charging Sessions",
    "Minimum Temperature (°C)",       
    "Maximum Temperature (°C)",
    "Average Temperature (°C)",
    "Maximum Cell Delta (V)",
    "Fault Count",
    "Battery Condition",
  ];

  const INITIAL_PARAMS = [
    "Closing SOC",
    "Average SOH",
    "Energy Consumed (kWh)",
    "Energy Charged (kWh)",
    "Fault Count",
  ];

  const getLocalDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const getDateOffset = (days) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return getLocalDate(date);
  };

  const initialFilters = {
    fromDate: getDateOffset(-6),
    toDate: getDateOffset(0),
    assetId: "ALL",
    search: "",
  };

  function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  function unwrapPayload(rawValue) {
    let value = rawValue;
    for (let i = 0; i < 4; i += 1) {
      if (!isRecord(value)) break;
      if (value.data !== undefined && value.data !== null) {
        value = value.data;
        continue;
      }
      if (value.result !== undefined && value.result !== null) {
        value = value.result;
        continue;
      }
      break;
    }
    return value;
  }

  function normalizeSummaryResponse(rawValue) {
    const value = unwrapPayload(rawValue);

    if (Array.isArray(value)) {
      return { items: value, kpis: {}, totalRows: value.length };
    }

    if (isRecord(value)) {
      const items = Array.isArray(value.items)
        ? value.items
        : Array.isArray(value.rows)
          ? value.rows
          : Array.isArray(value.records)
            ? value.records
            : Array.isArray(value.batteries)
              ? value.batteries
              : [];

      const kpis = isRecord(value.kpis)
        ? value.kpis
        : isRecord(value.summary)
          ? value.summary
          : value;

      const totalRows = Number.isFinite(Number(value.totalRows))
        ? Number(value.totalRows)
        : Number.isFinite(Number(value.total))
          ? Number(value.total)
          : items.length;

      return { items, kpis, totalRows };
    }

    return { items: [], kpis: {}, totalRows: 0 };
  }

  function normalizeBatteryList(rawValue) {
    const value = unwrapPayload(rawValue);
    if (Array.isArray(value)) return value;
    if (isRecord(value)) {
      if (Array.isArray(value.items)) return value.items;
      if (Array.isArray(value.assetData)) return value.assetData;
      if (Array.isArray(value.batteries)) return value.batteries;
      if (Array.isArray(value.rows)) return value.rows;
    }
    return [];
  }

  function formatNumber(value, digits = 1) {
    if (value === null || value === undefined || value === "") return "—";
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return "—";
    return numericValue.toLocaleString("en-IN", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }

  function formatDate(value) {
    if (!value) return "—";
    const datePart = String(value).slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
    if (!match) return String(value);
    return `${match[3]}-${match[2]}-${match[1]}`;
  }

  function formatUnit(value, unit, digits = 1) {
    return value === null || value === undefined || value === ""
      ? "—"
      : `${formatNumber(value, digits)} ${unit}`;
  }

  function getConditionClass(condition) {
    const normalized = (condition || "UNKNOWN").toLowerCase().replace(/_/g, "-");
    if (normalized === "healthy" || normalized === "ready")
      return "bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300";
    if (normalized === "low-soc")
      return "bg-orange-500/15 text-orange-700 ring-orange-500/30 dark:text-orange-300";
    if (normalized === "monitor" || normalized === "imbalance" || normalized === "charging" || normalized === "in-use")
      return "bg-amber-500/15 text-amber-700 ring-amber-500/30 dark:text-amber-300";
    if (normalized === "fault" || normalized === "faulted" || normalized === "swap-required")
      return "bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300";
    return "bg-slate-500/15 text-slate-700 ring-slate-500/30 dark:text-slate-300";
  }

  function conditionLabel(condition) {
    const labels = {
      HEALTHY: "Healthy",
      READY: "Ready",
      IN_USE: "In use",
      CHARGING: "Charging",
      LOW_SOC: "Low SOC",
      MONITOR: "Monitor",
      IMBALANCE: "Cell imbalance",
      SWAP_REQUIRED: "Swap required",
      FAULT: "Fault",
      FAULTED: "Faulted",
      OFFLINE: "Offline",
    };
    if (!condition) return "Unknown";
    return labels[String(condition).toUpperCase()] || String(condition).replace(/_/g, " ");
  }

  function getParameterValue(row, param) {
    switch (param) {
      case "Asset ID":
        return String(row.assetCode || row.assetName || row.asset || row.assetID || row.AssetID || "—");
      case "Opening SOC":
        return formatUnit(row.openingSOCPercent ?? row.OpeningSOCPercent, "%");
      case "Closing SOC":
        return formatUnit(
          row.closingSOCPercent ?? row.ClosingSOCPercent ?? row.soc ?? row.StateOfChargePercent,
          "%"
        );
      case "Minimum SOC":
        return formatUnit(row.minimumSOCPercent ?? row.MinimumSOCPercent, "%");
      case "Maximum SOC":
        return formatUnit(row.maximumSOCPercent ?? row.MaximumSOCPercent, "%");
      case "Average SOC":
        return formatUnit(row.averageSOCPercent ?? row.AverageSOCPercent ?? row.soc, "%");
      case "Average SOH":
        return formatUnit(
          row.averageSOHPercent ?? row.AverageSOHPercent ?? row.soh ?? row.StateOfHealthPercent,
          "%"
        );
      case "Energy Consumed (kWh)":
        return formatUnit(row.energyConsumedKWh ?? row.EnergyConsumedKWh, "kWh", 2);
      case "Energy Charged (kWh)":
        return formatUnit(row.energyChargedKWh ?? row.EnergyChargedKWh, "kWh", 2);
      case "Charging Minutes": {
        const m = row.chargingMinutes ?? row.ChargingMinutes;
        return m == null ? "—" : `${formatNumber(m, 0)} min`;
      }
      case "Charging Sessions": {
        const s = row.chargingSessions ?? row.ChargingSessions;
        return s == null ? "—" : String(s);
      }
      case "Minimum Temperature (°C)":
        return formatUnit(row.minimumBatteryTemperatureC ?? row.MinimumBatteryTemperatureC, "°C");
      case "Maximum Temperature (°C)":
        return formatUnit(
          row.maximumBatteryTemperatureC ?? row.MaximumBatteryTemperatureC ?? row.temp ?? row.BatteryTemperatureC,
          "°C"
        );
      case "Average Temperature (°C)":
        return formatUnit(
          row.averageBatteryTemperatureC ?? row.AverageBatteryTemperatureC ?? row.temp ?? row.BatteryTemperatureC,
          "°C"
        );
      case "Maximum Cell Delta (V)":
        return formatUnit(
          row.maximumCellDeltaV ?? row.MaximumCellDeltaV ?? row.cellDelta ?? row.CellVoltageDeltaV,
          "V",
          3
        );
      case "Fault Count": {
        const f = row.faultCount ?? row.FaultCount;
        return f == null ? "—" : String(f);
      }
      case "Battery Condition":
        return conditionLabel(
          row.batteryCondition ?? row.BatteryCondition ?? row.status ?? row.Status
        );
      default:
        return "—";
    }
  }

  function escapeCsvCell(value) {
    return `"${String(value ?? "—").replace(/"/g, '""')}"`;
  }

  function escapePdfText(val) {
    return String(val ?? "")
      .replace(/[^\x20-\x7E]/g, "-")
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");
  }

  function KpiCard({ label, value, suffix, hint }) {
    return (
      <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#293c55] dark:bg-[#101c2e]">
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{label}</p>
        <div className="mt-1.5 flex items-baseline gap-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          <span>{value}</span>
          {suffix && (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {suffix}
            </span>
          )}
        </div>
        {hint && (
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{hint}</p>
        )}
      </div>
    );
  }

  export default function SummaryReport({ globalSearch = "", onOpenBattery }) {
    const [filters, setFilters] = useState(initialFilters);
    const [appliedFilters, setAppliedFilters] = useState(initialFilters);
    const [pageNumber, setPageNumber] = useState(1);
    const [pageSize, setPageSize] = useState(25);
    const [tableSearch, setTableSearch] = useState("");

    const [selectedParameters, setSelectedParameters] = useState(INITIAL_PARAMS);
    const [activeParameters, setActiveParameters] = useState(INITIAL_PARAMS);
    const [paramDropdownOpen, setParamDropdownOpen] = useState(false);

    const [batteries, setBatteries] = useState([]);
    const [assetsLoading, setAssetsLoading] = useState(false);

    const [reportData, setReportData] = useState({ items: [], kpis: {}, totalRows: 0 });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const fromDateRef = useRef(null);
    const toDateRef = useRef(null);
    const dropdownRef = useRef(null);

    useEffect(() => {
      let active = true;
      setAssetsLoading(true);
      batteryOperationsApi
        .batteries({ pageNumber: 1, pageSize: 100 })
        .then((res) => {
          if (!active) return;
          setBatteries(normalizeBatteryList(res));
        })
        .catch(() => {})
        .finally(() => {
          if (active) setAssetsLoading(false);
        });
      return () => {
        active = false;
      };
    }, []);

    const vehicleOptions = useMemo(() => {
      const map = new Map();
      batteries.forEach((b) => {
        const id = String(b.assetID ?? b.AssetID ?? b.batteryId ?? b.BatteryID ?? "");
        if (!id) return;
        const label = String(
          b.asset ?? b.AssetName ?? b.AssetCode ?? b.batterySerialNo ?? b.BatterySerialNo ?? id
        );
        if (!map.has(id)) map.set(id, { value: id, label });
      });
      return Array.from(map.values());
    }, [batteries]);

    const isAllParamsSelected = selectedParameters.length === PARAMETER_OPTIONS.length;

    const fetchSummaryReport = useCallback(async () => {
      if (!appliedFilters) return;
      setLoading(true);
      setError("");

      const params = {
        fromDate: appliedFilters.fromDate,
        toDate: appliedFilters.toDate,
        assetId: appliedFilters.assetId !== "ALL" ? appliedFilters.assetId : undefined,
        search: appliedFilters.search || undefined,
        pageNumber,
        pageSize,
      };

      try {
        let normalized = { items: [], kpis: {}, totalRows: 0 };

        if (typeof batteryOperationsApi.summaryReport === "function") {
          try {
            const res = await batteryOperationsApi.summaryReport(params);
            normalized = normalizeSummaryResponse(res);
          } catch {
            normalized = { items: [], kpis: {}, totalRows: 0 };
          }
        }

        // Fallback to /summary + /batteries if summaryReport isn't implemented or returns empty
        if (normalized.items.length === 0) {
          const [summaryRes, batteriesRes] = await Promise.all([
            batteryOperationsApi.summary(params).catch(() => ({})),
            batteryOperationsApi.batteries({ pageNumber: 1, pageSize: 100 }).catch(() => ({})),
          ]);

          const summaryNorm = normalizeSummaryResponse(summaryRes);
          const batteryItems = normalizeBatteryList(batteriesRes);

          const filteredBatteries =
            appliedFilters.assetId && appliedFilters.assetId !== "ALL"
              ? batteryItems.filter(
                  (b) =>
                    String(b.assetID ?? b.AssetID ?? b.batteryId ?? b.BatteryID) ===
                    String(appliedFilters.assetId)
                )
              : batteryItems;

          normalized = {
            items: summaryNorm.items.length > 0 ? summaryNorm.items : filteredBatteries,
            kpis: { ...summaryNorm.kpis },
            totalRows:
              summaryNorm.items.length > 0 ? summaryNorm.totalRows : filteredBatteries.length,
          };
        }

        setReportData(normalized);
      } catch (err) {
        setReportData({ items: [], kpis: {}, totalRows: 0 });
        setError(err?.message || "Failed to load summary report.");
      } finally {
        setLoading(false);
      }
    }, [appliedFilters, pageNumber, pageSize]);

    useEffect(() => {
      fetchSummaryReport();
    }, [fetchSummaryReport]);

    useEffect(() => {
      if (!paramDropdownOpen) return;
      const handleOutsideClick = (event) => {
        if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
          setParamDropdownOpen(false);
        }
      };
      document.addEventListener("mousedown", handleOutsideClick);
      return () => document.removeEventListener("mousedown", handleOutsideClick);
    }, [paramDropdownOpen]);

    const rows = reportData.items;
    const kpis = reportData.kpis;
    const totalRows = reportData.totalRows;
    const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));

    const toggleParameter = (param) => {
      setSelectedParameters((prev) =>
        prev.includes(param) ? prev.filter((item) => item !== param) : [...prev, param]
      );
    };

    const toggleAllParameters = () => {
      setSelectedParameters(isAllParamsSelected ? [] : [...PARAMETER_OPTIONS]);
    };

    const openDatePicker = (inputEl) => {
      if (!inputEl) return;
      inputEl.focus();
      if (typeof inputEl.showPicker === "function") inputEl.showPicker();
    };

    const applyFilters = (event) => {
      event.preventDefault();
      if (!filters.fromDate || !filters.toDate) return;
      if (filters.fromDate > filters.toDate) {
        window.alert("Start date cannot be later than end date.");
        return;
      }
      const nextParams =
        selectedParameters.length > 0 ? selectedParameters : INITIAL_PARAMS;
      setSelectedParameters(nextParams);
      setActiveParameters(nextParams);
      setPageNumber(1);
      setAppliedFilters({ ...filters, search: filters.search.trim() });
      setParamDropdownOpen(false);
    };

    const visibleRows = useMemo(() => {
      const query = (tableSearch || globalSearch).trim().toLowerCase();
      if (!query) return rows;

      return rows.filter((row) =>
        [
          row.reportDate,
          row.assetCode,
          row.assetName,
          row.asset,
          row.assetID,
          row.batterySerialNo,
          row.BatterySerialNo,
          row.batteryID,
          row.batteryCondition,
          row.status,
        ].some((value) => String(value ?? "").toLowerCase().includes(query))
      );
    }, [rows, tableSearch, globalSearch]);

    const exportHeaders = useMemo(
      () => ["S. No.", "Report Date", "Vehicle", "Battery", ...activeParameters],
      [activeParameters]
    );

    const exportRows = useMemo(
      () =>
        visibleRows.map((row, idx) => [
          (pageNumber - 1) * pageSize + idx + 1,
          formatDate(row.reportDate ?? row.lastBms ?? row.LastBmsDateTimeUtc),
          row.assetCode || row.assetName || row.asset || row.assetID || "—",
          row.batterySerialNo || row.BatterySerialNo || row.batteryID || "—",
          ...activeParameters.map((param) => getParameterValue(row, param)),
        ]),
      [visibleRows, pageNumber, pageSize, activeParameters]
    );

    const exportCsv = () => {
      if (visibleRows.length === 0) return;
      const csv = [
        exportHeaders.map(escapeCsvCell).join(","),
        ...exportRows.map((row) => row.map(escapeCsvCell).join(",")),
      ].join("\r\n");
      const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bms-summary-${appliedFilters?.assetId || "all-vehicles"}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    };

    const exportPdf = () => {
      if (visibleRows.length === 0) return;
      const lines = [
        `DAILY EV BATTERY SUMMARY (${appliedFilters?.fromDate || "—"} to ${appliedFilters?.toDate || "—"})`,
        "--------------------------------------------------------------------------------",
        ...exportRows.map((row) => row.join(" | ")),
      ];

      const contentOps = [
        "BT",
        "/F1 8 Tf",
        "32 755 Td",
        "12 TL",
        ...lines
          .slice(0, 52)
          .map((line, idx) =>
            idx === 0 ? `(${escapePdfText(line)}) Tj` : `T* (${escapePdfText(line)}) Tj`
          ),
        "ET",
      ].join("\n");

      const objects = [
        "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        `4 0 obj\n<< /Length ${contentOps.length} >>\nstream\n${contentOps}\nendstream\nendobj\n`,
        "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
      ];

      let pdf = "%PDF-1.4\n";
      const offsets = [0];
      for (const obj of objects) {
        offsets.push(pdf.length);
        pdf += obj;
      }
      const xrefStart = pdf.length;
      pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
      for (let i = 1; i < offsets.length; i++) {
        pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
      }
      pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

      const blob = new Blob([pdf], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `BMS-Summary-${appliedFilters?.assetId || "All-Vehicles"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    };

    return (
      <section className="space-y-5 text-slate-900 dark:text-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Summary Report
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Pack-level charge cycles, SoH, thermal peaks, and daily BMS summary
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchSummaryReport}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131d31] text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={exportPdf}
              disabled={visibleRows.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#ff6b6b] hover:bg-[#f25c5c] disabled:opacity-40 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={exportCsv}
              disabled={visibleRows.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={applyFilters}
          className="grid grid-cols-1 items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#293c55] dark:bg-[#101c2e] sm:grid-cols-2 xl:grid-cols-[minmax(180px,1.2fr)_minmax(150px,1fr)_minmax(150px,1fr)_minmax(190px,1.2fr)_auto]"
        >
          <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>Select Vehicle</span>
            <select
              value={filters.assetId}
              onChange={(e) =>
                setFilters((curr) => ({ ...curr, assetId: e.target.value }))
              }
              disabled={assetsLoading}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="ALL">All Vehicles</option>
              {vehicleOptions.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <div>
            <label className="mb-1.5 block text-xs font-semibold">Start Date*</label>
            <div className="flex h-10 items-center justify-between gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900">
              <input
                ref={fromDateRef}
                type="date"
                value={filters.fromDate}
                max={filters.toDate}
                onChange={(e) => setFilters((curr) => ({ ...curr, fromDate: e.target.value }))}
                className="w-full min-w-0 bg-transparent text-sm outline-none"
                required
              />
              <button type="button" onClick={() => openDatePicker(fromDateRef.current)}>
                <CalendarIcon className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold">To Date*</label>
            <div className="flex h-10 items-center justify-between gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900">
              <input
                ref={toDateRef}
                type="date"
                value={filters.toDate}
                min={filters.fromDate}
                onChange={(e) => setFilters((curr) => ({ ...curr, toDate: e.target.value }))}
                className="w-full min-w-0 bg-transparent text-sm outline-none"
                required
              />
              <button type="button" onClick={() => openDatePicker(toDateRef.current)}>
                <CalendarIcon className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </div>

          <div ref={dropdownRef} className="relative">
            <label className="mb-1.5 block text-xs font-semibold">Select Parameter*</label>
            <button
              type="button"
              onClick={() => setParamDropdownOpen((o) => !o)}
              className="flex h-10 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 text-left text-sm dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
            >
              <span className="truncate pr-2">
                {selectedParameters.length > 0 ? selectedParameters.join(", ") : "Select Parameter"}
              </span>
              <span className="text-xs text-slate-400">▾</span>
            </button>

            {paramDropdownOpen && (
              <div className="absolute left-0 z-30 mt-1.5 max-h-60 w-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                <label className="mb-1 flex cursor-pointer items-center gap-2 border-b px-2.5 py-1.5 text-xs font-semibold">
                  <input type="checkbox" checked={isAllParamsSelected} onChange={toggleAllParameters} />
                  <span>Select All</span>
                </label>
                {PARAMETER_OPTIONS.map((param) => (
                  <label
                    key={param}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={selectedParameters.includes(param)}
                      onChange={() => toggleParameter(param)}
                    />
                    <span className="truncate">{param}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ff6b6b] hover:bg-[#f25c5c] disabled:opacity-60 px-6 text-sm font-bold text-white cursor-pointer"
          >
            {loading ? "Loading…" : "Generate"}
          </button>
        </form>

        {/* <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
          <KpiCard
            label="Assets"
            value={kpis.assets ?? kpis.totalBatteries ?? kpis.TotalBatteries ?? rows.length}
            hint={`${kpis.assetDays ?? 0} asset-days`}
          />
          <KpiCard
            label="Avg closing SOC"
            value={
              kpis.averageClosingSOCPercent == null
                ? "—"
                : formatNumber(kpis.averageClosingSOCPercent)
            }
            suffix="%"
          />
          <KpiCard
            label="Avg SOH"
            value={kpis.averageSOHPercent == null ? "—" : formatNumber(kpis.averageSOHPercent)}
            suffix="%"
          />
          <KpiCard
            label="Energy consumed"
            value={formatNumber(kpis.totalEnergyConsumedKWh, 2)}
            suffix="kWh"
          />
          <KpiCard
            label="Energy charged"
            value={formatNumber(kpis.totalEnergyChargedKWh, 2)}
            suffix="kWh"
          />
          <KpiCard
            label="Charging time"
            value={formatNumber(kpis.totalChargingHours, 1)}
            suffix="h"
            hint={`${kpis.totalChargingSessions ?? 0} sessions`}
          />
          <KpiCard
            label="BMS faults"
            value={kpis.totalFaults ?? kpis.faulted ?? kpis.FaultedCount ?? 0}
            hint={`${kpis.attentionRequiredRows ?? 0} rows need attention`}
          />
        </div> */}
  
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-[#293c55] dark:bg-[#101c2e] overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 dark:border-[#293c55] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-blue-500" />
              <h2 className="text-sm font-semibold">Pack Summary Records</h2>
              <span className="text-xs text-slate-400">({totalRows} total)</span>
            </div>
            <input
              type="search"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Search Report"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none sm:w-64 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {error && (
            <div className="m-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-[#17263c] dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">S. No.</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Report Date</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Vehicle</th>
                  <th className="px-4 py-3 font-medium whitespace-nowrap">Battery</th>
                  {activeParameters.map((param) => (
                    <th key={param} className="px-4 py-3 font-medium whitespace-nowrap">
                      {param}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#293c55]">
                {loading ? (
                  <tr>
                    <td colSpan={4 + activeParameters.length} className="px-5 py-8 text-center text-slate-400">
                      Loading battery summary...
                    </td>
                  </tr>
                ) : visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={4 + activeParameters.length} className="px-5 py-8 text-center text-slate-400">
                      No summary records found.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row, idx) => {
                    const batteryId = row.batteryID ?? row.batteryId ?? row.BatteryID;
                    const condition = row.batteryCondition ?? row.BatteryCondition ?? row.status ?? row.Status;
                    return (
                      <tr
                        key={`${batteryId ?? idx}-${idx}`}
                        onClick={() => batteryId && onOpenBattery?.(batteryId)}
                        className={`hover:bg-slate-50 dark:hover:bg-[#192940] ${
                          batteryId && onOpenBattery ? "cursor-pointer" : ""
                        }`}
                      >
                        <td className="px-4 py-3 font-medium whitespace-nowrap">
                          {(pageNumber - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDate(row.reportDate ?? row.lastBms ?? row.LastBmsDateTimeUtc)}
                        </td>
                        <td className="px-4 py-3 font-semibold whitespace-nowrap">
                          {row.assetCode || row.assetName || row.asset || row.assetID || "—"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {row.batterySerialNo || row.BatterySerialNo || batteryId || "—"}
                        </td>
                        {activeParameters.map((param) => {
                          const val = getParameterValue(row, param);
                          if (param === "Battery Condition") {
                            return (
                              <td key={param} className="px-4 py-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ${getConditionClass(
                                    condition
                                  )}`}
                                >
                                  {val}
                                </span>
                              </td>
                            );
                          }
                          return (
                            <td key={param} className="px-4 py-3 tabular-nums whitespace-nowrap">
                              {val}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-xs text-slate-500 dark:border-[#293c55] dark:text-slate-400">
            <div className="flex items-center gap-3">
              <span>
                Page <strong>{pageNumber}</strong> of <strong>{totalPages}</strong>
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPageNumber(1);
                }}
                className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size} / page
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pageNumber <= 1 || loading}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                className="h-8 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pageNumber >= totalPages || loading}
                onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
                className="h-8 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </section>
    );
  } import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Calendar as CalendarIcon, FileSpreadsheet, RefreshCw } from "lucide-react";
import { batteryOperationsApi } from "../modules/battery/api/batteryOperationsApi";

const PARAMETER_OPTIONS = [
  "Asset ID",
  "Opening SOC",
  "Closing SOC",
  "Minimum SOC",
  "Maximum SOC",
  "Average SOC",
  "Average SOH",
  "Energy Consumed (kWh)",
  "Energy Charged (kWh)",
  "Charging Minutes",
  "Charging Sessions",
  "Minimum Temperature (°C)",
  "Maximum Temperature (°C)",
  "Average Temperature (°C)",
  "Maximum Cell Delta (V)",
  "Fault Count",
  "Battery Condition",
];

const INITIAL_PARAMS = [
  "Closing SOC",
  "Average SOH",
  "Energy Consumed (kWh)",
  "Energy Charged (kWh)",
  "Fault Count",
];

const getLocalDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getDateOffset = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return getLocalDate(date);
};

const initialFilters = {
  fromDate: getDateOffset(-6),
  toDate: getDateOffset(0),
  assetId: "ALL",
  search: "",
};

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrapPayload(rawValue) {
  let value = rawValue;
  for (let i = 0; i < 4; i += 1) {
    if (!isRecord(value)) break;
    if (value.data !== undefined && value.data !== null) {
      value = value.data;
      continue;
    }
    if (value.result !== undefined && value.result !== null) {
      value = value.result;
      continue;
    }
    break;
  }
  return value;
}

function normalizeSummaryResponse(rawValue) {
  const value = unwrapPayload(rawValue);

  if (Array.isArray(value)) {
    return { items: value, kpis: {}, totalRows: value.length };
  }

  if (isRecord(value)) {
    const items = Array.isArray(value.items)
      ? value.items
      : Array.isArray(value.rows)
        ? value.rows
        : Array.isArray(value.records)
          ? value.records
          : Array.isArray(value.batteries)
            ? value.batteries
            : [];

    const kpis = isRecord(value.kpis)
      ? value.kpis
      : isRecord(value.summary)
        ? value.summary
        : value;

    const totalRows = Number.isFinite(Number(value.totalRows))
      ? Number(value.totalRows)
      : Number.isFinite(Number(value.total))
        ? Number(value.total)
        : items.length;

    return { items, kpis, totalRows };
  }

  return { items: [], kpis: {}, totalRows: 0 };
}

function normalizeBatteryList(rawValue) {
  const value = unwrapPayload(rawValue);
  if (Array.isArray(value)) return value;
  if (isRecord(value)) {
    if (Array.isArray(value.items)) return value.items;
    if (Array.isArray(value.assetData)) return value.assetData;
    if (Array.isArray(value.batteries)) return value.batteries;
    if (Array.isArray(value.rows)) return value.rows;
  }
  return [];
}

function formatNumber(value, digits = 1) {
  if (value === null || value === undefined || value === "") return "—";
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return "—";
  return numericValue.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatDate(value) {
  if (!value) return "—";
  const datePart = String(value).slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return String(value);
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function formatUnit(value, unit, digits = 1) {
  return value === null || value === undefined || value === ""
    ? "—"
    : `${formatNumber(value, digits)} ${unit}`;
}

function getConditionClass(condition) {
  const normalized = (condition || "UNKNOWN").toLowerCase().replace(/_/g, "-");
  if (normalized === "healthy" || normalized === "ready")
    return "bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300";
  if (normalized === "low-soc")
    return "bg-orange-500/15 text-orange-700 ring-orange-500/30 dark:text-orange-300";
  if (normalized === "monitor" || normalized === "imbalance" || normalized === "charging" || normalized === "in-use")
    return "bg-amber-500/15 text-amber-700 ring-amber-500/30 dark:text-amber-300";
  if (normalized === "fault" || normalized === "faulted" || normalized === "swap-required")
    return "bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300";
  return "bg-slate-500/15 text-slate-700 ring-slate-500/30 dark:text-slate-300";
}

function conditionLabel(condition) {
  const labels = {
    HEALTHY: "Healthy",
    READY: "Ready",
    IN_USE: "In use",
    CHARGING: "Charging",
    LOW_SOC: "Low SOC",
    MONITOR: "Monitor",
    IMBALANCE: "Cell imbalance",
    SWAP_REQUIRED: "Swap required",
    FAULT: "Fault",
    FAULTED: "Faulted",
    OFFLINE: "Offline",
  };
  if (!condition) return "Unknown";
  return labels[String(condition).toUpperCase()] || String(condition).replace(/_/g, " ");
}

function getParameterValue(row, param) {
  switch (param) {
    case "Asset ID":
      return String(row.assetCode || row.assetName || row.asset || row.assetID || row.AssetID || "—");
    case "Opening SOC":
      return formatUnit(row.openingSOCPercent ?? row.OpeningSOCPercent, "%");
    case "Closing SOC":
      return formatUnit(
        row.closingSOCPercent ?? row.ClosingSOCPercent ?? row.soc ?? row.StateOfChargePercent,
        "%"
      );
    case "Minimum SOC":
      return formatUnit(row.minimumSOCPercent ?? row.MinimumSOCPercent, "%");
    case "Maximum SOC":
      return formatUnit(row.maximumSOCPercent ?? row.MaximumSOCPercent, "%");
    case "Average SOC":
      return formatUnit(row.averageSOCPercent ?? row.AverageSOCPercent ?? row.soc, "%");
    case "Average SOH":
      return formatUnit(
        row.averageSOHPercent ?? row.AverageSOHPercent ?? row.soh ?? row.StateOfHealthPercent,
        "%"
      );
    case "Energy Consumed (kWh)":
      return formatUnit(row.energyConsumedKWh ?? row.EnergyConsumedKWh, "kWh", 2);
    case "Energy Charged (kWh)":
      return formatUnit(row.energyChargedKWh ?? row.EnergyChargedKWh, "kWh", 2);
    case "Charging Minutes": {
      const m = row.chargingMinutes ?? row.ChargingMinutes;
      return m == null ? "—" : `${formatNumber(m, 0)} min`;
    }
    case "Charging Sessions": {
      const s = row.chargingSessions ?? row.ChargingSessions;
      return s == null ? "—" : String(s);
    }
    case "Minimum Temperature (°C)":
      return formatUnit(row.minimumBatteryTemperatureC ?? row.MinimumBatteryTemperatureC, "°C");
    case "Maximum Temperature (°C)":
      return formatUnit(
        row.maximumBatteryTemperatureC ?? row.MaximumBatteryTemperatureC ?? row.temp ?? row.BatteryTemperatureC,
        "°C"
      );
    case "Average Temperature (°C)":
      return formatUnit(
        row.averageBatteryTemperatureC ?? row.AverageBatteryTemperatureC ?? row.temp ?? row.BatteryTemperatureC,
        "°C"
      );
    case "Maximum Cell Delta (V)":
      return formatUnit(
        row.maximumCellDeltaV ?? row.MaximumCellDeltaV ?? row.cellDelta ?? row.CellVoltageDeltaV,
        "V",
        3
      );
    case "Fault Count": {
      const f = row.faultCount ?? row.FaultCount;
      return f == null ? "—" : String(f);
    }
    case "Battery Condition":
      return conditionLabel(
        row.batteryCondition ?? row.BatteryCondition ?? row.status ?? row.Status
      );
    default:
      return "—";
  }
}

function escapeCsvCell(value) {
  return `"${String(value ?? "—").replace(/"/g, '""')}"`;
}

function escapePdfText(val) {
  return String(val ?? "")
    .replace(/[^\x20-\x7E]/g, "-")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function KpiCard({ label, value, suffix, hint }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#293c55] dark:bg-[#101c2e]">
      <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{label}</p>
      <div className="mt-1.5 flex items-baseline gap-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
        <span>{value}</span>
        {suffix && (
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {suffix}
          </span>
        )}
      </div>
      {hint && (
        <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{hint}</p>
      )}
    </div>
  );
}

export default function SummaryReport({ globalSearch = "", onOpenBattery }) {
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [tableSearch, setTableSearch] = useState("");

  const [selectedParameters, setSelectedParameters] = useState(INITIAL_PARAMS);
  const [activeParameters, setActiveParameters] = useState(INITIAL_PARAMS);
  const [paramDropdownOpen, setParamDropdownOpen] = useState(false);

  const [batteries, setBatteries] = useState([]);
  const [assetsLoading, setAssetsLoading] = useState(false);

  const [reportData, setReportData] = useState({ items: [], kpis: {}, totalRows: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fromDateRef = useRef(null);
  const toDateRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    let active = true;
    setAssetsLoading(true);
    batteryOperationsApi
      .batteries({ pageNumber: 1, pageSize: 100 })
      .then((res) => {
        if (!active) return;
        setBatteries(normalizeBatteryList(res));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAssetsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const vehicleOptions = useMemo(() => {
    const map = new Map();
    batteries.forEach((b) => {
      const id = String(b.assetID ?? b.AssetID ?? b.batteryId ?? b.BatteryID ?? "");
      if (!id) return;
      const label = String(
        b.asset ?? b.AssetName ?? b.AssetCode ?? b.batterySerialNo ?? b.BatterySerialNo ?? id
      );
      if (!map.has(id)) map.set(id, { value: id, label });
    });
    return Array.from(map.values());
  }, [batteries]);

  const isAllParamsSelected = selectedParameters.length === PARAMETER_OPTIONS.length;

  const fetchSummaryReport = useCallback(async () => {
    if (!appliedFilters) return;
    setLoading(true);
    setError("");

    const params = {
      fromDate: appliedFilters.fromDate,
      toDate: appliedFilters.toDate,
      assetId: appliedFilters.assetId !== "ALL" ? appliedFilters.assetId : undefined,
      search: appliedFilters.search || undefined,
      pageNumber,
      pageSize,
    };

    try {
      let normalized = { items: [], kpis: {}, totalRows: 0 };

      if (typeof batteryOperationsApi.summaryReport === "function") {
        try {
          const res = await batteryOperationsApi.summaryReport(params);
          normalized = normalizeSummaryResponse(res);
        } catch {
          normalized = { items: [], kpis: {}, totalRows: 0 };
        }
      }

      // Fallback to /summary + /batteries if summaryReport isn't implemented or returns empty
      if (normalized.items.length === 0) {
        const [summaryRes, batteriesRes] = await Promise.all([
          batteryOperationsApi.summary(params).catch(() => ({})),
          batteryOperationsApi.batteries({ pageNumber: 1, pageSize: 100 }).catch(() => ({})),
        ]);

        const summaryNorm = normalizeSummaryResponse(summaryRes);
        const batteryItems = normalizeBatteryList(batteriesRes);

        const filteredBatteries =
          appliedFilters.assetId && appliedFilters.assetId !== "ALL"
            ? batteryItems.filter(
                (b) =>
                  String(b.assetID ?? b.AssetID ?? b.batteryId ?? b.BatteryID) ===
                  String(appliedFilters.assetId)
              )
            : batteryItems;

        normalized = {
          items: summaryNorm.items.length > 0 ? summaryNorm.items : filteredBatteries,
          kpis: { ...summaryNorm.kpis },
          totalRows:
            summaryNorm.items.length > 0 ? summaryNorm.totalRows : filteredBatteries.length,
        };
      }

      setReportData(normalized);
    } catch (err) {
      setReportData({ items: [], kpis: {}, totalRows: 0 });
      setError(err?.message || "Failed to load summary report.");
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, pageNumber, pageSize]);

  useEffect(() => {
    fetchSummaryReport();
  }, [fetchSummaryReport]);

  useEffect(() => {
    if (!paramDropdownOpen) return;
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setParamDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [paramDropdownOpen]);

  const rows = reportData.items;
  const kpis = reportData.kpis;
  const totalRows = reportData.totalRows;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));

  const toggleParameter = (param) => {
    setSelectedParameters((prev) =>
      prev.includes(param) ? prev.filter((item) => item !== param) : [...prev, param]
    );
  };

  const toggleAllParameters = () => {
    setSelectedParameters(isAllParamsSelected ? [] : [...PARAMETER_OPTIONS]);
  };

  const openDatePicker = (inputEl) => {
    if (!inputEl) return;
    inputEl.focus();
    if (typeof inputEl.showPicker === "function") inputEl.showPicker();
  };

  const applyFilters = (event) => {
    event.preventDefault();
    if (!filters.fromDate || !filters.toDate) return;
    if (filters.fromDate > filters.toDate) {
      window.alert("Start date cannot be later than end date.");
      return;
    }
    const nextParams =
      selectedParameters.length > 0 ? selectedParameters : INITIAL_PARAMS;
    setSelectedParameters(nextParams);
    setActiveParameters(nextParams);
    setPageNumber(1);
    setAppliedFilters({ ...filters, search: filters.search.trim() });
    setParamDropdownOpen(false);
  };

  const visibleRows = useMemo(() => {
    const query = (tableSearch || globalSearch).trim().toLowerCase();
    if (!query) return rows;

    return rows.filter((row) =>
      [
        row.reportDate,
        row.assetCode,
        row.assetName,
        row.asset,
        row.assetID,
        row.batterySerialNo,
        row.BatterySerialNo,
        row.batteryID,
        row.batteryCondition,
        row.status,
      ].some((value) => String(value ?? "").toLowerCase().includes(query))
    );
  }, [rows, tableSearch, globalSearch]);

  const exportHeaders = useMemo(
    () => ["S. No.", "Report Date", "Vehicle", "Battery", ...activeParameters],
    [activeParameters]
  );

  const exportRows = useMemo(
    () =>
      visibleRows.map((row, idx) => [
        (pageNumber - 1) * pageSize + idx + 1,
        formatDate(row.reportDate ?? row.lastBms ?? row.LastBmsDateTimeUtc),
        row.assetCode || row.assetName || row.asset || row.assetID || "—",
        row.batterySerialNo || row.BatterySerialNo || row.batteryID || "—",
        ...activeParameters.map((param) => getParameterValue(row, param)),
      ]),
    [visibleRows, pageNumber, pageSize, activeParameters]
  );

  const exportCsv = () => {
    if (visibleRows.length === 0) return;
    const csv = [
      exportHeaders.map(escapeCsvCell).join(","),
      ...exportRows.map((row) => row.map(escapeCsvCell).join(",")),
    ].join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bms-summary-${appliedFilters?.assetId || "all-vehicles"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    if (visibleRows.length === 0) return;
    const lines = [
      `DAILY EV BATTERY SUMMARY (${appliedFilters?.fromDate || "—"} to ${appliedFilters?.toDate || "—"})`,
      "--------------------------------------------------------------------------------",
      ...exportRows.map((row) => row.join(" | ")),
    ];

    const contentOps = [
      "BT",
      "/F1 8 Tf",
      "32 755 Td",
      "12 TL",
      ...lines
        .slice(0, 52)
        .map((line, idx) =>
          idx === 0 ? `(${escapePdfText(line)}) Tj` : `T* (${escapePdfText(line)}) Tj`
        ),
      "ET",
    ].join("\n");

    const objects = [
      "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
      "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
      "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
      `4 0 obj\n<< /Length ${contentOps.length} >>\nstream\n${contentOps}\nendstream\nendobj\n`,
      "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ];

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (const obj of objects) {
      offsets.push(pdf.length);
      pdf += obj;
    }
    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

    const blob = new Blob([pdf], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BMS-Summary-${appliedFilters?.assetId || "All-Vehicles"}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-5 text-slate-900 dark:text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Summary Report
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pack-level charge cycles, SoH, thermal peaks, and daily BMS summary
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchSummaryReport}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131d31] text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={exportPdf}
            disabled={visibleRows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#ff6b6b] hover:bg-[#f25c5c] disabled:opacity-40 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export PDF</span>
          </button>

          <button
            type="button"
            onClick={exportCsv}
            disabled={visibleRows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={applyFilters}
        className="grid grid-cols-1 items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#293c55] dark:bg-[#101c2e] sm:grid-cols-2 xl:grid-cols-[minmax(180px,1.2fr)_minmax(150px,1fr)_minmax(150px,1fr)_minmax(190px,1.2fr)_auto]"
      >
        <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <span>Select Vehicle</span>
          <select
            value={filters.assetId}
            onChange={(e) =>
              setFilters((curr) => ({ ...curr, assetId: e.target.value }))
            }
            disabled={assetsLoading}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="ALL">All Vehicles</option>
            {vehicleOptions.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </label>

        <div>
          <label className="mb-1.5 block text-xs font-semibold">Start Date*</label>
          <div className="flex h-10 items-center justify-between gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900">
            <input
              ref={fromDateRef}
              type="date"
              value={filters.fromDate}
              max={filters.toDate}
              onChange={(e) => setFilters((curr) => ({ ...curr, fromDate: e.target.value }))}
              className="w-full min-w-0 bg-transparent text-sm outline-none"
              required
            />
            <button type="button" onClick={() => openDatePicker(fromDateRef.current)}>
              <CalendarIcon className="h-4 w-4 text-slate-400" />
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold">To Date*</label>
          <div className="flex h-10 items-center justify-between gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900">
            <input
              ref={toDateRef}
              type="date"
              value={filters.toDate}
              min={filters.fromDate}
              onChange={(e) => setFilters((curr) => ({ ...curr, toDate: e.target.value }))}
              className="w-full min-w-0 bg-transparent text-sm outline-none"
              required
            />
            <button type="button" onClick={() => openDatePicker(toDateRef.current)}>
              <CalendarIcon className="h-4 w-4 text-slate-400" />
            </button>
          </div>
        </div>

        <div ref={dropdownRef} className="relative">
          <label className="mb-1.5 block text-xs font-semibold">Select Parameter*</label>
          <button
            type="button"
            onClick={() => setParamDropdownOpen((o) => !o)}
            className="flex h-10 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 text-left text-sm dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
          >
            <span className="truncate pr-2">
              {selectedParameters.length > 0 ? selectedParameters.join(", ") : "Select Parameter"}
            </span>
            <span className="text-xs text-slate-400">▾</span>
          </button>

          {paramDropdownOpen && (
            <div className="absolute left-0 z-30 mt-1.5 max-h-60 w-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <label className="mb-1 flex cursor-pointer items-center gap-2 border-b px-2.5 py-1.5 text-xs font-semibold">
                <input type="checkbox" checked={isAllParamsSelected} onChange={toggleAllParameters} />
                <span>Select All</span>
              </label>
              {PARAMETER_OPTIONS.map((param) => (
                <label
                  key={param}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={selectedParameters.includes(param)}
                    onChange={() => toggleParameter(param)}
                  />
                  <span className="truncate">{param}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-[#ff6b6b] hover:bg-[#f25c5c] disabled:opacity-60 px-6 text-sm font-bold text-white cursor-pointer"
        >
          {loading ? "Loading…" : "Generate"}
        </button>
      </form>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
        <KpiCard
          label="Assets"
          value={kpis.assets ?? kpis.totalBatteries ?? kpis.TotalBatteries ?? rows.length}
          hint={`${kpis.assetDays ?? 0} asset-days`}
        />
        <KpiCard
          label="Avg closing SOC"
          value={
            kpis.averageClosingSOCPercent == null
              ? "—"
              : formatNumber(kpis.averageClosingSOCPercent)
          }
          suffix="%"
        />
        <KpiCard
          label="Avg SOH"
          value={kpis.averageSOHPercent == null ? "—" : formatNumber(kpis.averageSOHPercent)}
          suffix="%"
        />
        <KpiCard
          label="Energy consumed"
          value={formatNumber(kpis.totalEnergyConsumedKWh, 2)}
          suffix="kWh"
        />
        <KpiCard
          label="Energy charged"
          value={formatNumber(kpis.totalEnergyChargedKWh, 2)}
          suffix="kWh"
        />
        <KpiCard
          label="Charging time"
          value={formatNumber(kpis.totalChargingHours, 1)}
          suffix="h"
          hint={`${kpis.totalChargingSessions ?? 0} sessions`}
        />
        <KpiCard
          label="BMS faults"
          value={kpis.totalFaults ?? kpis.faulted ?? kpis.FaultedCount ?? 0}
          hint={`${kpis.attentionRequiredRows ?? 0} rows need attention`}
        />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-[#293c55] dark:bg-[#101c2e] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 dark:border-[#293c55] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-blue-500" />
            <h2 className="text-sm font-semibold">Pack Summary Records</h2>
            <span className="text-xs text-slate-400">({totalRows} total)</span>
          </div>
          <input
            type="search"
            value={tableSearch}
            onChange={(e) => setTableSearch(e.target.value)}
            placeholder="Search Report"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none sm:w-64 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        {error && (
          <div className="m-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-[#17263c] dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium whitespace-nowrap">S. No.</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Report Date</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Vehicle</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Battery</th>
                {activeParameters.map((param) => (
                  <th key={param} className="px-4 py-3 font-medium whitespace-nowrap">
                    {param}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#293c55]">
              {loading ? (
                <tr>
                  <td colSpan={4 + activeParameters.length} className="px-5 py-8 text-center text-slate-400">
                    Loading battery summary...
                  </td>
                </tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={4 + activeParameters.length} className="px-5 py-8 text-center text-slate-400">
                    No summary records found.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, idx) => {
                  const batteryId = row.batteryID ?? row.batteryId ?? row.BatteryID;
                  const condition = row.batteryCondition ?? row.BatteryCondition ?? row.status ?? row.Status;
                  return (
                    <tr
                      key={`${batteryId ?? idx}-${idx}`}
                      onClick={() => batteryId && onOpenBattery?.(batteryId)}
                      className={`hover:bg-slate-50 dark:hover:bg-[#192940] ${
                        batteryId && onOpenBattery ? "cursor-pointer" : ""
                      }`}
                    >
                      <td className="px-4 py-3 font-medium whitespace-nowrap">
                        {(pageNumber - 1) * pageSize + idx + 1}
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatDate(row.reportDate ?? row.lastBms ?? row.LastBmsDateTimeUtc)}
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">
                        {row.assetCode || row.assetName || row.asset || row.assetID || "—"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.batterySerialNo || row.BatterySerialNo || batteryId || "—"}
                      </td>
                      {activeParameters.map((param) => {
                        const val = getParameterValue(row, param);
                        if (param === "Battery Condition") {
                          return (
                            <td key={param} className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ${getConditionClass(
                                  condition
                                )}`}
                              >
                                {val}
                              </span>
                            </td>
                          );
                        }
                        return (
                          <td key={param} className="px-4 py-3 tabular-nums whitespace-nowrap">
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-xs text-slate-500 dark:border-[#293c55] dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              Page <strong>{pageNumber}</strong> of <strong>{totalPages}</strong>
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPageNumber(1);
              }}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {[10, 25, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pageNumber <= 1 || loading}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="h-8 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pageNumber >= totalPages || loading}
              onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
              className="h-8 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </section>
  );
}