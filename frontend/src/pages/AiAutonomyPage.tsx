import React, { useState, useEffect } from 'react';
import {
  Brain,
  Zap,
  CheckCircle2,
  Activity,
  Flame,
  ShieldCheck,
  Wrench,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Send,
  Sliders,
  Clock,
  Sun,
  Snowflake,
  Battery,
  Terminal,
  Eye,
  Shield,
  Radio,
  Radar,
  RefreshCw,
} from 'lucide-react';

export interface SimpleFault {
  id: string;
  name: string;
  subsystem: string;
  icon: any;
  severity: 'EMERGENCY' | 'CRITICAL' | 'WARNING';
  sensorName: string;
  normalValue: number;
  faultValue: number;
  unit: string;
  aiConfidence: number;
  rootCause: string;
  safetyCheck: string[];
  fixSteps: {
    title: string;
    description: string;
    subsystem: string;
    command: string;
  }[];
  tasksAssigned: {
    target: string;
    action: string;
  }[];
  restoredValue: number;
}

export interface PredictedAnomaly {
  id: string;
  title: string;
  subsystem: string;
  timeRemainingSeconds: number;
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  icon: any;
  aiPredictionReason: string;
  proactiveFix: string;
  targetCommand: string;
  commandHex: string;
  status: 'PREDICTED' | 'PREVENTING' | 'PREVENTED';
  telemetryProof?: string;
  impactAvoided?: string;
  downtimeSavedMin?: number;
  resolvedAt?: string;
}

