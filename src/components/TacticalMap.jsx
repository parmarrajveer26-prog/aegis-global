import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Layers } from 'lucide-react';
import { EVENT_TYPE_META } from '../utils/formatters';

const AEGIS_MAP_STYLE = {
  version: 8,
  name: 'AEGIS Satellite & Obsidian',
  projection: { type: 'globe' },
  sky: {
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.85, 5, 0.55, 7, 0]
  },
  sources: {
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      ],
      tileSize: 256,
      maxzoom: 18,
      attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics'
    },
    'esri-labels': {
      type: 'raster',
      tiles: [
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
      ],
      tileSize: 256,
      maxzoom: 18
    },
    'carto-dark': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://d.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'
      ],
      tileSize: 256,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
    }
  },
  layers: [
    {
      id: 'bg-space',
      type: 'background',
      paint: { 'background-color': '#03060c' }
    },
    {
      id: 'esri-satellite-layer',
      type: 'raster',
      source: 'esri-satellite',
      layout: { visibility: 'visible' },
      paint: {
        'raster-brightness-max': 0.92,
        'raster-contrast': 0.12,
        'raster-saturation': 0.08
      }
    },
    {
      id: 'esri-labels-layer',
      type: 'raster',
      source: 'esri-labels',
      layout: { visibility: 'visible' },
      paint: { 'raster-opacity': 0.85 }
    },
    {
      id: 'carto-dark-layer',
      type: 'raster',
      source: 'carto-dark',
      layout: { visibility: 'none' }
    }
  ]
};

function eventsToGeoJSON(events) {
  return {
    type: 'FeatureCollection',
    features: events.map((ev) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [ev.lng, ev.lat]
      },
      properties: {
        id: ev.id,
        title: ev.title,
        conflict_name: ev.conflict_name,
        event_type: ev.event_type,
        verification_tier: ev.verification_tier,
        source: ev.source
      }
    }))
  };
}

