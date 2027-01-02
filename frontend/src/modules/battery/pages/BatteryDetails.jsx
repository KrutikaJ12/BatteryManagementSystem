import React, { useEffect, useMemo, useState } from 'react';
import { batteryOperationsApi } from '../api/batteryOperationsApi';

const f = (v, suffix = '', d = 1) =>
  v == null ? '—' : `${Number(v).toFixed(d)}${suffix}`;

const getTime = (v) =>
  v
    ? new Date(v).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

const getDateTime = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  const datePart = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart}  ${timePart}`;
};

function ClusterGauge({ value, runtimeEst }) {
  const n = Math.max(0, Math.min(100, Number(value) || 0));
  const r = 84;
  const cx = 115;
  const cy = 104;
  const circumference = 2 * Math.PI * r;
  const arcLength = circumference * 0.75;
  const dashOffset = arcLength * (1 - n / 100);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
      <svg
        viewBox="0 0 230 202"
        className="block max-h-[168px] w-full max-w-[196px]"
      >
        <defs>
          <linearGradient id="clArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#66ff33" />
            <stop offset="50%" stopColor="#26e87c" />
            <stop offset="100%" stopColor="#00e5ff" />
          </linearGradient>
        </defs>

        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#1f2d40"
          strokeWidth="17"
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
          transform={`rotate(135 ${cx} ${cy})`}
        />

        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="url(#clArcGrad)"
          strokeWidth="17"
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeDashoffset={dashOffset}
          transform={`rotate(135 ${cx} ${cy})`}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />

        <text
          x={cx}
          y={100}
          textAnchor="middle"
          className="fill-slate-50 text-[42px] font-bold"
        >
          {n.toFixed(0)}%
        </text>
        <text
          x={cx}
          y={125}
          textAnchor="middle"
          className="fill-slate-300 text-[16px] font-medium"
        >
          SoC
        </text>

        <g transform={`translate(${cx - 25}, 136)`}>
          <rect
            x="0"
            y="2"
            width="44"
            height="22"
            rx="3.5"
            fill="none"
            stroke="#2be873"
            strokeWidth="2.6"
          />
          <rect x="44" y="8" width="4.5" height="10" rx="1.2" fill="#2be873" />
          <rect x="4" y="6" width="36" height="14" rx="1.5" fill="#183a2c" />
          <path d="M24 4 L15.5 14.5 H21.5 L19.5 23 L28 12.5 H22 Z" fill="#2be873" />
        </g>
      </svg>

      <div className="-mt-1 flex flex-col text-center leading-tight">
        <span className="text-[12px] text-slate-300">Runtime Est.</span>
        <strong className="text-[18px] font-bold text-white">
          {runtimeEst != null ? `${Number(runtimeEst).toFixed(1)} hrs` : '—'}
        </strong>
      </div>
    </div>
  );
}

function ClusterTrendChart({ telemetry }) {
  const values = useMemo(
    () =>
      [...telemetry]
        .reverse()
        .filter((x) => x.StateOfChargePercent != null)
        .slice(-40),
    [telemetry]
  );

  if (!values.length) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
        No historical SoC data available
      </div>
    );
  }

  const nums = values.map((x) =>
    Math.max(0, Math.min(100, Number(x.StateOfChargePercent)))
  );
  const width = 520;
  const height = 100;
  const padX = 8;
  const padTop = 8;
  const plotH = 82;

  const points = nums.map((v, i) => ({
    x: padX + (i * (width - padX * 2)) / Math.max(nums.length - 1, 1),
    y: padTop + plotH - (v / 100) * plotH,
  }));

  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');
  const areaPath = `${path} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`;

  const labelIndices = [0, 0.25, 0.5, 0.75, 1].map((p) =>
    Math.min(values.length - 1, Math.round(p * (values.length - 1)))
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 items-stretch gap-2.5">
      <div className="flex shrink-0 flex-col justify-between pb-[20px] text-[12px] text-slate-300">
        <span>100%</span>
        <span>50%</span>
        <span>0%</span>
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="block h-full max-h-[105px] min-h-[60px] w-full"
        >
          {[padTop, padTop + plotH / 2, padTop + plotH].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2={width}
              y2={y}
              stroke="#28374a"
              strokeWidth="1"
            />
          ))}
          {[0.25, 0.5, 0.75].map((p) => (
            <line
              key={p}
              x1={padX + p * (width - padX * 2)}
              y1={padTop}
              x2={padX + p * (width - padX * 2)}
              y2={padTop + plotH}
              stroke="#1f2c3d"
              strokeWidth="1"
            />
          ))}
          <path d={areaPath} fill="#2ee87a" opacity="0.12" />
          <path
            d={path}
            fill="none"
            stroke="#2ee87a"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div className="mt-1 flex justify-between text-xs text-slate-300">
          {labelIndices.map((idx, i) => (
            <span key={i}>{getTime(values[idx]?.EventDateTimeUtc)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function BatteryDetails({ batteryId, onBack }) {
  const [data, setData] = useState(null);
  const [telemetry, setTelemetry] = useState([]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [d, t] = await Promise.all([
          batteryOperationsApi.battery(batteryId),
          batteryOperationsApi.telemetry(batteryId, { top: 100 }),
        ]);

        if (!active) return;

        setData(d);
        setTelemetry(t.items || []);
        setLastRefresh(new Date());
        setError('');
      } catch (e) {
        if (active) setError(e.message || 'Unable to load battery information');
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    const timer = setInterval(load, 30000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [batteryId]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 overflow-hidden bg-[#0a1019] px-4 text-center text-slate-100">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#223249] border-t-[#2ee87a]" />
        <h3 className="text-base font-semibold tracking-wider">
          INITIALIZING BATTERY MONITOR
        </h3>
        <p className="text-sm text-slate-400">
          Connecting to battery management system...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 overflow-hidden bg-[#0a1019] px-4 text-center text-slate-100">
        <h2 className="text-xl font-semibold">Battery monitoring unavailable</h2>
        <p className="text-sm text-slate-400">{error}</p>
        <button
          onClick={onBack}
          className="mt-2 rounded-xl bg-[#2ee87a] px-5 py-2.5 text-sm font-semibold text-[#07131a] hover:bg-[#4dff96]"
        >
          Back to batteries
        </button>
      </div>
    );
  }

  if (!data?.battery) return null;

  const b = data.battery;
  const online =
    b.LastBmsDateTimeUtc &&
    Date.now() - new Date(b.LastBmsDateTimeUtc).getTime() < 30 * 60000;

  const isCharging = Boolean(b.IsCharging);
  const currentNum = Number(b.PackCurrentA ?? 0);
  const currentState =
    b.PackCurrentA == null
      ? ''
      : isCharging || currentNum > 0
      ? '(Charging)'
      : currentNum < 0
      ? '(Discharging)'
      : '(Idle)';

  const faultCount = Number(b.ActiveFaultCount ?? 0);
  const displayTitle = b.CurrentAssetID
    ? `Forklift #${b.CurrentAssetID}`
    : b.BatterySerialNo || `Battery #${b.BatteryID}`;

  return (
    <div className="fixed inset-0 z-40 grid grid-rows-[auto_minmax(0,1fr)_auto] gap-2.5 overflow-hidden bg-[#0a1019] px-3.5 py-2.5 font-sans text-slate-100">
      {/* Top Bar */}
      <header className="flex min-h-[52px] min-w-0 items-center justify-between gap-3.5 overflow-hidden rounded-[14px] border border-[#1c2a3f] bg-[#0f1724] px-5 py-1.5">
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            title="Back to batteries"
            aria-label="Back to batteries"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#283850] bg-[#1a2436] text-xl font-bold text-slate-100 transition-colors hover:border-[#2ee87a]/60 hover:bg-[#223048] hover:text-[#2ee87a]"
          >
            ←
          </button>

          <div
            onClick={onBack}
            title="Back to batteries"
            className="flex shrink-0 cursor-pointer items-center gap-3 whitespace-nowrap"
          >
            <svg viewBox="0 0 24 24" className="h-9 w-9 shrink-0 text-slate-100" fill="currentColor">
              <path d="M5 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM3 10h2l2-4h6v6h2V4h2v12h2v2h-2.1a3 3 0 0 0-5.8 0H7.9a3 3 0 0 0-5.8 0H1v-6l2-2z" />
            </svg>
            <span className="text-[19px] font-semibold">{displayTitle}</span>
          </div>
        </div>

        <div className="h-[24px] w-px shrink-0 bg-[#2b3c54]" />

        <div
          className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[18px] font-semibold ${
            online ? 'text-[#2ee87a]' : 'text-[#ff5c5c]'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            width="28"
            height="28"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <path d="M2 8.5a15 15 0 0 1 20 0" />
            <path d="M5.5 12.5a10 10 0 0 1 13 0" />
            <path d="M9 16.5a5 5 0 0 1 6 0" />
            <circle cx="12" cy="20" r="1.2" fill="currentColor" />
          </svg>
          <span>{online ? 'Connected' : 'Offline'}</span>
        </div>

        <div className="h-[24px] w-px shrink-0 bg-[#2b3c54]" />

        <div className="mr-auto flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[17px] font-medium text-slate-200">
          <svg
            viewBox="0 0 24 24"
            width="26"
            height="26"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3.5 2" strokeLinecap="round" />
          </svg>
          <span>{getDateTime(b.LastBmsDateTimeUtc || lastRefresh)}</span>
        </div>

        <button
          onClick={() => setTab('settings')}
          title="Settings"
          className="inline-flex shrink-0 cursor-pointer items-center justify-center p-1 text-slate-200 transition-colors hover:text-[#2ee87a]"
        >
          <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor">
            <path d="M19.14 12.94a7.43 7.43 0 0 0 .05-.94 7.43 7.43 0 0 0-.05-.94l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.59-.22l-2.39.96a7.2 7.2 0 0 0-1.62-.94l-.36-2.54a.49.49 0 0 0-.48-.41h-3.84a.49.49 0 0 0-.48.41l-.36 2.54a7.2 7.2 0 0 0-1.62.94l-2.39-.96a.5.5 0 0 0-.59.22L2.74 8.87a.5.5 0 0 0 .12.61l2.03 1.58a7.43 7.43 0 0 0-.05.94c0 .32.02.63.05.94l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.12.22.37.3.59.22l2.39-.96c.5.38 1.04.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .43-.17.48-.41l.36-2.54c.58-.24 1.12-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.5.5 0 0 0-.12-.61l-2.03-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z" />
          </svg>
        </button>
      </header>

      {/* Main Content */}
      {tab === 'home' && (
        <main className="grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1.18fr)_minmax(0,0.82fr)] gap-2.5 overflow-hidden">
          <div className="grid min-h-0 min-w-0 grid-cols-[250px_minmax(0,1fr)] gap-2.5 overflow-hidden">
            <section className="flex min-h-0 items-center justify-center overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] p-2.5">
              <ClusterGauge
                value={b.StateOfChargePercent}
                runtimeEst={b.EstimatedRuntimeHours}
              />
            </section>

            <div className="grid min-h-0 min-w-0 grid-cols-3 grid-rows-2 gap-2.5 overflow-hidden">
              <div className="flex min-h-0 min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] px-4 py-3">
                <div className="flex items-center gap-3 text-[17px] font-medium text-slate-200">
                  <svg viewBox="0 0 24 24" width="34" height="34" fill="#ffd43b">
                    <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
                  </svg>
                  <span className="truncate">Voltage</span>
                </div>
                <div className="truncate text-[30px] font-bold leading-[1.1] text-slate-50">
                  {f(b.PackVoltageV, ' V')}
                </div>
              </div>

              <div className="flex min-h-0 min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] px-4 py-3">
                <div className="flex items-center gap-3 text-[17px] font-medium text-slate-200">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1e90ff] text-[18px] font-bold text-white">
                    A
                  </span>
                  <span className="truncate">Current</span>
                </div>
                <div className="flex flex-col text-[30px] font-bold leading-[1.1] text-slate-50">
                  <span className="truncate">{f(b.PackCurrentA, ' A', 0)}</span>
                  {currentState && (
                    <small className="mt-0.5 truncate text-xs font-normal text-slate-300">
                      {currentState}
                    </small>
                  )}
                </div>
              </div>

              <div className="flex min-h-0 min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] px-4 py-3">
                <div className="flex items-center gap-3 text-[17px] font-medium text-slate-200">
                  <svg viewBox="0 0 24 24" width="34" height="34" fill="#ff4d4f">
                    <path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0z" />
                  </svg>
                  <span className="truncate">Temperature</span>
                </div>
                <div className="truncate text-[30px] font-bold leading-[1.1] text-slate-50">
                  {f(b.BatteryTemperatureC, ' °C', 0)}
                </div>
              </div>

              <div className="flex min-h-0 min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] px-4 py-3">
                <div className="flex items-center gap-2.5 text-[17px] font-medium text-slate-200">
                  <span className="truncate">Charge Status</span>
                </div>
                <div className="flex items-center gap-3.5 text-[21px] font-semibold">
                  <svg viewBox="0 0 24 24" width="38" height="38" className="shrink-0" fill="#8fa3bf">
                    <path d="M6 3h9v18H6V3zm2 2v5h5V5H8zm10 3h2v6a2 2 0 0 1-2 2h-1v-2h1V8z" />
                  </svg>
                  <strong className={`truncate ${isCharging ? 'text-[#2ee87a]' : 'text-slate-100'}`}>
                    {isCharging ? 'Charging' : 'Not Charging'}
                  </strong>
                </div>
              </div>

              <div className="flex min-h-0 min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] px-4 py-3">
                <div className="flex items-center gap-2.5 text-[17px] font-medium text-slate-200">
                  <span className="truncate">Cycle Count</span>
                </div>
                <div className="flex items-center gap-3.5 text-[21px] font-semibold">
                  <svg
                    viewBox="0 0 24 24"
                    width="38"
                    height="38"
                    className="shrink-0"
                    fill="none"
                    stroke="#2ee87a"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  >
                    <path d="M21 12a9 9 0 0 0-15.5-6.3L3 8" />
                    <path d="M3 3v5h5" />
                    <path d="M3 12a9 9 0 0 0 15.5 6.3L21 16" />
                    <path d="M21 21v-5h-5" />
                  </svg>
                  <strong className="truncate">{b.CycleCount ?? '—'}</strong>
                </div>
              </div>

              <div className="flex min-h-0 min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] px-4 py-3">
                <div className="flex items-center gap-2.5 text-[17px] font-medium text-slate-200">
                  <span className="truncate">Health Index</span>
                </div>
                <div className="flex items-center gap-3.5 text-[21px] font-semibold">
                  <svg viewBox="0 0 24 24" width="38" height="38" className="shrink-0" fill="#2ee87a">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    <path
                      d="M9 12l2 2 4-4"
                      stroke="#0c1522"
                      strokeWidth="2.2"
                      fill="none"
                      strokeLinecap="round"
                    />
                  </svg>
                  <strong className="truncate">{f(b.StateOfHealthPercent, '%', 0)}</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="grid min-h-0 min-w-0 grid-cols-[1.6fr_minmax(0,1fr)] gap-2.5 overflow-hidden">
            <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] px-4 py-3">
              <div className="mb-1.5 flex shrink-0 items-center justify-between">
                <h3 className="m-0 text-[17px] font-semibold text-slate-100">
                  Battery Trend (Last 1 Hour)
                </h3>
                <span className="flex items-center gap-1.5 text-sm text-slate-300">
                  <i className="inline-block h-2.5 w-2.5 rounded-full bg-[#2ee87a]" />
                  SoC
                </span>
              </div>
              <ClusterTrendChart telemetry={telemetry} />
            </section>

            <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] px-4 py-3">
              <div className="mb-1.5 flex shrink-0 items-center gap-2.5">
                <svg viewBox="0 0 24 24" width="32" height="32" className="shrink-0" fill="#ffc93c">
                  <path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5a6 6 0 0 0-5-5.91V4a1 1 0 1 0-2 0v1.09A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2z" />
                </svg>
                <h3 className="m-0 truncate text-[17px] font-semibold text-slate-100">
                  Alerts &amp; Notifications
                </h3>
              </div>

              <div className="flex min-h-0 flex-1 items-center gap-4 px-1.5">
                <span
                  className={`inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full text-[26px] font-extrabold ${
                    b.HasCriticalFault
                      ? 'bg-[#ff4d4f] text-white'
                      : 'bg-[#2ee87a] text-[#0b1420]'
                  }`}
                >
                  {b.HasCriticalFault ? '!' : '✓'}
                </span>
                <div className="min-w-0">
                  <strong
                    className={`block truncate text-[21px] ${
                      b.HasCriticalFault ? 'text-[#ff6b6b]' : 'text-[#2ee87a]'
                    }`}
                  >
                    {b.HasCriticalFault ? 'Critical Fault!' : 'All Good!'}
                  </strong>
                  <p className="mt-0.5 truncate text-[14px] text-slate-200">
                    {b.HasCriticalFault
                      ? 'Inspect active BMS faults.'
                      : 'Battery operating normally.'}
                  </p>
                </div>
              </div>
            </section>
          </div>
        </main>
      )}

      {tab === 'history' && (
        <main className="min-h-0 min-w-0 overflow-hidden">
          <section className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#223249] bg-[#131c2b] px-5 py-4">
            <div className="mb-3 flex shrink-0 items-center justify-between">
              <h3 className="m-0 text-[18px] font-semibold text-slate-100">
                Telemetry History ({telemetry.length} Records)
              </h3>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#223249] text-slate-300">
                    <th className="px-3 py-2.5">TIME</th>
                    <th className="px-3 py-2.5">SOC</th>
                    <th className="px-3 py-2.5">VOLTAGE</th>
                    <th className="px-3 py-2.5">CURRENT</th>
                    <th className="px-3 py-2.5">TEMPERATURE</th>
                    <th className="px-3 py-2.5">CELL DELTA</th>
                    <th className="px-3 py-2.5">CHARGING</th>
                  </tr>
                </thead>
                <tbody>
                  {telemetry.slice(0, 30).map((x) => (
                    <tr key={x.BatteryTelemetryID} className="border-b border-[#223249]">
                      <td className="whitespace-nowrap px-3 py-2.5">{new Date(x.EventDateTimeUtc).toLocaleString()}</td>
                      <td className="px-3 py-2.5">{f(x.StateOfChargePercent, '%', 0)}</td>
                      <td className="px-3 py-2.5">{f(x.PackVoltageV, ' V')}</td>
                      <td className="px-3 py-2.5">{f(x.PackCurrentA, ' A')}</td>
                      <td className="px-3 py-2.5">{f(x.BatteryTemperatureC, ' °C')}</td>
                      <td className="px-3 py-2.5">{f(x.CellVoltageDeltaV, ' V', 3)}</td>
                      <td className="px-3 py-2.5">{x.IsCharging ? 'Charging' : 'Not charging'}</td>
                    </tr>
                  ))}
                  {!telemetry.length && (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400">
                        No telemetry records available
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      )}

      {tab === 'alerts' && (
        <main className="min-h-0 min-w-0 overflow-hidden">
          <section className="flex h-full flex-col overflow-y-auto rounded-2xl border border-[#223249] bg-[#131c2b] px-5 py-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="m-0 text-[18px] font-semibold text-slate-100">
                System Diagnostics &amp; Alarms
              </h3>
            </div>
            {[
              ['Active alarms', faultCount],
              ['Warning status', b.HasWarning ? 'WARNING' : 'NORMAL'],
              ['Critical fault', b.HasCriticalFault ? 'DETECTED' : 'NONE'],
              [
                'Last BMS update',
                b.LastBmsDateTimeUtc
                  ? new Date(b.LastBmsDateTimeUtc).toLocaleString()
                  : '—',
              ],
              ['Minimum cell voltage', f(b.CellVoltageMinV, ' V', 3)],
              ['Maximum cell voltage', f(b.CellVoltageMaxV, ' V', 3)],
              ['Cell voltage delta', f(b.CellVoltageDeltaV, ' V', 3)],
              ['Charger connected', b.ChargerConnected ? 'Connected' : 'Disconnected'],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between border-b border-[#223249] px-1 py-3"
              >
                <span className="text-slate-300">{label}</span>
                <strong className="text-slate-50">{value}</strong>
              </div>
            ))}
          </section>
        </main>
      )}

      {tab === 'settings' && (
        <main className="min-h-0 min-w-0 overflow-hidden">
          <section className="flex h-full flex-col overflow-y-auto rounded-2xl border border-[#223249] bg-[#131c2b] px-5 py-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="m-0 text-[18px] font-semibold text-slate-100">
                Battery Information
              </h3>
            </div>
            {[
              ['Battery Serial No', b.BatterySerialNo || '—'],
              ['Battery ID', b.BatteryID],
              ['Chemistry', b.BatteryChemistry || '—'],
              ['Assigned Asset', b.CurrentAssetID || 'Not assigned'],
              ['Operational Status', b.BatteryOperationalStatus || '—'],
              ['Auto Refresh Interval', '30 Seconds'],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between border-b border-[#223249] px-1 py-3"
              >
                <span className="text-slate-300">{label}</span>
                <strong className="text-slate-50">{value}</strong>
              </div>
            ))}
          </section>
        </main>
      )}

      {/* Bottom Navigation */}
      <nav className="sticky bottom-0 z-10 grid shrink-0 grid-cols-4 gap-2.5 bg-[#0a1019]">
        {[
          {
            id: 'home',
            label: 'Home',
            icon: (
              <path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3l9-8z" />
            ),
          },
          {
            id: 'history',
            label: 'History',
            icon: (
              <path d="M5 13h3v7H5v-7zm5.5-5h3v12h-3V8zM16 4h3v16h-3V4z" />
            ),
          },
          {
            id: 'alerts',
            label: 'Alerts',
            badge: faultCount,
            icon: (
              <path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5a6 6 0 0 0-5-5.91V4a1 1 0 1 0-2 0v1.09A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2z" />
            ),
          },
          {
            id: 'settings',
            label: 'Settings',
            icon: (
              <path d="M19.14 12.94a7.43 7.43 0 0 0 .05-.94 7.43 7.43 0 0 0-.05-.94l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.59-.22l-2.39.96a7.2 7.2 0 0 0-1.62-.94l-.36-2.54a.49.49 0 0 0-.48-.41h-3.84a.49.49 0 0 0-.48.41l-.36 2.54a7.2 7.2 0 0 0-1.62.94l-2.39-.96a.5.5 0 0 0-.59.22L2.74 8.87a.5.5 0 0 0 .12.61l2.03 1.58a7.43 7.43 0 0 0-.05.94c0 .32.02.63.05.94l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.12.22.37.3.59.22l2.39-.96c.5.38 1.04.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .43-.17.48-.41l.36-2.54c.58-.24 1.12-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.5.5 0 0 0-.12-.61l-2.03-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z" />
            ),
          },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex cursor-pointer items-center justify-center gap-3 rounded-[14px] border px-4 py-2.5 text-[18px] font-semibold transition-colors ${
                active
                  ? 'border-[#5dff9e] bg-[#2ee87a] text-[#07131a] shadow-[0_0_18px_rgba(46,232,122,0.32)]'
                  : 'border-[#283850] bg-[#1a2436] text-slate-100 hover:border-[#2ee87a]/50 hover:bg-[#223048]'
              }`}
            >
              <span className="relative inline-flex">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
                  {item.icon}
                </svg>
                {item.badge > 0 && (
                  <em className="absolute -top-2 -right-2.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#ff4d4f] px-1 text-[11px] font-bold not-italic text-white">
                    {item.badge}
                  </em>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}