const FAULT_LIST: SimpleFault[] = [
  {
    id: 'rw_vibration',
    name: 'Reaction Wheel Bearing Friction',
    subsystem: 'AOCS (Attitude & Orbit Control)',
    icon: RotateCcw,
    severity: 'CRITICAL',
    sensorName: 'Wheel #3 Vibration',
    normalValue: 0.01,
    faultValue: 0.18,
    unit: 'g RMS',
    aiConfidence: 98.6,
    rootCause: 'Mechanical friction and lubricant micro-breakdown in Wheel #3 bearing.',
    safetyCheck: ['Spacecraft Pointing Safe', 'Power Budget Nominal', 'Backup Wheel RW4 Available'],
    fixSteps: [
      {
        title: '1. Spin Down Wheel #3',
        description: 'Command Wheel #3 motor to coast and reduce vibration harmonics.',
        subsystem: 'AOCS',
        command: 'TC_ADCS_RW3_DISABLE (0x4A12)',
      },
      {
        title: '2. Activate Magnetic Coils',
        description: 'Use Earth magnetic field coils (MTQ) to bleed excess angular momentum.',
        subsystem: 'AOCS',
        command: 'TC_ADCS_MTQ_DESAT_ENABLE (0x4A88)',
      },
      {
        title: '3. Engage Backup Wheel #4',
        description: 'Spin up pyramid backup wheel to restore full 3-axis orientation control.',
        subsystem: 'AOCS',
        command: 'TC_ADCS_RW4_SPINUP (0x4B01)',
      },
      {
        title: '4. Confirm Pointing Lock',
        description: 'Verify star tracker lock and attitude error < 0.012 degrees.',
        subsystem: 'AOCS',
        command: 'TC_ADCS_VERIFY_LOCK (0x4C90)',
      },
    ],
    tasksAssigned: [
      { target: 'AOCS Estimator', action: 'Re-configure control matrix to 4-wheel pyramid mode' },
      { target: 'EPS Power', action: 'Divert motor power from RW3 to backup RW4' },
      { target: 'TCS Thermal', action: 'Enable radiator heat pipe loop for wheel deck cooling' },
    ],
    restoredValue: 0.01,
  },
  {
    id: 'battery_heat',
    name: 'Battery Cell #2 Overheating',
    subsystem: 'EPS (Electrical Power System)',
    icon: Flame,
    severity: 'EMERGENCY',
    sensorName: 'Battery Cell #2 Temp',
    normalValue: 21.5,
    faultValue: 54.2,
    unit: '°C',
    aiConfidence: 99.4,
    rootCause: 'High power draw causing localized resistance heating in Battery Pack 1.',
    safetyCheck: ['Battery Temp < 60°C Limit', 'Payload Disconnect Ready', 'Thermal Cooler Functional'],
    fixSteps: [
      {
        title: '1. Shed Heavy Payload Power',
        description: 'Immediately cut 240W radar payload draw to stop heat buildup.',
        subsystem: 'EPS',
        command: 'TC_EPS_SHED_PAYLOAD (0x2A05)',
      },
      {
        title: '2. Switch Charger to Trickle',
        description: 'Clamp solar charger current to 2.0A trickle charge to cool cells.',
        subsystem: 'EPS',
        command: 'TC_EPS_SET_CHARGER_TRICKLE (0x2B18)',
      },
      {
        title: '3. Engage Thermo Electric Cooler',
        description: 'Direct maximum cold-plate cooling directly to Battery Pack 1.',
        subsystem: 'TCS',
        command: 'TC_TCS_TEC_ENGAGE_MAX (0x3D40)',
      },
      {
        title: '4. Verify Thermal Recovery',
        description: 'Monitor cooling slope until cell temperature drops below 35°C.',
        subsystem: 'EPS',
        command: 'TC_EPS_VERIFY_THERMAL_SAFE (0x2E99)',
      },
    ],
    tasksAssigned: [
      { target: 'EPS Grid', action: 'Disconnect Battery String #1 and isolate Cell #2' },
      { target: 'TCS Cooling', action: 'Open radiator louvers and run thermo-electric cooler' },
      { target: 'Mission Scheduler', action: 'Pause high-power radar scans for 2 orbits' },
    ],
    restoredValue: 24.1,
  },
  {
    id: 'gyro_bias',
    name: 'Gyroscope Sensor Drift Mismatch',
    subsystem: 'GNC (Guidance & Navigation)',
    icon: Activity,
    severity: 'WARNING',
    sensorName: 'Gyro Z-Axis Drift',
    normalValue: 0.001,
    faultValue: 0.089,
    unit: '°/s',
    aiConfidence: 97.8,
    rootCause: 'Thermal gradient expansion in optical gyroscope bench causing zero-rate drift.',
    safetyCheck: ['Star Tracker Tracking 8 Stars', 'Sun Sensor Pointing Valid', 'Kalman Filter Stable'],
    fixSteps: [
      {
        title: '1. Cross-Check with Star Tracker',
        description: 'Compare gyro rates with absolute optical quaternion from Star Tracker 1.',
        subsystem: 'GNC',
        command: 'TC_GNC_CROSS_CALIBRATE (0x4D01)',
      },
      {
        title: '2. Run AI Bias Kalman Estimator',
        description: 'Run real-time algorithm to calculate exact drift offset angle.',
        subsystem: 'GNC',
        command: 'TC_GNC_ESTIMATE_BIAS (0x4D55)',
      },
      {
        title: '3. Adjust Gyro Heater Temp',
        description: 'Stabilize optical bench heater to eliminate phase shift.',
        subsystem: 'TCS',
        command: 'TC_TCS_GYRO_HEATER_ADJUST (0x3C10)',
      },
      {
        title: '4. Apply Bias Offset & Restore',
        description: 'Apply calculated bias offset to restore 100% gyro navigation precision.',
        subsystem: 'GNC',
        command: 'TC_GNC_APPLY_BIAS_OFFSET (0x4E02)',
      },
    ],
    tasksAssigned: [
      { target: 'GNC Estimator', action: 'Update Kalman filter gyro bias correction vector' },
      { target: 'TCS Thermal', action: 'Adjust gyro bench precision heater setpoint' },
    ],
    restoredValue: 0.001,
  },
  {
    id: 'bus_short',
    name: 'Power Bus Voltage Dip (Short Circuit)',
    subsystem: 'EPS (Power Grid)',
    icon: Zap,
    severity: 'EMERGENCY',
    sensorName: 'Bus-B Rail Voltage',
    normalValue: 28.1,
    faultValue: 22.4,
    unit: 'V',
    aiConfidence: 99.8,
    rootCause: 'Single event radiation latch-up on secondary heater distribution switch.',
    safetyCheck: ['Bus Voltage > 20V Emergency Minimum', 'Primary Bus-A Isolated', 'Auto Trip Active'],
    fixSteps: [
      {
        title: '1. Trip Breaker on Short Circuit',
        description: 'Open solid-state power switch within 800ms to isolate the short circuit.',
        subsystem: 'EPS',
        command: 'TC_EPS_SSPS4_TRIP_OPEN (0x2804)',
      },
      {
        title: '2. Reroute Power to Redundant Bus',
        description: 'Close cross-tie switch to supply clean 28V power from Bus-A.',
        subsystem: 'EPS',
        command: 'TC_EPS_CROSS_TIE_ENABLE (0x2890)',
      },
      {
        title: '3. Power Cycle Affected Module',
        description: 'Perform 2-second power reset to clear radiation latch-up state.',
        subsystem: 'EPS',
        command: 'TC_EPS_PDU_COLD_RESET (0x2910)',
      },
      {
        title: '4. Verify 28.1V Power Grid Restored',
        description: 'Confirm voltage level back to 28.1V and overall current stable.',
        subsystem: 'EPS',
        command: 'TC_EPS_VERIFY_BUS_B (0x2F00)',
      },
    ],
    tasksAssigned: [
      { target: 'EPS Switchgear', action: 'Open SSPS-04 breaker and route power via Bus-A' },
      { target: 'OBDH Avionics', action: 'Restart power monitoring telemetry daemon' },
    ],
    restoredValue: 28.1,
  },
];

