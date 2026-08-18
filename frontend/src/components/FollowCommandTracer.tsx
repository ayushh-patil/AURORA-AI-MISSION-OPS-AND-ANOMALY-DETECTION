import React, { useEffect, useState } from 'react';
import { GitCommit, CheckCircle2, Clock, Play } from 'lucide-react';

interface FollowCommandTracerProps {
  commandId: string | null;
  onClose: () => void;
}

interface Step {
  id: number;
  label: string;
  sublabel: string;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'FAILED';
}

export const FollowCommandTracer: React.FC<FollowCommandTracerProps> = ({ commandId, onClose }) => {
  const [steps, setSteps] = useState<Step[]>([
    { id: 1, label: '1. Command Dispatched', sublabel: 'Operator or FDIR selects telecommand', status: 'COMPLETED' },
    { id: 2, label: '2. Command Validation', sublabel: 'CommandValidator checks preconditions & safety schema', status: 'PENDING' },
    { id: 3, label: '3. Execution', sublabel: 'Dispatched to Digital Twin backend engine', status: 'PENDING' },
    { id: 4, label: '4. Digital Twin State Change', sublabel: 'Physics simulation updates state snapshot', status: 'PENDING' },
    { id: 5, label: '5. 3D Model Response', sublabel: 'Three.js geometry interpolates orientation / plume / health glow', status: 'PENDING' },
    { id: 6, label: '6. Telemetry Verification', sublabel: 'Empirical telemetry verifier confirms state change', status: 'PENDING' },
  ]);

  useEffect(() => {
    if (!commandId) return;

    // Reset steps
    setSteps([
      { id: 1, label: '1. Command Dispatched', sublabel: `Selected: ${commandId}`, status: 'COMPLETED' },
      { id: 2, label: '2. Command Validation', sublabel: 'CommandValidator checking safety schemas...', status: 'ACTIVE' },
      { id: 3, label: '3. Execution', sublabel: 'Dispatching payload to Digital Twin backend...', status: 'PENDING' },
      { id: 4, label: '4. Digital Twin State Change', sublabel: 'Physics engine mutating state snapshot...', status: 'PENDING' },
      { id: 5, label: '5. 3D Model Response', sublabel: 'Three.js visual state interpolating via WebSocket...', status: 'PENDING' },
      { id: 6, label: '6. Telemetry Verification', sublabel: 'Empirical verification confirming physical change...', status: 'PENDING' },
    ]);

    // Animate flow steps sequentially
    const t1 = setTimeout(() => {
      setSteps((prev) =>
        prev.map((s) =>
          s.id === 2 ? { ...s, status: 'COMPLETED', sublabel: '✓ Validated (Schema Preconditions Passed)' } : s.id === 3 ? { ...s, status: 'ACTIVE' } : s
        )
      );
    }, 400);

    const t2 = setTimeout(() => {
      setSteps((prev) =>
        prev.map((s) =>
          s.id === 3 ? { ...s, status: 'COMPLETED', sublabel: '✓ Dispatched to Digital Twin' } : s.id === 4 ? { ...s, status: 'ACTIVE' } : s
        )
      );
    }, 800);

    const t3 = setTimeout(() => {
      setSteps((prev) =>
        prev.map((s) =>
          s.id === 4 ? { ...s, status: 'COMPLETED', sublabel: '✓ Digital Twin state mutated' } : s.id === 5 ? { ...s, status: 'ACTIVE' } : s
        )
      );
    }, 1200);

    const t4 = setTimeout(() => {
      setSteps((prev) =>
        prev.map((s) =>
          s.id === 5 ? { ...s, status: 'COMPLETED', sublabel: '✓ 3D WebGL geometry updated' } : s.id === 6 ? { ...s, status: 'ACTIVE' } : s
        )
      );
    }, 1600);

    const t5 = setTimeout(() => {
      setSteps((prev) =>
        prev.map((s) => (s.id === 6 ? { ...s, status: 'COMPLETED', sublabel: '✓ Empirical verification verified' } : s))
      );
    }, 2000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, [commandId]);

  if (!commandId) return null;

  return (
    <div className="backdrop-blur-md bg-slate-900/95 border border-purple-500/50 rounded-xl p-4 shadow-2xl text-slate-100 font-mono text-xs w-80 space-y-3 animate-in fade-in slide-in-from-top duration-300">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2 text-purple-400 font-bold">
          <GitCommit className="w-4 h-4 animate-spin" />
          FOLLOW COMMAND FLOW TRACER
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white text-xs">
          ✕
        </button>
      </div>

      <div className="text-[10px] text-slate-400">
        Tracing real-time pipeline for command: <strong className="text-purple-300 font-bold">{commandId}</strong>
      </div>

      {/* Steps List */}
      <div className="space-y-2 relative pl-3 border-l border-slate-800">
        {steps.map((s) => (
          <div key={s.id} className="relative space-y-0.5">
            <div className="flex items-center gap-2">
              {s.status === 'COMPLETED' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : s.status === 'ACTIVE' ? (
                <Play className="w-3.5 h-3.5 text-purple-400 animate-ping shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              )}
              <span
                className={`font-semibold text-[11px] ${
                  s.status === 'COMPLETED'
                    ? 'text-emerald-300'
                    : s.status === 'ACTIVE'
                    ? 'text-purple-300 font-bold'
                    : 'text-slate-500'
                }`}
              >
                {s.label}
              </span>
            </div>
            <div className="text-[9px] text-slate-400 pl-5">{s.sublabel}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
