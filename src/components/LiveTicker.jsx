import React from 'react';
import { Radio } from 'lucide-react';
import { EVENT_TYPE_META } from '../utils/formatters';

export default function LiveTicker({ events, onSelectEvent }) {
  const items = events.slice(0, 18);
  if (items.length === 0) {
    return (
      <footer className="fixed bottom-0 left-0 right-0 z-20 h-9 bg-obsidian-950 border-t border-slate-800/90 px-3 flex items-center text-[11px] font-mono text-slate-500">
        AEGIS GLOBAL OSINT WIRE · No events matching current filter criteria.
      </footer>
    );
  }

  const doubled = [...items, ...items];

  return (
    <footer className="fixed bottom-0 left-0 right-0 z-20 h-9 bg-obsidian-950/95 border-t border-slate-800/90 flex items-center overflow-hidden">
      <div className="h-full px-3 bg-red-600/20 border-r border-red-500/40 flex items-center gap-1.5 text-[10px] font-mono font-bold text-red-300 shrink-0 z-10">
        <Radio className="w-3 h-3 animate-pulse" />
        <span>LIVE WIRE</span>
      </div>
      <div className="flex-1 overflow-hidden whitespace-nowrap">
        <div className="animate-ticker items-center gap-6 px-4">
          {doubled.map((ev, idx) => {
            const typeCfg = EVENT_TYPE_META[ev.event_type] || EVENT_TYPE_META.battle;
            return (
              <button
                key={`${ev.id}_${idx}`}
                type="button"
                onClick={() => onSelectEvent(ev)}
                className="inline-flex items-center gap-2 text-xs text-slate-300 hover:text-white transition"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: typeCfg.color }}
                />
                <span className="font-mono text-[10px] text-cyan-400 uppercase">
                  [{ev.verification_tier}]
                </span>
                <span className="font-mono text-[10px] text-slate-400">{ev.country}:</span>
                <span className="max-w-[340px] truncate">{ev.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </footer>
  );
}
