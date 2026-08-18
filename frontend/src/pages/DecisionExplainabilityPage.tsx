import React, { useEffect, useState } from 'react';
import { Cpu, HelpCircle, FileText, Info, RefreshCw } from 'lucide-react';
import { DecisionPanel } from '../components/DecisionPanel';

export const DecisionExplainabilityPage: React.FC = () => {
  const [decisions, setDecisions] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const fetchTimeline = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/explainability/decisions');
      const data = await res.json();
      setDecisions(data.timeline || []);
      setStatusMsg('');
    } catch (err: any) {
      setStatusMsg(`❌ Error fetching decision logs: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTimeline();
  }, []);

  return (
    <div className="space-y-6 font-sans select-none pb-12">
      {/* Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl font-mono text-xs text-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-indigo-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide">
              EXPLAINABLE AUTONOMOUS DECISION SYSTEM (XAI)
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Cronological timeline of all AI/autonomy decisions grounded in live Digital Twin telemetry parameters.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchTimeline}
            className="flex items-center gap-1.5 bg-slate-850 hover:bg-slate-800 border border-slate-700 text-slate-200 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> REFRESH LOGS
          </button>
          <span className="text-[10px] text-indigo-400 bg-indigo-950/80 px-2 py-1.5 rounded border border-indigo-500/30">
            DETERMINISTIC RULE INTEGRITY
          </span>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-slate-900 border border-cyan-500/40 p-3 rounded-xl font-mono text-xs text-cyan-300 font-semibold shadow">
          {statusMsg}
        </div>
      )}

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timeline Log View (Left 2 columns) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-cyan-400" /> AUTONOMOUS DECISION TIMELINE ({decisions.length})
              </span>
            </div>

            {decisions.length === 0 ? (
              <div className="p-12 text-center text-slate-500 italic space-y-2">
                <Info className="w-8 h-8 mx-auto text-slate-600 mb-2" />
                <p>No autonomous FDIR actions recorded yet in this simulation run.</p>
                <p className="text-[10px] text-slate-600 font-normal">
                  Inject a fault or load a demo scenario in the Simulation Lab to trigger autonomy decisions.
                </p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                {decisions.map((dec) => (
                  <div
                    key={dec.decision_id}
                    className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-[11px] space-y-3 hover:border-slate-700 transition"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between border-b border-slate-900 pb-2 gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-cyan-400 font-bold bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                          {dec.decision_id}
                        </span>
                        <span className="text-slate-400 text-[10px]">
                          {new Date(dec.timestamp * 1000).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          dec.operator_approval === 'AUTO_EXECUTED'
                            ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/30'
                            : dec.operator_approval === 'OPERATOR_APPROVED'
                            ? 'bg-blue-950/80 text-blue-400 border border-blue-500/30'
                            : 'bg-amber-950/80 text-amber-400 border border-amber-500/30'
                        }`}>
                          {dec.operator_approval}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          dec.execution_result === 'SUCCESS'
                            ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-950/80 text-rose-400 border border-rose-500/30'
                        }`}>
                          EXEC: {dec.execution_result}
                        </span>
                      </div>
                    </div>

                    {/* Explanatory Sections */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-[11px] leading-relaxed">
                      {/* WHAT happened? */}
                      <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-900 space-y-1">
                        <span className="font-bold text-slate-300 uppercase tracking-wide flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-cyan-400" /> WHAT happened?
                        </span>
                        <p className="text-slate-400">{dec.trigger}</p>
                        <p className="text-slate-400">
                          Affected: <strong className="text-slate-300">{dec.affected_subsystem}</strong> • Severity:{' '}
                          <strong className="text-slate-300">{dec.severity}</strong>
                        </p>
                      </div>

                      {/* WHY did it happen? */}
                      <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-900 space-y-1">
                        <span className="font-bold text-slate-300 uppercase tracking-wide flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-indigo-400" /> WHY did it happen?
                        </span>
                        <p className="text-slate-400">
                          Diagnosed cause: <strong className="text-indigo-300">{dec.probable_cause}</strong>
                        </p>
                        <p className="text-slate-400">
                          Confidence score: <strong className="text-emerald-400">{dec.confidence.toFixed(1)}%</strong>
                        </p>
                      </div>

                      {/* WHAT evidence was used? */}
                      <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-900 space-y-1">
                        <span className="font-bold text-slate-300 uppercase tracking-wide flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-amber-400" /> WHAT evidence was used?
                        </span>
                        {dec.grounded_explanation === 'Insufficient evidence.' ? (
                          <span className="text-rose-400 font-bold block bg-rose-950/40 p-1 rounded border border-rose-900/30 text-center">
                            Insufficient evidence.
                          </span>
                        ) : (
                          <div className="space-y-0.5 text-slate-400">
                            {Object.entries(dec.evidence).map(([k, v]: any) => (
                              <div key={k} className="flex justify-between border-b border-slate-900 py-0.5">
                                <span className="font-mono text-slate-500">{k}:</span>
                                <strong className="text-slate-200">
                                  {typeof v === 'number' ? v.toFixed(3) : String(v)}
                                </strong>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* WHAT alternatives were considered? */}
                      <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-900 space-y-1">
                        <span className="font-bold text-slate-300 uppercase tracking-wide flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-purple-400" /> WHAT alternatives were considered?
                        </span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {dec.candidate_actions.map((act: string) => (
                            <span
                              key={act}
                              className={`px-1.5 py-0.5 rounded text-[10px] ${
                                act === dec.selected_action
                                  ? 'bg-purple-900/80 text-purple-300 border border-purple-500/40 font-bold'
                                  : 'bg-slate-900 text-slate-500 border border-slate-800'
                              }`}
                            >
                              {act}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* WHY was this action selected? */}
                      <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-900 space-y-1 col-span-1 md:col-span-2">
                        <span className="font-bold text-slate-300 uppercase tracking-wide flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-emerald-400" /> WHY was this action selected?
                        </span>
                        <p className="text-slate-400">
                          Selected action <strong className="text-emerald-300">{dec.selected_action}</strong> carries risk level{' '}
                          <strong className="text-emerald-300">{dec.risk}</strong> and expected outcome{' '}
                          <strong className="text-slate-300">"{dec.expected_outcome}"</strong>.
                        </p>
                      </div>

                      {/* WHAT happened after execution? */}
                      <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-900 space-y-1 col-span-1 md:col-span-2">
                        <span className="font-bold text-slate-300 uppercase tracking-wide flex items-center gap-1">
                          <HelpCircle className="w-3.5 h-3.5 text-orange-400" /> WHAT happened after execution?
                        </span>
                        <p className={dec.recovery_result === 'Insufficient evidence.' ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                          {dec.recovery_result}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Diagnostic Deep-Dive (Right 1 column) */}
        <div className="space-y-6">
          <DecisionPanel isPlaceholder={false} />
        </div>
      </div>
    </div>
  );
};
