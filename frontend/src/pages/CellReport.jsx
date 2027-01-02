import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import {
  Download,
  FileText,
  Play,
  Clock,
  Calendar,
  Search,
  Cpu,
  AlertTriangle,
} from "lucide-react";
import { batteryOperationsApi } from "../modules/battery/api/batteryOperationsApi";

const REPORT_TYPE_OPTIONS = ["Cell Temperature", "Cell Voltage"];

const TIME_SLOTS = Array.from({ length: 48 }, (_, idx) => {
  const totalMinutes = idx * 30;
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const mm = String(totalMinutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
});

const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const escapePdfText = (val) =>
  String(val ?? "")
    .replace(/[^\x20-\x7E]/g, "-")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

function unwrapPayload(res) {
  let curr = res;
  for (let i = 0; i < 4; i += 1) {
    if (!curr || typeof curr !== "object" || Array.isArray(curr)) break;
    if (curr.data !== undefined && curr.data !== null) {
      curr = curr.data;
      continue;
    }
    if (curr.result !== undefined && curr.result !== null) {
      curr = curr.result;
      continue;
    }
    break;
  }
  return curr;
}

function normalizeItems(res) {
  const v = unwrapPayload(res);
  if (Array.isArray(v)) return v;
  if (Array.isArray(v?.items)) return v.items;
  if (Array.isArray(v?.rows)) return v.rows;
  if (Array.isArray(v?.batteries)) return v.batteries;
  if (Array.isArray(v?.assetData)) return v.assetData;
  if (Array.isArray(v?.telemetry)) return v.telemetry;
  return [];
}

function formatDateTime(raw) {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).replace("T", " ").slice(0, 19);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

function mapCellReportPayloadToRows(res, batteryLabel) {
  const payload = unwrapPayload(res);
  const cellReadings = Array.isArray(payload?.cellReadings) ? payload.cellReadings : [];
  const tempReadings = Array.isArray(payload?.temperatureReadings)
    ? payload.temperatureReadings
    : [];

  if (cellReadings.length > 0 || tempReadings.length > 0) {
    const grouped = new Map();

    const ensureRow = (key, vehicle, dateTime) => {
      if (!grouped.has(key)) {
        grouped.set(key, {
          vehicle,
          dateTime,
          temps: Array(6).fill(null),
          voltages: Array(32).fill(null),
        });
      }
      return grouped.get(key);
    };

    for (const rec of cellReadings) {
      const dt = formatDateTime(rec.EventDateTimeUtc || rec.LastContact);
      const vehicle = String(
        rec.VehicleNo || rec.DeviceIMEI || rec.AssetID || batteryLabel || "—"
      ).trim();
      const key = `${vehicle}__${dt}__${rec.BatteryTelemetryID ?? ""}`;
      const row = ensureRow(key, vehicle, dt);

      const rawIdx = Number(rec.CellNo ?? 0);
      const idx = rawIdx >= 1 ? rawIdx - 1 : rawIdx;

      if (rec.CellTemperatureC !== null && rec.CellTemperatureC !== undefined && rec.CellTemperatureC !== "") {
        const t = Number(rec.CellTemperatureC);
        if (!Number.isNaN(t) && idx >= 0 && idx < 6) row.temps[idx] = t;
      }
      if (rec.CellVoltageV !== null && rec.CellVoltageV !== undefined && rec.CellVoltageV !== "") {
        const v = Number(rec.CellVoltageV);
        if (!Number.isNaN(v) && idx >= 0 && idx < 32) row.voltages[idx] = v;
      }
    }

    for (const rec of tempReadings) {
      const dt = formatDateTime(rec.EventDateTimeUtc || rec.CreatedDateTimeUtc);
      const vehicle = String(
        rec.VehicleNo || rec.DeviceIMEI || rec.AssetID || batteryLabel || "—"
      ).trim();
      const key = `${vehicle}__${dt}__${rec.BatteryTelemetryID ?? ""}`;
      const row = ensureRow(key, vehicle, dt);

      const rawIdx = Number(rec.TemperatureSensorNo ?? 0);
      const idx = rawIdx >= 1 ? rawIdx - 1 : rawIdx;
      if (rec.TemperatureC !== null && rec.TemperatureC !== undefined && rec.TemperatureC !== "") {
        const t = Number(rec.TemperatureC);
        if (!Number.isNaN(t) && idx >= 0 && idx < 6) row.temps[idx] = t;
      }
    }

    return Array.from(grouped.values()).map((r, i) => ({ ...r, sNo: i + 1 }));
  }

  const list = normalizeItems(payload);
  return list.map((rec, idx) => {
    const dt = formatDateTime(
      rec.eventDateTimeUtc ??
        rec.EventDateTimeUtc ??
        rec.receivedDateTimeUtc ??
        rec.dateTime ??
        rec.timestamp
    );
    const temps = Array(6).fill(null);
    const voltages = Array(32).fill(null);

    const tempArr = rec.temps ?? rec.cellTemperatures ?? rec.temperatures;
    if (Array.isArray(tempArr)) {
      tempArr.slice(0, 6).forEach((t, i) => {
        const num = Number(t);
        if (!Number.isNaN(num)) temps[i] = num;
      });
    }

    const voltArr = rec.voltages ?? rec.cellVoltages;
    if (Array.isArray(voltArr)) {
      voltArr.slice(0, 32).forEach((v, i) => {
        const num = Number(v);
        if (!Number.isNaN(num)) voltages[i] = num;
      });
    }

    const baseTemp = rec.batteryTemperatureC ?? rec.BatteryTemperatureC ?? rec.temp;
    if (baseTemp != null && baseTemp !== "" && temps[0] === null) {
      const num = Number(baseTemp);
      if (!Number.isNaN(num)) temps[0] = num;
    }

    return {
      sNo: idx + 1,
      vehicle: String(
        rec.vehicle ?? rec.batterySerialNo ?? rec.BatterySerialNo ?? batteryLabel ?? "—"
      ),
      dateTime: dt,
      temps,
      voltages,
    };
  });
}

export default function CellReport({ globalSearch = "" }) {
  const [batteries, setBatteries] = useState([]);
  const [selectedBatteryId, setSelectedBatteryId] = useState("");
  const [appliedBatteryLabel, setAppliedBatteryLabel] = useState("");

  const [startDate, setStartDate] = useState("2026-12-31");
  const [fromTime, setFromTime] = useState("00:00");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [toTime, setToTime] = useState("23:59");

  const [selectedReportTypes, setSelectedReportTypes] = useState([
    "Cell Temperature",
    "Cell Voltage",
  ]);
  const [activeReportTypes, setActiveReportTypes] = useState([
    "Cell Temperature",
    "Cell Voltage",
  ]);

  const [activeTimePicker, setActiveTimePicker] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fromTimeRef = useRef(null);
  const toTimeRef = useRef(null);
  const dropdownRef = useRef(null);
  const startDateRef = useRef(null);
  const endDateRef = useRef(null);
  const tableWrapperRef = useRef(null);
  const initialFetchDoneRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    batteryOperationsApi
      .batteries({ pageNumber: 1, pageSize: 100 })
      .then((res) => {
        const list = normalizeItems(res);
        if (!mounted) return;
        setBatteries(list);
        if (list.length > 0) {
          const first = list[0];
          const id = String(first.batteryId ?? first.BatteryID ?? "");
          const label = String(first.batterySerialNo ?? first.BatterySerialNo ?? id);
          setSelectedBatteryId(id);
          setAppliedBatteryLabel(label);
        }
      })
      .catch((err) => {
        if (mounted) {
          setErrorMsg(err?.message || "Failed to load battery list.");
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
      const outFrom = !fromTimeRef.current || !fromTimeRef.current.contains(e.target);
      const outTo = !toTimeRef.current || !toTimeRef.current.contains(e.target);
      if (outFrom && outTo) setActiveTimePicker(null);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const openDatePicker = (el) => {
    if (!el) return;
    el.focus();
    if (typeof el.showPicker === "function") el.showPicker();
  };

  const toggleReportType = (option) => {
    setSelectedReportTypes((prev) =>
      prev.includes(option) ? prev.filter((x) => x !== option) : [...prev, option]
    );
  };

  const handleGenerate = useCallback(async () => {
    setDropdownOpen(false);
    setActiveTimePicker(null);
    setErrorMsg("");

    if (!startDate || !endDate || !fromTime || !toTime) {
      setErrorMsg("Please select Start Date, End Date, and Time slots.");
      return;
    }
    if (selectedReportTypes.length === 0) {
      setErrorMsg("Please select at least one Report Type.");
      return;
    }

    const fromIso = `${startDate}T${fromTime}:00.000`;
    const toIso =
      toTime === "23:59" || toTime === "23:30"
        ? `${endDate}T23:59:59.999`
        : `${endDate}T${toTime}:59.999`;

    if (new Date(toIso).getTime() < new Date(fromIso).getTime()) {
      setErrorMsg("End Date/Time should be after Start Date/Time.");
      return;
    }

    const selectedObj = batteries.find(
      (b) => String(b.batteryId ?? b.BatteryID) === String(selectedBatteryId)
    );
    const label = String(
      selectedObj?.batterySerialNo ??
        selectedObj?.BatterySerialNo ??
        selectedBatteryId ??
        "All"
    );

    setAppliedBatteryLabel(label);
    setActiveReportTypes([...selectedReportTypes]);
    setCurrentPage(1);
    setLoading(true);

    try {
      let res = null;
      let primaryError = null;

      if (typeof batteryOperationsApi.cellReport === "function") {
        try {
          res = await batteryOperationsApi.cellReport({
            batteryId: selectedBatteryId || undefined,
            fromDate: fromIso,
            toDate: toIso,
            reportTypes: selectedReportTypes,
            pageNumber: 1,
            pageSize: 100,
          });
        } catch (err) {
          primaryError = err;
        }
      }

      let mapped = res ? mapCellReportPayloadToRows(res, label) : [];

      if (mapped.length === 0 && selectedBatteryId && typeof batteryOperationsApi.telemetry === "function") {
        try {
          const telRes = await batteryOperationsApi.telemetry(selectedBatteryId, {
            from: fromIso,
            to: toIso,
            limit: 100,
          });
          mapped = mapCellReportPayloadToRows(telRes, label);
        } catch (telErr) {
          if (!primaryError) primaryError = telErr;
        }
      }

      setRows(mapped);
      if (mapped.length === 0 && primaryError) {
        setErrorMsg(primaryError.message || "Failed to load BMS cell report.");
      }
    } catch (err) {
      setRows([]);
      setErrorMsg(err?.message || "Failed to load BMS cell report.");
    } finally {
      setLoading(false);
      if (tableWrapperRef.current) {
        tableWrapperRef.current.scrollLeft = 0;
        tableWrapperRef.current.scrollTop = 0;
      }
    }
  }, [
    batteries,
    endDate,
    fromTime,
    selectedBatteryId,
    selectedReportTypes,
    startDate,
    toTime,
  ]);

  useEffect(() => {
    if (!selectedBatteryId || initialFetchDoneRef.current) return;
    initialFetchDoneRef.current = true;
    handleGenerate();
  }, [selectedBatteryId, handleGenerate]);

  const metrics = useMemo(() => {
    const voltages = rows.flatMap((r) =>
      (r.voltages || []).filter((v) => typeof v === "number" && !Number.isNaN(v))
    );
    if (!voltages.length) return { min: "—", max: "—", delta: "—" };
    const min = Math.min(...voltages);
    const max = Math.max(...voltages);
    return {
      min: min.toFixed(3),
      max: max.toFixed(3),
      delta: (max - min).toFixed(3),
    };
  }, [rows]);

  const dynamicColumns = useMemo(() => {
    const cols = [];
    if (activeReportTypes.includes("Cell Temperature")) {
      for (let i = 0; i < 6; i++) {
        cols.push({
          key: `temp-${i}`,
          label: `T${i + 1} (°C)`,
          getValue: (row) => {
            const v = row.temps?.[i];
            return typeof v === "number" && !Number.isNaN(v) ? v.toFixed(1) : "-";
          },
        });
      }
    }
    if (activeReportTypes.includes("Cell Voltage")) {
      for (let i = 0; i < 32; i++) {
        cols.push({
          key: `cell-${i + 1}`,
          label: `Cell ${i + 1} (V)`,
          getValue: (row) => {
            const v = row.voltages?.[i];
            return typeof v === "number" && !Number.isNaN(v) ? v.toFixed(3) : "-";
          },
        });
      }
    }
    return cols;
  }, [activeReportTypes]);

  const tableHeaders = useMemo(
    () => ["S. No.", "Vehicle / Battery", "Date & Time", ...dynamicColumns.map((c) => c.label)],
    [dynamicColumns]
  );

  const getDynamicRowValues = useCallback(
    (row) => dynamicColumns.map((col) => col.getValue(row)),
    [dynamicColumns]
  );

  const filteredRows = useMemo(() => {
    const q = (searchQuery || globalSearch).trim().toLowerCase();
    const list = !q
      ? rows
      : rows.filter((row) => {
          const baseMatch =
            String(row.sNo ?? "").toLowerCase().includes(q) ||
            String(row.vehicle ?? "").toLowerCase().includes(q) ||
            String(row.dateTime ?? "").toLowerCase().includes(q);
          const dynMatch = getDynamicRowValues(row).some((val) =>
            String(val).toLowerCase().includes(q)
          );
          return baseMatch || dynMatch;
        });
    return list.map((row, idx) => ({ ...row, sNo: idx + 1 }));
  }, [rows, searchQuery, globalSearch, getDynamicRowValues]);

  const totalItems = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const paginatedRows = filteredRows.slice(startIndex, startIndex + itemsPerPage);

  const exportCsv = () => {
    if (!filteredRows.length) return;
    const lines = [
      tableHeaders.map(escapeCsv).join(","),
      ...filteredRows.map((r) =>
        [r.sNo, r.vehicle, r.dateTime, ...getDynamicRowValues(r)]
          .map(escapeCsv)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${appliedBatteryLabel || "bms"}-cell-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    if (!filteredRows.length) return;
    const lines = [
      `BMS Cell Report - Battery: ${appliedBatteryLabel || "All"} (${activeReportTypes.join(", ")})`,
      "--------------------------------------------------------------------------------",
    ];
    filteredRows.forEach((r) => {
      const vals = getDynamicRowValues(r);
      lines.push(`#${r.sNo} | ${r.vehicle} | ${r.dateTime}`);
      lines.push(
        dynamicColumns
          .slice(0, 8)
          .map((c, i) => `${c.label}: ${vals[i]}`)
          .join(" | ")
      );
    });

    const contentOps = [
      "BT",
      "/F1 9 Tf",
      "36 750 Td",
      "13 TL",
      ...lines
        .slice(0, 48)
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
    a.download = `${appliedBatteryLabel || "bms"}-cell-report.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 text-slate-900 dark:text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Cell Report
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Individual cell voltage spread, balancing state, and thermal telemetry
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportPdf}
            disabled={!filteredRows.length}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#ff6b6b] hover:bg-[#f25c5c] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
          >
            <FileText className="w-4 h-4" />
            <span>Export PDF</span>
          </button>

          <button
            type="button"
            onClick={exportCsv}
            disabled={!filteredRows.length}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-52">
            <label className="block text-xs font-semibold mb-1">
              Select Battery<span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedBatteryId}
              onChange={(e) => setSelectedBatteryId(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs sm:text-sm font-medium outline-none"
            >
              <option value="">All Batteries</option>
              {batteries.map((b) => {
                const id = String(b.batteryId ?? b.BatteryID);
                const label = String(b.batterySerialNo ?? b.BatterySerialNo ?? id);
                return (
                  <option key={id} value={id} className="dark:bg-slate-900">
                    {label}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="w-full sm:w-40">
            <label className="block text-xs font-semibold mb-1">
              Start Date<span className="text-rose-500">*</span>
            </label>
            <div className="flex h-9 items-center justify-between gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5">
              <input
                ref={startDateRef}
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-w-0 bg-transparent text-xs sm:text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => openDatePicker(startDateRef.current)}
                aria-label="Open Start Date Calendar"
              >
                <Calendar className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>

          <div ref={fromTimeRef} className="relative w-full sm:w-36">
            <label className="block text-xs font-semibold mb-1">
              From Time<span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setDropdownOpen(false);
                setActiveTimePicker((p) => (p === "from" ? null : "from"));
              }}
              className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs sm:text-sm cursor-pointer"
            >
              <span>{fromTime}</span>
              <Clock className="w-4 h-4 text-slate-400" />
            </button>
            {activeTimePicker === "from" && (
              <div className="absolute left-0 z-40 mt-1 max-h-60 w-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 shadow-lg">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      setFromTime(slot);
                      setActiveTimePicker(null);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-xs text-left ${
                      fromTime === slot
                        ? "bg-blue-600 text-white font-medium"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span>{slot}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="w-full sm:w-40">
            <label className="block text-xs font-semibold mb-1">
              End Date<span className="text-rose-500">*</span>
            </label>
            <div className="flex h-9 items-center justify-between gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5">
              <input
                ref={endDateRef}
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-w-0 bg-transparent text-xs sm:text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => openDatePicker(endDateRef.current)}
                aria-label="Open End Date Calendar"
              >
                <Calendar className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>

          <div ref={toTimeRef} className="relative w-full sm:w-36">
            <label className="block text-xs font-semibold mb-1">
              To Time<span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setDropdownOpen(false);
                setActiveTimePicker((p) => (p === "to" ? null : "to"));
              }}
              className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs sm:text-sm cursor-pointer"
            >
              <span>{toTime}</span>
              <Clock className="w-4 h-4 text-slate-400" />
            </button>
            {activeTimePicker === "to" && (
              <div className="absolute left-0 z-40 mt-1 max-h-60 w-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 shadow-lg">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      setToTime(slot);
                      setActiveTimePicker(null);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-xs text-left ${
                      toTime === slot
                        ? "bg-blue-600 text-white font-medium"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span>{slot}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div ref={dropdownRef} className="relative w-full sm:w-52">
            <label className="block text-xs font-semibold mb-1">
              Select Report Type<span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs sm:text-sm cursor-pointer"
            >
              <span className="truncate">
                {selectedReportTypes.length
                  ? selectedReportTypes.join(", ")
                  : "Select Report Type"}
              </span>
              <span className="text-xs text-slate-400">▾</span>
            </button>
            {dropdownOpen && (
              <div className="absolute left-0 z-30 mt-1 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1.5 shadow-lg">
                {REPORT_TYPE_OPTIONS.map((option) => {
                  const checked = selectedReportTypes.includes(option);
                  return (
                    <label
                      key={option}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReportType(option)}
                        className="h-3.5 w-3.5 accent-blue-600"
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ff6b6b] hover:bg-[#f25c5c] disabled:opacity-60 px-5 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4" />
            <span>{loading ? "Loading..." : "Generate"}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 text-xs text-rose-500 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">Min Cell Voltage</p>
          <p className="text-2xl font-bold mt-1">
            {metrics.min === "—" ? "—" : `${metrics.min} V`}
          </p>
        </div>
        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">Max Cell Voltage</p>
          <p className="text-2xl font-bold mt-1">
            {metrics.max === "—" ? "—" : `${metrics.max} V`}
          </p>
        </div>
        <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">Cell Delta (ΔV)</p>
          <p className="text-2xl font-bold mt-1 text-emerald-500">
            {metrics.delta === "—" ? "—" : `${metrics.delta} V`}
          </p>
        </div>
      </div>

      <section className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#293c55] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-semibold">
              Cell Telemetry — {appliedBatteryLabel || "Select Battery"}
            </h2>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search Report"
              className="h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-xs outline-none"
            />
          </div>
        </div>

        <div ref={tableWrapperRef} className="overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[760px]">
            <thead className="bg-slate-50 dark:bg-[#17263c] text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
              <tr>
                {tableHeaders.map((h) => (
                  <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#293c55]">
              {loading ? (
                <tr>
                  <td colSpan={tableHeaders.length} className="px-5 py-8 text-center text-slate-400">
                    Loading telemetry records...
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={tableHeaders.length} className="px-5 py-8 text-center text-slate-400">
                    Select filters and click Generate to view live cell telemetry.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row) => {
                  const vals = getDynamicRowValues(row);
                  return (
                    <tr
                      key={`${row.vehicle}-${row.dateTime}-${row.sNo}`}
                      className="hover:bg-slate-50 dark:hover:bg-[#192940]"
                    >
                      <td className="px-4 py-3 font-medium whitespace-nowrap">{row.sNo}</td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">{row.vehicle}</td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {row.dateTime}
                      </td>
                      {vals.map((val, idx) => (
                        <td
                          key={dynamicColumns[idx]?.key ?? idx}
                          className="px-4 py-3 tabular-nums whitespace-nowrap"
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-[#293c55] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {totalItems === 0 ? 0 : startIndex + 1}–
            {Math.min(startIndex + itemsPerPage, totalItems)} of {totalItems}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <span className="px-2 font-medium text-slate-800 dark:text-slate-200">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}    import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
    import {
      Download,
      FileText,
      Play,
      Clock,
      Calendar,
      Search,
      Cpu,
      AlertTriangle,
    } from "lucide-react";
    import { batteryOperationsApi } from "../modules/battery/api/batteryOperationsApi";

    const REPORT_TYPE_OPTIONS = ["Cell Temperature", "Cell Voltage"];

    const TIME_SLOTS = Array.from({ length: 48 }, (_, idx) => {
      const totalMinutes = idx * 30;
      const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
      const mm = String(totalMinutes % 60).padStart(2, "0");
      return `${hh}:${mm}`;
    });

    const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

    const escapePdfText = (val) =>
      String(val ?? "")
        .replace(/[^\x20-\x7E]/g, "-")
        .replace(/\\/g, "\\\\")
        .replace(/\(/g, "\\(")
        .replace(/\)/g, "\\)");

    function unwrapPayload(res) {
      let curr = res;
      for (let i = 0; i < 4; i += 1) {
        if (!curr || typeof curr !== "object" || Array.isArray(curr)) break;
        if (curr.data !== undefined && curr.data !== null) {
          curr = curr.data;
          continue;
        }
        if (curr.result !== undefined && curr.result !== null) {
          curr = curr.result;
          continue;
        }
        break;
      }
      return curr;
    }

    function normalizeItems(res) {
      const v = unwrapPayload(res);
      if (Array.isArray(v)) return v;
      if (Array.isArray(v?.items)) return v.items;
      if (Array.isArray(v?.rows)) return v.rows;
      if (Array.isArray(v?.batteries)) return v.batteries;
      if (Array.isArray(v?.assetData)) return v.assetData;
      if (Array.isArray(v?.telemetry)) return v.telemetry;
      return [];
    }

    function formatDateTime(raw) {
      if (!raw) return "—";
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return String(raw).replace("T", " ").slice(0, 19);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const hh = String(d.getHours()).padStart(2, "0");
      const min = String(d.getMinutes()).padStart(2, "0");
      const ss = String(d.getSeconds()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
    }

    function mapCellReportPayloadToRows(res, batteryLabel) {
      const payload = unwrapPayload(res);
      const cellReadings = Array.isArray(payload?.cellReadings) ? payload.cellReadings : [];
      const tempReadings = Array.isArray(payload?.temperatureReadings)
        ? payload.temperatureReadings
        : [];

      if (cellReadings.length > 0 || tempReadings.length > 0) {
        const grouped = new Map();

        const ensureRow = (key, vehicle, dateTime) => {
          if (!grouped.has(key)) {
            grouped.set(key, {
              vehicle,
              dateTime,
              temps: Array(6).fill(null),
              voltages: Array(32).fill(null),
            });
          }
          return grouped.get(key);
        };

        for (const rec of cellReadings) {
          const dt = formatDateTime(rec.EventDateTimeUtc || rec.LastContact);
          const vehicle = String(
            rec.VehicleNo || rec.DeviceIMEI || rec.AssetID || batteryLabel || "—"
          ).trim();
          const key = `${vehicle}__${dt}__${rec.BatteryTelemetryID ?? ""}`;
          const row = ensureRow(key, vehicle, dt);

          const rawIdx = Number(rec.CellNo ?? 0);
          const idx = rawIdx >= 1 ? rawIdx - 1 : rawIdx;

          if (rec.CellTemperatureC !== null && rec.CellTemperatureC !== undefined && rec.CellTemperatureC !== "") {
            const t = Number(rec.CellTemperatureC);
            if (!Number.isNaN(t) && idx >= 0 && idx < 6) row.temps[idx] = t;
          }
          if (rec.CellVoltageV !== null && rec.CellVoltageV !== undefined && rec.CellVoltageV !== "") {
            const v = Number(rec.CellVoltageV);
            if (!Number.isNaN(v) && idx >= 0 && idx < 32) row.voltages[idx] = v;
          }
        }

        for (const rec of tempReadings) {
          const dt = formatDateTime(rec.EventDateTimeUtc || rec.CreatedDateTimeUtc);
          const vehicle = String(
            rec.VehicleNo || rec.DeviceIMEI || rec.AssetID || batteryLabel || "—"
          ).trim();
          const key = `${vehicle}__${dt}__${rec.BatteryTelemetryID ?? ""}`;
          const row = ensureRow(key, vehicle, dt);

          const rawIdx = Number(rec.TemperatureSensorNo ?? 0);
          const idx = rawIdx >= 1 ? rawIdx - 1 : rawIdx;
          if (rec.TemperatureC !== null && rec.TemperatureC !== undefined && rec.TemperatureC !== "") {
            const t = Number(rec.TemperatureC);
            if (!Number.isNaN(t) && idx >= 0 && idx < 6) row.temps[idx] = t;
          }
        }

        return Array.from(grouped.values()).map((r, i) => ({ ...r, sNo: i + 1 }));
      }

      const list = normalizeItems(payload);
      return list.map((rec, idx) => {
        const dt = formatDateTime(
          rec.eventDateTimeUtc ??
            rec.EventDateTimeUtc ??
            rec.receivedDateTimeUtc ??
            rec.dateTime ??
            rec.timestamp
        );
        const temps = Array(6).fill(null);
        const voltages = Array(32).fill(null);

        const tempArr = rec.temps ?? rec.cellTemperatures ?? rec.temperatures;
        if (Array.isArray(tempArr)) {
          tempArr.slice(0, 6).forEach((t, i) => {
            const num = Number(t);
            if (!Number.isNaN(num)) temps[i] = num;
          });
        }

        const voltArr = rec.voltages ?? rec.cellVoltages;
        if (Array.isArray(voltArr)) {
          voltArr.slice(0, 32).forEach((v, i) => {
            const num = Number(v);
            if (!Number.isNaN(num)) voltages[i] = num;
          });
        }

        const baseTemp = rec.batteryTemperatureC ?? rec.BatteryTemperatureC ?? rec.temp;
        if (baseTemp != null && baseTemp !== "" && temps[0] === null) {
          const num = Number(baseTemp);
          if (!Number.isNaN(num)) temps[0] = num;
        }

        return {
          sNo: idx + 1,
          vehicle: String(
            rec.vehicle ?? rec.batterySerialNo ?? rec.BatterySerialNo ?? batteryLabel ?? "—"
          ),
          dateTime: dt,
          temps,
          voltages,
        };
      });
    }

    export default function CellReport({ globalSearch = "" }) {
      const [batteries, setBatteries] = useState([]);
      const [selectedBatteryId, setSelectedBatteryId] = useState("");
      const [appliedBatteryLabel, setAppliedBatteryLabel] = useState("");

      const [startDate, setStartDate] = useState("2026-12-31");
      const [fromTime, setFromTime] = useState("00:00");
      const [endDate, setEndDate] = useState("2026-12-31");
      const [toTime, setToTime] = useState("23:59");

      const [selectedReportTypes, setSelectedReportTypes] = useState([
        "Cell Temperature",
        "Cell Voltage",
      ]);
      const [activeReportTypes, setActiveReportTypes] = useState([
        "Cell Temperature",
        "Cell Voltage",
      ]);

      const [activeTimePicker, setActiveTimePicker] = useState(null);
      const [dropdownOpen, setDropdownOpen] = useState(false);
      const [searchQuery, setSearchQuery] = useState("");
      const [currentPage, setCurrentPage] = useState(1);
      const itemsPerPage = 10;

      const [rows, setRows] = useState([]);
      const [loading, setLoading] = useState(false);
      const [errorMsg, setErrorMsg] = useState("");

      const fromTimeRef = useRef(null);
      const toTimeRef = useRef(null);
      const dropdownRef = useRef(null);
      const startDateRef = useRef(null);
      const endDateRef = useRef(null);
      const tableWrapperRef = useRef(null);
      const initialFetchDoneRef = useRef(false);

      useEffect(() => {
        let mounted = true;
        batteryOperationsApi
          .batteries({ pageNumber: 1, pageSize: 100 })
          .then((res) => {
            const list = normalizeItems(res);
            if (!mounted) return;
            setBatteries(list);
            if (list.length > 0) {
              const first = list[0];
              const id = String(first.batteryId ?? first.BatteryID ?? "");
              const label = String(first.batterySerialNo ?? first.BatterySerialNo ?? id);
              setSelectedBatteryId(id);
              setAppliedBatteryLabel(label);
            }
          })
          .catch((err) => {
            if (mounted) {
              setErrorMsg(err?.message || "Failed to load battery list.");
            }
          });
        return () => {
          mounted = false;
        };
      }, []);

      useEffect(() => {
        const onDocClick = (e) => {
          if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
            setDropdownOpen(false);
          }
          const outFrom = !fromTimeRef.current || !fromTimeRef.current.contains(e.target);
          const outTo = !toTimeRef.current || !toTimeRef.current.contains(e.target);
          if (outFrom && outTo) setActiveTimePicker(null);
        };
        document.addEventListener("mousedown", onDocClick);
        return () => document.removeEventListener("mousedown", onDocClick);
      }, []);

      const openDatePicker = (el) => {
        if (!el) return;
        el.focus();
        if (typeof el.showPicker === "function") el.showPicker();
      };

      const toggleReportType = (option) => {
        setSelectedReportTypes((prev) =>
          prev.includes(option) ? prev.filter((x) => x !== option) : [...prev, option]
        );
      };

      const handleGenerate = useCallback(async () => {
        setDropdownOpen(false);
        setActiveTimePicker(null);
        setErrorMsg("");

        if (!startDate || !endDate || !fromTime || !toTime) {
          setErrorMsg("Please select Start Date, End Date, and Time slots.");
          return;
        }
        if (selectedReportTypes.length === 0) {
          setErrorMsg("Please select at least one Report Type.");
          return;
        }

        const fromIso = `${startDate}T${fromTime}:00.000`;
        const toIso =
          toTime === "23:59" || toTime === "23:30"
            ? `${endDate}T23:59:59.999`
            : `${endDate}T${toTime}:59.999`;

        if (new Date(toIso).getTime() < new Date(fromIso).getTime()) {
          setErrorMsg("End Date/Time should be after Start Date/Time.");
          return;
        }

        const selectedObj = batteries.find(
          (b) => String(b.batteryId ?? b.BatteryID) === String(selectedBatteryId)
        );
        const label = String(
          selectedObj?.batterySerialNo ??
            selectedObj?.BatterySerialNo ??
            selectedBatteryId ??
            "All"
        );

        setAppliedBatteryLabel(label);
        setActiveReportTypes([...selectedReportTypes]);
        setCurrentPage(1);
        setLoading(true);

        try {
          let res = null;
          let primaryError = null;

          if (typeof batteryOperationsApi.cellReport === "function") {
            try {
              res = await batteryOperationsApi.cellReport({
                batteryId: selectedBatteryId || undefined,
                fromDate: fromIso,
                toDate: toIso,
                reportTypes: selectedReportTypes,
                pageNumber: 1,
                pageSize: 100,
              });
            } catch (err) {
              primaryError = err;
            }
          }

          let mapped = res ? mapCellReportPayloadToRows(res, label) : [];

          if (mapped.length === 0 && selectedBatteryId && typeof batteryOperationsApi.telemetry === "function") {
            try {
              const telRes = await batteryOperationsApi.telemetry(selectedBatteryId, {
                from: fromIso,
                to: toIso,
                limit: 100,
              });
              mapped = mapCellReportPayloadToRows(telRes, label);
            } catch (telErr) {
              if (!primaryError) primaryError = telErr;
            }
          }

          setRows(mapped);
          if (mapped.length === 0 && primaryError) {
            setErrorMsg(primaryError.message || "Failed to load BMS cell report.");
          }
        } catch (err) {
          setRows([]);
          setErrorMsg(err?.message || "Failed to load BMS cell report.");
        } finally {
          setLoading(false);
          if (tableWrapperRef.current) {
            tableWrapperRef.current.scrollLeft = 0;
            tableWrapperRef.current.scrollTop = 0;
          }
        }
      }, [
        batteries,
        endDate,
        fromTime,
        selectedBatteryId,
        selectedReportTypes,
        startDate,
        toTime,
      ]);

      useEffect(() => {
        if (!selectedBatteryId || initialFetchDoneRef.current) return;
        initialFetchDoneRef.current = true;
        handleGenerate();
      }, [selectedBatteryId, handleGenerate]);

      const metrics = useMemo(() => {
        const voltages = rows.flatMap((r) =>
          (r.voltages || []).filter((v) => typeof v === "number" && !Number.isNaN(v))
        );
        if (!voltages.length) return { min: "—", max: "—", delta: "—" };
        const min = Math.min(...voltages);
        const max = Math.max(...voltages);
        return {
          min: min.toFixed(3),
          max: max.toFixed(3),
          delta: (max - min).toFixed(3),
        };
      }, [rows]);

      const dynamicColumns = useMemo(() => {
        const cols = [];
        if (activeReportTypes.includes("Cell Temperature")) {
          for (let i = 0; i < 6; i++) {
            cols.push({
              key: `temp-${i}`,
              label: `T${i + 1} (°C)`,
              getValue: (row) => {
                const v = row.temps?.[i];
                return typeof v === "number" && !Number.isNaN(v) ? v.toFixed(1) : "-";
              },
            });
          }
        }
        if (activeReportTypes.includes("Cell Voltage")) {
          for (let i = 0; i < 32; i++) {
            cols.push({
              key: `cell-${i + 1}`,
              label: `Cell ${i + 1} (V)`,
              getValue: (row) => {
                const v = row.voltages?.[i];
                return typeof v === "number" && !Number.isNaN(v) ? v.toFixed(3) : "-";
              },
            });
          }
        }
        return cols;
      }, [activeReportTypes]);

      const tableHeaders = useMemo(
        () => ["S. No.", "Vehicle / Battery", "Date & Time", ...dynamicColumns.map((c) => c.label)],
        [dynamicColumns]
      );

      const getDynamicRowValues = useCallback(
        (row) => dynamicColumns.map((col) => col.getValue(row)),
        [dynamicColumns]
      );

      const filteredRows = useMemo(() => {
        const q = (searchQuery || globalSearch).trim().toLowerCase();
        const list = !q
          ? rows
          : rows.filter((row) => {
              const baseMatch =
                String(row.sNo ?? "").toLowerCase().includes(q) ||
                String(row.vehicle ?? "").toLowerCase().includes(q) ||
                String(row.dateTime ?? "").toLowerCase().includes(q);
              const dynMatch = getDynamicRowValues(row).some((val) =>
                String(val).toLowerCase().includes(q)
              );
              return baseMatch || dynMatch;
            });
        return list.map((row, idx) => ({ ...row, sNo: idx + 1 }));
      }, [rows, searchQuery, globalSearch, getDynamicRowValues]);

      const totalItems = filteredRows.length;
      const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
      const safePage = Math.min(currentPage, totalPages);
      const startIndex = (safePage - 1) * itemsPerPage;
      const paginatedRows = filteredRows.slice(startIndex, startIndex + itemsPerPage);

      const exportCsv = () => {
        if (!filteredRows.length) return;
        const lines = [
          tableHeaders.map(escapeCsv).join(","),
          ...filteredRows.map((r) =>
            [r.sNo, r.vehicle, r.dateTime, ...getDynamicRowValues(r)]
              .map(escapeCsv)
              .join(",")
          ),
        ];
        const blob = new Blob(["\uFEFF" + lines.join("\n")], {
          type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${appliedBatteryLabel || "bms"}-cell-report.csv`;
        a.click();
        URL.revokeObjectURL(url);
      };

      const exportPdf = () => {
        if (!filteredRows.length) return;
        const lines = [
          `BMS Cell Report - Battery: ${appliedBatteryLabel || "All"} (${activeReportTypes.join(", ")})`,
          "--------------------------------------------------------------------------------",
        ];
        filteredRows.forEach((r) => {
          const vals = getDynamicRowValues(r);
          lines.push(`#${r.sNo} | ${r.vehicle} | ${r.dateTime}`);
          lines.push(
            dynamicColumns
              .slice(0, 8)
              .map((c, i) => `${c.label}: ${vals[i]}`)
              .join(" | ")
          );
        });

        const contentOps = [
          "BT",
          "/F1 9 Tf",
          "36 750 Td",
          "13 TL",
          ...lines
            .slice(0, 48)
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
        a.download = `${appliedBatteryLabel || "bms"}-cell-report.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      };

      return (
        <div className="space-y-5 text-slate-900 dark:text-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Cell Report
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Individual cell voltage spread, balancing state, and thermal telemetry
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportPdf}
                disabled={!filteredRows.length}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#ff6b6b] hover:bg-[#f25c5c] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                <FileText className="w-4 h-4" />
                <span>Export PDF</span>
              </button>

              <button
                type="button"
                onClick={exportCsv}
                disabled={!filteredRows.length}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl p-4 shadow-sm">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-52">
                <label className="block text-xs font-semibold mb-1">
                  Select Battery<span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedBatteryId}
                  onChange={(e) => setSelectedBatteryId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs sm:text-sm font-medium outline-none"
                >
                  <option value="">All Batteries</option>
                  {batteries.map((b) => {
                    const id = String(b.batteryId ?? b.BatteryID);
                    const label = String(b.batterySerialNo ?? b.BatterySerialNo ?? id);
                    return (
                      <option key={id} value={id} className="dark:bg-slate-900">
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="w-full sm:w-40">
                <label className="block text-xs font-semibold mb-1">
                  Start Date<span className="text-rose-500">*</span>
                </label>
                <div className="flex h-9 items-center justify-between gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5">
                  <input
                    ref={startDateRef}
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-xs sm:text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => openDatePicker(startDateRef.current)}
                    aria-label="Open Start Date Calendar"
                  >
                    <Calendar className="w-4 h-4 text-slate-400" />
                  </button>
                </div>
              </div>

              <div ref={fromTimeRef} className="relative w-full sm:w-36">
                <label className="block text-xs font-semibold mb-1">
                  From Time<span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    setActiveTimePicker((p) => (p === "from" ? null : "from"));
                  }}
                  className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs sm:text-sm cursor-pointer"
                >
                  <span>{fromTime}</span>
                  <Clock className="w-4 h-4 text-slate-400" />
                </button>
                {activeTimePicker === "from" && (
                  <div className="absolute left-0 z-40 mt-1 max-h-60 w-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 shadow-lg">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => {
                          setFromTime(slot);
                          setActiveTimePicker(null);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-2 text-xs text-left ${
                          fromTime === slot
                            ? "bg-blue-600 text-white font-medium"
                            : "hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        <span>{slot}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="w-full sm:w-40">
                <label className="block text-xs font-semibold mb-1">
                  End Date<span className="text-rose-500">*</span>
                </label>
                <div className="flex h-9 items-center justify-between gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5">
                  <input
                    ref={endDateRef}
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-xs sm:text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => openDatePicker(endDateRef.current)}
                    aria-label="Open End Date Calendar"
                  >
                    <Calendar className="w-4 h-4 text-slate-400" />
                  </button>
                </div>
              </div>

              <div ref={toTimeRef} className="relative w-full sm:w-36">
                <label className="block text-xs font-semibold mb-1">
                  To Time<span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    setActiveTimePicker((p) => (p === "to" ? null : "to"));
                  }}
                  className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs sm:text-sm cursor-pointer"
                >
                  <span>{toTime}</span>
                  <Clock className="w-4 h-4 text-slate-400" />
                </button>
                {activeTimePicker === "to" && (
                  <div className="absolute left-0 z-40 mt-1 max-h-60 w-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 shadow-lg">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => {
                          setToTime(slot);
                          setActiveTimePicker(null);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-2 text-xs text-left ${
                          toTime === slot
                            ? "bg-blue-600 text-white font-medium"
                            : "hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        <span>{slot}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div ref={dropdownRef} className="relative w-full sm:w-52">
                <label className="block text-xs font-semibold mb-1">
                  Select Report Type<span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setDropdownOpen((o) => !o)}
                  className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs sm:text-sm cursor-pointer"
                >
                  <span className="truncate">
                    {selectedReportTypes.length
                      ? selectedReportTypes.join(", ")
                      : "Select Report Type"}
                  </span>
                  <span className="text-xs text-slate-400">▾</span>
                </button>
                {dropdownOpen && (
                  <div className="absolute left-0 z-30 mt-1 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1.5 shadow-lg">
                    {REPORT_TYPE_OPTIONS.map((option) => {
                      const checked = selectedReportTypes.includes(option);
                      return (
                        <label
                          key={option}
                          className="flex items-center gap-2.5 px-3.5 py-2 text-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleReportType(option)}
                            className="h-3.5 w-3.5 accent-blue-600"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#ff6b6b] hover:bg-[#f25c5c] disabled:opacity-60 px-5 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>{loading ? "Loading..." : "Generate"}</span>
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 flex items-center gap-2 text-xs text-rose-500 font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

        

          <section className="bg-white dark:bg-[#101c2e] border border-slate-200 dark:border-[#293c55] rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#293c55] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-500" />
                <h2 className="text-sm font-semibold">
                  Cell Telemetry — {appliedBatteryLabel || "Select Battery"}
                </h2>
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search Report"
                  className="h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-xs outline-none"
                />
              </div>
            </div>

            <div ref={tableWrapperRef} className="overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[760px]">
                <thead className="bg-slate-50 dark:bg-[#17263c] text-slate-500 dark:text-slate-400 text-[11px] uppercase tracking-wider">
                  <tr>
                    {tableHeaders.map((h) => (
                      <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#293c55]">
                  {loading ? (
                    <tr>
                      <td colSpan={tableHeaders.length} className="px-5 py-8 text-center text-slate-400">
                        Loading telemetry records...
                      </td>
                    </tr>
                  ) : paginatedRows.length === 0 ? (
                    <tr>
                      <td colSpan={tableHeaders.length} className="px-5 py-8 text-center text-slate-400">
                        Select filters and click Generate to view live cell telemetry.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((row) => {
                      const vals = getDynamicRowValues(row);
                      return (
                        <tr
                          key={`${row.vehicle}-${row.dateTime}-${row.sNo}`}
                          className="hover:bg-slate-50 dark:hover:bg-[#192940]"
                        >
                          <td className="px-4 py-3 font-medium whitespace-nowrap">{row.sNo}</td>
                          <td className="px-4 py-3 font-semibold whitespace-nowrap">{row.vehicle}</td>
                          <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {row.dateTime}
                          </td>
                          {vals.map((val, idx) => (
                            <td
                              key={dynamicColumns[idx]?.key ?? idx}
                              className="px-4 py-3 tabular-nums whitespace-nowrap"
                            >
                              {val}
                            </td>
                          ))}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 dark:border-[#293c55] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Showing {totalItems === 0 ? 0 : startIndex + 1}–
                {Math.min(startIndex + itemsPerPage, totalItems)} of {totalItems}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="px-2 font-medium text-slate-800 dark:text-slate-200">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        </div>
      );
    }