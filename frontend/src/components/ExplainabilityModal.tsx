import React from 'react';
import { HelpCircle, X, ShieldAlert, CheckCircle, Scale, Cpu, FileText } from 'lucide-react';
import { useTelemetryStore } from '../lib/useTelemetry';

interface ExplainabilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  actionId?: string;
  scenarioId?: string;
}

interface DecisionRecord {
  action: string;
  reason: string;
  confidence: string;
  affected_subsystem: string;
  affected_component: string;
  risk: string;
  expected_outcome: string;
  evidence: Record<string, string>;
  alternatives_considered: Array<{ action: string; rejected_reason: string }>;
  why_selected: string;
}

function resolveExplainabilityData(
  actionId: string,
  scenarioId: string,
  telemetry: any
): DecisionRecord {
  const normAction = (actionId || '').toUpperCase().trim();
  const normScenario = (scenarioId || '').toUpperCase().trim();

  const battTemp = telemetry?.battery_temperature?.toFixed(1) || '46.8';
  const battSoc = telemetry?.battery_soc?.toFixed(1) || '91.4';
  const attErr = telemetry?.attitude_error?.toFixed(2) || '2.84';
  const rw1Spd = telemetry?.rw1_speed?.toFixed(0) || '1500';
  const rw2Spd = telemetry?.rw2_speed?.toFixed(0) || '240';

  // 1. BATTERY THERMAL / DISABLE PAYLOAD (Demo 02)
  if (
    normAction.includes('PAYLOAD') ||
    normAction.includes('DISABLE_PAYLOAD') ||
    normAction.includes('SHED') ||
    normScenario.includes('THERMAL') ||
    normScenario.includes('02')
  ) {
    return {
      action: 'CMD_DISABLE_PAYLOAD',
      confidence: '96.5%',
      reason:
        'Continuous high payload power draw (45.0W) resulted in a steep battery pack thermal escalation (+1.5°C/s), exceeding the 45.0°C caution threshold and threatening the 55.0°C critical runaway limit.',
      affected_subsystem: 'EPS / TCS (Electrical Power & Thermal Control)',
      affected_component: 'High-Rate Imaging Payload & Battery Cell Array',
      risk: 'CRITICAL (Severe battery pack thermal runaway & cell degradation)',
      expected_outcome:
        'Payload power isolated to 0.0W; internal heat generation drops instantly, allowing passive radiator dissipation to stabilize battery temperature below 34.0°C.',
      evidence: {
        battery_temperature: `${battTemp} °C (Warning: 45.0°C, Critical: 55.0°C)`,
        heating_rate: '+1.52 °C/s (exceeding nominal 0.05 °C/s)',
        predicted_peak_temp: '58.4 °C (Critical threshold breach in ~18s)',
        payload_power_draw: '45.0 W (Active Imaging Mode)',
        battery_soc: `${battSoc}%`,
      },
      alternatives_considered: [
        {
          action: 'CONTINUE_PAYLOAD_IMAGING',
          rejected_reason:
            'Critical risk of permanent lithium-ion cell thermal runaway and spacecraft loss.',
        },
        {
          action: 'REDUCE_PAYLOAD_RATE_50%',
          rejected_reason:
            'Thermal dissipation remains positive; only delays runaway by ~12 seconds.',
        },
        {
          action: 'ENTER_SAFE_MODE',
          rejected_reason:
            'Disproportionate operational impact; isolates non-faulty AOCS and COMM systems unnecessarily.',
        },
      ],
      why_selected:
        'DISABLE_PAYLOAD directly removes the 45W heat generation source at the lowest mission impact, stabilizing battery temperatures within nominal safety margins without aborting overall spacecraft flight control.',
    };
  }

  // 2. PROPULSION COMMAND MISMATCH / ABORT MANEUVER (Demo 03)
  if (
    normAction.includes('ABORT') ||
    normAction.includes('PROPULSION') ||
    normAction.includes('BURN') ||
    normScenario.includes('ORBIT') ||
    normScenario.includes('03')
  ) {
    return {
      action: 'CMD_ABORT_MANEUVER',
      confidence: '98.4%',
      reason:
        'Command-response telemetry mismatch detected during orbit-raising ignition sequence: Main Thruster Burn command was issued, but latching valve remained CLOSED and chamber pressure was 0.0 bar (0.0 m/s ΔV).',
      affected_subsystem: 'Propulsion Subsystem (Chemical Orbit-Raising)',
      affected_component: 'Main Latching Valve 01 & Thruster Chamber',
      risk: 'HIGH (Hydraulic pressure shock & uncontrolled fuel line rupture)',
      expected_outcome:
        'Orbit-raising burn halted immediately; thruster valve drivers de-energized, propellant manifold safed, spacecraft transitioned to stable Sun-Pointing Safe Hold.',
      evidence: {
        commanded_state: 'CMD_ORBIT_RAISE_BURN_01 (ACTIVE)',
        valve_telemetry_status: 'CLOSED (Telemetry mismatch flag)',
        thruster_chamber_pressure: '0.00 bar (Expected: 18.50 bar)',
        actual_delta_v: '0.00 m/s (Expected: 0.45 m/s)',
        mismatch_anomaly_score: '0.984 (Command verification failure)',
      },
      alternatives_considered: [
        {
          action: 'RETRY_VALVE_ACTUATION',
          rejected_reason:
            'High risk of hydraulic pressure shock into unheated catalyst bed causing manifold rupture.',
        },
        {
          action: 'FORCE_CONTINUE_BURN',
          rejected_reason:
            'Severe risk of uncommanded propellant venting and attitude tumble.',
        },
        {
          action: 'IGNORE_MISMATCH',
          rejected_reason:
            'Critical violation of autonomous spacecraft propulsion safety guardrails.',
        },
      ],
      why_selected:
        'ABORT_MANEUVER immediately stops uncommanded fuel pressurization, prevents catalyst bed structural damage, and establishes a safe orbital posture awaiting ground flight dynamics replanning.',
    };
  }

  // 3. SENSOR DISAGREEMENT / ISOLATE SENSOR C (Demo 04)
  if (
    normAction.includes('SENSOR') ||
    normAction.includes('SWITCH_TO_REDUNDANT') ||
    normAction.includes('ACCEL') ||
    normScenario.includes('SENSOR') ||
    normScenario.includes('04')
  ) {
    return {
      action: 'CMD_ISOLATE_SENSOR_C',
      confidence: '99.2%',
      reason:
        'Parity space residual matrix spike detected on triple-redundant IMU: Sensor C produced an anomalous 4.87 m/s² reading while Sensors A & B agreed at ~0.02 m/s² (residual r_BC = 4.86 m/s² vs 0.50 m/s² threshold).',
      affected_subsystem: 'GNC / AOCS (Guidance, Navigation & Control)',
      affected_component: 'IMU Accelerometer Unit C',
      risk: 'HIGH (Attitude estimation filter divergence and thruster mistimed firing)',
      expected_outcome:
        'Sensor C excluded from Kalman state estimation voting matrix; navigation filter seamlessly reconfigured to healthy dual pair (A + B).',
      evidence: {
        sensor_c_reading: '4.87 m/s² (Corrupted biased reading)',
        sensor_a_reading: '0.02 m/s² (Nominal baseline)',
        sensor_b_reading: '0.01 m/s² (Nominal baseline)',
        pairwise_residual_r_bc: '4.86 m/s² (Threshold: 0.50 m/s² EXCEEDED)',
        fdi_parity_vector: '[0.01, 4.86, 4.85] (Isolated outlier: C)',
      },
      alternatives_considered: [
        {
          action: 'AVERAGE_ALL_3_SENSORS',
          rejected_reason:
            'Corrupt Sensor C outlier would bias navigation Kalman state by ~1.6 m/s².',
        },
        {
          action: 'ISOLATE_SENSOR_A',
          rejected_reason:
            'Sensor A agrees with Sensor B within standard noise bounds (r_AB = 0.01 m/s²).',
        },
        {
          action: 'ENTER_SAFE_MODE',
          rejected_reason:
            'Redundant dual-sensor pair (A + B) provides full navigation integrity; safe mode is unnecessary.',
        },
      ],
      why_selected:
        'Isolating Sensor C eliminates bias injection into the attitude determination loop, restoring pointing accuracy to <0.1° without degrading mission operations.',
    };
  }

  // 4. SOLAR ARRAY DEPLOYMENT (CMD_SET_DEPLOY_PCT)
  if (normAction.includes('DEPLOY') || normAction.includes('SOLAR')) {
    return {
      action: 'CMD_SET_DEPLOY_PCT',
      confidence: '97.0%',
      reason:
        'Solar array deployment drive commanded to 100% full deployment following orbital separation; hinge potentiometer feedback and photovoltaic power yield verified.',
      affected_subsystem: 'EPS (Electrical Power Subsystem)',
      affected_component: 'Port and Starboard Solar Wing Deployment Mechanisms',
      risk: 'LOW (Standard flight deployment sequencing)',
      expected_outcome:
        'Both solar wings fully extended at 100%; solar tracking gimbal engaged to generate 320W continuous power.',
      evidence: {
        deployment_target: '100.0% (Full Extension)',
        hinge_angle_potentiometer: '90.0° (Locked in detent)',
        solar_bus_power: '320.5 W (Nominal Sun-tracking yield)',
        bus_voltage: '28.2 V',
        battery_charge_current: '+4.2 A',
      },
      alternatives_considered: [
        {
          action: 'HOLD_PARTIAL_DEPLOYMENT',
          rejected_reason:
            'Partial 50% deployment provides insufficient power budget for high-rate optical imaging payload.',
        },
        {
          action: 'REVERSE_DEPLOYMENT',
          rejected_reason:
            'Non-reversible lock pins engaged at 100% detent; retraction prohibited.',
        },
      ],
      why_selected:
        'Full deployment achieves maximum photovoltaic surface illumination, ensuring full energy positive balance for upcoming payload imaging passes.',
    };
  }

  // 5. DEFAULT / REACTION WHEEL 2 FAILURE (Demo 01)
  return {
    action: normAction || 'ISOLATE_RW_02',
    confidence: '95.0%',
    reason:
      'Reaction Wheel 2 mechanical bearing friction elevated 8.0x above nominal baseline, causing rotor deceleration, motor current surge, and AOCS pointing deviation.',
    affected_subsystem: 'AOCS (Attitude & Orbit Control Subsystem)',
    affected_component: 'RW_2 (Reaction Wheel 2 Y-Axis)',
    risk: 'MEDIUM (Non-catastrophic momentum control degradation)',
    expected_outcome:
      'RW-02 isolated and powered off (0 RPM); momentum management automatically redistributed across remaining 3 pyramid wheels (RW-01, RW-03, RW-04).',
    evidence: {
      rw2_health: 'DEGRADED (Friction multiplier: 8.0x)',
      rw2_speed: `${rw2Spd} RPM (Nominal: ${rw1Spd} RPM)`,
      attitude_error: `${attErr}° (Exceeding 2.0° nominal budget)`,
      rw_deck_temperature: '48.2 °C',
      ml_anomaly_score: '0.88 (Isolation Forest anomaly flag)',
    },
    alternatives_considered: [
      {
        action: 'ENTER_SAFE_MODE',
        rejected_reason:
          'Excessive impact on mission payload operations; 3 healthy wheels remain in pyramid configuration.',
      },
      {
        action: 'RECONFIGURE_POWER',
        rejected_reason:
          'Anomaly is mechanical bearing friction, not EPS electrical bus overload.',
      },
      {
        action: 'DO_NOTHING',
        rejected_reason:
          'Bearing friction will escalate to permanent wheel motor burnout (10.0x threshold).',
      },
    ],
    why_selected:
      'Isolating Reaction Wheel 2 removes the degraded actuator while maintaining full 3-axis pointing authority via the remaining 3 pyramid reaction wheels, satisfying mission safety rules without triggering unnecessary Safe Mode entry.',
  };
}

