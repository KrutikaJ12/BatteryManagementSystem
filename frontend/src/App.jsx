
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams
} from 'react-router-dom';

import BatteryOperationsDashboard from './modules/battery/pages/BatteryOperationsDashboard';
import BatteryDetails from './modules/battery/pages/BatteryDetails';

function BatteryDetailsRoute() {
  const { batteryId } = useParams();
  const navigate = useNavigate();

  return (
    <BatteryDetails
      batteryId={batteryId}
      onBack={() => navigate('/')}
    />
  );
}

export default function App() {
  const navigate = useNavigate();

  return (
    <Routes>
      <Route
        path="/"
        element={
          <BatteryOperationsDashboard
            onOpenBattery={(battery) =>
              navigate(`/batteries/${battery.BatteryID}`)
            }
          />
        }
      />

      <Route
        path="/batteries/:batteryId"
        element={<BatteryDetailsRoute />}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
