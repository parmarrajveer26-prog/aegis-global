import React from 'react';
import { X, MapPin, Clock, ExternalLink, Shield, Flame, Users } from 'lucide-react';
import { EVENT_TYPE_META, VERIFICATION_META, formatUtcShort } from '../utils/formatters';

export default function EventDetailModal({ event, onClose, onOpenTheater }) {
  if (!event) return null;

  const typeCfg = EVENT_TYPE_META[event.event_type] || EVENT_TYPE_META.battle;
  const tierCfg = VERIFICATION_META[event.verification_tier] || VERIFICATION_META.UNVERIFIED;

  return (
    <div className="fixed bottom-[120px] left-1/2 -translate-x-1/2 z-30 w-[440px] max-w-[94vw] glass-panel rounded-xl shadow-2xl border border-slate-700/80 overflow-hidden">
      <div className="px-4 py-3 bg-obsidian-950/80 border-b border-slate-800 flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${typeCfg.bg} ${typeCfg.border} ${typeCfg.text}`}
          >
            {typeCfg.short}
          </span>
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${tierCfg.badgeClass}`}
          >
            [{tierCfg.label}]
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md hover:bg-slate-800 text-slate-400 hover:text-white"
          aria-label="Close event card"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3">
        <h3 className="text-sm font-semibold text-white leading-snug">{event.title}</h3>
        <p className="text-xs text-slate-300 leading-relaxed">{event.summary}</p>

        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-300">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate">
              {event.country} ({event.lat.toFixed(2)}, {event.lng.toFixed(2)})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{formatUtcShort(event.timestamp)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{(event.actors || []).join(' vs. ') || 'Unidentified'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">
              {event.source} · {event.corroborating_domains || 1} src
            </span>
          </div>
        </div>

        {event.thermal_match_km !== null && event.thermal_match_km !== undefined && (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-500/15 border border-orange-500/35 text-[11px] font-mono text-orange-300">
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>NASA FIRMS thermal anomaly matched within {event.thermal_match_km} km</span>
          </div>
        )}

        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenTheater(event.conflict_name)}
            className="text-xs font-mono text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
          >
            Open {event.conflict_name} Dossier
          </button>

          <a
            href={event.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-xs font-mono text-cyan-200 transition"
          >
            <span>SOURCE</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
