import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { EVENT_TYPE_META } from '../utils/formatters';

const DARK_RASTER_STYLE = {
  version: 8,
  name: 'AEGIS Obsidian Dark',
  sources: {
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
      id: 'carto-dark-layer',
      type: 'raster',
      source: 'carto-dark',
      minzoom: 0,
      maxzoom: 19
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

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: DARK_RASTER_STYLE,
        center: [32, 24],
        zoom: 2.1,
        minZoom: 1.2,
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
            'rgba(6, 182, 212, 0.22)',
            8,
            'rgba(245, 158, 11, 0.25)',
            20,
            'rgba(239, 68, 68, 0.28)'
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
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#05070b'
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
          'circle-opacity': 0.24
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
            7.5,
            ['==', ['get', 'verification_tier'], 'CORROBORATED'],
            6.5,
            5.5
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
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#05070b'
        }
      });

      const start = performance.now();
      const animatePulse = (ts) => {
        if (!mapRef.current) return;
        const t = ((ts - start) % 2400) / 2400;
        const radius = 8 + t * 13;
        const opacity = Math.max(0.02, 0.34 * (1 - t));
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
      '#ffffff',
      '#05070b'
    ]);
    map.setPaintProperty('event-points', 'circle-stroke-width', [
      'case',
      ['==', ['get', 'id'], selectedEventId || ''],
      2.8,
      1.5
    ]);
  }, [selectedEventId]);

  if (webglUnavailable) {
    return (
      <div className="relative w-full h-full bg-[#05070b] flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 1000 500" className="w-full h-full max-w-6xl opacity-95">
          <defs>
            <pattern id="tacticalGrid" width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(6,182,212,0.12)" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="1000" height="500" fill="url(#tacticalGrid)" />
          <line x1="0" y1="250" x2="1000" y2="250" stroke="rgba(6,182,212,0.22)" strokeDasharray="4 4" />
          <line x1="500" y1="0" x2="500" y2="500" stroke="rgba(6,182,212,0.22)" strokeDasharray="4 4" />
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
                <circle cx={x} cy={y} r={9} fill={color} opacity={0.22} />
                <circle
                  cx={x}
                  cy={y}
                  r={selectedEventId === ev.id ? 6 : 4}
                  fill={color}
                  stroke={selectedEventId === ev.id ? '#ffffff' : '#05070b'}
                  strokeWidth={1.5}
                >
                  <title>{`${ev.country}: ${ev.title}`}</title>
                </circle>
              </g>
            );
          })}
        </svg>
        <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-slate-900/90 border border-slate-700 text-[10px] font-mono text-slate-400">
          2D TACTICAL FALLBACK (ENABLE WEBGL FOR 3D GLOBE)
        </div>
        <div className="scanline-overlay absolute inset-0" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#05070b]">
      <div ref={containerRef} className="w-full h-full" />
      <div className="scanline-overlay absolute inset-0" />
    </div>
  );
}
