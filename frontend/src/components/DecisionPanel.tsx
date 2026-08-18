import React from 'react';
import { Cpu, FileText } from 'lucide-react';

export interface DecisionFactor {
  feature: string;
  shapScore: number;
  direction: 'ELEVATES_RISK' | 'REDUCES_RISK';
}

export interface DecisionPanelProps {
  anomalyCode?: string;
  confidencePct?: number;
  autoencoderLoss?: number;
  factors?: DecisionFactor[];
  isroRunbookRef?: string;
  isPlaceholder?: boolean;
}

const defaultFactors: DecisionFactor[] = [
  { feature: 'RW3_Bearing_Friction_Torque', shapScore: 0.48, direction: 'ELEVATES_RISK' },
  { feature: 'RW3_Deck_Temperature_DegC', shapScore: 0.31, direction: 'ELEVATES_RISK' },
  { feature: 'RW3_Motor_Current_A', shapScore: 0.14, direction: 'ELEVATES_RISK' },
  { feature: 'Battery_SoC_Pct', shapScore: -0.05, direction: 'REDUCES_RISK' },
];

export const DecisionPanel: React.FC<DecisionPanelProps> = ({
  anomalyCode = 'ALT-TCS-RW3-TEMP',
  confidencePct = 94.2,
  autoencoderLoss = 0.084,
  factors = defaultFactors,
  isroRunbookRef = 'ISRO Contingency Handbook IRS-1C / Section 4.2: Reaction Wheel Bearing Anomalies',
  isPlaceholder = true,
}) => {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-col justify-between shadow-sm font-sans">
      <div className="flex items-center justify-between mb-4 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-slate-200 tracking-wide">
            Explainable AI (XAI) Decision Rationale ({anomalyCode})
          </h3>
        </div>
        {isPlaceholder && (
          <span className="text-[9px] font-mono text-slate-600 bg-slate-950 px-2 py-0.5 rounded border border-slate-850">
            STATIC XAI RATIONALE
          </span>
        )}
      </div>

      {/* Confidence Header */}
      <div className="grid grid-cols-2 gap-3 mb-4 font-mono text-xs">
        <div className="bg-slate-950 p-3 rounded border border-slate-800">
          <span className="text-slate-500 text-[10px] block">ANOMALY CONFIDENCE</span>
          <span className="text-amber-400 text-lg font-bold">{confidencePct}%</span>
        </div>
        <div className="bg-slate-950 p-3 rounded border border-slate-800">
          <span className="text-slate-500 text-[10px] block">AUTOENCODER RECONSTRUCTION MSE</span>
          <span className="text-rose-400 text-lg font-bold">{autoencoderLoss}</span>
        </div>
      </div>

      {/* SHAP Feature Attribution Waterfall */}
      <div className="space-y-2 mb-4">
        <h4 className="text-xs font-semibold text-slate-300 font-mono flex items-center justify-between">
          <span>SHAP Feature Attribution Map</span>
          <span className="text-[10px] text-slate-500 font-normal">Impact on Anomaly Probability</span>
        </h4>

        {factors.map((f, idx) => (
          <div key={idx} className="bg-slate-950/70 p-2.5 rounded border border-slate-850 text-xs font-mono">
            <div className="flex items-center justify-between mb-1">
              <span className="text-slate-200 font-semibold">{f.feature}</span>
              <span className={f.direction === 'ELEVATES_RISK' ? 'text-amber-400' : 'text-emerald-400'}>
                {f.shapScore > 0 ? `+${f.shapScore}` : f.shapScore} SHAP
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div
                className={`h-full ${f.direction === 'ELEVATES_RISK' ? 'bg-amber-500' : 'bg-emerald-500'}`}
                style={{ width: `${Math.abs(f.shapScore) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* ISRO Runbook Reference */}
      <div className="bg-slate-950 p-3 rounded border border-slate-800 text-xs">
        <div className="flex items-center gap-1.5 text-blue-400 font-mono text-[11px] font-semibold mb-1">
          <FileText className="w-3.5 h-3.5" /> ISRO Operations Standard Runbook Reference
        </div>
        <p className="text-slate-400 font-sans text-xs">{isroRunbookRef}</p>
      </div>
    </div>
  );
};
