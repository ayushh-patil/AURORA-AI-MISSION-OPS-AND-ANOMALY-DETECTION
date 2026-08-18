import React, { useState } from 'react';
import { TelemetryChart } from '../components/TelemetryChart';
import { StatusCard } from '../components/StatusCard';
import { Activity, Compass, Zap, Thermometer, Radio, Rocket, Camera, Filter } from 'lucide-react';
import { useTelemetryStore } from '../lib/useTelemetry';

export const TelemetryPage: React.FC = () => {
  const [selectedSubsystem, setSelectedSubsystem] = useState<string>('ALL');
  const { telemetry, history } = useTelemetryStore();

  const rw1Speed = telemetry?.rw1_speed ?? 1500;
  const rw3Speed = telemetry?.rw3_speed ?? 1500;
  const rw3Health = telemetry?.rw3_health || 'HEALTHY';
  const rwDeckTemp = telemetry?.rw_deck_temperature ?? 30.0;
  const busCurrent = telemetry?.bus_current ?? 0.0;
  const q0 = telemetry?.quaternion_w ?? 1.0;

  // Prepare dynamic chart datasets from rolling history
  const aocsChartData = history.map((pt) => ({
    timestamp: pt.timestamp,
    value: pt.rw1_speed,
    secondaryValue: pt.rw3_speed,
  }));

  const thermalChartData = history.map((pt) => ({
    timestamp: pt.timestamp,
    value: pt.rw_deck_temp,
    secondaryValue: pt.radiator_temp,
  }));

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide font-mono">TELEMETRY PROCESSING WORKSTATION</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time downlinked telemetry metrics from ASTRA-01 Digital Twin.
          </p>
        </div>

        {/* Subsystem Filter Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-950 p-1.5 rounded-lg border border-slate-800 text-xs font-mono">
          <Filter className="w-3.5 h-3.5 text-slate-500 ml-1.5" />
          {['ALL', 'AOCS', 'EPS', 'TCS', 'TT&C', 'PAYLOAD', 'PROPULSION'].map((sub) => (
            <button
              key={sub}
              onClick={() => setSelectedSubsystem(sub)}
              className={`px-2.5 py-1 rounded transition-colors ${
                selectedSubsystem === sub
                  ? 'bg-blue-600/30 text-blue-300 border border-blue-500/30 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {/* Parameter Cards Grid - filtered by selectedSubsystem */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(selectedSubsystem === 'ALL' || selectedSubsystem === 'AOCS') && (
          <StatusCard
            title="AOCS Quaternion q0"
            value={q0.toFixed(4)}
            status="NOMINAL"
            icon={Compass}
            subtext="Vector Scalar Component"
            isPlaceholder={false}
          />
        )}
        {(selectedSubsystem === 'ALL' || selectedSubsystem === 'AOCS') && (
          <StatusCard
            title="RW-3 RPM"
            value={Math.round(rw3Speed)}
            unit="RPM"
            status={rw3Health === 'HEALTHY' ? 'NOMINAL' : rw3Health === 'DEGRADED' ? 'WARNING' : 'ISOLATED'}
            icon={Compass}
            subtext={`Health: ${rw3Health}`}
            rangeMin={-6000}
            rangeMax={6000}
            currentNumeric={rw3Speed}
            isPlaceholder={false}
          />
        )}
        {(selectedSubsystem === 'ALL' || selectedSubsystem === 'TCS') && (
          <StatusCard
            title="TCS RW Deck Temp"
            value={rwDeckTemp.toFixed(1)}
            unit="°C"
            status={rwDeckTemp < 45 ? 'NOMINAL' : 'WARNING'}
            icon={Thermometer}
            subtext="Threshold Limit: 55.0°C"
            rangeMin={-20}
            rangeMax={70}
            currentNumeric={rwDeckTemp}
            isPlaceholder={false}
          />
        )}
        {(selectedSubsystem === 'ALL' || selectedSubsystem === 'EPS') && (
          <StatusCard
            title="EPS Bus Current"
            value={busCurrent.toFixed(1)}
            unit="A"
            status="NOMINAL"
            icon={Zap}
            subtext="28V Power Distribution Rail"
            rangeMin={0}
            rangeMax={30}
            currentNumeric={busCurrent}
            isPlaceholder={false}
          />
        )}
        {(selectedSubsystem === 'TT&C') && (
          <StatusCard
            title="TT&C RSSI"
            value={Math.round(telemetry?.signal_strength ?? -84)}
            unit="dBm"
            status={telemetry?.ground_station_visible ? 'NOMINAL' : 'INACTIVE'}
            icon={Radio}
            subtext={`SNR: ${(telemetry?.snr ?? 15).toFixed(1)} dB`}
            isPlaceholder={false}
          />
        )}
        {(selectedSubsystem === 'PROPULSION') && (
          <StatusCard
            title="Fuel Remaining"
            value={(telemetry?.fuel_remaining ?? 12).toFixed(2)}
            unit="kg"
            status="NOMINAL"
            icon={Rocket}
            subtext={`Pressure: ${(telemetry?.fuel_pressure ?? 30).toFixed(1)} bar`}
            isPlaceholder={false}
          />
        )}
        {(selectedSubsystem === 'PAYLOAD') && (
          <StatusCard
            title="Payload Power Draw"
            value={Math.round(telemetry?.payload_power ?? 0)}
            unit="W"
            status="NOMINAL"
            icon={Camera}
            subtext={`State: ${telemetry?.payload_status || 'OFF'}`}
            isPlaceholder={false}
          />
        )}
      </div>

      {/* Main Time-Series Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TelemetryChart
          title="AOCS Reaction Wheel Speeds (RW1 vs RW3)"
          metricName="RW1 Speed (RPM)"
          secondaryMetricName="RW3 Speed (RPM)"
          unit="RPM"
          data={aocsChartData.length > 0 ? aocsChartData : [{ timestamp: '00:00', value: rw1Speed, secondaryValue: rw3Speed }]}
          upperLimit={5500}
          lowerLimit={-5500}
          color="#3b82f6"
          secondaryColor="#f59e0b"
          isPlaceholder={false}
        />
        <TelemetryChart
          title="TCS Thermal Distribution (Radiator vs RW Deck)"
          metricName="RW Deck Temp (°C)"
          secondaryMetricName="Radiator Plate (°C)"
          unit="°C"
          data={thermalChartData.length > 0 ? thermalChartData : [{ timestamp: '00:00', value: rwDeckTemp, secondaryValue: telemetry?.radiator_temperature ?? 10 }]}
          upperLimit={55.0}
          lowerLimit={-20.0}
          color="#f59e0b"
          secondaryColor="#10b981"
          isPlaceholder={false}
        />
      </div>
    </div>
  );
};
