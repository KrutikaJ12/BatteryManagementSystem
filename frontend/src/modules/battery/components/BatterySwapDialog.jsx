import React, { useEffect, useState } from 'react';
import { batteryOperationsApi } from '../api/batteryOperationsApi';

const pct = (v) => v == null ? '—' : `${Number(v).toFixed(0)}%`;

export default function BatterySwapDialog({ item, onClose, onCompleted }) {
  const [candidates, setCandidates] = useState([]);
  const [selected, setSelected] = useState(item?.RecommendedBatteryID || null);
  const [reason, setReason] = useState('LOW_SOC');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!item) return;
    let active = true;
    batteryOperationsApi.replacements(item.AssetID, { siteId: item.SiteID })
      .then((x) => active && setCandidates(x.items || []))
      .catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [item]);

  if (!item) return null;

  async function submit() {
    if (!selected) return;
    try {
      setBusy(true); setError('');
      const result = await batteryOperationsApi.swap({
        assetId: item.AssetID,
        installedBatteryId: selected,
        swapReason: reason,
        remarks
      });
      onCompleted?.(result);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="battery-modal-backdrop" onMouseDown={onClose}>
      <div className="battery-modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="battery-modal__header">
          <div>
            <div className="battery-modal__title">Swap battery · Asset {item.AssetID}</div>
            <div className="battery-muted">Current: {item.CurrentBatterySerialNo || `Battery ${item.CurrentBatteryID}`} · SOC {pct(item.CurrentSOC)}</div>
          </div>
          <button className="battery-icon-btn" onClick={onClose}>×</button>
        </div>

        {error && <div className="battery-error">{error}</div>}
        <div className="battery-candidate-list">
          {candidates.map((c) => (
            <label className={`battery-candidate ${selected === c.BatteryID ? 'battery-candidate--selected' : ''}`} key={c.BatteryID}>
              <input type="radio" name="replacement" checked={selected === c.BatteryID} onChange={() => setSelected(c.BatteryID)} />
              <div>
                <div className="battery-primary">{c.BatterySerialNo || `Battery ${c.BatteryID}`}</div>
                <div className="battery-muted">SOC {pct(c.StateOfChargePercent)} · SOH {pct(c.StateOfHealthPercent)} · {c.SameSite ? 'same site' : 'other site'}</div>
              </div>
            </label>
          ))}
          {!candidates.length && !error && <div className="battery-empty">No READY replacement battery is available.</div>}
        </div>

        <div className="battery-form-grid">
          <label>Reason<select value={reason} onChange={(e) => setReason(e.target.value)}><option value="LOW_SOC">Low SOC</option><option value="FAULT">Battery fault</option><option value="SCHEDULED">Scheduled rotation</option><option value="OTHER">Other</option></select></label>
          <label>Remarks<textarea rows="2" value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional note" /></label>
        </div>

        <div className="battery-modal__actions">
          <button className="battery-btn" onClick={onClose}>Cancel</button>
          <button className="battery-btn battery-btn--primary" disabled={!selected || busy} onClick={submit}>{busy ? 'Saving…' : 'Confirm swap'}</button>
        </div>
      </div>
    </div>
  );
}
