#!/usr/bin/env node
/**
 * AEGIS GLOBAL — Multi-Source $0 OSINT Data Pipeline
 * Normalizes, deduplicates, and cross-verifies global conflict events into /public/data/
 *
 * Sources:
 *  1. GDELT 2.0 Live 15-Min Events Feed + DOC 2.0 (Keyless, 100% Free — Always Active)
 *  2. NASA FIRMS VIIRS Thermal Anomalies (Optional: NASA_FIRMS_MAP_KEY)
 *  3. ACLED Conflict Events (Optional: ACLED_EMAIL + ACLED_PASSWORD)
 *  4. ReliefWeb UN OCHA Humanitarian Reports (Optional: RELIEFWEB_APPNAME)
 *  5. UCDP Georeferenced Events (Optional: UCDP_ACCESS_TOKEN)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');

const USER_AGENT =
  process.env.OSINT_USER_AGENT ||
  'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)';

async function loadDotEnv() {
  try {
    const raw = await fs.readFile(path.join(ROOT_DIR, '.env'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // .env is optional
  }
}

const THEATERS = [
  {
    id: 'ukraine-russia',
    name: 'Ukraine–Russia Front',
    region: 'Eastern Europe',
    countries: ['Ukraine', 'Russia', 'Crimea'],
    center: [35.2, 48.5],
    bbox: [22.0, 44.0, 41.5, 52.5],
    factions: ['Armed Forces of Ukraine (AFU)', 'Russian Armed Forces (AFRF)'],
    keywords: ['ukraine', 'ukrainian', 'kyiv', 'kharkiv', 'donetsk', 'zaporizhzhia', 'kherson', 'odessa', 'crimea', 'donbas', 'kursk', 'dnipro', 'sumy', 'pokrovsk', 'russia', 'russian'],
    humanitarian_context: 'Sustained artillery, drone, and missile exchanges along eastern and southern fronts; ongoing energy-grid and civilian infrastructure impacts.'
  },
  {
    id: 'gaza-levant',
    name: 'Gaza & Levant Theater',
    region: 'Middle East',
    countries: ['Palestine', 'Israel', 'Lebanon', 'Syria', 'Gaza', 'West Bank'],
    center: [35.2, 32.1],
    bbox: [34.0, 29.5, 39.5, 36.8],
    factions: ['Israel Defense Forces (IDF)', 'Hamas', 'Hezbollah', 'Syrian Armed Factions'],
    keywords: ['gaza', 'rafah', 'khan younis', 'israel', 'israeli', 'palestin', 'lebanon', 'beirut', 'hezbollah', 'hamas', 'west bank', 'syria', 'syrian', 'damascus', 'aleppo', 'idlib', 'golan'],
    humanitarian_context: 'Severe civilian displacement, acute medical and food access constraints, and cross-border aerial and rocket exchanges.'
  },
  {
    id: 'sudan-civil-war',
    name: 'Sudan Civil War',
    region: 'Northeast Africa',
    countries: ['Sudan', 'South Sudan'],
    center: [30.2, 15.5],
    bbox: [21.8, 8.5, 38.6, 22.2],
    factions: ['Sudanese Armed Forces (SAF)', 'Rapid Support Forces (RSF)'],
    keywords: ['sudan', 'sudanese', 'khartoum', 'darfur', 'el fasher', 'omdurman', 'rsf', 'kordofan', 'port sudan', 'gezira'],
    humanitarian_context: 'Large-scale internal displacement and acute food insecurity across Darfur, Khartoum, and Kordofan corridors.'
  },
  {
    id: 'myanmar-conflict',
    name: 'Myanmar Civil Conflict',
    region: 'Southeast Asia',
    countries: ['Myanmar', 'Burma'],
    center: [96.1, 20.5],
    bbox: [92.1, 9.8, 101.2, 28.5],
    factions: ['Tatmadaw (SAC Junta)', 'Three Brotherhood Alliance', 'People’s Defense Force (PDF)', 'Arakan Army'],
    keywords: ['myanmar', 'burma', 'rakhine', 'shan', 'kachin', 'sagaing', 'mandalay', 'junta', 'tatmadaw', 'karen'],
    humanitarian_context: 'Widespread airstrikes and ground clashes across border states displacing civilian communities and disrupting aid routes.'
  },
  {
    id: 'eastern-drc',
    name: 'Eastern DRC & Great Lakes',
    region: 'Central Africa',
    countries: ['Democratic Republic of the Congo', 'DR Congo', 'Congo', 'Rwanda'],
    center: [29.2, -1.6],
    bbox: [27.0, -4.5, 31.3, 2.5],
    factions: ['FARDC', 'M23', 'ADF', 'SAMIDRC Regional Force'],
    keywords: ['congo', 'drc', 'goma', 'north kivu', 'south kivu', 'bukavu', 'm23', 'ituri', 'beni', 'kinshasa', 'rwanda'],
    humanitarian_context: 'Protracted armed group clashes around North and South Kivu driving major displacement camp overcrowding.'
  },
  {
    id: 'sahel-insurgency',
    name: 'Sahel Insurgency',
    region: 'West Africa',
    countries: ['Mali', 'Burkina Faso', 'Niger', 'Chad'],
    center: [-1.5, 14.5],
    bbox: [-12.2, 9.4, 16.0, 22.0],
    factions: ['Alliance of Sahel States (AES Forces)', 'JNIM', 'ISGS'],
    keywords: ['mali', 'burkina faso', 'niger', 'sahel', 'bamako', 'ouagadougou', 'niamey', 'gao', 'kidal', 'jnim', 'chad'],
    humanitarian_context: 'Escalating insurgent attacks, border-zone instability, and constrained humanitarian access across the Liptako-Gourma tri-border area.'
  },
  {
    id: 'red-sea-yemen',
    name: 'Red Sea & Yemen Maritime',
    region: 'Arabian Peninsula / Maritime',
    countries: ['Yemen', 'Red Sea', 'Gulf of Aden'],
    center: [43.5, 14.8],
    bbox: [41.5, 11.5, 52.0, 18.5],
    factions: ['Ansar Allah (Houthis)', 'Yemeni Government Forces', 'Coalition Naval Task Forces'],
    keywords: ['yemen', 'houthi', 'red sea', 'aden', 'hodeidah', 'sanaa', 'bab el-mandeb', 'maritime'],
    humanitarian_context: 'Anti-ship drone/missile threats in the Bab el-Mandeb corridor alongside prolonged humanitarian needs inside Yemen.'
  },
  {
    id: 'horn-of-africa',
    name: 'Horn of Africa / Somalia',
    region: 'East Africa',
    countries: ['Somalia', 'Ethiopia'],
    center: [45.3, 4.5],
    bbox: [37.5, -1.7, 51.4, 14.8],
    factions: ['Somali National Army (SNA)', 'Al-Shabaab', 'AUSSOM / Regional Forces', 'Ethiopian National Defense Force'],
    keywords: ['somalia', 'mogadishu', 'al-shabaab', 'shabaab', 'ethiopia', 'amhara', 'tigray', 'oromia', 'jubaland'],
    humanitarian_context: 'Counter-insurgency operations, IED incidents, and climate-compounded humanitarian vulnerabilities.'
  }
];

const CAMEO_LABELS = {
  '180': 'Unconventional violence / assault',
  '181': 'Abduction / hostage taking',
  '182': 'Physical assault / armed attack',
  '183': 'Bombing / explosive strike',
  '184': 'Use of human shields',
  '185': 'Attempted assassination',
  '186': 'Assassination',
  '190': 'Conventional military clash',
  '191': 'Impose blockade / restrict movement',
  '192': 'Territorial occupation / incursion',
  '193': 'Small arms & light weapons engagement',
  '194': 'Artillery & tank bombardment',
  '195': 'Aerial / missile / drone strike',
  '196': 'Ceasefire violation',
  '200': 'Unconventional mass violence',
  '201': 'Mass expulsion / forced displacement',
  '202': 'Mass killings',
  '203': 'Ethnic / sectarian violence',
  '204': 'Use of heavy / strategic weapons',
  '073': 'Humanitarian aid operation',
  '074': 'Military protection / peacekeeping'
};

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function classifyFromCameoAndText(eventBaseCode, text = '') {
  const t = text.toLowerCase();
  if (['183', '194', '195', '204'].includes(eventBaseCode)) return 'airstrike';
  if (['073', '074', '201'].includes(eventBaseCode)) return 'humanitarian';
  if (/(airstrike|air-strike|missile|drone|bombing|artillery|shelling|rocket|strike)/.test(t)) return 'airstrike';
  if (/(fire|thermal|explosion|blast|blaze)/.test(t)) return 'thermal';
  if (/(humanitarian|displaced|refugee|aid|relief|evacuation|famine|ocha|unhcr)/.test(t)) return 'humanitarian';
  return 'battle';
}

function detectTheater(text = '', lat = null, lng = null) {
  const lower = text.toLowerCase();
  for (const th of THEATERS) {
    if (th.keywords.some((kw) => lower.includes(kw))) return th;
  }
  if (typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    for (const th of THEATERS) {
      const [minLng, minLat, maxLng, maxLat] = th.bbox;
      if (lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat) return th;
    }
  }
  return null;
}

function extractDomain(url = '') {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return 'unknown';
  }
}

function makeEventId(source, seed) {
  return `${source.toLowerCase().replace(/\s+/g, '_')}_${crypto
    .createHash('sha1')
    .update(String(seed))
    .digest('hex')
    .slice(0, 12)}`;
}

/**
 * Pure Node.js single-file ZIP extractor (no external dependencies)
 */
