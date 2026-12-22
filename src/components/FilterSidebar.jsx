import React from 'react';
import {
  Crosshair,
  ShieldCheck,
  Layers,
  ChevronRight,
  Info,
  RotateCcw,
  Search
} from 'lucide-react';
import { EVENT_TYPE_META, VERIFICATION_META } from '../utils/formatters';

export default function FilterSidebar({
  open,
  theaters,
  selectedTheater,
  onSelectTheater,
  activeTypes,
  onToggleType,
  activeTiers,
  onToggleTier,
  onResetFilters,
  visibleCount,
  totalCount,
  meta,
  searchQuery,
  onSearchChange
}) {
  if (!open) return null;

  return (
    <aside className="glass-panel fixed top-14 left-0 bottom-[106px] z-20 w-[305px] max-w-[86vw] flex flex-col border-r border-slate-800/80 overflow-hidden">
      {/* Mobile Search */}
      <div className="p-3 border-b border-slate-800/80 sm:hidden">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter theater, keyword..."
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-obsidian-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500"
          />
        </div>
      </div>

      {/* Telemetry Summary */}
      <div className="p-3 border-b border-slate-800/80 grid grid-cols-3 gap-2 bg-obsidian-950/50">
        <div className="rounded-lg bg-slate-900/80 border border-slate-800 px-2.5 py-2">
          <div className="text-[10px] font-mono text-slate-400">VISIBLE</div>
          <div className="text-lg font-mono font-bold text-white leading-tight">{visibleCount}</div>
        </div>
        <div className="rounded-lg bg-slate-900/80 border border-slate-800 px-2.5 py-2">
          <div className="text-[10px] font-mono text-slate-400">TOTAL</div>
          <div className="text-lg font-mono font-bold text-cyan-300 leading-tight">{totalCount}</div>
        </div>
        <div className="rounded-lg bg-slate-900/80 border border-slate-800 px-2.5 py-2">
          <div className="text-[10px] font-mono text-slate-400">THEATERS</div>
          <div className="text-lg font-mono font-bold text-amber-300 leading-tight">
            {theaters.length}
          </div>
        </div>
      </div>

      {/* Scrollable Controls */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Active War Dossiers */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[11px] font-mono font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-red-400" />
              Active War Theaters
            </h2>
            <button
              type="button"
              onClick={onResetFilters}
              className="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              RESET
            </button>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => onSelectTheater('ALL')}
              className={`w-full text-left px-2.5 py-2 rounded-lg border text-xs font-mono flex items-center justify-between transition ${
                selectedTheater === 'ALL'
                  ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                  : 'bg-slate-900/50 border-slate-800/80 text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              <span>ALL GLOBAL THEATERS</span>
              <span className="text-[11px] text-slate-400">{totalCount}</span>
            </button>

            {theaters.map((th) => {
              const active = selectedTheater === th.name;
              const levelColor =
                th.activity_level === 'HIGH'
                  ? 'text-red-400 bg-red-500/15 border-red-500/30'
                  : th.activity_level === 'ELEVATED'
                  ? 'text-amber-400 bg-amber-500/15 border-amber-500/30'
                  : 'text-slate-400 bg-slate-800/80 border-slate-700';

              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => onSelectTheater(th.name)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg border transition group ${
                    active
                      ? 'bg-red-500/15 border-red-500/50 text-white'
                      : 'bg-slate-900/50 border-slate-800/80 text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium truncate">{th.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0" />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] font-mono">
                    <span className={`px-1.5 py-0.5 rounded border ${levelColor}`}>
                      {th.activity_level}
                    </span>
                    <span className="text-slate-400">{th.event_count} events</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Event Types */}
        <section>
          <h2 className="text-[11px] font-mono font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5 mb-2">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            Event Layers
          </h2>
          <div className="space-y-1.5">
            {Object.entries(EVENT_TYPE_META).map(([key, cfg]) => {
              const checked = activeTypes.includes(key);
              const count = meta?.counts_by_type?.[key] ?? 0;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onToggleType(key)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs transition ${
                    checked
                      ? `${cfg.bg} ${cfg.border} text-slate-100`
                      : 'bg-slate-900/35 border-slate-800/70 text-slate-500'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: checked ? cfg.color : '#475569' }}
                    />
                    <span>{cfg.label}</span>
                  </span>
                  <span className="font-mono text-[11px]">{count}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Verification Tiers */}
        <section>
          <h2 className="text-[11px] font-mono font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5 mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Verification Engine
          </h2>
          <div className="space-y-1.5">
            {Object.entries(VERIFICATION_META).map(([tier, cfg]) => {
              const checked = activeTiers.includes(tier);
              const count = meta?.counts_by_tier?.[tier] ?? 0;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => onToggleTier(tier)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg border transition ${
                    checked
                      ? `${cfg.badgeClass}`
                      : 'bg-slate-900/35 border-slate-800/70 text-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[11px] font-semibold">
                    <span>[{cfg.label}]</span>
                    <span>{count}</span>
                  </div>
                  <p className="text-[10px] opacity-80 mt-0.5 leading-snug">{cfg.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* OSINT Pipeline & Neutrality Notice */}
        <section className="rounded-lg bg-obsidian-950/80 border border-slate-800 p-2.5 text-[10px] text-slate-400 space-y-1.5">
          <div className="flex items-center gap-1.5 font-mono text-slate-300 font-semibold">
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            OSINT ATTRIBUTION & NEUTRALITY
          </div>
          <p className="leading-relaxed">
            Automated open-source intelligence aggregation from GDELT 2.0, with optional feeds for
            ACLED, NASA FIRMS, UN OCHA ReliefWeb, and UCDP. Single-source alerts remain marked
            UNVERIFIED until corroborated.
          </p>
          {meta?.sources && (
            <div className="pt-1 flex flex-wrap gap-1 font-mono">
              {Object.entries(meta.sources).map(([name, info]) => (
                <span
                  key={name}
                  className={`px-1.5 py-0.5 rounded border text-[9px] uppercase ${
                    info.status === 'active'
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-500'
                  }`}
                >
                  {name.replace('_', ' ')}: {info.status === 'active' ? 'LIVE' : 'STANDBY'}
                </span>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
