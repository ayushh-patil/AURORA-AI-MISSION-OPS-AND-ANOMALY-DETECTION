import React from 'react';
import { Clock, ShieldCheck, Zap, Activity, CheckCircle, Wrench } from 'lucide-react';

export interface TimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  type: 'TELEMETRY' | 'FDIR_ACTION' | 'SAFETY_CHECK' | 'OPERATOR_OVERRIDE' | 'MODE_CHANGE';
  details: string;
  actor: 'DIGITAL_TWIN' | 'AUTONOMOUS_FDIR' | 'HUMAN_OPERATOR' | 'SAFETY_VALIDATOR';
}

export interface EventTimelineProps {
  events?: TimelineEvent[];
  isPlaceholder?: boolean;
}

const defaultEvents: TimelineEvent[] = [
  {
    id: 'evt-01',
    timestamp: '14:23:10 UTC',
    title: 'FDIR Level 1 - Reaction Wheel 3 Isolation Verified',
    type: 'FDIR_ACTION',
    details: 'PDU Switch #3 commanded OPEN. Wheel #3 decelerating. Pyramid momentum re-allocated across wheels 1, 2, and 4.',
    actor: 'AUTONOMOUS_FDIR',
  },
  {
    id: 'evt-02',
    timestamp: '14:22:45 UTC',
    title: 'Shadow Simulator Safety Score Verification Passed (Score: 0.98)',
    type: 'SAFETY_CHECK',
    details: 'Fast-forward shadow simulation (10x) confirmed zero secondary thermal/power boundary violations.',
    actor: 'SAFETY_VALIDATOR',
  },
  {
    id: 'evt-03',
    timestamp: '14:22:04 UTC',
    title: 'Multi-Variate Autoencoder Anomaly Flag Triggered',
    type: 'TELEMETRY',
    details: 'Reconstruction error exceeded threshold (MSE 0.084 vs 0.020 baseline). Subsystem: TCS/AOCS.',
    actor: 'DIGITAL_TWIN',
  },
  {
    id: 'evt-04',
    timestamp: '13:10:00 UTC',
    title: 'Subsystem Payload Mode Changed: IMAGING -> STANDBY',
    type: 'MODE_CHANGE',
    details: 'Ground station command sequence executed successfully during ISTRAC pass.',
    actor: 'HUMAN_OPERATOR',
  },
];

export const EventTimeline: React.FC<EventTimelineProps> = ({
  events = defaultEvents,
  isPlaceholder = true,
}) => {
  const getEventBadge = (type: TimelineEvent['type']) => {
    switch (type) {
      case 'FDIR_ACTION': return 'text-purple-400 bg-purple-950/80 border-purple-800';
      case 'SAFETY_CHECK': return 'text-emerald-400 bg-emerald-950/80 border-emerald-800';
      case 'OPERATOR_OVERRIDE': return 'text-amber-400 bg-amber-950/80 border-amber-800';
      case 'MODE_CHANGE': return 'text-blue-400 bg-blue-950/80 border-blue-800';
      case 'TELEMETRY':
      default: return 'text-slate-400 bg-slate-900 border-slate-800';
    }
  };

  const getEventIcon = (type: TimelineEvent['type']) => {
    switch (type) {
      case 'FDIR_ACTION': return Wrench;
      case 'SAFETY_CHECK': return ShieldCheck;
      case 'OPERATOR_OVERRIDE': return Zap;
      case 'MODE_CHANGE': return CheckCircle;
      case 'TELEMETRY':
      default: return Activity;
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-col justify-between shadow-sm">
      <div className="flex items-center justify-between mb-4 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-blue-400" />
          <h3 className="text-sm font-semibold text-slate-200 tracking-wide">Mission Chronology & Audit Log</h3>
        </div>
        {isPlaceholder && (
          <span className="text-[9px] font-mono text-slate-600 bg-slate-950 px-2 py-0.5 rounded border border-slate-850">
            STATIC TIMELINE
          </span>
        )}
      </div>

      <div className="relative border-l border-slate-800 ml-3 pl-4 space-y-4 my-2">
        {events.map((evt) => {
          const EvtIcon = getEventIcon(evt.type);
          return (
            <div key={evt.id} className="relative group">
              <span className="absolute -left-[21px] top-0.5 p-1 rounded-full bg-slate-950 border border-slate-800 text-slate-400">
                <EvtIcon className="w-3 h-3 text-blue-400" />
              </span>

              <div className="flex items-center justify-between gap-2 mb-1 font-mono text-[11px]">
                <span className="text-slate-400">{evt.timestamp}</span>
                <span className={`px-1.5 py-0.5 rounded border text-[9px] ${getEventBadge(evt.type)}`}>
                  {evt.type}
                </span>
              </div>

              <h4 className="text-xs font-semibold text-slate-200">{evt.title}</h4>
              <p className="text-xs text-slate-400 mt-0.5">{evt.details}</p>
              
              <div className="mt-1.5 text-[9px] font-mono text-slate-500">
                Actor: <span className="text-slate-400">{evt.actor}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
