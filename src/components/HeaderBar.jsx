import React, { useEffect, useState } from 'react';
import {
  Globe2,
  Map as MapIcon,
  Search,
  Share2,
  Check,
  ShieldAlert,
  Menu,
  X,
  Radio
} from 'lucide-react';
import { formatZuluClock, formatRelativeTime } from '../utils/formatters';

export default function HeaderBar({
  mapMode,
  onToggleMapMode,
  searchQuery,
  onSearchChange,
  searchInputRef,
  meta,
  sidebarOpen,
  onToggleSidebar
}) {
  const [now, setNow] = useState(() => new Date());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const activeFeeds = meta?.sources
    ? Object.values(meta.sources).filter((s) => s.status === 'active').length
    : 1;

  return (
    <header className="glass-panel fixed top-0 left-0 right-0 z-30 h-14 px-3 sm:px-4 flex items-center justify-between gap-2 border-b border-slate-800/80">
      {/* Left: Menu + Brand */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle tactical sidebar"
          className="p-2 rounded-lg border border-slate-700/70 bg-slate-900/70 hover:bg-slate-800 text-slate-200 transition"
        >
          {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500/20 to-red-500/20 border border-cyan-500/40 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="leading-tight truncate">
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold tracking-wider text-sm sm:text-base text-white">
                AEGIS GLOBAL
              </span>
              <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                OSINT LIVE
              </span>
            </div>
            <p className="hidden sm:block text-[10px] font-mono text-slate-400 tracking-wide">
              {activeFeeds}/5 FEEDS ACTIVE · SYNC {formatRelativeTime(meta?.last_updated)}
            </p>
          </div>
        </div>
      </div>

      {/* Center: Quick Search (/ shortcut) */}
      <div className="flex-1 max-w-md hidden sm:flex items-center">
        <div className="relative w-full">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search theater, country, faction, keyword..."
            className="w-full h-9 pl-9 pr-9 rounded-lg bg-obsidian-950/85 border border-slate-700/70 focus:border-cyan-500/70 focus:outline-none text-xs text-slate-100 placeholder-slate-500 font-sans transition"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-800/80 border border-slate-700 rounded">
              /
            </kbd>
          )}
        </div>
      </div>

      {/* Right: Zulu Clock + 3D/2D Toggle + Share */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-obsidian-950/80 border border-slate-800 text-[11px] font-mono text-cyan-300">
          <Radio className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
          <span>{formatZuluClock(now)}</span>
        </div>

        <button
          type="button"
          onClick={onToggleMapMode}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/40 text-xs font-mono text-cyan-200 transition"
          title="Switch between 3D Orbital Globe and 2D Tactical Map"
        >
          {mapMode === 'globe' ? (
            <>
              <Globe2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>3D GLOBE</span>
            </>
          ) : (
            <>
              <MapIcon className="w-3.5 h-3.5 text-amber-400" />
              <span>2D MAP</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/85 hover:bg-slate-800 border border-slate-700/80 text-xs font-mono text-slate-200 transition"
          title="Copy shareable filtered view URL"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden md:inline text-emerald-300">COPIED</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden md:inline">SHARE</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
