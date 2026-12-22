import React from 'react';
import {
  X,
  Users,
  Activity,
  HeartPulse,
  ExternalLink,
  ShieldCheck,
  Flame
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip
} from 'recharts';
import { EVENT_TYPE_META, VERIFICATION_META, formatUtcShort } from '../utils/formatters';

export default function WarDossierDrawer({ theater, onClose }) {
  if (!theater) return null;

  const maxDay = Math.max(1, ...(theater.intensity_30d || []).map((d) => d.events));

  return (
    <aside className="glass-panel fixed top-14 right-0 bottom-[106px] z-20 w-[370px] max-w-[92vw] flex flex-col border-l border-slate-800/80 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-slate-800/80 bg-obsidian-950/70 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-red-500/15 text-red-300 border border-red-500/40">
              THEATER DOSSIER
            </span>
            <span className="text-[10px] font-mono text-slate-400">{theater.region}</span>
          </div>
          <h2 className="mt-1.5 text-base font-bold text-white leading-snug">{theater.name}</h2>
          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
            {theater.countries.join(' · ')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
          aria-label="Close war dossier"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Metrics */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-slate-900/75 border border-slate-800 p-2.5">
            <div className="text-[10px] font-mono text-slate-400">EVENTS</div>
            <div className="text-lg font-mono font-bold text-white">{theater.event_count}</div>
          </div>
          <div className="rounded-lg bg-slate-900/75 border border-slate-800 p-2.5">
            <div className="text-[10px] font-mono text-slate-400">CORROB / VER</div>
            <div className="text-lg font-mono font-bold text-emerald-400">
              {(theater.by_tier?.VERIFIED || 0) + (theater.by_tier?.CORROBORATED || 0)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/75 border border-slate-800 p-2.5">
            <div className="text-[10px] font-mono text-slate-400">STATUS</div>
            <div className="text-xs font-mono font-bold text-amber-300 mt-1">
              {theater.activity_level}
            </div>
          </div>
        </div>

        {/* Event Mix */}
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(EVENT_TYPE_META).map(([key, cfg]) => (
            <div
              key={key}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/60 border border-slate-800 text-xs"
            >
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cfg.color }} />
                {cfg.short}
              </span>
              <span className="font-mono font-semibold text-white">
                {theater.by_type?.[key] ?? 0}
              </span>
            </div>
          ))}
        </div>

        {/* Warring Factions */}
        <section>
          <h3 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5 mb-2">
            <Users className="w-3.5 h-3.5 text-cyan-400" />
            Primary Warring Factions
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {theater.factions.map((f) => (
              <span
                key={f}
                className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700/80 text-[11px] text-slate-200"
              >
                {f}
              </span>
            ))}
          </div>
        </section>

        {/* Escalation Trend Chart */}
        <section>
          <h3 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5 mb-2">
            <Activity className="w-3.5 h-3.5 text-amber-400" />
            30-Day Escalation Trend
          </h3>
          <div className="h-32 w-full rounded-lg bg-obsidian-950/80 border border-slate-800 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={theater.intensity_30d || []}>
                <defs>
                  <linearGradient id="escalationGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748b', fontSize: 9 }}
                  interval={6}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis hide domain={[0, 'dataMax + 2']} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0a0e17',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    fontSize: '11px'
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="events"
                  stroke="#ef4444"
                  strokeWidth={2}
                  fill="url(#escalationGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* 30-Day Intensity Heatmap Strip */}
          <div className="mt-2">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
              <span className="flex items-center gap-1">
                <Flame className="w-3 h-3 text-orange-400" />
                30D INTENSITY HEATMAP
              </span>
              <span>LOW → HIGH</span>
            </div>
            <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1">
              {(theater.intensity_30d || []).map((day) => {
                const ratio = day.events / maxDay;
                const bg =
                  day.events === 0
                    ? 'bg-slate-800/70'
                    : ratio > 0.66
                    ? 'bg-red-500'
                    : ratio > 0.33
                    ? 'bg-amber-500'
                    : 'bg-cyan-500/80';
                return (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.events} event(s)`}
                    className={`h-3 rounded-sm ${bg}`}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* Humanitarian Context */}
        <section className="rounded-lg bg-cyan-950/25 border border-cyan-500/30 p-3">
          <h3 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5 mb-1">
            <HeartPulse className="w-3.5 h-3.5" />
            Humanitarian Situation
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">{theater.humanitarian_context}</p>
        </section>

        {/* Verified / Corroborated Source Citations */}
        <section>
          <h3 className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5 mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Recent OSINT Citations
          </h3>
          {theater.top_sources?.length ? (
            <div className="space-y-2">
              {theater.top_sources.map((src, i) => {
                const tierCfg =
                  VERIFICATION_META[src.verification_tier] || VERIFICATION_META.UNVERIFIED;
                return (
                  <a
                    key={`${src.url}_${i}`}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-lg bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 p-2.5 transition group"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono ${tierCfg.badgeClass}`}
                      >
                        [{tierCfg.label}]
                      </span>
                      <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-cyan-400 shrink-0" />
                    </div>
                    <p className="text-xs text-slate-200 line-clamp-2 leading-snug">{src.title}</p>
                    <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-slate-500">
                      <span>{src.source}</span>
                      <span>{formatUtcShort(src.timestamp)}</span>
                    </div>
                  </a>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No recent citations indexed in current window.</p>
          )}
        </section>
      </div>
    </aside>
  );
}
