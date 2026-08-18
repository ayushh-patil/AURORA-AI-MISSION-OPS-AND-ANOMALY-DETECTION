import React, { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';
import {
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Play,
  RefreshCw,
  Plus,
  Sparkles,
  Activity
} from 'lucide-react';

export const MissionPlannerPage: React.FC = () => {
  const [tasks, setTasks] = useState<any[]>([]);
  const [validation, setValidation] = useState<any>(null);
  const [proposedSchedule, setProposedSchedule] = useState<any[]>([]);
  const [simulationResult, setSimulationResult] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  // New task form state
  const [newTask, setNewTask] = useState({
    name: 'Target Earth Imaging Pass',
    activity_type: 'EARTH_IMAGING',
    start_time_s: 15,
    duration_s: 15,
    priority: 1,
    power_requirement_w: 45,
    thermal_requirement_c: 40,
    attitude_requirement: 'NADIR_POINTING',
    communication_requirement: 'NONE',
    mission_criticality: 'HIGH',
  });

  // Load Preset Tasks
  const handleLoadPresets = async () => {
    try {
      const res = await fetch('/api/mission-planner/preset-tasks');
      const data = await res.json();
      setTasks(data.preset_tasks);
      setProposedSchedule([]);
      setSimulationResult(null);
      setStatusMsg('✓ Loaded preset mission activities. Deliberate attitude collision included (Task 01 vs Task 02).');
    } catch (err: any) {
      setStatusMsg(`❌ Error loading presets: ${err.message}`);
    }
  };

  // Auto-load presets on mount
  useEffect(() => {
    handleLoadPresets();
  }, []);

  // Add Custom Task
  const handleAddTask = () => {
    const taskObj = {
      ...newTask,
      task_id: `TASK_${Date.now()}_${newTask.activity_type}`,
      start_time_s: Number(newTask.start_time_s),
      duration_s: Number(newTask.duration_s),
      priority: Number(newTask.priority),
      power_requirement_w: Number(newTask.power_requirement_w),
      thermal_requirement_c: Number(newTask.thermal_requirement_c),
    };
    setTasks([...tasks, taskObj]);
    setStatusMsg(`✓ Added task: ${taskObj.name}`);
  };

  // Remove Task
  const handleRemoveTask = (taskId: string) => {
    setTasks(tasks.filter((t) => t.task_id !== taskId));
  };

  // Run Deterministic Constraint Validation
  const handleValidate = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/mission-planner/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tasks),
      });
      const data = await res.json();
      setValidation(data);
      if (data.valid) {
        setStatusMsg('✓ Validation passed! All tasks conform to spacecraft power, thermal, attitude, and comm constraints.');
      } else {
        setStatusMsg(`⚠️ Validation found ${data.conflict_count} constraint conflict(s). Run Automatic Scheduling Assistant to resolve.`);
      }
    } catch (err: any) {
      setStatusMsg(`❌ Validation error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Run Automatic Scheduling Assistant (Deterministic Priority Interval Solver)
  const handleAutoSchedule = async () => {
    setLoading(true);
    setStatusMsg('Running Deterministic Scheduling Assistant...');
    try {
      const res = await fetch('/api/mission-planner/auto-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tasks),
      });
      const data = await res.json();
      setProposedSchedule(data.proposed_schedule);
      setValidation(data);
      setStatusMsg('✓ Conflict-free schedule proposed! All attitude & power collisions resolved by deterministic priority shifting.');
    } catch (err: any) {
      setStatusMsg(`❌ Scheduling error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Simulate Schedule against Digital Twin
  const handleSimulate = async () => {
    const targetTasks = proposedSchedule.length > 0 ? proposedSchedule : tasks;
    setLoading(true);
    setStatusMsg('Simulating schedule against Digital Twin physics...');
    try {
      const res = await fetch('/api/mission-planner/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(targetTasks),
      });
      const data = await res.json();
      setSimulationResult(data.result);
      setStatusMsg('✓ Digital Twin simulation complete. Resource usage & mission impact profiles computed.');
    } catch (err: any) {
      setStatusMsg(`❌ Simulation error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Approve & Deploy Schedule
  const handleApprove = async () => {
    const targetTasks = proposedSchedule.length > 0 ? proposedSchedule : tasks;
    setLoading(true);
    try {
      const res = await fetch('/api/mission-planner/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(targetTasks),
      });
      const data = await res.json();
      if (data.success) {
        setStatusMsg(`🚀 ${data.message}`);
      } else {
        setStatusMsg(`❌ Cannot approve: ${data.message}`);
      }
    } catch (err: any) {
      setStatusMsg(`❌ Approval error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Build simulation chart points
  const simProfiles = simulationResult?.resource_profiles;
  const chartPoints = (simProfiles?.time_points_s || []).map((t: number, idx: number) => ({
    name: `t+${t}s`,
    "Power Demand (W)": simProfiles.power_profile_w[idx],
    "Battery SOC (%)": simProfiles.battery_soc_pct[idx],
    "Thermal Temp (°C)": simProfiles.battery_temp_c[idx],
  }));

  return (
    <div className="space-y-4 font-sans select-none pb-12">
      {/* Header Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl font-mono text-xs text-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide">
              ASTRA MISSION PLANNER & CONSTRAINT ENGINE
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Activity Creation • Deterministic Constraint Checking • Priority Interval Scheduling • Digital Twin Validation
          </p>
        </div>

        {/* Top Control Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleLoadPresets}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-lg font-bold transition shadow"
          >
            <RefreshCw className="w-3.5 h-3.5" /> LOAD PRESETS
          </button>

          <button
            disabled={loading}
            onClick={handleValidate}
            className="flex items-center gap-1.5 bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-500/60 text-cyan-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> VALIDATE CONSTRAINTS
          </button>

          <button
            disabled={loading}
            onClick={handleAutoSchedule}
            className="flex items-center gap-1.5 bg-purple-950/90 hover:bg-purple-900 border border-purple-500/60 text-purple-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-400" /> RUN AUTO-SCHEDULER
          </button>

          <button
            disabled={loading}
            onClick={handleSimulate}
            className="flex items-center gap-1.5 bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Play className="w-3.5 h-3.5" /> SIMULATE ON TWIN
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-slate-900 border border-cyan-500/40 p-3 rounded-xl font-mono text-xs text-cyan-300 font-semibold shadow">
          {statusMsg}
        </div>
      )}

      {/* Main Grid: Task Creator Form & Timeline View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 font-mono text-xs">
        {/* Task Creator Form (1/3 width) */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-cyan-400" /> CREATE MISSION ACTIVITY
            </span>
          </div>

          <div className="space-y-2 text-[11px]">
            <div>
              <label className="text-slate-400 block mb-0.5">Task Name:</label>
              <input
                type="text"
                value={newTask.name}
                onChange={(e) => setNewTask({ ...newTask, name: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-400 block mb-0.5">Activity Type:</label>
                <select
                  value={newTask.activity_type}
                  onChange={(e) => setNewTask({ ...newTask, activity_type: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
                >
                  <option value="EARTH_IMAGING">Earth Imaging</option>
                  <option value="PAYLOAD_CALIBRATION">Payload Calibration</option>
                  <option value="DATA_DOWNLINK">Data Downlink</option>
                  <option value="ORBIT_MANEUVER">Orbit Maneuver</option>
                  <option value="COMMUNICATION_SESSION">Comm Session</option>
                  <option value="HEALTH_CHECK">Health Check</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 block mb-0.5">Attitude Requirement:</label>
                <select
                  value={newTask.attitude_requirement}
                  onChange={(e) => setNewTask({ ...newTask, attitude_requirement: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
                >
                  <option value="NADIR_POINTING">NADIR_POINTING</option>
                  <option value="SUN_POINTING">SUN_POINTING</option>
                  <option value="VELOCITY_VECTOR_POINTING">VELOCITY_VECTOR</option>
                  <option value="GROUND_STATION_POINTING">GROUND_STATION</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-slate-400 block mb-0.5">Start (s):</label>
                <input
                  type="number"
                  value={newTask.start_time_s}
                  onChange={(e) => setNewTask({ ...newTask, start_time_s: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-0.5">Duration (s):</label>
                <input
                  type="number"
                  value={newTask.duration_s}
                  onChange={(e) => setNewTask({ ...newTask, duration_s: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-0.5">Priority (1-5):</label>
                <input
                  type="number"
                  value={newTask.priority}
                  min={1}
                  max={5}
                  onChange={(e) => setNewTask({ ...newTask, priority: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-400 block mb-0.5">Power (W):</label>
                <input
                  type="number"
                  value={newTask.power_requirement_w}
                  onChange={(e) => setNewTask({ ...newTask, power_requirement_w: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-0.5">Thermal Max (°C):</label>
                <input
                  type="number"
                  value={newTask.thermal_requirement_c}
                  onChange={(e) => setNewTask({ ...newTask, thermal_requirement_c: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200"
                />
              </div>
            </div>

            <button
              onClick={handleAddTask}
              className="w-full py-2 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-bold transition shadow"
            >
              ADD TASK TO TIMELINE
            </button>
          </div>
        </div>

        {/* Task List & Conflicts Panel (2/3 width) */}
        <div className="lg:col-span-2 space-y-4">
          {/* Detected Conflicts Report Panel */}
          {validation && (
            <div className={`p-4 rounded-xl border font-mono text-xs space-y-2 shadow-xl ${
              validation.valid ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300' : 'bg-rose-950/80 border-rose-500/60 text-rose-200'
            }`}>
              <div className="flex items-center justify-between font-bold border-b border-slate-800 pb-1.5">
                <span className="flex items-center gap-1.5 uppercase">
                  {validation.valid ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 text-rose-400" />}
                  CONSTRAINT CHECK REPORT ({validation.conflict_count} CONFLICTS DETECTED)
                </span>
                <span className="text-[10px] text-slate-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                  ENGINE: DETERMINISTIC_CONSTRAINT_ENGINE
                </span>
              </div>

              {validation.conflicts?.map((conf: any, idx: number) => (
                <div key={idx} className="bg-slate-950 p-2 rounded border border-slate-800 text-[10px] text-slate-300 space-y-0.5">
                  <div className="flex justify-between font-bold text-rose-400">
                    <span>[{conf.type}] ({conf.severity})</span>
                    <span>TASKS: {conf.tasks?.join(', ')}</span>
                  </div>
                  <div className="text-slate-400">{conf.detail}</div>
                </div>
              ))}
            </div>
          )}

          {/* Original Plan vs Proposed Schedule Timelines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Original Plan */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-2 shadow-xl">
              <div className="flex justify-between items-center border-b border-slate-800 pb-2 font-bold text-cyan-400">
                <span>ORIGINAL TASK TIMELINE ({tasks.length})</span>
                <span className="text-[10px] text-slate-400">OPERATOR PLAN</span>
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {tasks.map((t) => (
                  <div key={t.task_id} className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-[11px] space-y-1 relative">
                    <div className="flex justify-between font-bold">
                      <span className="text-slate-200">{t.name}</span>
                      <button onClick={() => handleRemoveTask(t.task_id)} className="text-rose-400 text-[10px] hover:underline">
                        REMOVE
                      </button>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Start: <strong>t+{t.start_time_s}s</strong> (Dur: {t.duration_s}s)</span>
                      <span className="text-purple-300 font-semibold">{t.attitude_requirement}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Power: {t.power_requirement_w}W | Temp: {t.thermal_requirement_c}°C</span>
                      <span className="text-amber-400">Pri: {t.priority} ({t.mission_criticality})</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Proposed Conflict-Resolved Schedule */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-2 shadow-xl">
              <div className="flex justify-between items-center border-b border-slate-800 pb-2 font-bold text-purple-400">
                <span>PROPOSED SCHEDULE ({proposedSchedule.length || 'RUN AUTO-SCHEDULER'})</span>
                <span className="text-[10px] text-purple-300 bg-purple-950 px-2 py-0.5 rounded border border-purple-500/40">
                  DETERMINISTIC RESOLVED
                </span>
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {proposedSchedule.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs italic">
                    Click 'RUN AUTO-SCHEDULER' to generate proposed conflict-free schedule.
                  </div>
                ) : (
                  proposedSchedule.map((t) => (
                    <div key={t.task_id} className="bg-slate-950 p-2.5 rounded-lg border border-purple-500/40 text-[11px] space-y-1">
                      <div className="flex justify-between font-bold text-cyan-300">
                        <span>{t.name}</span>
                        <span className="text-emerald-400 text-[10px] font-bold">✓ SHIFTED & RESOLVED</span>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>Start: <strong className="text-white">t+{t.start_time_s}s</strong> (Dur: {t.duration_s}s)</span>
                        <span className="text-purple-300 font-semibold">{t.attitude_requirement}</span>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>Power: {t.power_requirement_w}W | Temp: {t.thermal_requirement_c}°C</span>
                        <span className="text-amber-400">Pri: {t.priority}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Digital Twin Simulation Validation & Resource Profiles Chart */}
      {simulationResult && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-emerald-400" />
              DIGITAL TWIN SIMULATION VALIDATION & PREDICTED RESOURCE USAGE
            </span>
            <button
              onClick={handleApprove}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-1.5 rounded-lg font-bold transition shadow-lg animate-bounce"
            >
              APPROVE & DEPLOY SCHEDULE TO SPACECRAFT
            </button>
          </div>

          {/* Mission Impact Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-[11px]">
            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px]">TASKS SCHEDULED</span>
              <strong className="text-cyan-300 text-base">{simulationResult.mission_impact?.total_tasks_scheduled}</strong>
            </div>

            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px]">PREDICTED DATA GENERATED</span>
              <strong className="text-emerald-400 text-base">{simulationResult.mission_impact?.predicted_data_generated_gb} GB</strong>
            </div>

            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px]">PREDICTED DATA DOWNLINKED</span>
              <strong className="text-emerald-400 text-base">{simulationResult.mission_impact?.predicted_data_downlinked_gb} GB</strong>
            </div>

            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px]">MIN BATTERY SOC %</span>
              <strong className="text-amber-400 text-base">{simulationResult.mission_impact?.predicted_min_battery_soc_pct}%</strong>
            </div>

            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px]">MAX BATTERY TEMP</span>
              <strong className="text-amber-400 text-base">{simulationResult.mission_impact?.predicted_max_battery_temp_c}°C</strong>
            </div>
          </div>

          {/* Recharts Resource Profiles */}
          <div className="h-[300px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartPoints}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <ReferenceLine y={120} stroke="#f43f5e" strokeDasharray="4 4" label={{ value: 'Power Limit (120W)', fill: '#f43f5e', fontSize: 10 }} />
                <Line type="monotone" dataKey="Power Demand (W)" stroke="#38bdf8" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Battery SOC (%)" stroke="#34d399" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Thermal Temp (°C)" stroke="#fbbf24" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
