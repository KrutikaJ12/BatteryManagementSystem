import React from 'react';

const cards = [
  ['TotalBatteries','Batteries'],
  ['InUse','In use'],
  ['Ready','Ready'],
  ['Charging','Charging'],
  ['LowSOC','Low SOC'],
  ['SwapRequired','Swap required'],
  ['Faulted','Faulted'],
  ['Offline','Offline']
];

export default function BatteryKpiCards({ summary = {} }) {
  return (
    <div className="battery-kpis">
      {cards.map(([key,label]) => (
        <div className={`battery-kpi battery-kpi--${key.toLowerCase()}`} key={key}>
          <div className="battery-kpi__value">{summary[key] ?? 0}</div>
          <div className="battery-kpi__label">{label}</div>
        </div>
      ))}
    </div>
  );
}