// Rich Database of Realistic Predictive Orbital Hazards
const HAZARD_POOL: Omit<PredictedAnomaly, 'status'>[] = [
  {
    id: 'pred_thruster_freeze',
    title: 'Thruster #2 Fuel Line Freezing Hazard',
    subsystem: 'PROPULSION / TCS',
    timeRemainingSeconds: 380,
    riskLevel: 'HIGH',
    icon: Snowflake,
    aiPredictionReason: 'Thermal trajectory model predicts line temp dropping below -12°C during deep space shadow.',
    proactiveFix: 'Pre-heat Thruster #2 valve line to +15°C prior to eclipse entry.',
    targetCommand: 'TC_TCS_PREHEAT_THRUSTER_2',
    commandHex: 'TC_TCS_0x3F22',
    telemetryProof: 'Valve Line Temp pre-heated to +15.4°C (Safe Margin: +27.4°C over -12.0°C freeze point)',
    impactAvoided: 'Prevented propellant crystallization, valve lockup, and orbit-raising delay.',
    downtimeSavedMin: 45,
  },
  {
    id: 'pred_solar_strain',
    title: 'Solar Panel Thermal Expansion Strain',
    subsystem: 'EPS / SADM',
    timeRemainingSeconds: 840,
    riskLevel: 'MEDIUM',
    icon: Sun,
    aiPredictionReason: 'Rapid +140°C thermal gradient predicted when exiting Earth shadow at 12:44 UTC.',
    proactiveFix: 'Pre-adjust SADM gimbal angle by +3.5° to relieve mechanical expansion torque.',
    targetCommand: 'TC_SADM_PRE_ADJUST_ANGLE',
    commandHex: 'TC_SADM_0x5B10',
    telemetryProof: 'SADM offset set to +3.5°; mechanical root torque reduced by 84% during sunrise shock.',
    impactAvoided: 'Averted gimbal gear backlash wear and attitude pointing perturbations.',
    downtimeSavedMin: 30,
  },
  {
    id: 'pred_battery_dip',
    title: 'Extended Eclipse Battery Depletion',
    subsystem: 'EPS POWER',
    timeRemainingSeconds: 1320,
    riskLevel: 'HIGH',
    icon: Battery,
    aiPredictionReason: 'Battery State of Charge (SoC) projected to drop to 42% during South Pole eclipse pass.',
    proactiveFix: 'Top off battery reserve to 98% and pre-disable non-essential telemetry beacon.',
    targetCommand: 'TC_EPS_PRECHARGE_BUFFER',
    commandHex: 'TC_EPS_0x2C40',
    telemetryProof: 'Battery SoC topped to 98.6%; eclipse exit reserve held safely at 68.2% (Nominal: >50%).',
    impactAvoided: 'Prevented emergency load-shedding and science payload interruption.',
    downtimeSavedMin: 60,
  },
  {
    id: 'pred_rw3_friction',
    title: 'Reaction Wheel #3 Lubricant Redistribution',
    subsystem: 'AOCS / ACTUATOR',
    timeRemainingSeconds: 1980,
    riskLevel: 'MEDIUM',
    icon: RotateCcw,
    aiPredictionReason: 'Bearing cage micro-friction trending upward (+0.04 N·m) from sustained 2000 RPM dwell.',
    proactiveFix: 'Execute 120-second sinusoidal wheel speed oscillation to re-wet bearing race.',
    targetCommand: 'TC_AOCS_RW_LUBRICANT_CYCLE',
    commandHex: 'TC_AOCS_0x4A77',
    telemetryProof: 'Bearing friction coefficient restored to nominal 0.008 N·m; rotor temp stable at 24.1°C.',
    impactAvoided: 'Prevented irreversible bearing wear and attitude jitter during high-res imaging pass.',
    downtimeSavedMin: 90,
  },
  {
    id: 'pred_payload_saa',
    title: 'South Atlantic Anomaly (SAA) Radiation Prep',
    subsystem: 'PAYLOAD / OBDH',
    timeRemainingSeconds: 2450,
    riskLevel: 'HIGH',
    icon: Radar,
    aiPredictionReason: 'Proton flux forecast indicates 100x cosmic ray strike density at SAA intersection in 41 mins.',
    proactiveFix: 'Switch optical CMOS sensor to low-noise safe bias and enable memory EDAC scrub.',
    targetCommand: 'TC_PLD_ENTER_SAA_SAFE_BIAS',
    commandHex: 'TC_PLD_0x8E12',
    telemetryProof: 'Sensor bias clamped to 1.8V; Single Event Upset (SEU) scrubbing frequency doubled.',
    impactAvoided: 'Eliminated detector latch-up risk and corrupted pixel hot-spot burns.',
    downtimeSavedMin: 120,
  },
  {
    id: 'pred_star_tracker_glint',
    title: 'Solar Stray Light Glint on Star Tracker 1',
    subsystem: 'AOCS / NAVIGATION',
    timeRemainingSeconds: 3100,
    riskLevel: 'LOW',
    icon: Eye,
    aiPredictionReason: 'Orbit geometry will place Sun within 18° of optical baffle edge during orbital sunrise.',
    proactiveFix: 'Autonomous primary navigation handoff to Optical Head Unit 2 with zero attitude lag.',
    targetCommand: 'TC_AOCS_HANDOFF_STR2',
    commandHex: 'TC_AOCS_0x4E99',
    telemetryProof: 'STR-2 tracking 12 stars with 4.2 arcsec accuracy; STR-1 gracefully blinded and masked.',
    impactAvoided: 'Maintained continuous 0.005° pointing knowledge without Kalman filter reset.',
    downtimeSavedMin: 25,
  },
  {
    id: 'pred_transponder_temp',
    title: 'S-Band Transponder Post-Pass Cool-Down',
    subsystem: 'TT&C / RF',
    timeRemainingSeconds: 3850,
    riskLevel: 'MEDIUM',
    icon: Radio,
    aiPredictionReason: 'High-power 10W X-Band downlink pass will push transponder amplifier to 48.0°C.',
    proactiveFix: 'Pre-cool RF heat-pipe saddle and pre-stage secondary radiator loop.',
    targetCommand: 'TC_TTC_PRESTAGE_COOLING',
    commandHex: 'TC_TTC_0x6A33',
    telemetryProof: 'RF amplifier temperature capped at 36.8°C; RF transmission spectral purity 100%.',
    impactAvoided: 'Prevented thermal RF power back-off and carrier phase jitter.',
    downtimeSavedMin: 40,
  },
];