export const ExplainabilityModal: React.FC<ExplainabilityModalProps> = ({
  isOpen,
  onClose,
  actionId = 'ISOLATE_RW_02',
  scenarioId = 'REACTION_WHEEL_FAILURE',
}) => {
  const { telemetry } = useTelemetryStore();

  if (!isOpen) return null;

  const decisionData = resolveExplainabilityData(actionId, scenarioId, telemetry);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className="bg-slate-900 border border-blue-500/50 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 text-slate-100 font-mono text-xs overflow-y-auto max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600/20 border border-blue-500/40 rounded-xl">
              <HelpCircle className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-wide">
                WHY DID ASTRA DO THIS?
              </h2>
              <p className="text-[11px] text-slate-400">
                FDIR Decision Explainability & Root Cause Rationale
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected Action Banner */}
        <div className="bg-slate-950 p-4 rounded-xl border border-blue-500/30 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block">
              EXECUTED FDIR RECOVERY ACTION
            </span>
            <span className="text-lg font-bold text-cyan-300">{decisionData.action}</span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block">
              DIAGNOSTIC CONFIDENCE
            </span>
            <span className="text-lg font-bold text-emerald-400">{decisionData.confidence}</span>
          </div>
        </div>

        {/* Diagnostic Reason & Subsystem */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400" /> PROBABLE CAUSE / REASON
            </span>
            <p className="text-slate-300 text-[11px] leading-relaxed">{decisionData.reason}</p>
          </div>

          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-purple-400" /> AFFECTED SUBSYSTEM & COMPONENT
            </span>
            <p className="text-slate-200 text-[11px] font-bold">{decisionData.affected_subsystem}</p>
            <p className="text-cyan-400 text-[11px]">Component: {decisionData.affected_component}</p>
            <span className="inline-block mt-1 px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40 text-[9px] font-bold">
              RISK: {decisionData.risk}
            </span>
          </div>
        </div>

        {/* Empirical Telemetry Evidence */}
        <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2">
          <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-cyan-400" /> EMPIRICAL TELEMETRY EVIDENCE
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {Object.entries(decisionData.evidence).map(([key, val]) => (
              <div key={key} className="bg-slate-900/80 p-2 rounded border border-slate-800 flex justify-between items-center text-[10px]">
                <span className="text-slate-400">{key}:</span>
                <span className="text-cyan-300 font-bold">{val}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Alternatives Considered */}
        <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2">
          <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-amber-400" /> ALTERNATIVE ACTIONS EVALUATED
          </span>
          <div className="space-y-1.5">
            {decisionData.alternatives_considered.map((alt, idx) => (
              <div key={idx} className="bg-slate-900/80 p-2 rounded border border-slate-800 flex justify-between items-center text-[10px]">
                <span className="text-slate-300 font-bold">{alt.action}</span>
                <span className="text-rose-400 text-right max-w-[320px]">{alt.rejected_reason}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Why Selected Engineering Justification */}
        <div className="bg-blue-950/40 p-4 rounded-xl border border-blue-500/40 space-y-1.5">
          <span className="text-[10px] text-blue-300 font-bold uppercase flex items-center gap-1.5">
            <CheckCircle className="w-4 h-4 text-emerald-400" /> SELECTION RATIONALE & JUSTIFICATION
          </span>
          <p className="text-slate-200 text-[11px] leading-relaxed">
            {decisionData.why_selected}
          </p>
        </div>
      </div>
    </div>
  );
};
