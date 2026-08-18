import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Play, Shield, Flame, Rocket, Wifi,
  Target, Zap, Brain, Wrench, CheckCircle2,
  Orbit, ChevronRight,
} from 'lucide-react';

interface DemoSpec {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  route: string;
  icon: React.ElementType;
  accentClass: string;
  borderClass: string;
  glowClass: string;
  badgeClass: string;
  objective: string;
  fault: string;
  aiCapability: string;
  fdirCapability: string;
  expectedRecovery: string;
  tags: string[];
}

const DEMOS: DemoSpec[] = [
  {
    id: '01',
    number: 'DEMO 01',
    title: 'Reaction Wheel Autonomous Recovery',
    subtitle: 'AOCS subsystem — Bearing degradation & isolation',
    route: '/demo-01',
    icon: Shield,
    accentClass:  'text-cyan-400',
    borderClass:  'border-cyan-500/40 hover:border-cyan-400/70',
    glowClass:    'hover:shadow-[0_0_40px_rgba(6,182,212,0.18)]',
    badgeClass:   'bg-cyan-500/10 border-cyan-500/30 text-cyan-300',
    objective:     'Demonstrate end-to-end autonomous detection and recovery from a reaction wheel bearing failure during an Earth-observation imaging pass.',
    fault:         'RW-02 bearing friction multiplier increases to 8× nominal, causing DEGRADED → FAILED health state and attitude pointing drift.',
    aiCapability:  'Isolation Forest ML anomaly detector flags elevated RW current and attitude error spike within 3 telemetry frames.',
    fdirCapability:'FDIR engine diagnoses RW_2 fault, selects validated ISOLATE_RW_02 action, routes through autonomy governance (ADVISORY/CONDITIONAL), dispatches command to Digital Twin.',
    expectedRecovery: 'RW-02 powered off; 3-wheel momentum authority restores attitude error to <0.5°; payload imaging resumes within 60 simulation seconds.',
    tags: ['AOCS', 'ML', 'FDIR', 'Governance', '3D'],
  },
  {
    id: '02',
    number: 'DEMO 02',
    title: 'Battery Thermal Escalation',
    subtitle: 'EPS+TCS subsystem — Thermal runaway & predictive response',
    route: '/demo-02',
    icon: Flame,
    accentClass:  'text-amber-400',
    borderClass:  'border-amber-500/40 hover:border-amber-400/70',
    glowClass:    'hover:shadow-[0_0_40px_rgba(245,158,11,0.18)]',
    badgeClass:   'bg-amber-500/10 border-amber-500/30 text-amber-300',
    objective:     'Show predictive thermal management — detecting rising battery temperature before it reaches critical threshold and autonomously shedding payload load.',
    fault:         'Battery node temperature escalates at 1.5°C/tick simulating heater circuit fault, pushing battery_c from 20°C toward 60°C danger threshold.',
    aiCapability:  'Statistical ML detector identifies anomalous thermal trajectory; RUL estimator projects time-to-failure and raises PREDICTIVE alert before threshold breach.',
    fdirCapability:'FDIR selects DISABLE_PAYLOAD to shed 45W load; thermal simulation verifies temperature plateau within safe limits post-action.',
    expectedRecovery: 'Payload powered off; battery temperature stabilises below 55°C; EPS power budget returns to surplus; safe-mode averted.',
    tags: ['EPS', 'TCS', 'Predictive', 'FDIR', 'Thermal'],
  },
  {
    id: '03',
    number: 'DEMO 03',
    title: 'Orbit-Raising Command Failure',
    subtitle: 'Propulsion subsystem — Thruster abort & maneuver recovery',
    route: '/demo-03',
    icon: Rocket,
    accentClass:  'text-orange-400',
    borderClass:  'border-orange-500/40 hover:border-orange-400/70',
    glowClass:    'hover:shadow-[0_0_40px_rgba(249,115,22,0.18)]',
    badgeClass:   'bg-orange-500/10 border-orange-500/30 text-orange-300',
    objective:     'Demonstrate autonomous abort and replanning when a periapsis-raising burn fails mid-execution due to thruster valve malfunction.',
    fault:         'Primary thruster enters FAULT state 3s into a 30s planned burn; delta-V deficiency leaves spacecraft in incorrect orbit without mission objectives met.',
    aiCapability:  'Threshold detector flags thruster current drop-to-zero; classifier identifies PROPULSION_THRUSTER_FAULT with 94% confidence.',
    fdirCapability:'FDIR aborts maneuver (ABORT_MANEUVER), isolates faulty thruster, switches to redundant thruster pair for partial delta-V recovery.',
    expectedRecovery: 'Maneuver safely aborted; partial burn archived; mission planner generates revised burn window using remaining propellant budget.',
    tags: ['Propulsion', 'Maneuver', 'FDIR', 'Abort', 'Replanning'],
  },
  {
    id: '04',
    number: 'DEMO 04',
    title: 'Redundant Sensor Fault',
    subtitle: 'AOCS — Gyroscope bias & sensor arbitration',
    route: '/demo-04',
    icon: Wifi,
    accentClass:  'text-violet-400',
    borderClass:  'border-violet-500/40 hover:border-violet-500/70',
    glowClass:    'hover:shadow-[0_0_40px_rgba(139,92,246,0.18)]',
    badgeClass:   'bg-violet-500/10 border-violet-500/30 text-violet-300',
    objective:     'Demonstrate sensor disagreement detection and automatic switch to redundant IMU when primary gyroscope develops a persistent bias fault.',
    fault:         'Gyroscope axis-Z develops 0.08 rad/s bias, causing growing attitude error discrepancy between gyro readings and star-tracker reference.',
    aiCapability:  'Sensor disagreement detector cross-correlates gyro output with quaternion-derived rates; flags 5.3° pointing error as sensor anomaly vs. true disturbance.',
    fdirCapability:'FDIR selects SWITCH_TO_REDUNDANT_SENSOR; reconfigures attitude estimator to secondary IMU; verifies error correction within 2 ticks.',
    expectedRecovery: 'Attitude error corrected to <0.5°; primary gyro flagged for ground calibration; mission autonomy restored on redundant sensor suite.',
    tags: ['Sensors', 'IMU', 'AOCS', 'Redundancy', 'FDIR'],
  },
];