function unzipFirstEntry(buffer) {
  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Invalid ZIP: EOCD not found');

  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  if (buffer.readUInt32LE(cdOffset) !== 0x02014b50) throw new Error('Invalid ZIP: CD header mismatch');

  const compressionMethod = buffer.readUInt16LE(cdOffset + 10);
  const compressedSize = buffer.readUInt32LE(cdOffset + 20);
  const localHeaderOffset = buffer.readUInt32LE(cdOffset + 42);

  const fileNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
  const extraLen = buffer.readUInt16LE(localHeaderOffset + 28);
  const dataStart = localHeaderOffset + 30 + fileNameLen + extraLen;
  const compressedData = buffer.subarray(dataStart, dataStart + compressedSize);

  if (compressionMethod === 0) return compressedData.toString('utf8');
  if (compressionMethod === 8) return zlib.inflateRawSync(compressedData).toString('utf8');
  throw new Error(`Unsupported ZIP compression method: ${compressionMethod}`);
}

async function fetchBufferWithTimeout(url, timeoutMs = 18000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 18000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json, text/plain, */*',
        ...(options.headers || {})
      },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url, options = {}, timeoutMs = 18000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      headers: { 'User-Agent': USER_AGENT, ...(options.headers || {}) },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function formatGdeltStamp(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00`
  );
}

function parseGdeltDateAdded(str) {
  if (!str || str.length < 14) return new Date().toISOString();
  return `${str.slice(0, 4)}-${str.slice(4, 6)}-${str.slice(6, 8)}T${str.slice(8, 10)}:${str.slice(10, 12)}:${str.slice(12, 14)}Z`;
}

function humanizeSlugFromUrl(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    const candidate = [...parts].reverse().find((p) => p.length > 16 && /[a-zA-Z]/.test(p));
    if (!candidate) return null;
    const clean = decodeURIComponent(candidate)
      .replace(/\.(html|htm|php|aspx)$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\d{5,}\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean.length < 12) return null;
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  } catch {
    return null;
  }
}

/**
 * 1. GDELT 2.0 Live 15-Minute Events Export Feed (100% Free, Keyless, Zero Rate Limits)
 */
async function fetchGdeltEvents() {
  const events = [];
  let latestUrl = null;
  try {
    const lastUpdate = await fetchTextWithTimeout('http://data.gdeltproject.org/gdeltv2/lastupdate.txt', {}, 15000);
    const exportLine = lastUpdate
      .split(/\r?\n/)
      .find((l) => l.includes('.export.CSV.zip'));
    if (exportLine) {
      latestUrl = exportLine.trim().split(/\s+/).pop();
    }
  } catch (err) {
    console.warn(`[GDELT 2.0] lastupdate.txt failed: ${err.message}`);
    return [];
  }

  if (!latestUrl) return [];

  // Extract latest timestamp and fetch last 16 x 15-min slices (last 4 hours of global events)
  const m = latestUrl.match(/(\d{14})\.export\.CSV\.zip$/);
  const urlsToFetch = [latestUrl];
  if (m) {
    const s = m[1];
    const baseTime = Date.UTC(
      Number(s.slice(0, 4)),
      Number(s.slice(4, 6)) - 1,
      Number(s.slice(6, 8)),
      Number(s.slice(8, 10)),
      Number(s.slice(10, 12)),
      0
    );
    // Pull 12 slices spread across the last 24 hours (every 2 hours + latest 4 slices) for rich timeline replay
    const offsetsMinutes = [15, 30, 45, 60, 120, 240, 360, 480, 720, 960, 1200, 1440];
    for (const off of offsetsMinutes) {
      const dt = new Date(baseTime - off * 60_000);
      urlsToFetch.push(`http://data.gdeltproject.org/gdeltv2/${formatGdeltStamp(dt)}.export.CSV.zip`);
    }
  }

  // Fetch in batches of 4
  for (let i = 0; i < urlsToFetch.length; i += 4) {
    const batch = urlsToFetch.slice(i, i + 4);
    const results = await Promise.allSettled(batch.map((u) => fetchBufferWithTimeout(u, 15000)));
    for (const res of results) {
      if (res.status !== 'fulfilled') continue;
      let tsv = '';
      try {
        tsv = unzipFirstEntry(res.value);
      } catch {
        continue;
      }
      const lines = tsv.split(/\r?\n/);
      for (const line of lines) {
        if (!line) continue;
        const c = line.split('\t');
        if (c.length < 61) continue;

        const globalEventId = c[0];
        const actor1Name = c[6] || '';
        const actor2Name = c[16] || '';
        const eventBaseCode = c[27] || '';
        const eventRootCode = c[28] || '';
        const numSources = Number(c[32] || 1);
        const numArticles = Number(c[33] || 1);
        const actionGeoFullName = c[52] || '';
        const actionGeoCountryCode = c[53] || '';
        const lat = Number(c[56]);
        const lng = Number(c[57]);
        const dateAdded = c[59] || '';
        const sourceUrl = c[60] || '';

        // Filter strictly to armed conflict, assaults, strikes, mass violence, or humanitarian aid
        const isConflict = ['18', '19', '20'].includes(eventRootCode) || ['073', '074'].includes(eventBaseCode);
        if (!isConflict) continue;
        if (!sourceUrl || Number.isNaN(lat) || Number.isNaN(lng) || (lat === 0 && lng === 0)) continue;

        const slug = humanizeSlugFromUrl(sourceUrl);
        const combinedText = `${actionGeoFullName} ${actor1Name} ${actor2Name} ${slug || ''} ${sourceUrl}`;
        const theater = detectTheater(combinedText, lat, lng);

        // Prioritize active war theaters OR high-multi-source global conflict events
        if (!theater && numSources < 2 && !['194', '195', '183', '202', '204'].includes(eventBaseCode)) {
          continue;
        }

        const cameoDesc = CAMEO_LABELS[eventBaseCode] || 'Armed conflict incident';
        const title = slug
          ? slug.slice(0, 130)
          : `${cameoDesc} — ${actionGeoFullName || actionGeoCountryCode}`.slice(0, 130);

        const actors = [actor1Name, actor2Name].filter(Boolean);
        const country = actionGeoFullName.split(',').pop()?.trim() || theater?.countries?.[0] || actionGeoCountryCode || 'International';
        const domain = extractDomain(sourceUrl);

        events.push({
          id: makeEventId('GDELT', globalEventId || `${lat}_${lng}_${sourceUrl}`),
          title,
          conflict_name: theater ? theater.name : 'Global Flashpoints',
          country,
          lat: Number(lat.toFixed(4)),
          lng: Number(lng.toFixed(4)),
          timestamp: parseGdeltDateAdded(dateAdded),
          event_type: classifyFromCameoAndText(eventBaseCode, combinedText),
          actors: actors.length > 0 ? actors : theater ? theater.factions.slice(0, 2) : ['Unidentified Actors'],
          fatalities_est: 0,
          source: 'GDELT',
          source_url: sourceUrl,
          verification_tier: numSources >= 3 ? 'CORROBORATED' : 'UNVERIFIED',
          summary: `${cameoDesc} near ${actionGeoFullName || country}. Tracked across ${numSources} source(s) / ${numArticles} article(s) via GDELT 2.0 live events stream.`,
          corroborating_domains: Math.max(1, numSources),
          domains: domain !== 'unknown' ? [domain] : [],
          thermal_match_km: null
        });
      }
    }
  }

  return events;
}

/**
 * 2. NASA FIRMS Thermal Anomalies (Optional: NASA_FIRMS_MAP_KEY)
 */
async function fetchNasaFirmsEvents() {
  const apiKey = process.env.NASA_FIRMS_MAP_KEY?.trim();
  if (!apiKey) return { status: 'awaiting_key', events: [] };

  const events = [];
  for (const th of THEATERS.slice(0, 6)) {
    const [w, s, e, n] = th.bbox;
    const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(
      apiKey
    )}/VIIRS_SNPP_NRT/${w},${s},${e},${n}/1`;
    try {
      const csv = await fetchTextWithTimeout(url, {}, 20000);
      const lines = csv.trim().split(/\r?\n/);
      if (lines.length < 2) continue;
      const headers = lines[0].split(',');
      const idx = (name) => headers.indexOf(name);

      const parsed = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',');
        const lat = Number(cols[idx('latitude')]);
        const lng = Number(cols[idx('longitude')]);
        const frp = Number(cols[idx('frp')] || 0);
        const conf = cols[idx('confidence')] || 'n';
        const acqDate = cols[idx('acq_date')] || new Date().toISOString().slice(0, 10);
        const acqTime = String(cols[idx('acq_time')] || '0000').padStart(4, '0');
        if (Number.isNaN(lat) || Number.isNaN(lng) || frp < 25) continue;
        parsed.push({ lat, lng, frp, conf, acqDate, acqTime });
      }

      parsed.sort((a, b) => b.frp - a.frp);
      for (const row of parsed.slice(0, 12)) {
        const iso = `${row.acqDate}T${row.acqTime.slice(0, 2)}:${row.acqTime.slice(2, 4)}:00Z`;
        events.push({
          id: makeEventId('FIRMS', `${row.lat}_${row.lng}_${iso}`),
          title: `Satellite Thermal Anomaly (${row.frp.toFixed(1)} MW FRP) — ${th.name}`,
          conflict_name: th.name,
          country: th.countries[0],
          lat: Number(row.lat.toFixed(4)),
          lng: Number(row.lng.toFixed(4)),
          timestamp: iso,
          event_type: 'thermal',
          actors: ['NASA VIIRS SNPP Satellite'],
          fatalities_est: 0,
          source: 'NASA FIRMS',
          source_url: 'https://firms.modaps.eosdis.nasa.gov/map/',
          verification_tier: 'CORROBORATED',
          summary: `VIIRS satellite detected high-intensity thermal signature (FRP ${row.frp.toFixed(1)} MW, confidence: ${row.conf}). May indicate strike impact, fire, or industrial heat.`,
          corroborating_domains: 1,
          domains: ['firms.modaps.eosdis.nasa.gov'],
          thermal_match_km: 0
        });
      }
    } catch (err) {
      console.warn(`[NASA FIRMS] ${th.id} skipped: ${err.message}`);
    }
  }
  return { status: 'active', events };
}

/**
 * 3. ACLED API via myACLED Login/OAuth (Optional: ACLED_EMAIL + ACLED_PASSWORD)
 */
async function fetchAcledEvents() {
  const email = process.env.ACLED_EMAIL?.trim();
  const password = process.env.ACLED_PASSWORD?.trim();
  if (!email || !password) return { status: 'awaiting_key', events: [] };

  try {
    const loginRes = await fetch('https://acleddata.com/user/login?_format=json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': USER_AGENT },
      body: JSON.stringify({ name: email, pass: password })
    });
    if (!loginRes.ok) throw new Error(`myACLED auth HTTP ${loginRes.status}`);
    const cookie = loginRes.headers.get('set-cookie');

    const since = new Date(Date.now() - 14 * 86400_000).toISOString().slice(0, 10);
    const dataUrl = `https://acleddata.com/api/acled/read?_format=json&event_date=${since}&event_date_where=>=&limit=200`;
    const payload = await fetchJsonWithTimeout(
      dataUrl,
      { headers: cookie ? { Cookie: cookie } : {} },
      20000
    );
    const rows = Array.isArray(payload?.data) ? payload.data : [];
    const events = rows
      .filter((r) => r.latitude && r.longitude)
      .map((r) => {
        const lat = Number(r.latitude);
        const lng = Number(r.longitude);
        const theater = detectTheater(`${r.country} ${r.location} ${r.notes || ''}`, lat, lng);
        const etRaw = `${r.event_type || ''} ${r.sub_event_type || ''}`.toLowerCase();
        const eventType = /(explosion|remote|air|drone|shelling)/.test(etRaw)
          ? 'airstrike'
          : 'battle';
        return {
          id: makeEventId('ACLED', r.event_id_cnty || `${r.event_date}_${r.location}_${r.notes?.slice(0, 30)}`),
          title: `${r.sub_event_type || r.event_type}: ${r.location || r.country}`.slice(0, 140),
          conflict_name: theater ? theater.name : r.region || 'Global Flashpoints',
          country: r.country || 'Unknown',
          lat: Number(lat.toFixed(4)),
          lng: Number(lng.toFixed(4)),
          timestamp: `${r.event_date}T12:00:00Z`,
          event_type: eventType,
          actors: [r.actor1, r.actor2].filter(Boolean),
          fatalities_est: Number(r.fatalities || 0),
          source: 'ACLED',
          source_url: 'https://acleddata.com/',
          verification_tier: 'VERIFIED',
          summary: String(r.notes || `${r.event_type} recorded by ACLED in ${r.location}, ${r.country}.`).slice(0, 320),
          corroborating_domains: 1,
          domains: ['acleddata.com'],
          thermal_match_km: null
        };
      });
    return { status: 'active', events };
  } catch (err) {
    console.warn(`[ACLED] skipped: ${err.message}`);
    return { status: 'error', error: err.message, events: [] };
  }
}

