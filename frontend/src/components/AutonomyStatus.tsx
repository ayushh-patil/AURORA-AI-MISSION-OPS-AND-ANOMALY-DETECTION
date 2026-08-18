import React from 'react';
import { Cpu, Lock, ShieldCheck, AlertOctagon, CheckSquare } from 'lucide-react';

export interface AutonomyStatusProps {
  fdirLevel?: 'LEVEL_0' | 'LEVEL_1' | 'LEVEL_2' | 'LEVEL_3';
  autonomousModeEnabled?: boolean;
  guardrailsActive?: boolean;
  shadowSimVerified?: boolean;
  humanApprovalRequired?: boolean;
  isPlaceholder?: boolean;
}

export const AutonomyStatus: React.FC<AutonomyStatusProps> = ({
  fdirLevel = 'LEVEL_1',
  autonomousModeEnabled = true,
  guardrailsActive = true,
  shadowSimVerified = true,
  humanApprovalRequired = true,
  isPlaceholder = true,
}) => {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-col justify-between shadow-sm">
      <div className="flex items-center justify-between mb-4 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-purple-400" />
          <h3 className="text-sm font-semibold text-slate-200 tracking-wide">FDIR Autonomy & Safety Governance</h3>
        </div>
        {isPlaceholder && (
          <span className="text-[9px] font-mono text-slate-600 bg-slate-950 px-2 py-0.5 rounded border border-slate-850">
            STATIC AUTONOMY STATUS
          </span>
        )}
      </div>

      <div className="space-y-3 font-mono text-xs">
        <div className="flex items-center justify-between bg-slate-950 p-2.5 rounded border border-slate-800">
          <span className="text-slate-400">Current FDIR Tier</span>
          <span className="text-purple-300 font-bold bg-purple-950/80 px-2 py-0.5 rounded border border-purple-800">
            {fdirLevel} (Subsystem Reconfig)
          </span>
        </div>

        <div className="flex items-center justify-between bg-slate-950 p-2.5 rounded border border-slate-800">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-400" /> Non-Bypassable Safety Guardrails
          </span>
          <span className="text-emerald-400 font-semibold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> {guardrailsActive ? 'ACTIVE' : 'INACTIVE'}
          </span>
        </div>

        <div className="flex items-center justify-between bg-slate-950 p-2.5 rounded border border-slate-800">
          <span className="text-slate-400 flex items-center gap-1.5">
            <CheckSquare className="w-3.5 h-3.5 text-blue-400" /> Shadow Safety Simulator
          </span>
          <span className="text-blue-400 font-semibold">
            {shadowSimVerified ? '10x Validation Verified' : 'Pending Verification'}
          </span>
        </div>

        <div className="flex items-center justify-between bg-slate-950 p-2.5 rounded border border-slate-800">
          <span className="text-slate-400 flex items-center gap-1.5">
            <AlertOctagon className="w-3.5 h-3.5 text-amber-400" /> High-Risk Human Approval Gate
          </span>
          <span className="text-amber-400 font-semibold">
            {humanApprovalRequired ? 'ENFORCED (Thruster/Orbit)' : 'AUTO-EXECUTE'}
          </span>
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-slate-800/80 text-[10px] font-mono text-slate-500 flex items-center justify-between">
        <span>Autonomous Closed-Loop State: {autonomousModeEnabled ? 'RUNNING' : 'DISABLED'}</span>
        <span>Safety Score Threshold: &gt; 0.95</span>
      </div>
    </div>
  );
};
