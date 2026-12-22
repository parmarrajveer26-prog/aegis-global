import React from 'react';
import { Play, Pause, Clock, FastForward } from 'lucide-react';
import { TIME_WINDOWS, formatUtcShort } from '../utils/formatters';

export default function TimelineScrubber({
  windowId,
  onChangeWindow,
  scrubberPct,
  onChangeScrubber,
  isPlaying,
  onTogglePlay,
  playbackSpeed,
  onToggleSpeed,
  cursorIso,
  visibleCount
}) {
  return (
    <div className="glass-panel fixed left-0 right-0 bottom-9 z-20 h-[70px] px-3 sm:px-4 border-t border-slate-800/80 flex flex-col justify-center gap-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 transition"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'PAUSE' : 'REPLAY'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSpeed}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 border border-slate-700 text-slate-300 hover:text-white"
            title="Toggle playback speed"
          >
            <FastForward className="w-3 h-3" />
            <span>{playbackSpeed}x</span>
          </button>

          <div className="hidden sm:flex items-center gap-1 ml-2 text-slate-300">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>{formatUtcShort(cursorIso)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <span className="hidden md:inline text-slate-400 mr-2">{visibleCount} events</span>
          {TIME_WINDOWS.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => onChangeWindow(w.id)}
              className={`px-2 py-0.5 rounded border text-[10px] transition ${
                windowId === w.id
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        value={scrubberPct}
        onChange={(e) => onChangeScrubber(Number(e.target.value))}
        aria-label="Conflict timeline playback scrubber"
        className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-slate-800 accent-cyan-400"
      />
    </div>
  );
}
