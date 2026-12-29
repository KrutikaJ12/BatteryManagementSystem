import React, { useEffect, useState } from 'react';
import { batteryOperationsApi } from '../api/batteryOperationsApi';
import StatusBadge from '../components/StatusBadge';
import '../batteryOperations.css';

const f = (v, suffix='', d=1) => v == null ? '—' : `${Number(v).toFixed(d)}${suffix}`;

export default function BatteryDetails({ batteryId, onBack }) {
  const [data,setData] = useState(null);
  const [telemetry,setTelemetry] = useState([]);
  const [error,setError] = useState('');

  useEffect(() => {
    Promise.all([batteryOperationsApi.battery(batteryId), batteryOperationsApi.telemetry(batteryId,{top:100})])
      .then(([d,t]) => { setData(d); setTelemetry(t.items || []); })
      .catch((e) => setError(e.message));
  },[batteryId]);

  if (error) return <div className="battery-error">{error}</div>;
  if (!data) return <div className="battery-empty">Loading battery…</div>;
  const b=data.battery;

  return <div className="battery-ops-page">
    <div className="battery-page-header"><div><button className="battery-link" onClick={onBack}>← Back</button><h1>{b.BatterySerialNo || `Battery ${b.BatteryID}`}</h1><p>{b.BatteryChemistry || 'Battery'} · ID {b.BatteryID}</p></div><StatusBadge status={b.BatteryOperationalStatus} /></div>
    <div className="battery-detail-grid">
      <div className="battery-metric"><span>SOC</span><strong>{f(b.StateOfChargePercent,'%',0)}</strong></div>
      <div className="battery-metric"><span>SOH</span><strong>{f(b.StateOfHealthPercent,'%',0)}</strong></div>
      <div className="battery-metric"><span>Voltage</span><strong>{f(b.PackVoltageV,' V')}</strong></div>
      <div className="battery-metric"><span>Current</span><strong>{f(b.PackCurrentA,' A')}</strong></div>
      <div className="battery-metric"><span>Temperature</span><strong>{f(b.BatteryTemperatureC,'°C')}</strong></div>
      <div className="battery-metric"><span>Cell Δ</span><strong>{f(b.CellVoltageDeltaV,' V',3)}</strong></div>
    </div>
    <div className="battery-card"><div className="battery-card__title">Recent telemetry</div><div className="battery-table-wrap"><table className="battery-table"><thead><tr><th>Time</th><th>Asset</th><th>SOC</th><th>Voltage</th><th>Current</th><th>Temp</th><th>Cell Δ</th></tr></thead><tbody>{telemetry.map((x)=><tr key={x.BatteryTelemetryID}><td>{new Date(x.EventDateTimeUtc).toLocaleString()}</td><td>{x.AssetID || '—'}</td><td>{f(x.StateOfChargePercent,'%',0)}</td><td>{f(x.PackVoltageV,' V')}</td><td>{f(x.PackCurrentA,' A')}</td><td>{f(x.BatteryTemperatureC,'°C')}</td><td>{f(x.CellVoltageDeltaV,' V',3)}</td></tr>)}</tbody></table></div></div>
  </div>;
}
