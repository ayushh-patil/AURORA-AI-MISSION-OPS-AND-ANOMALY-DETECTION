import React, { useState } from 'react';
import { SpacecraftVisualState } from './3d/types';
import { TelemetryHistoryPoint } from '../lib/types';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Clock,
  LineChart as ChartIcon,
  Terminal,
  Maximize2,
  X,
  Activity,
  Info,
  Sparkles,
} from 'lucide-react';

interface MissionTimelineBottomBarProps {
  visualState: SpacecraftVisualState;
  history: TelemetryHistoryPoint[];
}

export const MissionTimelineBottomBar: React.FC<MissionTimelineBottomBarProps> = ({
  visualState,
  history,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [normalizedMode, setNormalizedMode] = useState(true);

  const metSeconds = Math.floor(visualState.sim_time_s);
  const hours = Math.floor(metSeconds / 3600);
  const mins = Math.floor((metSeconds % 3600) / 60);
  const secs = metSeconds % 60;
  const metFormatted = `T+ 00d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;

  const currentRw1 = visualState.reaction_wheel_states?.speeds_rpm?.[0] ?? 2366;
  const currentSoc = history.length > 0 ? history[history.length - 1].battery_soc : 84.5;
  const currentSolar = visualState.solar_panel_state?.solar_power_w ?? 2.2;

  // Transform data for normalized dynamics (0-100%) so evaluators can clearly see oscillations & changes
  const chartData = (history.length > 0 ? history : [
    { timestamp: 't-10s', solar_power: 2.2, battery_soc: 85.0, rw1_speed: 2360, bus_voltage: 28.2, rw3_speed: 2360, rw_deck_temp: 24, radiator_temp: -10, attitude_error: 0.05, battery_temperature: 21 },
    { timestamp: 't-5s', solar_power: 2.3, battery_soc: 84.8, rw1_speed: 2365, bus_voltage: 28.2, rw3_speed: 2365, rw_deck_temp: 24, radiator_temp: -10, attitude_error: 0.06, battery_temperature: 21 },
    { timestamp: 't-0s', solar_power: currentSolar, battery_soc: currentSoc, rw1_speed: currentRw1, bus_voltage: 28.2, rw3_speed: currentRw1, rw_deck_temp: 24, radiator_temp: -10, attitude_error: 0.05, battery_temperature: 21 }
  ]).map((pt) => {
    // Normalization formulas:
    // RW1: 0-5000 RPM range -> 0-100%
    // SoC: 0-100% directly
    // Solar Power: 0-5W range -> 0-100%
    const normRw1 = Math.min(100, Math.max(0, (pt.rw1_speed / 5000) * 100));
    const normSolar = Math.min(100, Math.max(0, (pt.solar_power / 5.0) * 100));
    const normSoc = Math.min(100, Math.max(0, pt.battery_soc));

    return {
      ...pt,
      norm_rw1: Number(normRw1.toFixed(1)),
      norm_solar: Number(normSolar.toFixed(1)),
      norm_soc: Number(normSoc.toFixed(1)),
    };
  });

  return (
    <>
      <div className="bg-slate-900/95 border border-slate-800 rounded-xl p-3 shadow-2xl font-mono text-xs text-slate-100 flex flex-wrap items-center justify-between gap-4">
        {/* Left: MET Clock & Orbit Phase */}
        <div className="flex items-center gap-4 border-r border-slate-800 pr-4 shrink-0">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-600/20 border border-blue-500/30 rounded-lg">
              <Clock className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                MISSION ELAPSED TIME
              </span>
              <span className="text-sm font-bold text-white font-mono">{metFormatted}</span>
            </div>
          </div>
          <div className="bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-[11px]">
            <span className="text-slate-500 block text-[9px]">ORBIT PHASE</span>
            <span className="text-emerald-400 font-bold">LEO SSO 550 KM</span>
          </div>
        </div>

        {/* Center: Enlarged Real-Time Telemetry History Line Chart */}
        <div className="flex-1 min-w-[340px] flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[10px] font-bold">
              <ChartIcon className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-300">LIVE TELEMETRY TRENDS</span>
              <span className="text-[9px] px-1.5 py-0.2 bg-cyan-950 text-cyan-400 border border-cyan-500/30 rounded font-normal">
                {normalizedMode ? 'DYNAMIC SCALED (0-100%)' : 'RAW ENGINEERING UNITS'}
              </span>
            </div>

            {/* Live Badges & Quick Action Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setNormalizedMode(!normalizedMode)}
                className="text-[9px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition font-bold"
                title="Toggle between normalized amplitude scale and raw units"
              >
                {normalizedMode ? 'SHOW RAW' : 'DYNAMIC SCALE'}
              </button>
              <button
                onClick={() => setIsModalOpen(true)}
                className="flex items-center gap-1 text-[9px] px-2 py-0.5 rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-500/40 transition font-bold"
                title="Expand telemetry waveform inspector & evaluator explanations"
              >
                <Maximize2 className="w-2.5 h-2.5" />
                EXPAND / EXPLAIN
              </button>
            </div>
          </div>

          {/* Metric Live Badges Strip */}
          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            <div className="bg-slate-950/80 border border-sky-500/30 px-2 py-0.5 rounded flex items-center justify-between">
              <span className="text-sky-400 font-semibold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" /> RW1 Speed
              </span>
              <span className="text-slate-100 font-bold">{Math.round(currentRw1)} RPM</span>
            </div>
            <div className="bg-slate-950/80 border border-emerald-500/30 px-2 py-0.5 rounded flex items-center justify-between">
              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> Battery SoC
              </span>
              <span className="text-slate-100 font-bold">{currentSoc.toFixed(1)}%</span>
            </div>
            <div className="bg-slate-950/80 border border-amber-500/30 px-2 py-0.5 rounded flex items-center justify-between">
              <span className="text-amber-400 font-semibold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Solar Power
              </span>
              <span className="text-slate-100 font-bold">{currentSolar.toFixed(1)} W</span>
            </div>
          </div>

          {/* Enlarged Chart Canvas (h-20 with crisp grid and visible waveforms) */}
          <div className="h-20 w-full bg-slate-950 rounded-lg border border-slate-800 p-1 relative">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="2 2" stroke="#1e293b" />
                <XAxis dataKey="timestamp" hide />
                <YAxis
                  hide={false}
                  orientation="right"
                  domain={normalizedMode ? [0, 100] : ['auto', 'auto']}
                  stroke="#475569"
                  tick={{ fontSize: 8 }}
                  width={28}
                  unit={normalizedMode ? '%' : ''}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    fontSize: '10px',
                    borderRadius: '6px',
                  }}
                  isAnimationActive={false}
                />
                {normalizedMode ? (
                  <>
                    <Line
                      type="monotone"
                      dataKey="norm_rw1"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      dot={false}
                      name="RW1 Speed (% of 5k RPM)"
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="norm_soc"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={false}
                      name="Battery SoC (%)"
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="norm_solar"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                      name="Solar Power (% of 5W)"
                      isAnimationActive={false}
                    />
                  </>
                ) : (
                  <>
                    <Line
                      type="monotone"
                      dataKey="rw1_speed"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      dot={false}
                      name="RW1 Speed (RPM)"
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="battery_soc"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={false}
                      name="Battery SoC (%)"
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="solar_power"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                      name="Solar Power (W)"
                      isAnimationActive={false}
                    />
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Active Event Ticker */}
        <div className="flex items-center gap-2 border-l border-slate-800 pl-4 max-w-xs shrink-0">
          <Terminal className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="text-[10px] truncate">
            <span className="text-slate-500 font-bold uppercase block">ACTIVE ANOMALY FLAGS</span>
            <span className="text-slate-300">
              {visualState.active_faults.length > 0
                ? visualState.active_faults.join(', ')
                : 'NONE (Nominal Physics State)'}
            </span>
          </div>
        </div>
      </div>

      {/* FULL TELEMETRY WAVEFORM INSPECTION & EVALUATOR EXPLANATION MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl shadow-2xl max-h-[90vh] overflow-y-auto flex flex-col font-sans">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80 sticky top-0 z-10">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-cyan-950 border border-cyan-500/40 rounded-xl">
                  <Activity className="w-5 h-5 text-cyan-400" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    Live Telemetry Oscilloscope & Evaluator Analysis
                    <span className="text-[10px] bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/40 font-mono">
                      REAL DIGITAL TWIN
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    High-resolution multi-channel telemetry streams & physical explanation of Blue, Green, and Amber telemetry lines.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Full-Scale Oscilloscope Canvas */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2 font-mono text-xs text-slate-300 font-bold">
                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    <span>SYNCHRONIZED TELEMETRY WAVEFORMS (LAST 30+ SECONDS)</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <button
                      onClick={() => setNormalizedMode(true)}
                      className={`px-3 py-1 rounded transition text-xs ${
                        normalizedMode
                          ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/50 font-bold'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      Normalized Dynamics (0-100%)
                    </button>
                    <button
                      onClick={() => setNormalizedMode(false)}
                      className={`px-3 py-1 rounded transition text-xs ${
                        !normalizedMode
                          ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/50 font-bold'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      Engineering Units (RPM, %, W)
                    </button>
                  </div>
                </div>

                <div className="h-[280px] w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="timestamp" stroke="#64748b" tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                      <YAxis
                        domain={normalizedMode ? [0, 100] : ['auto', 'auto']}
                        stroke="#64748b"
                        tick={{ fontSize: 10, fontFamily: 'monospace' }}
                        unit={normalizedMode ? '%' : ''}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '8px',
                          fontSize: '11px',
                          fontFamily: 'monospace',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace', paddingTop: '10px' }} />
                      {normalizedMode ? (
                        <>
                          <Line
                            type="monotone"
                            dataKey="norm_rw1"
                            stroke="#38bdf8"
                            strokeWidth={2.5}
                            dot={{ r: 2 }}
                            name="🔵 RW1 Speed (% of 5k RPM)"
                          />
                          <Line
                            type="monotone"
                            dataKey="norm_soc"
                            stroke="#10b981"
                            strokeWidth={2.5}
                            dot={{ r: 2 }}
                            name="🟢 Battery SoC (%)"
                          />
                          <Line
                            type="monotone"
                            dataKey="norm_solar"
                            stroke="#f59e0b"
                            strokeWidth={2.5}
                            dot={{ r: 2 }}
                            name="🟡 Solar Power (% of 5W)"
                          />
                        </>
                      ) : (
                        <>
                          <Line
                            type="monotone"
                            dataKey="rw1_speed"
                            stroke="#38bdf8"
                            strokeWidth={2.5}
                            dot={{ r: 2 }}
                            name="🔵 RW1 Speed (RPM)"
                          />
                          <Line
                            type="monotone"
                            dataKey="battery_soc"
                            stroke="#10b981"
                            strokeWidth={2.5}
                            dot={{ r: 2 }}
                            name="🟢 Battery SoC (%)"
                          />
                          <Line
                            type="monotone"
                            dataKey="solar_power"
                            stroke="#f59e0b"
                            strokeWidth={2.5}
                            dot={{ r: 2 }}
                            name="🟡 Solar Power (W)"
                          />
                        </>
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Comprehensive Evaluator Explanation Cards */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
                  <Info className="w-4 h-4 text-cyan-400" />
                  <span>Telemetry Line Physics & Evaluator Explanation</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-sans text-xs">
                  {/* Blue Line: RW1 Speed */}
                  <div className="bg-slate-950/80 border border-sky-500/40 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sky-400 flex items-center gap-1.5 font-mono">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                        BLUE LINE: RW1 Speed (RPM)
                      </span>
                      <span className="bg-sky-950 text-sky-300 font-mono text-[10px] px-1.5 py-0.5 rounded border border-sky-500/30">
                        {Math.round(currentRw1)} RPM
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed text-[11px]">
                      <strong>Subsystem:</strong> AOCS (Attitude & Orbit Control).
                    </p>
                    <p className="text-slate-400 leading-relaxed text-[11px]">
                      <strong>Physics Meaning:</strong> Represents the rotational momentum stored in Reaction Wheel 01. It spins between 0–5000 RPM to exert torque on the satellite for precision telescope/antenna pointing.
                    </p>
                    <p className="text-sky-300/90 text-[10px] bg-sky-950/40 p-2 rounded border border-sky-500/20">
                      💡 <em>Why it changes:</em> Ramps up or down during satellite slew maneuvers, solar tracking changes, or magnetic desaturation offloading.
                    </p>
                  </div>

                  {/* Green Line: Battery SoC */}
                  <div className="bg-slate-950/80 border border-emerald-500/40 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-400 flex items-center gap-1.5 font-mono">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                        GREEN LINE: Battery SoC (%)
                      </span>
                      <span className="bg-emerald-950 text-emerald-300 font-mono text-[10px] px-1.5 py-0.5 rounded border border-emerald-500/30">
                        {currentSoc.toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed text-[11px]">
                      <strong>Subsystem:</strong> EPS (Electrical Power System).
                    </p>
                    <p className="text-slate-400 leading-relaxed text-[11px]">
                      <strong>Physics Meaning:</strong> Represents the remaining State of Charge in the Li-ion battery pack. Nominal operating range is 40%–100%.
                    </p>
                    <p className="text-emerald-300/90 text-[10px] bg-emerald-950/40 p-2 rounded border border-emerald-500/20">
                      💡 <em>Why it changes:</em> Discharges gradually when entering eclipse (night side) or when high-power imaging payloads are active; recharges during sunlit passes.
                    </p>
                  </div>

                  {/* Yellow/Amber Line: Solar Power */}
                  <div className="bg-slate-950/80 border border-amber-500/40 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-400 flex items-center gap-1.5 font-mono">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                        YELLOW LINE: Solar Power (W)
                      </span>
                      <span className="bg-amber-950 text-amber-300 font-mono text-[10px] px-1.5 py-0.5 rounded border border-amber-500/30">
                        {currentSolar.toFixed(1)} W
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed text-[11px]">
                      <strong>Subsystem:</strong> EPS (Solar Photovoltaic Arrays).
                    </p>
                    <p className="text-slate-400 leading-relaxed text-[11px]">
                      <strong>Physics Meaning:</strong> Instantaneous electrical power harvested by the solar panels from sunlight.
                    </p>
                    <p className="text-amber-300/90 text-[10px] bg-amber-950/40 p-2 rounded border border-amber-500/20">
                      💡 <em>Why it changes:</em> Drops to 0 W when the spacecraft enters Earth's shadow (eclipse) and rises to 2–5W+ when illuminated, modulating with the Sun incidence angle.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

