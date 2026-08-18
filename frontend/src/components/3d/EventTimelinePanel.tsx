import React, { useState } from 'react';
import { SpacecraftVisualState } from './types';
import { Terminal, ShieldCheck } from 'lucide-react';

interface EventTimelinePanelProps {
  visualState: SpacecraftVisualState;
  onCommandDispatched?: (cmdId: string) => void;
}

interface LogEntry {
  id: string;
  time: string;
  type: 'COMMAND' | 'EVENT' | 'FAULT' | 'MODE';
  text: string;
}

export const EventTimelinePanel: React.FC<EventTimelinePanelProps> = ({
  visualState,
  onCommandDispatched,
}) => {
  const [logs, setLogs] = useState<LogEntry[]>([
    { id: '1', time: new Date().toLocaleTimeString(), type: 'MODE', text: `Digital Twin Mode: ${visualState.mission_mode} (Single Source of Truth)` },
  ]);
  const [dispatching, setDispatching] = useState<boolean>(false);
  const [cmdFeedback, setCmdFeedback] = useState<string>('');

  const sendTelecommand = async (commandId: string, params: Record<string, any> = {}, label: string) => {
    setDispatching(true);
    setCmdFeedback(`Dispatching ${commandId}...`);

    try {
      const response = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command_id: commandId,
          parameters: params,
          target_subsystem: 'SYSTEM',
        }),
      });

      const res = await response.json();

      if (res.success) {
        setCmdFeedback(`✓ ${commandId} Success: ${res.message}`);
        const newLog: LogEntry = {
          id: String(Date.now()),
          time: new Date().toLocaleTimeString(),
          type: 'COMMAND',
          text: `CMD DISPATCH: ${label} (${commandId}) — ${res.message}`,
        };
        setLogs((prev) => [newLog, ...prev.slice(0, 30)]);
        if (onCommandDispatched) onCommandDispatched(commandId);
      } else {
        setCmdFeedback(`❌ ${commandId} Failed: ${res.message}`);
        const newLog: LogEntry = {
          id: String(Date.now()),
          time: new Date().toLocaleTimeString(),
          type: 'FAULT',
          text: `CMD REJECTED: ${label} — ${res.message}`,
        };
        setLogs((prev) => [newLog, ...prev.slice(0, 30)]);
      }
    } catch (err: any) {
      setCmdFeedback(`❌ Error sending command: ${err.message}`);
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="bg-slate-900/95 border-l border-slate-800 p-4 text-slate-100 overflow-y-auto max-h-full font-mono text-xs w-80 space-y-4 shadow-2xl flex flex-col justify-between">
      <div className="space-y-4">
        {/* Panel Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 font-bold text-sm text-cyan-400">
            <Terminal className="w-4 h-4" />
            LIVE TELECOMMAND & EVENTS
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
            <ShieldCheck className="w-3 h-3" />
            TWIN SYNC
          </div>
        </div>

        {/* Real Telecommand Buttons Grid */}
        <div className="space-y-2">
          <div className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
            Dispatch Telecommands to Digital Twin
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_MODE_CHANGE', { mode: 'SAFE' }, 'Enter Safe Mode')}
              className="p-2 rounded bg-rose-950/80 hover:bg-rose-900 border border-rose-500/60 text-rose-300 text-[10px] font-bold text-left transition"
            >
              ENTER SAFE MODE
            </button>

            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_MODE_CHANGE', { mode: 'NORMAL' }, 'Return Normal Mode')}
              className="p-2 rounded bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-300 text-[10px] font-bold text-left transition"
            >
              RETURN NORMAL
            </button>

            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_RW_ISOLATE', { wheel_index: 1 }, 'Isolate RW-02')}
              className="p-2 rounded bg-purple-950/80 hover:bg-purple-900 border border-purple-500/60 text-purple-300 text-[10px] font-bold text-left transition"
            >
              ISOLATE RW-02
            </button>

            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_RW_ISOLATE', { wheel_index: 2 }, 'Isolate RW-03')}
              className="p-2 rounded bg-purple-950/80 hover:bg-purple-900 border border-purple-500/60 text-purple-300 text-[10px] font-bold text-left transition"
            >
              ISOLATE RW-03
            </button>

            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_PAYLOAD_ON', {}, 'Payload Power Standby')}
              className="p-2 rounded bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/60 text-cyan-300 text-[10px] font-bold text-left transition"
            >
              PAYLOAD STANDBY
            </button>

            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_PAYLOAD_START_IMAGING', {}, 'Start Imaging')}
              className="p-2 rounded bg-blue-950/80 hover:bg-blue-900 border border-blue-500/60 text-blue-300 text-[10px] font-bold text-left transition"
            >
              START IMAGING
            </button>

            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_PAYLOAD_OFF', {}, 'Power Off Payload')}
              className="p-2 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold text-left transition"
            >
              PAYLOAD OFF
            </button>

            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_THRUSTER_FIRE', { thruster_index: 0, duration_s: 2.5 }, 'Fire Thruster 01')}
              className="p-2 rounded bg-amber-950/80 hover:bg-amber-900 border border-amber-500/60 text-amber-300 text-[10px] font-bold text-left transition"
            >
              FIRE THRUSTER
            </button>

            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_SET_DEPLOY_PCT', { deploy_pct: 0 }, 'Fold Solar Panels')}
              className="p-2 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold text-left transition"
            >
              FOLD PANELS (0%)
            </button>

            <button
              disabled={dispatching}
              onClick={() => sendTelecommand('CMD_SET_DEPLOY_PCT', { deploy_pct: 100 }, 'Deploy Solar Panels')}
              className="p-2 rounded bg-yellow-950/80 hover:bg-yellow-900 border border-yellow-500/60 text-yellow-300 text-[10px] font-bold text-left transition"
            >
              DEPLOY PANELS (100%)
            </button>
          </div>
        </div>

        {/* Command Feedback Banner */}
        {cmdFeedback && (
          <div className="bg-slate-950 p-2 rounded border border-slate-800 text-[10px] text-cyan-300 font-semibold break-words">
            {cmdFeedback}
          </div>
        )}

        {/* Live Timeline Event Log */}
        <div className="space-y-2 border-t border-slate-800 pt-3">
          <div className="flex items-center justify-between text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
            <span>Live Digital Twin Event Stream</span>
            <span className="text-slate-500">{logs.length} events</span>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {logs.map((log) => (
              <div
                key={log.id}
                className="bg-slate-950/80 p-2 rounded border border-slate-800 text-[10px] space-y-0.5"
              >
                <div className="flex items-center justify-between text-slate-500">
                  <span className="font-bold text-cyan-400">{log.type}</span>
                  <span>{log.time}</span>
                </div>
                <div className="text-slate-300 break-words">{log.text}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
