
import React, { useEffect, useMemo, useState } from 'react';
import { batteryOperationsApi } from '../api/batteryOperationsApi';
import StatusBadge from '../components/StatusBadge';
import '../batteryOperations.css';

const f = (v, suffix = '', d = 1) =>
  v == null ? '—' : `${Number(v).toFixed(d)}${suffix}`;

const getTime = (v) =>
  v ? new Date(v).toLocaleTimeString([], {
    hour: '2-digit', minute: '2-digit'
  }) : '—';

function Gauge({ value }) {
  const n = Math.max(0, Math.min(100, Number(value) || 0));
  const r = 91;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - n / 100);

  return (
    <div className="bms-gauge-wrap">
      <svg viewBox="0 0 240 240" className="bms-gauge-svg">
        <defs>
          <linearGradient id="bmsGaugeGradient">
            <stop offset="0%" stopColor="#29e878" />
            <stop offset="100%" stopColor="#00d8d0" />
          </linearGradient>
          <filter id="bmsGlow">
            <feGaussianBlur stdDeviation="5" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        <circle cx="120" cy="120" r={r}
          fill="none" stroke="#25364c" strokeWidth="13"/>

        <circle cx="120" cy="120" r={r}
          fill="none" stroke="url(#bmsGaugeGradient)"
          strokeWidth="13" strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 120 120)"
          filter="url(#bmsGlow)"
          className="bms-gauge-progress"/>

        <circle cx="120" cy="120" r="72"
          fill="#101d30" stroke="#263c53"/>

        <text x="120" y="111" textAnchor="middle"
          className="bms-gauge-number">{n.toFixed(0)}%</text>
        <text x="120" y="137" textAnchor="middle"
          className="bms-gauge-caption">STATE OF CHARGE</text>
        <text x="120" y="158" textAnchor="middle"
          className="bms-gauge-unit">BATTERY ENERGY</text>
      </svg>
      <div className="bms-gauge-scale">
        <span>0%</span><span>50%</span><span>100%</span>
      </div>
    </div>
  );
}
// const TREND_CONFIG = {
//   soc: {
//     title: "State of Charge & Health",
//     unit: "%",
//     color: "#0d9488",
//     secondColor: "#6366f1",
//     fields: TREND_FIELDS.soc,
//   },
//   voltage: {
//     title: "Pack Voltage",
//     unit: "V",
//     color: "#0284c7",
//     fields: TREND_FIELDS.voltage,
//   },
//   current: {
//     title: "Charging / Discharging Current",
//     unit: "A",
//     color: "#8b5cf6",
//     fields: TREND_FIELDS.current,
//   },
//   temperature: {
//     title: "Battery Temperature",
//     unit: "°C",
//     color: "#ea580c",
//     fields: TREND_FIELDS.temperature,
//   },
// } 
function Metric({ icon, label, value, unit, color, note }) {
  return (
    <div className="bms-metric-card">
      <div className="bms-metric-top">
        <span className={`bms-metric-icon ${color}`}>{icon}</span>
        <span className="bms-metric-label">{label}</span>
      </div>
      <div className="bms-metric-value">
        {value}<small>{unit}</small>
      </div>
      <div className="bms-metric-note">{note}</div>
    </div>
  );
}

function TrendChart({ telemetry, field, label, color, unit }) {
  const values = useMemo(() =>
    [...telemetry].reverse()
      .filter(x => x[field] != null)
      .slice(-40), [telemetry, field]);

  if (!values.length) {
    return <div className="bms-chart-empty">No historical {label.toLowerCase()} data available</div>;
  }

  const nums = values.map(x => Number(x[field]));
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const range = max - min || 1;

  const points = nums.map((v, i) => ({
    x: 12 + i * (576 / Math.max(nums.length - 1, 1)),
    y: 135 - ((v - min) / range) * 105
  }));

  const path = points.map((p, i) =>
    `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`
  ).join(' ');

  return (
    <div className="bms-chart-area">
      <div className="bms-chart-values">
        <strong>{f(nums[nums.length - 1], unit)}</strong>
        <span>Min {f(min, unit)} · Max {f(max, unit)}</span>
      </div>
      <svg viewBox="0 0 600 165" preserveAspectRatio="none">
        {[30, 65, 100, 135].map(y =>
          <line key={y} x1="0" y1={y} x2="600" y2={y}
            stroke="#293b53" strokeDasharray="4 5"/>
        )}
        <path d={`${path} L 588 145 L 12 145 Z`}
          fill={color} opacity=".08"/>
        <path d={path} fill="none" stroke={color}
          strokeWidth="3" strokeLinecap="round"
          strokeLinejoin="round"/>
        {points.length > 0 && (
          <circle cx={points[points.length - 1].x}
            cy={points[points.length - 1].y}
            r="5" fill={color}/>
        )}
      </svg>
      <div className="bms-chart-time">
        <span>{getTime(values[0].EventDateTimeUtc)}</span>
        <span>{getTime(values[values.length - 1].EventDateTimeUtc)}</span>
      </div>
    </div>
  );
}

