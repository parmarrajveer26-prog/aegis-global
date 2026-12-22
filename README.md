# AEGIS GLOBAL — Real-Time $0 Global Conflict Intelligence

**AEGIS GLOBAL** is a real-time, strictly $0-cost open-source intelligence (OSINT) global conflict tracker built with React, Vite, Tailwind CSS, MapLibre GL JS (3D Globe + 2D Map), Recharts, and automated GitHub Actions data pipelines deployed on **Vercel Hobby**.

## $0 Forever Stack
- **Frontend:** React 18 + Vite 5 + Tailwind CSS + Lucide Icons
- **3D Globe & 2D Map:** MapLibre GL JS v5 + CARTO Dark Matter free tiles (no Mapbox token)
- **Analytics:** Recharts 30-day escalation trend charts + 30-day intensity heatmaps
- **Automated Data Pipeline:** `scripts/fetch_osint.mjs` via GitHub Actions every 30 minutes
- **Hosting:** Vercel Hobby (free forever, no credit card)

## Multi-Source OSINT Pipeline
1. **GDELT 2.0 15-Min Events Feed** — Active immediately, 100% free & keyless.
2. **NASA FIRMS** (`NASA_FIRMS_MAP_KEY`) — Optional free satellite thermal anomalies & 15 km spatial corroboration.
3. **ACLED** (`ACLED_EMAIL`, `ACLED_PASSWORD`) — Optional free myACLED researcher-verified battles & casualties.
4. **ReliefWeb / UN OCHA** (`RELIEFWEB_APPNAME`) — Optional free humanitarian crisis reports.
5. **UCDP** (`UCDP_ACCESS_TOKEN`) — Optional free Uppsala Conflict Data Program validated baseline events.

## Local Development
```bash
npm install
npm run fetch-osint
npm run dev
```

## Production Build
```bash
npm run build
```

## Deploy to GitHub & Vercel Hobby ($0)
1. Create a **public** repository named `aegis-global` under `https://github.com/parmarrajveer26-prog`.
2. Push this project to `main`.
3. In GitHub: **Settings → Actions → General → Workflow permissions** → enable **Read and write permissions**.
4. Optional API keys: Add any free keys under **Settings → Secrets and variables → Actions** (`.env` is gitignored and never committed).
5. In **Vercel** (`https://vercel.com`), click **Add New → Project**, import `parmarrajveer26-prog/aegis-global`, and click **Deploy**. Every 30-minute GitHub Action commit will automatically update your live Vercel site at $0 cost.