export default function TacticalMap({
  events,
  mapMode,
  flyTarget,
  selectedEventId,
  onSelectEvent
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const readyRef = useRef(false);
  const eventsRef = useRef(events);
  eventsRef.current = events;

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [basemap, setBasemap] = useState('satellite');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: AEGIS_MAP_STYLE,
        center: [32, 22],
        zoom: 1.85,
        minZoom: 1.1,
        maxZoom: 16,
        attributionControl: true
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');

    let pulseFrameId = null;

    map.on('error', () => {
      // Keep UI resilient if a tile temporarily fails
    });

    map.on('load', () => {
      readyRef.current = true;
      requestAnimationFrame(() => map.resize());

      try {
        map.setProjection({ type: mapMode });
      } catch {
        // Fallback cleanly if projection unsupported
      }

      map.addSource('osint-events', {
        type: 'geojson',
        data: eventsToGeoJSON(eventsRef.current),
        cluster: true,
        clusterMaxZoom: 6,
        clusterRadius: 42
      });

      map.addLayer({
        id: 'cluster-halo',
        type: 'circle',
        source: 'osint-events',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': [
            'step',
            ['get', 'point_count'],
            'rgba(6, 182, 212, 0.28)',
            8,
            'rgba(245, 158, 11, 0.30)',
            20,
            'rgba(239, 68, 68, 0.34)'
          ],
          'circle-radius': ['step', ['get', 'point_count'], 22, 8, 28, 20, 34]
        }
      });

      map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'osint-events',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': [
            'step',
            ['get', 'point_count'],
            '#0891b2',
            8,
            '#d97706',
            20,
            '#dc2626'
          ],
          'circle-radius': ['step', ['get', 'point_count'], 14, 8, 18, 20, 22],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff'
        }
      });

      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'osint-events',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-size': 11
        },
        paint: {
          'text-color': '#ffffff'
        }
      });

      map.addLayer({
        id: 'event-pulse',
        type: 'circle',
        source: 'osint-events',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': 13,
          'circle-color': [
            'match',
            ['get', 'event_type'],
            'battle',
            '#ef4444',
            'airstrike',
            '#f59e0b',
            'thermal',
            '#f97316',
            'humanitarian',
            '#06b6d4',
            '#ef4444'
          ],
          'circle-opacity': 0.28
        }
      });

      map.addLayer({
        id: 'event-points',
        type: 'circle',
        source: 'osint-events',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-radius': [
            'case',
            ['==', ['get', 'verification_tier'], 'VERIFIED'],
            8,
            ['==', ['get', 'verification_tier'], 'CORROBORATED'],
            7,
            6
          ],
          'circle-color': [
            'match',
            ['get', 'event_type'],
            'battle',
            '#ef4444',
            'airstrike',
            '#f59e0b',
            'thermal',
            '#f97316',
            'humanitarian',
            '#06b6d4',
            '#ef4444'
          ],
          'circle-stroke-width': 1.8,
          'circle-stroke-color': '#ffffff'
        }
      });

      const start = performance.now();
      const animatePulse = (ts) => {
        if (!mapRef.current) return;
        const t = ((ts - start) % 2400) / 2400;
        const radius = 9 + t * 14;
        const opacity = Math.max(0.03, 0.38 * (1 - t));
        if (map.getLayer('event-pulse')) {
          map.setPaintProperty('event-pulse', 'circle-radius', radius);
          map.setPaintProperty('event-pulse', 'circle-opacity', opacity);
        }
        pulseFrameId = requestAnimationFrame(animatePulse);
      };
      pulseFrameId = requestAnimationFrame(animatePulse);

      map.on('click', 'clusters', async (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: ['clusters'] });
        const clusterId = features[0]?.properties?.cluster_id;
        const coords = features[0]?.geometry?.coordinates;
        if (clusterId == null || !coords) return;
        try {
          const zoom = await map.getSource('osint-events').getClusterExpansionZoom(clusterId);
          map.easeTo({ center: coords, zoom: Math.min(zoom + 0.5, 11), duration: 600 });
        } catch {
          map.easeTo({ center: coords, zoom: map.getZoom() + 2, duration: 500 });
        }
      });

      map.on('click', 'event-points', (e) => {
        const id = e.features?.[0]?.properties?.id;
        if (!id) return;
        const found = eventsRef.current.find((ev) => ev.id === id);
        if (found) onSelectEvent(found);
      });

      for (const layerId of ['clusters', 'event-points']) {
        map.on('mouseenter', layerId, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layerId, () => {
          map.getCanvas().style.cursor = '';
        });
      }
    });

    mapRef.current = map;

    return () => {
      if (pulseFrameId) cancelAnimationFrame(pulseFrameId);
      readyRef.current = false;
      try {
        map.remove();
      } catch {
        // ignore cleanup errors
      }
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const src = map.getSource('osint-events');
    if (src) src.setData(eventsToGeoJSON(events));
  }, [events]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    try {
      map.setProjection({ type: mapMode });
    } catch {
      // ignore if unsupported
    }
  }, [mapMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const isSat = basemap === 'satellite';
    if (map.getLayer('esri-satellite-layer')) {
      map.setLayoutProperty('esri-satellite-layer', 'visibility', isSat ? 'visible' : 'none');
    }
    if (map.getLayer('esri-labels-layer')) {
      map.setLayoutProperty('esri-labels-layer', 'visibility', isSat ? 'visible' : 'none');
    }
    if (map.getLayer('carto-dark-layer')) {
      map.setLayoutProperty('carto-dark-layer', 'visibility', isSat ? 'none' : 'visible');
    }
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    try {
      map.flyTo({
        center: flyTarget.center,
        zoom: flyTarget.zoom || 5.5,
        speed: 1.3,
        curve: 1.35,
        essential: true
      });
    } catch {
      // ignore
    }
  }, [flyTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current || !map.getLayer('event-points')) return;
    map.setPaintProperty('event-points', 'circle-stroke-color', [
      'case',
      ['==', ['get', 'id'], selectedEventId || ''],
      '#22d3ee',
      '#ffffff'
    ]);
    map.setPaintProperty('event-points', 'circle-stroke-width', [
      'case',
      ['==', ['get', 'id'], selectedEventId || ''],
      3,
      1.8
    ]);
  }, [selectedEventId]);

  if (webglUnavailable) {
    return (
      <div className="relative w-full h-full bg-[#030916] flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 1000 500" className="w-full h-full max-w-6xl">
          <defs>
            <radialGradient id="oceanGrad" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#0c2440" />
              <stop offset="100%" stopColor="#040c1a" />
            </radialGradient>
            <pattern id="tacticalGrid" width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(56,189,248,0.12)" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="1000" height="500" fill="url(#oceanGrad)" />
          <rect width="1000" height="500" fill="url(#tacticalGrid)" />
          {/* Stylized Continent Outlines */}
          <g fill="#163028" stroke="#2d5a4c" strokeWidth="1.2">
            {/* North America */}
            <path d="M 90 70 L 210 60 L 285 95 L 250 155 L 220 205 L 185 215 L 145 170 L 110 120 Z" />
            {/* South America */}
            <path d="M 245 235 L 315 265 L 325 320 L 290 420 L 265 435 L 245 340 L 230 275 Z" />
            {/* Europe */}
            <path d="M 465 80 L 560 70 L 590 115 L 545 145 L 485 145 L 460 120 Z" />
            {/* Africa */}
            <path d="M 465 165 L 555 165 L 605 225 L 580 345 L 535 385 L 495 325 L 470 250 L 445 210 Z" />
            {/* Asia */}
            <path d="M 575 75 L 795 75 L 860 130 L 820 210 L 755 245 L 685 235 L 635 200 L 585 160 Z" />
            {/* Australia */}
            <path d="M 785 305 L 880 315 L 890 385 L 810 395 L 775 355 Z" />
          </g>
          {events.map((ev) => {
            const x = ((ev.lng + 180) / 360) * 1000;
            const y = ((90 - ev.lat) / 180) * 500;
            const color = EVENT_TYPE_META[ev.event_type]?.color || '#ef4444';
            return (
              <g
                key={ev.id}
                onClick={() => onSelectEvent(ev)}
                style={{ cursor: 'pointer' }}
              >
                <circle cx={x} cy={y} r={9} fill={color} opacity={0.25} />
                <circle
                  cx={x}
                  cy={y}
                  r={selectedEventId === ev.id ? 6 : 4.2}
                  fill={color}
                  stroke="#ffffff"
                  strokeWidth={1.3}
                >
                  <title>{`${ev.country}: ${ev.title}`}</title>
                </circle>
              </g>
            );
          })}
        </svg>
        <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-slate-900/90 border border-slate-700 text-[10px] font-mono text-slate-300">
          2D FALLBACK (ENABLE WEBGL FOR 3D SATELLITE EARTH)
        </div>
        <div className="scanline-overlay absolute inset-0" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#03060c]">
      <div ref={containerRef} className="w-full h-full" />
      <button
        type="button"
        onClick={() => setBasemap((b) => (b === 'satellite' ? 'dark' : 'satellite'))}
        className="glass-panel absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono text-cyan-200 hover:bg-slate-800/90 border border-cyan-500/40 transition"
        title="Switch between Satellite Earth Imagery and Obsidian Dark Basemap"
      >
        <Layers className="w-3.5 h-3.5 text-cyan-400" />
        <span>{basemap === 'satellite' ? 'SATELLITE EARTH' : 'OBSIDIAN DARK'}</span>
      </button>
      <div className="scanline-overlay absolute inset-0" />
    </div>
  );
}