/**
 * 4. ReliefWeb UN OCHA API (Optional: RELIEFWEB_APPNAME)
 */
async function fetchReliefWebEvents() {
  const appname = process.env.RELIEFWEB_APPNAME?.trim();
  if (!appname) return { status: 'awaiting_key', events: [] };

  try {
    const url = `https://api.reliefweb.int/v2/reports?appname=${encodeURIComponent(appname)}`;
    const payload = await fetchJsonWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          limit: 40,
          preset: 'latest',
          fields: {
            include: ['title', 'url', 'date.created', 'primary_country.name', 'primary_country.location', 'source.name']
          },
          query: { value: 'conflict OR humanitarian OR displacement' }
        })
      },
      18000
    );

    const rows = Array.isArray(payload?.data) ? payload.data : [];
    const events = [];
    for (const item of rows) {
      const f = item.fields || {};
      const countryName = f.primary_country?.name || 'International';
      const loc = f.primary_country?.location;
      const theater = detectTheater(`${f.title || ''} ${countryName}`);
      const lat = typeof loc?.lat === 'number' ? loc.lat : theater?.center?.[1];
      const lng = typeof loc?.lon === 'number' ? loc.lon : theater?.center?.[0];
      if (typeof lat !== 'number' || typeof lng !== 'number') continue;

      events.push({
        id: makeEventId('RELIEFWEB', item.id || f.url),
        title: String(f.title || 'UN OCHA Humanitarian Situation Report').slice(0, 140),
        conflict_name: theater ? theater.name : `${countryName} Humanitarian`,
        country: countryName,
        lat: Number(lat.toFixed(4)),
        lng: Number(lng.toFixed(4)),
        timestamp: f.date?.created || new Date().toISOString(),
        event_type: 'humanitarian',
        actors: (f.source || []).map((s) => s.name).filter(Boolean).slice(0, 2),
        fatalities_est: 0,
        source: 'ReliefWeb',
        source_url: f.url || 'https://reliefweb.int/',
        verification_tier: 'VERIFIED',
        summary: `Official humanitarian situation report published via UN OCHA ReliefWeb covering ${countryName}.`,
        corroborating_domains: 1,
        domains: ['reliefweb.int'],
        thermal_match_km: null
      });
    }
    return { status: 'active', events };
  } catch (err) {
    console.warn(`[ReliefWeb] skipped: ${err.message}`);
    return { status: 'error', error: err.message, events: [] };
  }
}