const SpecRow: React.FC<{ icon: React.ElementType; label: string; value: string; color: string }> = ({ icon: Icon, label, value, color }) => (
  <div className="flex gap-3 py-2.5 border-b border-slate-800/60 last:border-0">
    <div className={`shrink-0 mt-0.5 ${color}`}>
      <Icon className="w-3.5 h-3.5" />
    </div>
    <div>
      <div className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest mb-0.5">{label}</div>
      <div className="text-xs text-slate-300 leading-relaxed">{value}</div>
    </div>
  </div>
);

export const DemoPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-8 pb-16 font-sans select-none">

      {/* ── Hero Header ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
        {/* Decorative gradient blobs */}
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-violet-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-5">
          <div className="p-4 bg-cyan-500/10 border border-cyan-500/30 rounded-2xl">
            <Orbit className="w-10 h-10 text-cyan-400" />
          </div>
          <div>
            <div className="text-[10px] font-mono font-bold text-cyan-500 uppercase tracking-[0.3em] mb-1">
              ASTRA — AUTONOMOUS SPACECRAFT TELEMETRY &amp; RECOVERY ARCHITECTURE
            </div>
            <h1 className="text-3xl font-black text-white tracking-tight mb-2">
              DEMO MODE
            </h1>
            <p className="text-slate-400 text-sm max-w-2xl leading-relaxed">
              Four end-to-end autonomous fault scenarios, each driven by real Digital Twin physics.
              No faked state. Every telemetry reading, anomaly, and recovery action flows through the
              live backend simulation chain.
            </p>
          </div>
        </div>

        {/* Stats strip */}
        <div className="relative z-10 mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Demo Scenarios',    value: '4',        color: 'text-cyan-400'   },
            { label: 'Pipeline Steps',    value: '12',       color: 'text-violet-400' },
            { label: 'ML Detectors',      value: '4 active', color: 'text-amber-400'  },
            { label: 'Recovery Chain',    value: 'End-to-End', color: 'text-emerald-400' },
          ].map((s) => (
            <div key={s.label} className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-center">
              <div className={`text-xl font-black font-mono ${s.color}`}>{s.value}</div>
              <div className="text-[10px] text-slate-500 font-mono uppercase tracking-wider mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Demo Cards Grid ──────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {DEMOS.map((demo) => {
          const Icon = demo.icon;
          return (
            <div
              key={demo.id}
              className={`
                relative bg-slate-900/80 border rounded-2xl overflow-hidden
                transition-all duration-300 cursor-pointer group
                ${demo.borderClass} ${demo.glowClass}
              `}
            >
              {/* Top accent glow line */}
              <div className={`absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-current to-transparent ${demo.accentClass} opacity-50`} />

              {/* Decorative bg pattern */}
              <div className="absolute inset-0 opacity-[0.03] bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-white to-transparent pointer-events-none" />

              <div className="relative p-6 space-y-5">
                {/* Card header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl border ${demo.badgeClass}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <div className={`text-[10px] font-mono font-bold uppercase tracking-[0.25em] mb-0.5 ${demo.accentClass}`}>
                        {demo.number}
                      </div>
                      <h2 className="text-base font-black text-white leading-tight">{demo.title}</h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">{demo.subtitle}</p>
                    </div>
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1 justify-end shrink-0">
                    {demo.tags.slice(0, 3).map((t) => (
                      <span key={t} className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border ${demo.badgeClass}`}>
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 5-field spec table */}
                <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl px-4 py-1 space-y-0">
                  <SpecRow icon={Target}       label="Objective"         value={demo.objective}        color="text-slate-400"  />
                  <SpecRow icon={Zap}          label="Fault"             value={demo.fault}            color="text-rose-400"   />
                  <SpecRow icon={Brain}        label="AI Capability"     value={demo.aiCapability}     color="text-violet-400" />
                  <SpecRow icon={Wrench}       label="FDIR Capability"   value={demo.fdirCapability}   color="text-cyan-400"   />
                  <SpecRow icon={CheckCircle2} label="Expected Recovery" value={demo.expectedRecovery} color="text-emerald-400" />
                </div>

                {/* RUN DEMO button */}
                <button
                  id={`run-demo-${demo.id}`}
                  onClick={() => navigate(demo.route)}
                  className={`
                    w-full flex items-center justify-center gap-3
                    py-3 rounded-xl font-bold text-sm transition-all duration-200
                    border ${demo.badgeClass}
                    hover:bg-white/5 hover:scale-[1.01] active:scale-[0.99]
                    shadow-lg group-hover:shadow-xl
                  `}
                >
                  <Play className="w-4 h-4" />
                  RUN {demo.number}
                  <ChevronRight className="w-4 h-4 ml-auto opacity-50 group-hover:opacity-100 transition-opacity" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Pipeline Legend ──────────────────────────────────────────── */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
        <div className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest mb-4">
          12-STEP AUTONOMOUS PIPELINE — RUNS IN EVERY DEMO
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {[
            { n: 1, label: 'Reset',    color: 'text-slate-400'   },
            { n: 2, label: 'Load',     color: 'text-slate-400'   },
            { n: 3, label: 'Start',    color: 'text-slate-400'   },
            { n: 4, label: 'Timeline', color: 'text-slate-400'   },
            { n: 5, label: 'Telemetry',color: 'text-cyan-400'    },
            { n: 6, label: 'Anomaly',  color: 'text-rose-400'    },
            { n: 7, label: 'AI Diag',  color: 'text-violet-400'  },
            { n: 8, label: 'FDIR',     color: 'text-cyan-400'    },
            { n: 9, label: 'Command',  color: 'text-amber-400'   },
            { n:10, label: '3D Model', color: 'text-blue-400'    },
            { n:11, label: 'Recovery', color: 'text-emerald-400' },
            { n:12, label: 'Outcome',  color: 'text-emerald-400' },
          ].map(({ n, label, color }) => (
            <div key={n} className="flex items-center gap-2 bg-slate-950/60 border border-slate-800 rounded-lg px-2 py-2">
              <span className="text-[9px] font-mono font-bold text-slate-600 w-4 shrink-0">{n}.</span>
              <span className={`text-[10px] font-mono font-bold ${color}`}>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
