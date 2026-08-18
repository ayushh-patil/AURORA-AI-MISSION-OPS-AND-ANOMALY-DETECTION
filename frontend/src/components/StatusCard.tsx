import React from 'react';
import { LucideIcon } from 'lucide-react';

export interface StatusCardProps {
  title: string;
  value: string | number;
  unit?: string;
  status?: 'NOMINAL' | 'WARNING' | 'CRITICAL' | 'ISOLATED' | 'INACTIVE' | 'INFO';
  icon?: LucideIcon;
  subtext?: string;
  trend?: string;
  rangeMin?: number;
  rangeMax?: number;
  currentNumeric?: number;
  isPlaceholder?: boolean;
}

export const StatusCard: React.FC<StatusCardProps> = ({
  title,
  value,
  unit = '',
  status = 'NOMINAL',
  icon: Icon,
  subtext,
  trend,
  rangeMin,
  rangeMax,
  currentNumeric,
}) => {
  const getStatusBadge = () => {
    switch (status) {
      case 'NOMINAL':
        return 'bg-emerald-950/80 text-emerald-400 border-emerald-800/80';
      case 'WARNING':
        return 'bg-amber-950/80 text-amber-400 border-amber-800/80';
      case 'CRITICAL':
        return 'bg-rose-950/80 text-rose-400 border-rose-800/80';
      case 'ISOLATED':
        return 'bg-purple-950/80 text-purple-400 border-purple-800/80';
      case 'INACTIVE':
        return 'bg-slate-900 text-slate-500 border-slate-800';
      case 'INFO':
      default:
        return 'bg-blue-950/80 text-blue-400 border-blue-800/80';
    }
  };

  const getStatusDot = () => {
    switch (status) {
      case 'NOMINAL':
        return 'bg-emerald-400';
      case 'WARNING':
        return 'bg-amber-400 animate-pulse';
      case 'CRITICAL':
        return 'bg-rose-500 animate-ping';
      case 'ISOLATED':
        return 'bg-purple-400';
      case 'INACTIVE':
        return 'bg-slate-600';
      case 'INFO':
      default:
        return 'bg-blue-400';
    }
  };

  const calculatePercentage = () => {
    if (currentNumeric === undefined || rangeMin === undefined || rangeMax === undefined) return null;
    const clamped = Math.max(rangeMin, Math.min(rangeMax, currentNumeric));
    return ((clamped - rangeMin) / (rangeMax - rangeMin)) * 100;
  };

  const gaugePct = calculatePercentage();

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-4 font-sans flex flex-col justify-between shadow-sm hover:border-slate-700 transition-colors">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase flex items-center gap-1.5">
            {Icon && <Icon className="w-3.5 h-3.5 text-slate-400" />}
            {title}
          </span>
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border uppercase tracking-wider flex items-center gap-1.5 ${getStatusBadge()}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${getStatusDot()}`} />
            {status}
          </span>
        </div>

        <div className="flex items-baseline gap-1.5 my-1">
          <span className="text-2xl font-bold font-mono tracking-tight text-slate-100">{value}</span>
          {unit && <span className="text-xs font-mono text-slate-400">{unit}</span>}
        </div>

        {gaugePct !== null && (
          <div className="mt-3">
            <div className="flex justify-between text-[10px] font-mono text-slate-500 mb-1">
              <span>{rangeMin}{unit}</span>
              <span>{rangeMax}{unit}</span>
            </div>
            <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800">
              <div
                className={`h-full transition-all duration-500 ${
                  status === 'CRITICAL' ? 'bg-rose-500' : status === 'WARNING' ? 'bg-amber-500' : 'bg-blue-500'
                }`}
                style={{ width: `${gaugePct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
        <span className="text-slate-500 flex items-center gap-1">
          {subtext || 'Telemetry Parameter'}
          {trend && <span className="text-slate-400 font-mono">({trend})</span>}
        </span>
        <span className="text-[9px] font-mono text-cyan-400 bg-cyan-950/80 px-1.5 py-0.5 rounded border border-cyan-800/80 flex items-center gap-1 font-bold">
          <span className="w-1 h-1 rounded-full bg-cyan-400 animate-ping" />
          1 Hz LIVE
        </span>
      </div>
    </div>
  );
};
