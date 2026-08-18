import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, FastForward, Film, Clock } from 'lucide-react';

interface ReplayPoint {
  timestamp: number;
  sim_time_s: number;
  step: number;
  step_name: string;
  attitude_error: number;
  rw2_speed: number;
  rw2_health: string;
  mission_mode: string;
  anomaly_score: number;
}

interface MissionReplayPlayerProps {
  replayHistory: ReplayPoint[];
  onScrubPoint?: (point: ReplayPoint) => void;
}

export const MissionReplayPlayer: React.FC<MissionReplayPlayerProps> = ({
  replayHistory,
  onScrubPoint,
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);

  const totalPoints = replayHistory.length;

  useEffect(() => {
    if (totalPoints > 0 && currentIndex >= totalPoints) {
      setCurrentIndex(totalPoints - 1);
    }
  }, [totalPoints, currentIndex]);

  useEffect(() => {
    let interval: any = null;
    if (isPlaying && totalPoints > 0) {
      interval = setInterval(() => {
        setCurrentIndex((prev) => {
          if (prev + 1 >= totalPoints) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000 / (2 * playbackSpeed));
    }
    return () => clearInterval(interval);
  }, [isPlaying, totalPoints, playbackSpeed]);

  const activePoint = totalPoints > 0 ? replayHistory[currentIndex] : null;

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const idx = parseInt(e.target.value, 10);
    setCurrentIndex(idx);
    if (replayHistory[idx] && onScrubPoint) {
      onScrubPoint(replayHistory[idx]);
    }
  };

  return (
    <div className="bg-slate-900/95 border border-purple-500/40 rounded-xl p-4 shadow-2xl font-mono text-xs text-slate-100 space-y-3 select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2 font-bold text-sm text-purple-300">
          <Film className="w-4 h-4 text-cyan-400" />
          MISSION REPLAY PLAYBACK CONTROLLER
        </div>
        <div className="flex items-center gap-2 text-[10px] text-slate-400">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span>RECORDED POINTS: <strong className="text-white">{totalPoints}</strong></span>
        </div>
      </div>

      {/* Scrubber Timeline Slider */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span>START (t+0.0s)</span>
          <span className="text-purple-300 font-bold">
            CURRENT REPLAY TIME: {activePoint ? `t+${activePoint.sim_time_s.toFixed(1)}s` : 't+0.0s'}
          </span>
          <span>END ({totalPoints > 0 ? `t+${replayHistory[totalPoints - 1].sim_time_s.toFixed(1)}s` : 't+0s'})</span>
        </div>

        <input
          type="range"
          min="0"
          max={totalPoints > 0 ? totalPoints - 1 : 0}
          value={currentIndex}
          onChange={handleSliderChange}
          className="w-full accent-purple-500 bg-slate-950 h-2 rounded cursor-pointer"
        />
      </div>

      {/* Playback Controls & Replay Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            disabled={totalPoints === 0}
            className={`px-3 py-1.5 rounded-lg border font-bold text-[10px] flex items-center gap-1.5 transition ${
              isPlaying
                ? 'bg-amber-950/80 border-amber-500/60 text-amber-300'
                : 'bg-purple-950/80 hover:bg-purple-900 border-purple-500/60 text-purple-300'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'PAUSE REPLAY' : 'PLAY REPLAY'}</span>
          </button>

          <button
            onClick={() => {
              setCurrentIndex(0);
              setIsPlaying(false);
            }}
            className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 transition"
            title="Rewind to Start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Speed Selector */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 gap-1">
            <FastForward className="w-3 h-3 text-slate-400 ml-1" />
            {[1.0, 2.0, 4.0].map((spd) => (
              <button
                key={spd}
                onClick={() => setPlaybackSpeed(spd)}
                className={`px-2 py-0.5 rounded text-[9px] font-bold transition ${
                  playbackSpeed === spd ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Current Replay Step Highlight */}
        {activePoint && (
          <div className="bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-[10px] text-right">
            <span className="text-slate-500 block text-[9px]">REPLAY STEP</span>
            <span className="text-cyan-300 font-bold">{activePoint.step_name}</span>
          </div>
        )}
      </div>
    </div>
  );
};
