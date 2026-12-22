export const EVENT_TYPE_META = {
  battle: {
    label: 'Battles & Clashes',
    short: 'BATTLE',
    color: '#ef4444',
    bg: 'bg-red-500/15',
    border: 'border-red-500/40',
    text: 'text-red-400'
  },
  airstrike: {
    label: 'Airstrikes & Missiles',
    short: 'STRIKE',
    color: '#f59e0b',
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/40',
    text: 'text-amber-400'
  },
  thermal: {
    label: 'Thermal / Satellite',
    short: 'THERMAL',
    color: '#f97316',
    bg: 'bg-orange-500/15',
    border: 'border-orange-500/40',
    text: 'text-orange-400'
  },
  humanitarian: {
    label: 'Humanitarian & Relief',
    short: 'HUM',
    color: '#06b6d4',
    bg: 'bg-cyan-500/15',
    border: 'border-cyan-500/40',
    text: 'text-cyan-400'
  }
};

export const VERIFICATION_META = {
  VERIFIED: {
    label: 'VERIFIED',
    desc: 'Backed by ACLED / UN ReliefWeb / UCDP',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
  },
  CORROBORATED: {
    label: 'CORROBORATED',
    desc: '3+ independent OSINT domains or NASA FIRMS match ≤15 km',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
  },
  UNVERIFIED: {
    label: 'BREAKING / UNVERIFIED',
    desc: 'Single/dual-source real-time wire alert',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40'
  }
};

export const TIME_WINDOWS = [
  { id: '24h', label: '24H', ms: 24 * 3600_000 },
  { id: '7d', label: '7D', ms: 7 * 86400_000 },
  { id: '30d', label: '30D', ms: 30 * 86400_000 },
  { id: '1y', label: '1Y', ms: 365 * 86400_000 }
];

export function formatZuluClock(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(
    date.getUTCHours()
  )}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}Z`;
}

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function formatUtcShort(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export function parseInitialUrlState() {
  const params = new URLSearchParams(window.location.search);
  const types = params.get('types')?.split(',').filter(Boolean);
  const tiers = params.get('tiers')?.split(',').filter(Boolean);
  return {
    theater: params.get('theater') || 'ALL',
    types: types && types.length > 0 ? types : ['battle', 'airstrike', 'thermal', 'humanitarian'],
    tiers: tiers && tiers.length > 0 ? tiers : ['VERIFIED', 'CORROBORATED', 'UNVERIFIED'],
    query: params.get('q') || '',
    windowId: TIME_WINDOWS.some((w) => w.id === params.get('window')) ? params.get('window') : '30d',
    mapMode: params.get('mode') === 'mercator' ? 'mercator' : 'globe'
  };
}

export function syncUrlState({ theater, types, tiers, query, windowId, mapMode }) {
  const params = new URLSearchParams();
  if (theater && theater !== 'ALL') params.set('theater', theater);
  if (types.length < 4) params.set('types', types.join(','));
  if (tiers.length < 3) params.set('tiers', tiers.join(','));
  if (query.trim()) params.set('q', query.trim());
  if (windowId !== '30d') params.set('window', windowId);
  if (mapMode !== 'globe') params.set('mode', mapMode);
  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
  window.history.replaceState(null, '', nextUrl);
}
