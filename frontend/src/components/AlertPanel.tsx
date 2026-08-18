import React from 'react';
import { AlertTriangle, ShieldAlert, CheckCircle2, Info } from 'lucide-react';

export interface AlertItem {
  id: string;
  code: string;
  subsystem: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  description: string;
  timestamp: string;
  shapTopFeature?: string;
  resolved?: boolean;
}

export interface AlertPanelProps {
  alerts?: AlertItem[];
  isPlaceholder?: boolean;
  onSelectAlert?: (alert: AlertItem) => void;
}

const defaultAlerts: AlertItem[] = [
  {
    id: 'alt-01',
    code: 'ALT-TCS-RW3-TEMP',
    subsystem: 'TCS / AOCS',
    severity: 'WARNING',
    title: 'Reaction Wheel 3 Bearing Thermal Elevation',
    description: 'Node temperature exceeded warning limit (42.1 °C vs 40.0 °C threshold). Bearing friction increase detected by autoencoder.',
    timestamp: '14:22:04 UTC',
    shapTopFeature: 'RW3_Friction_Coeff (+0.42 SHAP)',
    resolved: false,
  },
  {
    id: 'alt-02',
    code: 'ALT-EPS-ECLIPSE-SOC',
    subsystem: 'EPS',
    severity: 'INFO',
    title: 'Orbital Eclipse Entry - Discharge Phase Active',
    description: 'Solar array input dropped to 0W. Battery discharge current nominal at 14.2A.',
    timestamp: '14:18:12 UTC',
    shapTopFeature: 'Sun_Vector_Angle (+0.81 SHAP)',
    resolved: false,
  },
  {
    id: 'alt-03',
    code: 'ALT-AOCS-GYRO-DRIFT',
    subsystem: 'AOCS',
    severity: 'INFO',
    title: 'Star Tracker Secondary Calibration Completed',
    description: 'Gyroscope bias drift updated. Kalman Filter covariance within nominal operational bounds.',
    timestamp: '13:45:00 UTC',
    shapTopFeature: 'Quaternion_Residual (Nominal)',
    resolved: true,
  },
];

export const AlertPanel: React.FC<AlertPanelProps> = ({
  alerts = defaultAlerts,
  isPlaceholder = true,
  onSelectAlert,
}) => {
  const getSeverityStyle = (severity: AlertItem['severity']) => {
    switch (severity) {
      case 'CRITICAL':
        return 'text-rose-400 bg-rose-950/80 border-rose-800/80';
      case 'WARNING':
        return 'text-amber-400 bg-amber-950/80 border-amber-800/80';
      case 'INFO':
      default:
        return 'text-blue-400 bg-blue-950/80 border-blue-800/80';
    }
  };

  const getSeverityIcon = (severity: AlertItem['severity']) => {
    switch (severity) {
      case 'CRITICAL':
        return ShieldAlert;
      case 'WARNING':
        return AlertTriangle;
      case 'INFO':
      default:
        return Info;
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-col justify-between shadow-sm">
      <div className="flex items-center justify-between mb-4 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-slate-200 tracking-wide">Active Contingencies & Anomaly Feed</h3>
          <span className="text-xs font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full">
            {alerts.filter((a) => !a.resolved).length} Active
          </span>
        </div>
        {isPlaceholder && (
          <span className="text-[9px] font-mono text-slate-600 bg-slate-950 px-2 py-0.5 rounded border border-slate-850">
            STATIC ALERTS FEED
          </span>
        )}
      </div>

      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
        {alerts.map((alert) => {
          const SevIcon = getSeverityIcon(alert.severity);
          return (
            <div
              key={alert.id}
              onClick={() => onSelectAlert?.(alert)}
              className={`bg-slate-950/80 border rounded-lg p-3 transition-colors cursor-pointer hover:border-slate-700 ${
                alert.resolved ? 'opacity-60 border-slate-850' : 'border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <SevIcon className={`w-4 h-4 ${alert.severity === 'CRITICAL' ? 'text-rose-400' : alert.severity === 'WARNING' ? 'text-amber-400' : 'text-blue-400'}`} />
                  <span className="text-xs font-semibold text-slate-200 font-mono">{alert.code}</span>
                  <span className="text-[10px] font-mono text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                    {alert.subsystem}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[9px] font-mono px-2 py-0.5 rounded border uppercase ${getSeverityStyle(alert.severity)}`}>
                    {alert.severity}
                  </span>
                  {alert.resolved && (
                    <span className="flex items-center gap-1 text-[9px] font-mono text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-800/60">
                      <CheckCircle2 className="w-2.5 h-2.5" /> RESOLVED
                    </span>
                  )}
                </div>
              </div>

              <h4 className="text-xs font-semibold text-slate-300 my-1">{alert.title}</h4>
              <p className="text-xs text-slate-400 font-sans line-clamp-2">{alert.description}</p>

              <div className="mt-2 pt-2 border-t border-slate-900 flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>Timestamp: {alert.timestamp}</span>
                {alert.shapTopFeature && (
                  <span className="text-amber-400/90 bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-900/50">
                    SHAP Root Cause: {alert.shapTopFeature}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
