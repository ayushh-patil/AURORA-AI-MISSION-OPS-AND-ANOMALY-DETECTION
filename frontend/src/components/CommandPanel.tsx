import React, { useState } from 'react';
import { Send, Shield, Play, Lock } from 'lucide-react';

export interface CommandItem {
  cmdId: string;
  command: string;
  targetSubsystem: string;
  safetyScore: number;
  requiresHumanApproval: boolean;
  status: 'PENDING_APPROVAL' | 'VALIDATED' | 'EXECUTED' | 'REJECTED';
}

export interface CommandPanelProps {
  pendingCommands?: CommandItem[];
  isPlaceholder?: boolean;
}

const defaultCommands: CommandItem[] = [
  {
    cmdId: 'CMD-AOCS-RECONFIG-3W',
    command: 'CMD_AOCS_RECONFIG_PYRAMID_3WHEEL',
    targetSubsystem: 'AOCS',
    safetyScore: 0.98,
    requiresHumanApproval: false,
    status: 'VALIDATED',
  },
  {
    cmdId: 'CMD-PLD-POWER-OFF',
    command: 'CMD_PAYLOAD_POWER_BUS_DISABLE',
    targetSubsystem: 'PAYLOAD',
    safetyScore: 0.95,
    requiresHumanApproval: true,
    status: 'PENDING_APPROVAL',
  },
];

export const CommandPanel: React.FC<CommandPanelProps> = ({
  pendingCommands = defaultCommands,
  isPlaceholder = true,
}) => {
  const [selectedCmd, setSelectedCmd] = useState<CommandItem | null>(pendingCommands[0] || null);

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-col justify-between shadow-sm font-sans">
      <div className="flex items-center justify-between mb-4 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Send className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-200 tracking-wide">FDIR Recovery Command Dispatch Console</h3>
        </div>
        {isPlaceholder && (
          <span className="text-[9px] font-mono text-slate-600 bg-slate-950 px-2 py-0.5 rounded border border-slate-850">
            STATIC COMMAND PANEL
          </span>
        )}
      </div>

      <div className="space-y-3 mb-4">
        {pendingCommands.map((cmd) => (
          <div
            key={cmd.cmdId}
            onClick={() => setSelectedCmd(cmd)}
            className={`bg-slate-950/80 border p-3 rounded-lg cursor-pointer transition-colors ${
              selectedCmd?.cmdId === cmd.cmdId ? 'border-blue-500/60 bg-blue-950/10' : 'border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between font-mono text-xs mb-1">
              <span className="font-semibold text-slate-200">{cmd.cmdId}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
                {cmd.targetSubsystem}
              </span>
            </div>
            <p className="font-mono text-xs text-blue-300 my-1">{cmd.command}</p>
            
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mt-2">
              <span className="flex items-center gap-1">
                <Shield className="w-3 h-3 text-emerald-400" /> Safety Score: {(cmd.safetyScore * 100).toFixed(0)}%
              </span>
              <span className={cmd.requiresHumanApproval ? 'text-amber-400 font-semibold' : 'text-emerald-400'}>
                {cmd.requiresHumanApproval ? 'REQUIRES HUMAN APPROVAL' : 'AUTONOMOUS EXECUTION ELIGIBLE'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {selectedCmd && (
        <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
          <h4 className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5 font-mono">
            <Lock className="w-3.5 h-3.5 text-amber-400" /> HUMAN APPROVAL INTERLOCK GATE
          </h4>
          <p className="text-xs text-slate-400 mb-3 font-sans">
            Executing <span className="font-mono text-blue-300">{selectedCmd.cmdId}</span> will send telecommands directly to the spacecraft Digital Twin backend.
          </p>

          <div className="flex items-center gap-2">
            <button
              onClick={() => alert('Phase 1 Shell: Command Dispatch Interlocked (Backend coming in Phase 2/3)')}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs py-2 px-3 rounded flex items-center justify-center gap-1.5 font-mono transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> APPROVE & DISPATCH COMMAND
            </button>
            <button
              onClick={() => alert('Command sequence rejected by operator.')}
              className="bg-slate-900 hover:bg-rose-950 text-rose-400 border border-rose-900/50 font-semibold text-xs py-2 px-3 rounded font-mono transition-colors"
            >
              REJECT
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