/**
 * 5. UCDP API (Optional: UCDP_ACCESS_TOKEN)
 */
async function fetchUcdpEvents() {
  const token = process.env.UCDP_ACCESS_TOKEN?.trim();
  if (!token) return { status: 'awaiting_key', events: [] };

  try {
    const url = 'https://ucdpapi.pcr.uu.se/api/gedevents/26.1?pagesize=80&page=0';
    const payload = await fetchJsonWithTimeout(
      url,
      { headers: { 'x-ucdp-access-token': token } },
      18000
    );
    const rows = Array.isArray(payload?.Result) ? payload.Result : [];
    const events = rows
      .filter((r) => r.latitude && r.longitude)
      .map((r) => {
        const lat = Number(r.latitude);
        const lng = Number(r.longitude);
        const theater = detectTheater(`${r.country} ${r.conflict_name || ''}`, lat, lng);
        return {
          id: makeEventId('UCDP', r.id || `${r.date_start}_${r.where_coordinates}`),
          title: `${r.conflict_name || 'Armed Conflict'}: ${r.where_coordinates || r.country}`.slice(0, 140),
          conflict_name: theater ? theater.name : r.conflict_name || 'Global Flashpoints',
          country: r.country || 'Unknown',
          lat: Number(lat.toFixed(4)),
          lng: Number(lng.toFixed(4)),
          timestamp: r.date_end ? `${r.date_end.slice(0, 10)}T12:00:00Z` : new Date().toISOString(),
          event_type: 'battle',
          actors: [r.side_a, r.side_b].filter(Boolean),
          fatalities_est: Number(r.best || 0),
          source: 'UCDP',
          source_url: 'https://ucdp.uu.se/',
          verification_tier: 'VERIFIED',
          summary: `Uppsala Conflict Data Program (UCDP) validated conflict record: ${r.side_a} vs. ${r.side_b}.`,
          corroborating_domains: 1,
          domains: ['ucdp.uu.se'],
          thermal_match_km: null
        };
      });
    return { status: 'active', events };
  } catch (err) {
    console.warn(`[UCDP] skipped: ${err.message}`);
    return { status: 'error', error: err.message, events: [] };
  }
}

