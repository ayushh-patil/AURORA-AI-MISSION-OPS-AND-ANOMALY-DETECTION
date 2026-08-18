import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Navigation } from './components/Navigation';
import { Header } from './components/Header';
import { DashboardPage } from './pages/DashboardPage';
import { TelemetryPage } from './pages/TelemetryPage';
import { AnomaliesPage } from './pages/AnomaliesPage';
import { FDIRPage } from './pages/FDIRPage';
import { MissionPlannerPage } from './pages/MissionPlannerPage';
import { MissionVisualizerPage } from './pages/MissionVisualizerPage';
import { SimulationLabPage } from './pages/SimulationLabPage';
import { Demo01Page } from './pages/Demo01Page';
import { Demo02Page } from './pages/Demo02Page';
import { Demo03Page } from './pages/Demo03Page';
import { Demo04Page } from './pages/Demo04Page';
import { PredictiveMaintenancePage } from './pages/PredictiveMaintenancePage';
import { DecisionExplainabilityPage } from './pages/DecisionExplainabilityPage';
import { MissionHistoryPage } from './pages/MissionHistoryPage';
import { DemoPage } from './pages/DemoPage';
import { AiAutonomyPage } from './pages/AiAutonomyPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-slate-950 text-slate-100 font-sans antialiased overflow-x-hidden">
        {/* Global Sidebar Navigation */}
        <Navigation />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 font-sans">
          <Header />
          <main className="flex-1 p-6 overflow-y-auto max-w-7xl w-full mx-auto">
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/ai-autonomy" element={<AiAutonomyPage />} />
              <Route path="/telemetry" element={<TelemetryPage />} />
              <Route path="/anomalies" element={<AnomaliesPage />} />
              <Route path="/fdir" element={<FDIRPage />} />
              <Route path="/mission-planner" element={<MissionPlannerPage />} />
              <Route path="/mission-visualizer" element={<MissionVisualizerPage />} />
              <Route path="/simulation-lab" element={<SimulationLabPage />} />
              <Route path="/demo" element={<DemoPage />} />
              <Route path="/demo-01" element={<Demo01Page />} />
              <Route path="/demo-02" element={<Demo02Page />} />
              <Route path="/demo-03" element={<Demo03Page />} />
              <Route path="/demo-04" element={<Demo04Page />} />
              <Route path="/predictive-maintenance" element={<PredictiveMaintenancePage />} />
              <Route path="/decision-explainability" element={<DecisionExplainabilityPage />} />
              <Route path="/mission-history" element={<MissionHistoryPage />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}
