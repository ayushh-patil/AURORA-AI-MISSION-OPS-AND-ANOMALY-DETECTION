import React from 'react';
import { AlertPanel } from '../components/AlertPanel';
import { DecisionPanel } from '../components/DecisionPanel';
import { AlertTriangle } from 'lucide-react';

export const AnomaliesPage: React.FC = () => {
  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide font-mono">ANOMALY & CONTINGENCY DETECTION ENGINE</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time multi-variate PyTorch Autoencoders, Isolation Forest statistical outliers, and SHAP root-cause explanations.
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="bg-amber-950/80 border border-amber-800/80 text-amber-300 px-3 py-1.5 rounded">
            1 Active Anomaly (RW3 Thermal Elevation)
          </div>
          <div className="bg-slate-950 border border-slate-800 text-slate-400 px-3 py-1.5 rounded">
            Autoencoder Sensitivity: 95%
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AlertPanel isPlaceholder={true} />
        <DecisionPanel isPlaceholder={true} />
      </div>
    </div>
  );
};
