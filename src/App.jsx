import React, { useEffect, useMemo, useRef, useState } from 'react';
import HeaderBar from './components/HeaderBar';
import TacticalMap from './components/TacticalMap';
import FilterSidebar from './components/FilterSidebar';
import WarDossierDrawer from './components/WarDossierDrawer';
import TimelineScrubber from './components/TimelineScrubber';
import LiveTicker from './components/LiveTicker';
import EventDetailModal from './components/EventDetailModal';
import {
  TIME_WINDOWS,
  parseInitialUrlState,
  syncUrlState
} from './utils/formatters';

export default function App() {
  const initial = useMemo(() => parseInitialUrlState(), []);

  const [events, setEvents] = useState([]);
  const [theaters, setTheaters] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [selectedTheater, setSelectedTheater] = useState(initial.theater);
  const [activeTypes, setActiveTypes] = useState(initial.types);
  const [activeTiers, setActiveTiers] = useState(initial.tiers);
  const [searchQuery, setSearchQuery] = useState(initial.query);
  const [windowId, setWindowId] = useState(initial.windowId);
  const [mapMode, setMapMode] = useState(initial.mapMode);

  const [scrubberPct, setScrubberPct] = useState(100);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [dossierOpen, setDossierOpen] = useState(initial.theater !== 'ALL');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [flyTarget, setFlyTarget] = useState(null);

  const searchInputRef = useRef(null);

  // Fetch normalized OSINT feeds
  useEffect(() => {
    let cancelled = false;
    async function loadFeeds() {
      try {
        const [evRes, thRes, metaRes] = await Promise.all([
          fetch('/data/events.json', { cache: 'no-cache' }),
          fetch('/data/theaters.json', { cache: 'no-cache' }),
          fetch('/data/pipeline_meta.json', { cache: 'no-cache' })
        ]);
        const [evData, thData, metaData] = await Promise.all([
          evRes.ok ? evRes.json() : [],
          thRes.ok ? thRes.json() : [],
          metaRes.ok ? metaRes.json() : null
        ]);
        if (!cancelled) {
          setEvents(Array.isArray(evData) ? evData : []);
          setTheaters(Array.isArray(thData) ? thData : []);
          setMeta(metaData);
          setLoading(false);
        }
      } catch {
        if (!cancelled) setLoading(false);
      }
    }
    loadFeeds();
    const poll = setInterval(loadFeeds, 5 * 60_000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, []);

  // Sync shareable URL state
  useEffect(() => {
    syncUrlState({
      theater: selectedTheater,
      types: activeTypes,
      tiers: activeTiers,
      query: searchQuery,
      windowId,
      mapMode
    });
  }, [selectedTheater, activeTypes, activeTiers, searchQuery, windowId, mapMode]);

  // Keyboard shortcuts: `/` to search, `Escape` to close popups
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSelectedEvent(null);
        setDossierOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Timeline playback loop
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setScrubberPct((prev) => {
        const next = prev + 1.5 * playbackSpeed;
        if (next >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return next;
      });
    }, 180);
    return () => clearInterval(timer);
  }, [isPlaying, playbackSpeed]);

  // Compute time window bounds
  const { windowStartMs, cursorMs } = useMemo(() => {
    const winObj = TIME_WINDOWS.find((w) => w.id === windowId) || TIME_WINDOWS[2];
    const nowMs = meta?.last_updated ? new Date(meta.last_updated).getTime() : Date.now();
    const startMs = nowMs - winObj.ms;
    const curMs = startMs + (winObj.ms * scrubberPct) / 100;
    return { windowStartMs: startMs, cursorMs: curMs };
  }, [windowId, scrubberPct, meta?.last_updated]);

  // Apply all filters
  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (selectedTheater !== 'ALL' && ev.conflict_name !== selectedTheater) return false;
      if (!activeTypes.includes(ev.event_type)) return false;
      if (!activeTiers.includes(ev.verification_tier)) return false;

      const ts = new Date(ev.timestamp).getTime();
      if (!Number.isNaN(ts) && (ts < windowStartMs || ts > cursorMs)) return false;

      if (q) {
        const hay = `${ev.title} ${ev.conflict_name} ${ev.country} ${ev.summary} ${(ev.actors || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, selectedTheater, activeTypes, activeTiers, searchQuery, windowStartMs, cursorMs]);

  const activeTheaterObj = useMemo(
    () => (dossierOpen && selectedTheater !== 'ALL' ? theaters.find((t) => t.name === selectedTheater) || null : null),
    [dossierOpen, selectedTheater, theaters]
  );

  const handleSelectTheater = (theaterName) => {
    setSelectedTheater(theaterName);
    setSelectedEvent(null);
    if (theaterName === 'ALL') {
      setDossierOpen(false);
      setFlyTarget({ center: [32, 24], zoom: 2.1, ts: Date.now() });
    } else {
      const th = theaters.find((t) => t.name === theaterName);
      if (th) {
        setDossierOpen(true);
        setFlyTarget({ center: th.center, zoom: 5.3, ts: Date.now() });
      }
    }
  };

  const handleSelectEvent = (ev) => {
    setSelectedEvent(ev);
    setFlyTarget({ center: [ev.lng, ev.lat], zoom: 7.2, ts: Date.now() });
  };

  const handleToggleType = (type) => {
    setActiveTypes((prev) =>
      prev.includes(type) ? (prev.length > 1 ? prev.filter((t) => t !== type) : prev) : [...prev, type]
    );
  };

  const handleToggleTier = (tier) => {
    setActiveTiers((prev) =>
      prev.includes(tier) ? (prev.length > 1 ? prev.filter((t) => t !== tier) : prev) : [...prev, tier]
    );
  };

  const handleResetFilters = () => {
    setSelectedTheater('ALL');
    setActiveTypes(['battle', 'airstrike', 'thermal', 'humanitarian']);
    setActiveTiers(['VERIFIED', 'CORROBORATED', 'UNVERIFIED']);
    setSearchQuery('');
    setWindowId('30d');
    setScrubberPct(100);
    setIsPlaying(false);
    setDossierOpen(false);
    setSelectedEvent(null);
    setFlyTarget({ center: [32, 24], zoom: 2.1, ts: Date.now() });
  };

  const handleTogglePlay = () => {
    if (!isPlaying && scrubberPct >= 99) {
      setScrubberPct(5);
    }
    setIsPlaying((p) => !p);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-obsidian-950">
      <HeaderBar
        mapMode={mapMode}
        onToggleMapMode={() => setMapMode((m) => (m === 'globe' ? 'mercator' : 'globe'))}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchInputRef={searchInputRef}
        meta={meta}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
      />

      <main className="w-full h-full pt-14 pb-[106px]">
        <TacticalMap
          events={filteredEvents}
          mapMode={mapMode}
          flyTarget={flyTarget}
          selectedEventId={selectedEvent?.id}
          onSelectEvent={handleSelectEvent}
        />
      </main>

      {loading && (
        <div className="fixed inset-0 z-40 bg-obsidian-950/90 flex items-center justify-center">
          <div className="text-center font-mono space-y-2">
            <div className="w-10 h-10 mx-auto rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
            <div className="text-xs tracking-widest text-cyan-300">INITIALIZING AEGIS OSINT FEED...</div>
          </div>
        </div>
      )}

      <FilterSidebar
        open={sidebarOpen}
        theaters={theaters}
        selectedTheater={selectedTheater}
        onSelectTheater={handleSelectTheater}
        activeTypes={activeTypes}
        onToggleType={handleToggleType}
        activeTiers={activeTiers}
        onToggleTier={handleToggleTier}
        onResetFilters={handleResetFilters}
        visibleCount={filteredEvents.length}
        totalCount={events.length}
        meta={meta}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <WarDossierDrawer
        theater={activeTheaterObj}
        onClose={() => setDossierOpen(false)}
      />

      <EventDetailModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onOpenTheater={handleSelectTheater}
      />

      <TimelineScrubber
        windowId={windowId}
        onChangeWindow={(w) => {
          setWindowId(w);
          setScrubberPct(100);
          setIsPlaying(false);
        }}
        scrubberPct={scrubberPct}
        onChangeScrubber={(v) => {
          setIsPlaying(false);
          setScrubberPct(v);
        }}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        playbackSpeed={playbackSpeed}
        onToggleSpeed={() => setPlaybackSpeed((s) => (s === 1 ? 2 : 1))}
        cursorIso={new Date(cursorMs).toISOString()}
        visibleCount={filteredEvents.length}
      />

      <LiveTicker events={filteredEvents} onSelectEvent={handleSelectEvent} />
    </div>
  );
}
