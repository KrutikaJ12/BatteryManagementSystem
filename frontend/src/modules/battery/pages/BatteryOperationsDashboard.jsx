import React, { useCallback, useEffect, useState } from 'react';
import { batteryOperationsApi } from '../api/batteryOperationsApi';
import BatteryKpiCards from '../components/BatteryKpiCards';
import BatteryPoolTable from '../components/BatteryPoolTable';
import SwapQueue from '../components/SwapQueue';
import BatterySwapDialog from '../components/BatterySwapDialog';
import '../batteryOperations.css';

const statusOptions = ['', 'IN_USE','READY','CHARGING','LOW_SOC','SWAP_REQUIRED','WAITING_FOR_CHARGE','FAULTED','OFFLINE'];

export default function BatteryOperationsDashboard({ onOpenBattery }) {
  const [summary, setSummary] = useState({});
  const [pool, setPool] = useState([]);
  const [swapQueue, setSwapQueue] = useState([]);
  const [loadingPool, setLoadingPool] = useState(true);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState({ status: '', search: '', pageNumber: 1, pageSize: 50 });
  const [swapItem, setSwapItem] = useState(null);

  const refresh = useCallback(async () => {
    setError('');
    try {
      setLoadingPool(true); setLoadingQueue(true);
      const [s,p,q] = await Promise.all([
        batteryOperationsApi.summary(),
        batteryOperationsApi.batteries(filter),
        batteryOperationsApi.swapQueue()
      ]);
      setSummary(s || {});
      setPool(p.items || []);
      setSwapQueue(q.items || []);
    } catch (e) { setError(e.message); }
    finally { setLoadingPool(false); setLoadingQueue(false); }
  }, [filter]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const id = setInterval(refresh, 30000);
    return () => clearInterval(id);
  }, [refresh]);

  return (
    <div className="battery-ops-page">
      <div className="battery-page-header">
        <div>
          <h1>Battery Operations</h1>
          <p>Live battery pool, swap readiness, charging and BMS health</p>
        </div>
        <button className="battery-btn" onClick={refresh}>Refresh</button>
      </div>

      {error && <div className="battery-error">{error}</div>}
      <BatteryKpiCards summary={summary} />
      <SwapQueue rows={swapQueue} loading={loadingQueue} onSwap={setSwapItem} />

      <div className="battery-filterbar">
        <input value={filter.search} placeholder="Search battery ID, serial, BMS ID or asset" onChange={(e) => setFilter((f) => ({...f,search:e.target.value,pageNumber:1}))} />
        <select value={filter.status} onChange={(e) => setFilter((f) => ({...f,status:e.target.value,pageNumber:1}))}>
          {statusOptions.map((s) => <option key={s} value={s}>{s ? s.replaceAll('_',' ') : 'All statuses'}</option>)}
        </select>
      </div>

      <BatteryPoolTable rows={pool} loading={loadingPool} onOpenBattery={onOpenBattery} />

      <BatterySwapDialog
        item={swapItem}
        onClose={() => setSwapItem(null)}
        onCompleted={() => { setSwapItem(null); refresh(); }}
      />
    </div>
  );
}
