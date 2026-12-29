import React from 'react';
import StatusBadge from './StatusBadge';

const pct = (v) => v == null ? '—' : `${Number(v).toFixed(0)}%`;
const n = (v, digits = 1, suffix = '') => v == null ? '—' : `${Number(v).toFixed(digits)}${suffix}`;
const time = (v) => v ? new Date(v).toLocaleString() : '—';

export default function BatteryPoolTable({ rows = [], loading, onOpenBattery }) {
  return (
    <div className="battery-card">
      <div className="battery-card__title">Battery pool</div>
      <div className="battery-table-wrap">
        <table className="battery-table">
          <thead><tr>
            <th>Battery</th><th>Status</th><th>Asset</th><th>SOC</th><th>SOH</th>
            <th>Pack V</th><th>Pack A</th><th>Temp</th><th>Cell Δ</th><th>Last BMS</th>
          </tr></thead>
          <tbody>
            {loading && <tr><td colSpan="10" className="battery-empty">Loading batteries…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan="10" className="battery-empty">No batteries match the current filter.</td></tr>}
            {!loading && rows.map((r) => (
              <tr key={r.BatteryID} className="battery-row" onClick={() => onOpenBattery?.(r)}>
                <td>
                  <div className="battery-primary">{r.BatterySerialNo || `Battery ${r.BatteryID}`}</div>
                  <div className="battery-muted">ID {r.BatteryID}</div>
                </td>
                <td><StatusBadge status={r.EffectiveStatus} /></td>
                <td>{r.CurrentAssetID || '—'}</td>
                <td className={(r.StateOfChargePercent ?? 100) <= 25 ? 'battery-danger-text' : ''}>{pct(r.StateOfChargePercent)}</td>
                <td>{pct(r.StateOfHealthPercent)}</td>
                <td>{n(r.PackVoltageV,1,' V')}</td>
                <td>{n(r.PackCurrentA,1,' A')}</td>
                <td>{n(r.BatteryTemperatureC,1,'°C')}</td>
                <td>{n(r.CellVoltageDeltaV,3,' V')}</td>
                <td>{time(r.LastBmsDateTimeUtc)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