export const AiAutonomyPage: React.FC = () => {
  const [selectedFaultId, setSelectedFaultId] = useState<string>('rw_vibration');
  const [activeStep, setActiveStep] = useState<number>(4);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  // Dynamic Live Sensor Values
  const [liveSensorValue, setLiveSensorValue] = useState<number>(0.18);
  const [telecommandLogs, setTelecommandLogs] = useState<string[]>([]);

  // Upcoming Predicted State — Live Queue
  const [upcomingList, setUpcomingList] = useState<PredictedAnomaly[]>(() =>
    HAZARD_POOL.slice(0, 3).map((h) => ({ ...h, status: 'PREDICTED' }))
  );
  const [preventedHistory, setPreventedHistory] = useState<PredictedAnomaly[]>([]);
  const [nextHazardIndex, setNextHazardIndex] = useState<number>(3);
  const [isScanningOrbit, setIsScanningOrbit] = useState<boolean>(false);

  const currentFault = FAULT_LIST.find((f) => f.id === selectedFaultId) || FAULT_LIST[0];

  // Reset sensor value when fault changes
  useEffect(() => {
    setLiveSensorValue(currentFault.faultValue);
    setActiveStep(1);
  }, [selectedFaultId]);

  // Live Step Progress & Sensor Recovery Animation
  useEffect(() => {
    let interval: any = null;

    if (isPlaying) {
      interval = setInterval(() => {
        setActiveStep((prevStep) => {
          const nextStep = prevStep >= 6 ? 1 : prevStep + 1;

          // Calculate Dynamic Sensor Value as Step Advances!
          if (nextStep === 1) {
            setLiveSensorValue(currentFault.faultValue);
          } else if (nextStep === 4) {
            const midValue = (currentFault.faultValue + currentFault.restoredValue) / 2;
            setLiveSensorValue(Number(midValue.toFixed(3)));
          } else if (nextStep >= 5) {
            setLiveSensorValue(currentFault.restoredValue);
          }

          return nextStep;
        });
      }, 3200);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, currentFault]);

  // Real-Time Micro Telemetry Noise Waveform Ticker (state-only, no displayed waveform)
  useEffect(() => {
    // Live sensor value noise is applied via liveSensorValue directly
  }, [liveSensorValue, currentFault]);

  // Generate Real-Time Telecommand Logs
  useEffect(() => {
    const timestamp = new Date().toLocaleTimeString();
    let logMsg = '';

    if (activeStep === 1) {
      logMsg = `[${timestamp}] 🚨 ANOMALY DETECTED: ${currentFault.sensorName} at ${liveSensorValue} ${currentFault.unit}`;
    } else if (activeStep === 2) {
      logMsg = `[${timestamp}] 🧠 ROOT CAUSE ISOLATED: ${currentFault.aiConfidence}% confidence -> ${currentFault.rootCause}`;
    } else if (activeStep === 3) {
      logMsg = `[${timestamp}] 🛡️ SAFETY INVARIANTS: All ${currentFault.safetyCheck.length} flight rules PASS`;
    } else if (activeStep === 4) {
      logMsg = `[${timestamp}] ⚡ AUTONOMOUS FDIR: Executing ${currentFault.fixSteps[0].command}`;
    } else if (activeStep === 5) {
      logMsg = `[${timestamp}] 🛰️ SUBSYSTEM TASK: Closed-loop command verified by telemetry return`;
    } else if (activeStep === 6) {
      logMsg = `[${timestamp}] ✅ RECOVERY CONFIRMED: ${currentFault.sensorName} restored to ${liveSensorValue} ${currentFault.unit}`;
    }

    setTelecommandLogs((prev) => [logMsg, ...prev.slice(0, 14)]);
  }, [activeStep, selectedFaultId, liveSensorValue]);

  // Countdown timer for upcoming anomalies
  useEffect(() => {
    const timer = setInterval(() => {
      setUpcomingList((prev) =>
        prev.map((item) => {
          if (item.status === 'PREDICTED' && item.timeRemainingSeconds > 0) {
            return { ...item, timeRemainingSeconds: item.timeRemainingSeconds - 1 };
          }
          return item;
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleFaultSelect = (id: string) => {
    setSelectedFaultId(id);
  };

  const handleSimulateRecovery = () => {
    setActiveStep(1);
    setIsPlaying(false);
    setLiveSensorValue(currentFault.faultValue);

    setTimeout(() => setActiveStep(2), 1000);
    setTimeout(() => setActiveStep(3), 2200);
    setTimeout(() => {
      setActiveStep(4);
      setLiveSensorValue(Number(((currentFault.faultValue + currentFault.restoredValue) / 2).toFixed(3)));
    }, 3400);
    setTimeout(() => {
      setActiveStep(5);
      setLiveSensorValue(currentFault.restoredValue);
    }, 4800);
    setTimeout(() => {
      setActiveStep(6);
      setIsPlaying(true);
    }, 6200);
  };

  // Proactively prevent a single upcoming hazard
  const handlePreventUpcoming = (id: string) => {
    const target = upcomingList.find((item) => item.id === id);
    if (!target) return;

    const timeStr = new Date().toLocaleTimeString();

    // 1. Mark as PREVENTING
    setUpcomingList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'PREVENTING' } : item))
    );

    // 2. Stream telecommand uplink
    setTelecommandLogs((prev) => [
      `[${timeStr}] ⚡ PROACTIVE UPLINK: ${target.targetCommand} (${target.commandHex}) dispatched to spacecraft`,
      ...prev.slice(0, 14),
    ]);

    // 3. Mark as PREVENTED with empirical proof
    setTimeout(() => {
      const resolvedItem: PredictedAnomaly = {
        ...target,
        status: 'PREVENTED',
        resolvedAt: timeStr,
      };

      setUpcomingList((prev) =>
        prev.map((item) => (item.id === id ? resolvedItem : item))
      );
      setPreventedHistory((prev) => [resolvedItem, ...prev]);

      setTelecommandLogs((prev) => [
        `[${new Date().toLocaleTimeString()}] ✅ PROACTIVE RESOLUTION CONFIRMED: ${target.title} prevented before occurrence.`,
        ...prev.slice(0, 14),
      ]);

      // 4. Dynamically rotate in a NEW upcoming hazard after 4 seconds so the prediction stream remains live!
      setTimeout(() => {
        setUpcomingList((current) => {
          // If this prevented item is still in current list, replace it with next hazard from pool
          const nextPoolItem = HAZARD_POOL[nextHazardIndex % HAZARD_POOL.length];
          setNextHazardIndex((idx) => idx + 1);

          return current.map((item) =>
            item.id === id
              ? {
                  ...nextPoolItem,
                  id: `${nextPoolItem.id}_${Date.now()}`,
                  timeRemainingSeconds: Math.floor(Math.random() * 600) + 600,
                  status: 'PREDICTED',
                }
              : item
          );
        });
      }, 4000);
    }, 1500);
  };

  // Proactively mitigate ALL predicted hazards
  const handlePreventAll = () => {
    upcomingList.forEach((item) => {
      if (item.status === 'PREDICTED') {
        handlePreventUpcoming(item.id);
      }
    });
  };

  // Scan Next Orbit for newly projected hazards
  const handleScanNextOrbit = () => {
    setIsScanningOrbit(true);
    setTelecommandLogs((prev) => [
      `[${new Date().toLocaleTimeString()}] 🛰️ ORBITAL TRAJECTORY SCAN: Propagating thermal and power envelopes for Orbit #1482...`,
      ...prev.slice(0, 14),
    ]);

    setTimeout(() => {
      setIsScanningOrbit(false);
      // Introduce 3 fresh forward-orbit predictions
      const p1 = HAZARD_POOL[(nextHazardIndex) % HAZARD_POOL.length];
      const p2 = HAZARD_POOL[(nextHazardIndex + 1) % HAZARD_POOL.length];
      const p3 = HAZARD_POOL[(nextHazardIndex + 2) % HAZARD_POOL.length];
      setNextHazardIndex((idx) => idx + 3);

      setUpcomingList([
        { ...p1, id: `${p1.id}_${Date.now()}`, timeRemainingSeconds: 520, status: 'PREDICTED' },
        { ...p2, id: `${p2.id}_${Date.now() + 1}`, timeRemainingSeconds: 1140, status: 'PREDICTED' },
        { ...p3, id: `${p3.id}_${Date.now() + 2}`, timeRemainingSeconds: 1860, status: 'PREDICTED' },
      ]);

      setTelecommandLogs((prev) => [
        `[${new Date().toLocaleTimeString()}] 🔍 3 NEW ORBITAL HAZARDS FORECASTED for next pass. Telemetry guardrails armed.`,
        ...prev.slice(0, 14),
      ]);
    }, 1800);
  };

  const formatTime = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `T-${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6 font-sans select-none pb-12">
      {/* 🚀 Header — Authentic NASA / ISRO Flight Operations Aesthetics */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xl font-mono text-xs text-slate-100">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-400/50 rounded-2xl shadow-[0_0_20px_rgba(6,182,212,0.3)]">
            <Brain className="w-7 h-7 text-cyan-300 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-slate-100 tracking-wider">
                ASTRA AUTONOMOUS FLIGHT RESTORATION & PREDICTIVE FDIR CONSOLE
              </h1>
              <span className="text-[10px] font-bold text-cyan-300 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-500/40">
                LEVEL 4 AUTONOMY
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Closed-loop fault detection, empirical telemetry isolation, and proactive ahead-of-time failure prevention.
            </p>
          </div>
        </div>

        {/* Real-time Status Badges */}
        <div className="flex items-center gap-3">
          <div className="bg-slate-950 p-2 rounded-xl border border-slate-800 flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <div>
              <span className="text-[9px] text-slate-500 block">FLIGHT INTEGRITY</span>
              <span className="text-emerald-400 font-bold text-xs">100% IN-ENVELOPE</span>
            </div>
          </div>
          <div className="bg-slate-950 p-2 rounded-xl border border-slate-800 flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            <div>
              <span className="text-[9px] text-slate-500 block">FDIR LATENCY</span>
              <span className="text-cyan-300 font-bold text-xs">&lt; 850 ms</span>
            </div>
          </div>
        </div>
      </div>

      {/* 🔮 UPCOMING PREDICTED FAULTS & PROACTIVE AI PREVENTION (LIVE STREAM) */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-950 border border-indigo-500/40 rounded-xl">
              <Clock className="w-5 h-5 text-indigo-400 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
                UPCOMING PREDICTED HAZARDS & PROACTIVE PREVENTION
                <span className="text-[9px] font-bold text-indigo-300 bg-indigo-950 px-2 py-0.5 rounded border border-indigo-800">
                  REAL-TIME PREDICTIVE FDIR STREAM
                </span>
              </h2>
              <p className="text-[11px] text-slate-400 font-sans">
                Forecasting orbital thermal, power, and actuator dynamics to uplink mitigations <strong className="text-indigo-300">before</strong> failure occurs.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleScanNextOrbit}
              disabled={isScanningOrbit}
              className="flex items-center gap-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow"
              title="Forward-propagate orbit physics for next passes"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isScanningOrbit ? 'animate-spin' : ''}`} />
              <span>{isScanningOrbit ? 'SCANNING ORBIT...' : 'SCAN NEXT ORBIT'}</span>
            </button>

            <button
              onClick={handlePreventAll}
              className="flex items-center gap-1.5 bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold transition shadow shadow-indigo-950/50"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>PREVENT ALL HAZARDS</span>
            </button>

            <span className="text-xs font-bold text-emerald-400 bg-emerald-950 px-3 py-1.5 rounded-xl border border-emerald-800">
              0 MISSION DOWNTIME
            </span>
          </div>
        </div>

        {/* Live Grid of Predicted Hazards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {upcomingList.map((item) => {
            const IconComponent = item.icon;
            const isPrevented = item.status === 'PREVENTED';
            const isPreventing = item.status === 'PREVENTING';

            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-all space-y-3 flex flex-col justify-between ${
                  isPrevented
                    ? 'bg-emerald-950/30 border-emerald-500/60 text-slate-200 shadow-lg shadow-emerald-950/30 ring-1 ring-emerald-500/40'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                        <IconComponent className="w-4 h-4 text-cyan-400" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400">{item.subsystem}</span>
                    </div>

                    {isPrevented ? (
                      <span className="text-[9px] font-bold text-emerald-400 bg-emerald-950 px-2.5 py-1 rounded-full border border-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        PREVENTED BEFORE FAILURE
                      </span>
                    ) : (
                      <span className="text-[10px] font-black text-rose-400 bg-rose-950 px-2 py-0.5 rounded border border-rose-800 flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3 text-rose-400 animate-spin" />
                        {formatTime(item.timeRemainingSeconds)}
                      </span>
                    )}
                  </div>

                  <h3 className="text-xs font-bold text-slate-100">{item.title}</h3>

                  <p className="text-[10px] text-slate-400 leading-relaxed bg-slate-900/60 p-2.5 rounded-xl border border-slate-900">
                    <strong className="text-indigo-300">Predictive Warning:</strong> {item.aiPredictionReason}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-900">
                  <div className="text-[10px] text-slate-300">
                    <strong className="text-cyan-300">Proactive Fix:</strong> {item.proactiveFix}
                  </div>

                  {isPrevented ? (
                    <div className="bg-emerald-950/80 p-2.5 rounded-xl border border-emerald-600/70 text-[10px] text-emerald-200 space-y-1">
                      <div className="flex justify-between items-center font-bold text-emerald-300">
                        <span>⚡ UPLINK EXECUTED:</span>
                        <span className="font-mono bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 text-[9px] text-cyan-300">
                          {item.commandHex}
                        </span>
                      </div>
                      <p className="text-[9px] text-slate-300 leading-tight">
                        <strong>Telemetry Proof:</strong> {item.telemetryProof}
                      </p>
                      <p className="text-[9px] text-emerald-400 font-bold">
                        ✓ {item.impactAvoided}
                      </p>
                    </div>
                  ) : (
                    <button
                      onClick={() => handlePreventUpcoming(item.id)}
                      disabled={isPreventing}
                      className="w-full flex items-center justify-center gap-1.5 bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white p-2 rounded-xl text-[10px] font-bold transition shadow"
                    >
                      <Zap className={`w-3.5 h-3.5 ${isPreventing ? 'animate-spin' : ''}`} />
                      <span>{isPreventing ? 'UPLINKING PROACTIVE TELECOMMAND...' : 'PROACTIVELY PREVENT NOW'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Prevented History Counter & Audit Log */}
        {preventedHistory.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              {preventedHistory.length} ORBITAL HAZARDS PROACTIVELY MITIGATED THIS MISSION PASS
            </span>
            <span className="text-slate-500 font-mono text-[10px]">
              Cumulative Downtime Saved: <strong className="text-cyan-300">{preventedHistory.reduce((acc, h) => acc + (h.downtimeSavedMin || 30), 0)} minutes</strong>
            </span>
          </div>
        )}
      </div>

      {/* 🎯 FAULT SELECTOR CARDS */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-mono text-slate-400 px-1">
          <span className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-cyan-400" /> SELECT SATELLITE FAULT SCENARIO
          </span>
          <span>Click any card below to switch target fault scenario</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
          {FAULT_LIST.map((fault) => {
            const isSelected = fault.id === selectedFaultId;
            const IconComponent = fault.icon;

            return (
              <button
                key={fault.id}
                onClick={() => handleFaultSelect(fault.id)}
                className={`p-4 rounded-2xl text-left transition-all border space-y-2 flex flex-col justify-between ${
                  isSelected
                    ? 'bg-gradient-to-br from-cyan-950/90 via-slate-900 to-slate-950 border-cyan-400/90 shadow-[0_0_20px_rgba(6,182,212,0.3)] text-slate-100 ring-2 ring-cyan-500/60'
                    : 'bg-slate-900/70 border-slate-800/80 text-slate-400 hover:bg-slate-850 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
                    <IconComponent className="w-5 h-5 text-cyan-400" />
                  </div>
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                      fault.severity === 'EMERGENCY'
                        ? 'bg-rose-950 text-rose-300 border-rose-800'
                        : fault.severity === 'CRITICAL'
                        ? 'bg-amber-950 text-amber-300 border-amber-800'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {fault.severity}
                  </span>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-slate-100">{fault.name}</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">{fault.subsystem}</p>
                </div>

                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
                  <span className="text-slate-500">Spike Signal:</span>
                  <span className="font-bold text-rose-400">{fault.faultValue} {fault.unit}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ⚙️ 6-STEP LIVE AUTONOMOUS RESOLUTION PIPELINE */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-6 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold text-slate-100 tracking-wider uppercase">
              CLOSED-LOOP FAULT DIAGNOSIS & RECOVERY PIPELINE
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className={`p-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
                isPlaying
                  ? 'bg-amber-950 text-amber-300 border-amber-700'
                  : 'bg-emerald-950 text-emerald-300 border-emerald-700'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'PAUSE PIPELINE' : 'RESUME PIPELINE'}</span>
            </button>

            <button
              onClick={handleSimulateRecovery}
              className="p-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>TRIGGER RECOVERY DEMO</span>
            </button>
          </div>
        </div>

        {/* 6 Step Progress Tracker */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {[
            { num: 1, title: '1. SPIKE DETECT', desc: 'Anomaly Flagged' },
            { num: 2, title: '2. AI DIAGNOSE', desc: 'Root Cause Isolated' },
            { num: 3, title: '3. SAFETY CHECK', desc: 'Invariants Validated' },
            { num: 4, title: '4. AUTO-FIX', desc: 'Telecommand Dispatched' },
            { num: 5, title: '5. SATELLITE TASK', desc: 'Subsystems Coordinated' },
            { num: 6, title: '6. HEALTHY', desc: 'Nominal Restored' },
          ].map((step) => {
            const isDone = activeStep >= step.num;
            const isCurrent = activeStep === step.num;

            return (
              <div
                key={step.num}
                className={`p-3 rounded-xl border transition-all text-center space-y-1 ${
                  isCurrent
                    ? 'bg-cyan-950 border-cyan-400 text-cyan-300 ring-2 ring-cyan-500/40 shadow-lg'
                    : isDone
                    ? 'bg-slate-950/80 border-emerald-500/50 text-slate-300'
                    : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}
              >
                <div className="flex items-center justify-center gap-1 text-[11px] font-bold">
                  {isDone && !isCurrent ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : null}
                  <span>{step.title}</span>
                </div>
                <p className="text-[9px] text-slate-400">{step.desc}</p>
              </div>
            );
          })}
        </div>

        {/* 3 Interactive Deep-Dive Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Card 1: Sensor Signal & Anomaly Diagnosis */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex justify-between items-center border-b border-slate-900 pb-2">
              <span className="text-xs font-bold text-rose-400 uppercase flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-rose-400" /> 1. SENSOR ANOMALY SPIKE
              </span>
              <span className="text-[10px] text-rose-400 bg-rose-950 px-2 py-0.5 rounded border border-rose-800 font-bold">
                ALERT TRIGGERED
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400">Target Sensor: <strong className="text-slate-200">{currentFault.sensorName}</strong></div>
              <div className="flex justify-between items-center bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-400">Spike Reading:</span>
                <span className="text-lg font-bold text-rose-400 font-mono">
                  {currentFault.faultValue} {currentFault.unit}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-900 space-y-1.5">
              <div className="flex justify-between items-center text-xs font-bold text-indigo-300">
                <span className="flex items-center gap-1"><Brain className="w-3.5 h-3.5 text-indigo-400" /> 2. AI ROOT CAUSE</span>
                <span className="text-[10px] text-emerald-400">{currentFault.aiConfidence}% CONFIDENCE</span>
              </div>
              <p className="text-[11px] text-slate-300 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 leading-relaxed">
                {currentFault.rootCause}
              </p>
            </div>
          </div>

          {/* Card 2: Invariant Verification & Fix Steps */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex justify-between items-center border-b border-slate-900 pb-2">
              <span className="text-xs font-bold text-emerald-300 uppercase flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> 3. FLIGHT SAFETY INVARIANTS
              </span>
              <span className="text-[10px] text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800 font-bold">
                100% PASS
              </span>
            </div>

            <div className="space-y-1.5">
              {currentFault.safetyCheck.map((chk, i) => (
                <div key={i} className="flex items-center gap-2 text-[11px] text-slate-300 bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>{chk}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-900 space-y-1.5">
              <div className="flex justify-between items-center text-xs font-bold text-cyan-300">
                <span className="flex items-center gap-1"><Wrench className="w-3.5 h-3.5 text-cyan-400" /> 4. AUTO-FIX STEPS</span>
                <span className="text-[10px] text-cyan-400">{activeStep >= 5 ? 'COMPLETED' : 'IN PROGRESS'}</span>
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                {currentFault.fixSteps.map((step, idx) => (
                  <div key={idx} className="bg-slate-900 p-2 rounded-lg border border-slate-800 text-[10px] space-y-0.5">
                    <div className="font-bold text-slate-200 flex justify-between">
                      <span>{step.title}</span>
                      <span className="text-[9px] text-cyan-400 font-mono">{step.command}</span>
                    </div>
                    <p className="text-slate-400">{step.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Card 3: Tasks Dispatched & Restored Signal */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex justify-between items-center border-b border-slate-900 pb-2">
              <span className="text-xs font-bold text-indigo-300 uppercase flex items-center gap-1.5">
                <Send className="w-4 h-4 text-indigo-400" /> 5. HARDWARE TASKS
              </span>
              <span className="text-[10px] text-indigo-300 bg-indigo-950 px-2 py-0.5 rounded border border-indigo-800 font-bold">
                {activeStep >= 5 ? 'VERIFIED' : 'PENDING'}
              </span>
            </div>

            <div className="space-y-1.5">
              {currentFault.tasksAssigned.map((task, i) => (
                <div key={i} className="bg-slate-900 p-2 rounded-lg border border-slate-800 text-[10px] space-y-0.5">
                  <div className="font-bold text-indigo-300 flex justify-between">
                    <span>{task.target}</span>
                    <span className="text-emerald-400 text-[9px]">DONE</span>
                  </div>
                  <p className="text-slate-400">{task.action}</p>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-900 space-y-1.5">
              <div className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> 6. RESTORED TELEMETRY
              </div>
              <div className="bg-emerald-950/40 p-3 rounded-xl border border-emerald-500/50 flex items-center justify-between">
                <div>
                  <div className="text-[9px] text-emerald-300 font-bold">LIVE TELEMETRY:</div>
                  <div className="text-[11px] text-slate-300">{currentFault.sensorName}</div>
                </div>
                <div className="text-base font-black text-emerald-400 bg-emerald-950 px-2.5 py-1 rounded-lg border border-emerald-700 font-mono">
                  {liveSensorValue} {currentFault.unit}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Real-time Telecommand Log Stream */}
        <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300 border-b border-slate-900 pb-2">
            <span className="flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-emerald-400" /> REAL-TIME AUTONOMOUS TELECOMMAND STREAM
            </span>
            <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              DOWNLINK LIVE
            </span>
          </div>

          <div className="space-y-1.5 font-mono text-[11px] max-h-36 overflow-y-auto pr-1">
            {telecommandLogs.map((log, idx) => (
              <div key={idx} className="text-slate-300 leading-tight">
                {log}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