/**
 * Deduplication + Cross-Source Verification Engine
 */
function deduplicateAndVerify(rawEvents) {
  const thermalEvents = rawEvents.filter((e) => e.source === 'NASA FIRMS');
  const merged = [];

  for (const ev of rawEvents) {
    const existing = merged.find((m) => {
      if (m.conflict_name !== ev.conflict_name) return false;
      if (m.event_type !== ev.event_type) return false;
      const dist = haversineKm(m.lat, m.lng, ev.lat, ev.lng);
      const dtHours = Math.abs(new Date(m.timestamp) - new Date(ev.timestamp)) / 3_600_000;
      return dist <= 15 && dtHours <= 12;
    });

    if (existing) {
      const domainSet = new Set([...(existing.domains || []), ...(ev.domains || [])]);
      existing.domains = [...domainSet];
      existing.corroborating_domains = Math.max(
        existing.corroborating_domains || 1,
        ev.corroborating_domains || 1,
        domainSet.size
      );
      existing.fatalities_est = Math.max(existing.fatalities_est || 0, ev.fatalities_est || 0);
      if (ev.verification_tier === 'VERIFIED') {
        existing.verification_tier = 'VERIFIED';
        existing.source = ev.source;
        existing.source_url = ev.source_url;
      }
    } else {
      merged.push({ ...ev });
    }
  }

  for (const ev of merged) {
    if (ev.source !== 'NASA FIRMS' && thermalEvents.length > 0) {
      let minDist = Infinity;
      for (const th of thermalEvents) {
        const d = haversineKm(ev.lat, ev.lng, th.lat, th.lng);
        if (d < minDist) minDist = d;
      }
      if (minDist <= 15) {
        ev.thermal_match_km = Number(minDist.toFixed(1));
      }
    }

    if (['ACLED', 'ReliefWeb', 'UCDP'].includes(ev.source)) {
      ev.verification_tier = 'VERIFIED';
    } else if (ev.corroborating_domains >= 3 || (ev.thermal_match_km !== null && ev.thermal_match_km <= 15)) {
      ev.verification_tier = 'CORROBORATED';
    } else {
      ev.verification_tier = 'UNVERIFIED';
    }

    delete ev.domains;
  }

  merged.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  // Cap at 600 freshest events to keep payload ultra-fast (< 250 KB) for 60 FPS map performance
  return merged.slice(0, 600);
}

