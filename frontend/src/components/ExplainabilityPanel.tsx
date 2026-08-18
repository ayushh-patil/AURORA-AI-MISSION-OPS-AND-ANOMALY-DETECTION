import React from 'react';
import { Cpu, CheckCircle2, Info, ArrowRight } from 'lucide-react';

interface Alternative {
  action: string;
  risk_level: string;
  outcome: string;
}

interface ExplainabilityPanelProps {
  action: string;
  confidencePct: number;
  evidence: string[];
  alternatives: Alternative[];
  whySelected: string;
  educationalDisclaimer?: string;
}

export const ExplainabilityPanel: React.FC<ExplainabilityPanelProps> = ({
  action,
  confidencePct,
  evidence,
  alternatives,
  whySelected,
  educationalDisclaimer,
}) => {
  return (
    <div className="bg-slate-900/95 border border-purple-500/40 rounded-xl p-4 shadow-2xl font-mono text-xs text-slate-100 space-y-4 select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2 font-bold text-sm text-cyan-400">
          <Cpu className="w-4 h-4 text-purple-400" />
          DECISION EXPLAINABILITY VIEW — WHY DID ASTRA DO THIS?
        </div>
        <span className="text-[10px] text-emerald-400 bg-emerald-950 px-2.5 py-0.5 rounded border border-emerald-500/40 font-bold">
          CONFIDENCE: {confidencePct.toFixed(1)}%
        </span>
      </div>

      {educationalDisclaimer && (
        <div className="bg-slate-950 border border-slate-800 p-2.5 rounded-lg text-[10px] text-slate-400 flex items-start gap-2">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{educationalDisclaimer}</span>
        </div>
      )}

      {/* Selected Action Banner */}
      <div className="bg-purple-950/80 border border-purple-500/60 p-3 rounded-xl flex items-center justify-between">
        <div>
          <span className="text-slate-400 text-[10px] block font-bold">PRIMARY EXPLAINED ACTION</span>
          <span className="text-cyan-300 font-bold text-base">{action}</span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          OPTIMAL DECISION
        </div>
      </div>

      {/* Telemetry Evidence Section */}
      <div className="space-y-1.5">
        <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider block">
          1. EMPIRICAL TELEMETRY EVIDENCE
        </span>
        <div className="space-y-1">
          {evidence?.map((item, idx) => (
            <div key={idx} className="bg-slate-950 p-2 rounded border border-slate-800 text-[10px] text-slate-300 flex items-start gap-2">
              <ArrowRight className="w-3 h-3 text-cyan-400 shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Alternatives Evaluated Section */}
      <div className="space-y-1.5">
        <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider block">
          2. ALTERNATIVE ACTIONS EVALUATED & REJECTED
        </span>
        <div className="space-y-1.5">
          {alternatives?.map((alt, idx) => (
            <div
              key={idx}
              className={`p-2 rounded-lg border text-[10px] space-y-0.5 ${
                alt.outcome.includes('SELECTED')
                  ? 'bg-purple-950/80 border-purple-500/80 text-purple-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              <div className="flex items-center justify-between font-bold">
                <span className={alt.outcome.includes('SELECTED') ? 'text-cyan-300' : 'text-slate-300'}>
                  {alt.action}
                </span>
                <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                  alt.risk_level === 'ZERO' ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40' :
                  alt.risk_level === 'HIGH' ? 'bg-amber-950 text-amber-400 border border-amber-500/40' :
                  'bg-rose-950 text-rose-400 border border-rose-500/40'
                }`}>
                  RISK: {alt.risk_level}
                </span>
              </div>
              <div className="text-[9px] text-slate-400">{alt.outcome}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Why Selected Rationale */}
      <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
        <span className="text-slate-400 font-bold text-[10px] uppercase tracking-wider block text-cyan-400">
          3. SELECTION RATIONALE
        </span>
        <p className="text-[10px] text-slate-200 leading-relaxed">
          {whySelected}
        </p>
      </div>
    </div>
  );
};
