import React from 'react';
import { CheckCircle2, Pause } from 'lucide-react';

export interface DemoStep {
  id: number;
  label: string;
  shortLabel: string;
}

export const DEMO_STEPS: DemoStep[] = [
  { id: 1,  label: 'Reset Simulation',  shortLabel: 'Reset'    },
  { id: 2,  label: 'Load Scenario',     shortLabel: 'Load'     },
  { id: 3,  label: 'Start Simulation',  shortLabel: 'Start'    },
  { id: 4,  label: 'Play Timeline',     shortLabel: 'Timeline' },
  { id: 5,  label: 'Show Telemetry',    shortLabel: 'Telemetry'},
  { id: 6,  label: 'Detect Anomaly',    shortLabel: 'Anomaly'  },
  { id: 7,  label: 'AI Analysis',       shortLabel: 'AI'       },
  { id: 8,  label: 'FDIR Response',     shortLabel: 'FDIR'     },
  { id: 9,  label: 'Execute Command',   shortLabel: 'Command'  },
  { id: 10, label: '3D Reaction',       shortLabel: '3D'       },
  { id: 11, label: 'Verify Recovery',   shortLabel: 'Recovery' },
  { id: 12, label: 'Mission Outcome',   shortLabel: 'Outcome'  },
];

interface DemoTimelineProps {
  currentStep: number;
  paused: boolean;
  onStepClick?: (step: number) => void;
}

export const DemoTimeline: React.FC<DemoTimelineProps> = ({ currentStep, paused, onStepClick }) => {
  return (
    <div className="w-full py-3 px-2">
      <div className="relative flex items-center justify-between">
        {/* Background connecting line */}
        <div className="absolute left-0 right-0 top-3.5 h-0.5 bg-slate-800 z-0" />

        {/* Progress fill */}
        {currentStep > 0 && (
          <div
            className="absolute left-0 top-3.5 h-0.5 z-0 transition-all duration-700"
            style={{
              width: `${Math.min(100, ((currentStep - 1) / (DEMO_STEPS.length - 1)) * 100)}%`,
              background: paused
                ? 'linear-gradient(90deg, #f59e0b, #d97706)'
                : 'linear-gradient(90deg, #06b6d4, #3b82f6)',
            }}
          />
        )}

        {DEMO_STEPS.map((step) => {
          const isCompleted = currentStep > step.id;
          const isActive    = currentStep === step.id;

          return (
            <button
              key={step.id}
              onClick={() => onStepClick?.(step.id)}
              title={step.label}
              className="relative z-10 flex flex-col items-center gap-1 group"
            >
              <div
                className={`
                  w-7 h-7 rounded-full flex items-center justify-center border-2 transition-all duration-300
                  ${isCompleted
                    ? 'bg-cyan-500 border-cyan-400 text-white shadow-[0_0_8px_rgba(6,182,212,0.7)]'
                    : isActive && paused
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.8)] animate-pulse'
                    : isActive
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.8)] animate-pulse'
                    : 'bg-slate-900 border-slate-700 text-slate-600 hover:border-slate-500 hover:text-slate-400'
                  }
                `}
              >
                {isCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : isActive && paused ? (
                  <Pause className="w-3 h-3" />
                ) : (
                  <span className="text-[9px] font-bold font-mono">{step.id}</span>
                )}
              </div>

              <span
                className={`text-[8px] font-mono font-bold uppercase tracking-wider transition-colors whitespace-nowrap
                  ${isCompleted ? 'text-cyan-500' : isActive ? (paused ? 'text-amber-400' : 'text-cyan-300') : 'text-slate-600 group-hover:text-slate-500'}
                `}
              >
                {step.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {currentStep > 0 && currentStep <= DEMO_STEPS.length && (
        <div className={`mt-3 text-center text-[10px] font-mono font-bold uppercase tracking-widest
          ${paused ? 'text-amber-400' : 'text-cyan-400'}`}
        >
          {paused ? '⏸ PAUSED — ' : '▶ '}
          STEP {currentStep} / 12 — {DEMO_STEPS[currentStep - 1]?.label}
        </div>
      )}
      {currentStep === 0 && (
        <div className="mt-3 text-center text-[10px] font-mono text-slate-600 uppercase tracking-widest">
          READY — CLICK RUN DEMO TO BEGIN
        </div>
      )}
      {currentStep > 12 && (
        <div className="mt-3 text-center text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest animate-pulse">
          ✓ DEMO COMPLETE — ALL 12 STEPS VERIFIED
        </div>
      )}
    </div>
  );
};
