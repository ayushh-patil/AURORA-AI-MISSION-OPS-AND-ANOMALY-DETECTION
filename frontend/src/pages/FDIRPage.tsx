import React from 'react';
import { CommandPanel } from '../components/CommandPanel';
import { AutonomyStatus } from '../components/AutonomyStatus';
import { Wrench } from 'lucide-react';

export const FDIRPage: React.FC = () => {
  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-purple-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide font-mono">FDIR CONTINGENCY MANAGEMENT CONSOLE</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Fault Detection, Isolation & Recovery closed-loop state machine, shadow safety simulator validation, and operator approval gate.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="bg-purple-950/80 border border-purple-800 text-purple-300 px-3 py-1.5 rounded">
            FDIR Tier: Level 1 (Subsystem Reconfiguration)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AutonomyStatus fdirLevel="LEVEL_1" isPlaceholder={true} />
        <CommandPanel isPlaceholder={true} />
      </div>
    </div>
  );
};
