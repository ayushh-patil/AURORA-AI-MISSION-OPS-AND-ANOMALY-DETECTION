import React, { useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine } from 'recharts';
import { Activity, Clock } from 'lucide-react';

export interface TelemetryDataPoint {
  timestamp: string;
  value: number;
  secondaryValue?: number;
  upperThreshold?: number;
  lowerThreshold?: number;
}

export interface TelemetryChartProps {
  title: string;
  metricName: string;
  unit: string;
  data: TelemetryDataPoint[];
  upperLimit?: number;
  lowerLimit?: number;
  color?: string;
  secondaryColor?: string;
  secondaryMetricName?: string;
  isPlaceholder?: boolean;
}

export const TelemetryChart: React.FC<TelemetryChartProps> = ({
  title,
  metricName,
  unit,
  data,
  upperLimit,
  lowerLimit,
  color = '#3b82f6',
  secondaryColor = '#10b981',
  secondaryMetricName,
}) => {
  const [timeRange, setTimeRange] = useState<'1M' | '5M' | '15M' | '1H'>('5M');

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-col justify-between shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-blue-400" />
          <h3 className="text-sm font-semibold text-slate-200 tracking-wide">{title}</h3>
          <span className="text-xs font-mono text-slate-500 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
            {metricName} ({unit})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded border border-slate-800 text-[10px] font-mono">
            <Clock className="w-3 h-3 text-slate-500 ml-1" />
            {(['1M', '5M', '15M', '1H'] as const).map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-2 py-0.5 rounded ${
                  timeRange === range
                    ? 'bg-blue-600/30 text-blue-300 border border-blue-500/30 font-semibold'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {range}
              </button>
            ))}
          </div>

          <span className="text-[9px] font-mono text-emerald-400 bg-emerald-950/80 px-2 py-1 rounded border border-emerald-800/80 flex items-center gap-1 font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            REAL-TIME STREAMING (1 Hz)
          </span>
        </div>
      </div>

      <div className="h-56 w-full font-mono text-xs">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="timestamp" stroke="#64748b" tick={{ fontSize: 10 }} />
            <YAxis stroke="#64748b" tick={{ fontSize: 10 }} domain={['auto', 'auto']} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#090d16',
                borderColor: '#1e293b',
                borderRadius: '6px',
                color: '#f8fafc',
                fontSize: '11px',
                fontFamily: 'monospace',
              }}
            />
            {upperLimit !== undefined && (
              <ReferenceLine y={upperLimit} stroke="#ef4444" strokeDasharray="3 3" label={{ value: `Max: ${upperLimit}`, fill: '#ef4444', fontSize: 9 }} />
            )}
            {lowerLimit !== undefined && (
              <ReferenceLine y={lowerLimit} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: `Min: ${lowerLimit}`, fill: '#f59e0b', fontSize: 9 }} />
            )}
            <Line type="monotone" dataKey="value" name={metricName} stroke={color} strokeWidth={1.5} dot={false} activeDot={{ r: 4 }} />
            {secondaryMetricName && (
              <Line type="monotone" dataKey="secondaryValue" name={secondaryMetricName} stroke={secondaryColor} strokeWidth={1.5} dot={false} />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-500">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
            {metricName}
          </span>
          {secondaryMetricName && (
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: secondaryColor }} />
              {secondaryMetricName}
            </span>
          )}
        </div>
        <span>10 Hz Sampling Rate (Simulated)</span>
      </div>
    </div>
  );
};