export default function BatteryDetails({ batteryId, onBack }) {
  const [data, setData] = useState(null);
  const [telemetry, setTelemetry] = useState([]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');
  const [chart, setChart] = useState('soc');
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [d, t] = await Promise.all([
          batteryOperationsApi.battery(batteryId),
          batteryOperationsApi.telemetry(batteryId, { top: 100 })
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

  if (loading) return (
    <div className="bms-loading-screen">
      <div className="bms-loader"/>
      <h3>INITIALIZING BATTERY MONITOR</h3>
      <p>Connecting to battery management system...</p>
    </div>
  );

  if (error) return (
    <div className="bms-error-screen">
      <h2>Battery monitoring unavailable</h2>
      <p>{error}</p>
      <button onClick={onBack}>Back to batteries</button>
    </div>
  );

  if (!data?.battery) return null;

  const b = data.battery;

  const online = b.LastBmsDateTimeUtc &&
    Date.now() - new Date(b.LastBmsDateTimeUtc).getTime() < 30 * 60000;

  const isCharging = Boolean(b.IsCharging);

  const chartConfig = {
    soc: { field: 'StateOfChargePercent', label: 'SOC', color: '#35e879', unit: '%' },
    voltage: { field: 'PackVoltageV', label: 'Voltage', color: '#39b9ff', unit: ' V' },
    temperature: { field: 'BatteryTemperatureC', label: 'Temperature', color: '#ffad55', unit: '°C' }
  }[chart];

  return (
    <div className="bms-fullscreen">

      <header className="bms-header">
        <div className="bms-brand">
          <button className="bms-back-btn" onClick={onBack}>←</button>
          <div className="bms-brand-symbol">⚡</div>
          <div>
            <strong>BATTERY INTELLIGENCE</strong>
            <small>INDUSTRIAL BMS MONITORING SYSTEM</small>
          </div>
        </div>

        <div className="bms-header-right">
          <div className={`bms-online ${online ? 'is-online' : 'is-offline'}`}>
            <i/> {online ? 'BMS ONLINE' : 'BMS OFFLINE'}
          </div>
          <div className="bms-clock">
            LAST UPDATE<br/>
            <strong>{lastRefresh?.toLocaleTimeString() || '—'}</strong>
          </div>
        </div>
      </header>

      <div className="bms-battery-heading">
        <div>
          <div className="bms-eyebrow">BATTERY MONITORING / LIVE TELEMETRY</div>
          <h1>{b.BatterySerialNo || `BATTERY ${b.BatteryID}`}</h1>
          <p>
            Battery ID: {b.BatteryID} · {b.BatteryChemistry || 'Battery'}
            {b.CurrentAssetID ? ` · Asset ${b.CurrentAssetID}` : ' · Not assigned'}
          </p>
        </div>
        <StatusBadge status={b.BatteryOperationalStatus}/>
      </div>

      <div className="bms-primary-grid">

        <section className="bms-panel bms-soc-panel">
          <div className="bms-panel-heading">
            <div>
              <span className="bms-eyebrow">ENERGY MONITOR</span>
              <h2>Battery charge level</h2>
            </div>
            <span className="bms-live-tag">● LIVE</span>
          </div>

          <Gauge value={b.StateOfChargePercent}/>

          <div className="bms-charge-info">
            <div>
              <span>CHARGING STATUS</span>
              <strong className={isCharging ? 'green' : ''}>
                {isCharging ? '⚡ Charging' : 'Not charging'}
              </strong>
            </div>
            <div>
              <span>CHARGER</span>
              <strong>{b.ChargerConnected ? 'Connected' : 'Disconnected'}</strong>
            </div>
          </div>
        </section>

        <section className="bms-panel bms-performance-panel">
          <div className="bms-panel-heading">
            <div>
              <span className="bms-eyebrow">ELECTRICAL PARAMETERS</span>
              <h2>Live battery performance</h2>
            </div>
            <span className="bms-unit-label">REAL-TIME DATA</span>
          </div>

          <div className="bms-metrics-grid">
            <Metric icon="ϟ" label="PACK VOLTAGE"
              value={f(b.PackVoltageV)} unit=" V"
              color="blue" note="Battery terminal voltage"/>

            <Metric icon="↯" label="PACK CURRENT"
              value={f(b.PackCurrentA)} unit=" A"
              color="green" note="Charge / discharge current"/>

            <Metric icon="♨" label="TEMPERATURE"
              value={f(b.BatteryTemperatureC)} unit=" °C"
              color="orange" note="Battery temperature"/>

            <Metric icon="♥" label="BATTERY HEALTH"
              value={f(b.StateOfHealthPercent, '', 0)} unit=" %"
              color="purple" note="State of health"/>

            <Metric icon="⌁" label="CELL DELTA"
              value={f(b.CellVoltageDeltaV, '', 3)} unit=" V"
              color="cyan" note="Maximum cell imbalance"/>

            <Metric icon="↻" label="CYCLE COUNT"
              value={b.CycleCount ?? '—'} unit=""
              color="yellow" note="Recorded charge cycles"/>
          </div>
        </section>
      </div>

      <div className="bms-secondary-grid">

        <section className="bms-panel">
          <div className="bms-panel-heading">
            <div>
              <span className="bms-eyebrow">HISTORICAL ANALYSIS</span>
              <h2>Battery performance trend</h2>
            </div>
            <span className="bms-unit-label">LAST 100 RECORDS</span>
          </div>

          <div className="bms-chart-tabs">
            {['soc', 'voltage', 'temperature'].map(x =>
              <button key={x}
                className={chart === x ? 'active' : ''}
                onClick={() => setChart(x)}>
                {x.toUpperCase()}
              </button>
            )}
          </div>

          <TrendChart telemetry={telemetry}
            {...chartConfig}/>
        </section>

        <section className="bms-panel">
          <div className="bms-panel-heading">
            <div>
              <span className="bms-eyebrow">SYSTEM DIAGNOSTICS</span>
              <h2>Battery condition</h2>
            </div>
          </div>

          <div className={`bms-alert-box ${b.HasCriticalFault ? 'critical' : 'healthy'}`}>
            <span>{b.HasCriticalFault ? '⚠' : '✓'}</span>
            <div>
              <strong>{b.HasCriticalFault ? 'Critical fault detected' : 'System condition normal'}</strong>
              <small>{b.HasCriticalFault ? 'Inspect active BMS faults' : 'No critical fault reported by BMS'}</small>
            </div>
          </div>

          {[
            ['Active alarms', b.ActiveFaultCount ?? 0],
            ['Warning status', b.HasWarning ? 'WARNING' : 'NORMAL'],
            ['Critical fault', b.HasCriticalFault ? 'DETECTED' : 'NONE'],
            ['Last BMS update', b.LastBmsDateTimeUtc ? new Date(b.LastBmsDateTimeUtc).toLocaleString() : '—'],
            ['Minimum cell voltage', f(b.CellVoltageMinV, ' V', 3)],
            ['Maximum cell voltage', f(b.CellVoltageMaxV, ' V', 3)]
          ].map(([label, value]) =>
            <div className="bms-diagnostic-row" key={label}>
              <span>{label}</span><strong>{value}</strong>
            </div>
          )}
        </section>
      </div>

      {/* <section className="bms-panel bms-history-panel">
        <div className="bms-panel-heading">
          <div>
            <span className="bms-eyebrow">BATTERY RECORDS</span>
            <h2>Telemetry history</h2>
          </div>
          <span className="bms-unit-label">{telemetry.length} RECORDS</span>
        </div>

        <div className="bms-table-wrap">
          <table className="bms-history-table">
            <thead>
              <tr>
                <th>TIME</th><th>SOC</th><th>VOLTAGE</th>
                <th>CURRENT</th><th>TEMPERATURE</th>
                <th>CELL DELTA</th><th>CHARGING</th>
              </tr>
            </thead>
            <tbody>
              {telemetry.slice(0, 30).map(x =>
                <tr key={x.BatteryTelemetryID}>
                  <td>{new Date(x.EventDateTimeUtc).toLocaleString()}</td>
                  <td>{f(x.StateOfChargePercent, '%', 0)}</td>
                  <td>{f(x.PackVoltageV, ' V')}</td>
                  <td>{f(x.PackCurrentA, ' A')}</td>
                  <td>{f(x.BatteryTemperatureC, ' °C')}</td>
                  <td>{f(x.CellVoltageDeltaV, ' V', 3)}</td>
                  <td>{x.IsCharging ? 'Charging' : 'Not charging'}</td>
                </tr>
              )}
              {!telemetry.length && (
                <tr><td colSpan="7" className="bms-no-data">
                  No telemetry records available
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section> */}

      <footer className="bms-footer">
        BATTERY INTELLIGENCE SYSTEM · BATTERY {b.BatteryID}
        · AUTO REFRESH 30 SECONDS
      </footer>
    </div>
  );
}