function buildTheatersSummary(events) {
  const now = Date.now();
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now - (29 - i) * 86400_000);
    return d.toISOString().slice(0, 10);
  });

  return THEATERS.map((th) => {
    const thEvents = events.filter((e) => e.conflict_name === th.name);
    const byType = { battle: 0, airstrike: 0, thermal: 0, humanitarian: 0 };
    const byTier = { VERIFIED: 0, CORROBORATED: 0, UNVERIFIED: 0 };
    let fatalities = 0;

    const dailyMap = Object.fromEntries(days.map((d) => [d, 0]));
    for (const e of thEvents) {
      byType[e.event_type] = (byType[e.event_type] || 0) + 1;
      byTier[e.verification_tier] = (byTier[e.verification_tier] || 0) + 1;
      fatalities += e.fatalities_est || 0;
      const dayKey = String(e.timestamp).slice(0, 10);
      if (dayKey in dailyMap) dailyMap[dayKey] += 1;
    }

    const intensitySeries = days.map((date) => ({
      date,
      label: date.slice(5),
      events: dailyMap[date]
    }));

    const topSources = [];
    const seenUrls = new Set();
    for (const e of thEvents) {
      if (e.source_url && !seenUrls.has(e.source_url)) {
        seenUrls.add(e.source_url);
        topSources.push({
          title: e.title,
          source: e.source,
          url: e.source_url,
          verification_tier: e.verification_tier,
          timestamp: e.timestamp
        });
      }
      if (topSources.length >= 6) break;
    }

    const activityLevel =
      thEvents.length >= 18 ? 'HIGH' : thEvents.length >= 6 ? 'ELEVATED' : 'MONITORED';

    return {
      id: th.id,
      name: th.name,
      region: th.region,
      countries: th.countries,
      center: th.center,
      factions: th.factions,
      humanitarian_context: th.humanitarian_context,
      event_count: thEvents.length,
      fatalities_est: fatalities,
      activity_level: activityLevel,
      by_type: byType,
      by_tier: byTier,
      intensity_30d: intensitySeries,
      top_sources: topSources
    };
  }).sort((a, b) => b.event_count - a.event_count);
}

