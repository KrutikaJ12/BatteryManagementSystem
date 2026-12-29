import React from 'react';
import StatusBadge from './StatusBadge';

const pct = (v) => v == null ? '—' : `${Number(v).toFixed(0)}%`;

export default function SwapQueue({ rows = [], loading, onSwap }) {
  return (
    <div className="battery-card battery-swap-queue">
      <div className="battery-card__title-row">
        <div>
          <div className="battery-card__title">Swap queue</div>
          <div className="battery-card__subtitle">EVs whose installed battery needs attention</div>
        </div>
        <span className="battery-count-pill">{rows.length}</span>
      </div>
      <div className="battery-table-wrap">
        <table className="battery-table">
          <thead><tr>
            <th>Asset</th><th>Current battery</th><th>Status</th><th>SOC</th><th>Recommended</th><th>Ready SOC</th><th></th>
          </tr></thead>
          <tbody>
            {loading && <tr><td colSpan="7" className="battery-empty">Loading swap queue…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan="7" className="battery-empty battery-good-text">No battery swap is currently required.</td></tr>}
            {!loading && rows.map((r) => (
              <tr key={`${r.AssetID}-${r.CurrentBatteryID}`}>
                <td className="battery-primary">Asset {r.AssetID}</td>
                <td>{r.CurrentBatterySerialNo || `Battery ${r.CurrentBatteryID}`}</td>
                <td><StatusBadge status={r.BatteryOperationalStatus} /></td>
                <td className="battery-danger-text">{pct(r.CurrentSOC)}</td>
                <td>{r.RecommendedBatteryID ? (r.RecommendedBatterySerialNo || `Battery ${r.RecommendedBatteryID}`) : <span className="battery-danger-text">No ready battery</span>}</td>
                <td>{pct(r.RecommendedSOC)}</td>
                <td><button className="battery-btn battery-btn--primary" disabled={!r.RecommendedBatteryID} onClick={() => onSwap?.(r)}>Swap</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