async function readCachedEvents() {
  try {
    const raw = await fs.readFile(path.join(DATA_DIR, 'events.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function main() {
  await loadDotEnv();
  await fs.mkdir(DATA_DIR, { recursive: true });

  console.log('[AEGIS OSINT] Starting multi-source fetch...');
  const [gdeltEvents, firmsRes, acledRes, rwRes, ucdpRes, cachedEvents] = await Promise.all([
    fetchGdeltEvents(),
    fetchNasaFirmsEvents(),
    fetchAcledEvents(),
    fetchReliefWebEvents(),
    fetchUcdpEvents(),
    readCachedEvents()
  ]);

  // Keep rolling 30-day cached history merged with new live events
  const cutoff30d = Date.now() - 30 * 86400_000;
  const recentCache = cachedEvents.filter((e) => new Date(e.timestamp).getTime() >= cutoff30d);

  const combinedRaw = [
    ...gdeltEvents,
    ...firmsRes.events,
    ...acledRes.events,
    ...rwRes.events,
    ...ucdpRes.events,
    ...recentCache
  ];

  let finalEvents = deduplicateAndVerify(combinedRaw);
  const fallbackUsed = gdeltEvents.length === 0 && firmsRes.events.length === 0 && acledRes.events.length === 0 && finalEvents.length > 0;

  const theaters = buildTheatersSummary(finalEvents);
  const meta = {
    last_updated: new Date().toISOString(),
    fallback_used: fallbackUsed,
    total_events: finalEvents.length,
    counts_by_type: {
      battle: finalEvents.filter((e) => e.event_type === 'battle').length,
      airstrike: finalEvents.filter((e) => e.event_type === 'airstrike').length,
      thermal: finalEvents.filter((e) => e.event_type === 'thermal').length,
      humanitarian: finalEvents.filter((e) => e.event_type === 'humanitarian').length
    },
    counts_by_tier: {
      VERIFIED: finalEvents.filter((e) => e.verification_tier === 'VERIFIED').length,
      CORROBORATED: finalEvents.filter((e) => e.verification_tier === 'CORROBORATED').length,
      UNVERIFIED: finalEvents.filter((e) => e.verification_tier === 'UNVERIFIED').length
    },
    sources: {
      gdelt: { status: gdeltEvents.length > 0 ? 'active' : 'throttled', count: gdeltEvents.length, keyless: true },
      nasa_firms: { status: firmsRes.status, count: firmsRes.events.length, keyless: false },
      acled: { status: acledRes.status, count: acledRes.events.length, keyless: false },
      reliefweb: { status: rwRes.status, count: rwRes.events.length, keyless: false },
      ucdp: { status: ucdpRes.status, count: ucdpRes.events.length, keyless: false }
    }
  };

  await Promise.all([
    fs.writeFile(path.join(DATA_DIR, 'events.json'), JSON.stringify(finalEvents, null, 2)),
    fs.writeFile(path.join(DATA_DIR, 'theaters.json'), JSON.stringify(theaters, null, 2)),
    fs.writeFile(path.join(DATA_DIR, 'pipeline_meta.json'), JSON.stringify(meta, null, 2))
  ]);

  console.log(
    `[AEGIS OSINT] Completed: ${finalEvents.length} normalized events across ${theaters.length} theaters (GDELT=${gdeltEvents.length}, FIRMS=${firmsRes.events.length}, ACLED=${acledRes.events.length}, RW=${rwRes.events.length}, UCDP=${ucdpRes.events.length}).`
  );
}

main().catch((err) => {
  console.error('[AEGIS OSINT] Fatal error:', err);
  process.exit(1);
});
