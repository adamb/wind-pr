import type { LatestResponse } from "./types.js";

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderFaviconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#g)"/>
  <path d="M12 24h26a6 6 0 1 0-6-6" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M12 35h36a6 6 0 1 1-6 6" fill="none" stroke="#e0f2fe" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M12 46h18a5 5 0 1 1-5 5" fill="none" stroke="#bae6fd" stroke-width="4" stroke-linecap="round"/>
</svg>`;
}

export function renderManifest(spotName: string): string {
  return JSON.stringify(
    {
      name: `${spotName} Live Wind`,
      short_name: `${spotName} Wind`,
      description: `Live wind, gusts, rain, and tides for ${spotName}, Puerto Rico`,
      start_url: "/",
      display: "standalone",
      background_color: "#0b1320",
      theme_color: "#0b1320",
      icons: [
        {
          src: "/favicon.svg",
          sizes: "any",
          type: "image/svg+xml",
        },
      ],
    },
    null,
    2
  );
}

export function renderRobotsTxt(origin = "https://wind.dev.pr"): string {
  return `User-agent: *\nAllow: /\nDisallow: /api/ingest\n\nSitemap: ${origin}/sitemap.xml\n`;
}

export function renderSitemapXml(
  origin = "https://wind.dev.pr",
  lastmodIso?: string
): string {
  const lastmod = lastmodIso ? `\n    <lastmod>${escapeHtml(lastmodIso)}</lastmod>` : "";
  const alts =
    `\n    <xhtml:link rel="alternate" hreflang="en" href="${origin}/"/>` +
    `\n    <xhtml:link rel="alternate" hreflang="es" href="${origin}/es"/>` +
    `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${origin}/"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${origin}/</loc>${lastmod}
    <changefreq>always</changefreq>
    <priority>1.0</priority>${alts}
  </url>
  <url>
    <loc>${origin}/es</loc>${lastmod}
    <changefreq>always</changefreq>
    <priority>1.0</priority>${alts}
  </url>
</urlset>
`;
}

export function renderPageHtml(
  spotName: string,
  spotRegion: string,
  initialLatest: LatestResponse | null,
  initialLang: "es" | "en" | null = null
): string {
  const safeName = escapeHtml(spotName);
  const safeRegion = escapeHtml(spotRegion);
  const isEs = initialLang === "es";
  const htmlLang = isEs ? "es-PR" : "en";
  const canonicalUrl = isEs ? "https://wind.dev.pr/es" : "https://wind.dev.pr/";
  const pageTitle = isEs
    ? `${safeName} Viento en Vivo · wind.dev.pr`
    : `${safeName} Live Wind · wind.dev.pr`;
  const pageDesc = isEs
    ? `Viento en vivo, ráfagas, dirección, lluvia y mareas NOAA para ${safeName}, ${safeRegion}.`
    : `Live wind speed, gusts, direction, rain, and NOAA tides for ${safeName}, ${safeRegion}.`;
  const bootstrapJson = JSON.stringify(initialLatest).replaceAll("<", "\\u003c");
  const initialLangJson = JSON.stringify(initialLang);

  return `<!doctype html>
<html lang="${htmlLang}" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${pageTitle}</title>
  <meta name="description" content="${pageDesc}" />
  <link rel="canonical" href="${canonicalUrl}" />
  <link rel="alternate" hreflang="en" href="https://wind.dev.pr/" />
  <link rel="alternate" hreflang="es" href="https://wind.dev.pr/es" />
  <link rel="alternate" hreflang="x-default" href="https://wind.dev.pr/" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="wind.dev.pr" />
  <meta property="og:title" content="${pageTitle}" />
  <meta property="og:description" content="${pageDesc}" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta name="twitter:card" content="summary" />
  <meta name="theme-color" content="#0b1320" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <style>
    :root {
      --bg: #08101c;
      --bg-grad: radial-gradient(1200px 600px at 80% -10%, rgba(14,165,233,0.16), transparent 60%);
      --card: #101b2d;
      --card-2: #152339;
      --border: rgba(148, 163, 184, 0.16);
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #38bdf8;
      --gust: #f59e0b;
      --rain: #60a5fa;
      --pressure: #c084fc;
      --tide: #2dd4bf;
      --prime-bg: rgba(16, 185, 129, 0.16);
      --prime-fg: #34d399;
      --good-bg: rgba(56, 189, 248, 0.16);
      --good-fg: #38bdf8;
      --warn-bg: rgba(245, 158, 11, 0.16);
      --warn-fg: #fbbf24;
      --danger-bg: rgba(239, 68, 68, 0.18);
      --danger-fg: #f87171;
      --neutral-bg: rgba(148, 163, 184, 0.14);
      --neutral-fg: #cbd5e1;
      --grid: rgba(148, 163, 184, 0.13);
      --sea: rgba(14, 165, 233, 0.22);
      --sand: rgba(217, 179, 120, 0.16);
    }
    html[data-theme="light"] {
      --bg: #f1f5f9;
      --bg-grad: radial-gradient(1200px 600px at 80% -10%, rgba(14,165,233,0.12), transparent 60%);
      --card: #ffffff;
      --card-2: #f8fafc;
      --border: rgba(15, 23, 42, 0.10);
      --text: #0f172a;
      --muted: #475569;
      --accent: #0284c7;
      --gust: #d97706;
      --rain: #2563eb;
      --pressure: #7c3aed;
      --tide: #0d9488;
      --prime-bg: rgba(16, 185, 129, 0.14);
      --prime-fg: #047857;
      --good-bg: rgba(2, 132, 199, 0.12);
      --good-fg: #0369a1;
      --warn-bg: rgba(217, 119, 6, 0.14);
      --warn-fg: #b45309;
      --danger-bg: rgba(220, 38, 38, 0.14);
      --danger-fg: #b91c1c;
      --neutral-bg: rgba(100, 116, 139, 0.12);
      --neutral-fg: #334155;
      --grid: rgba(15, 23, 42, 0.09);
      --sea: rgba(2, 132, 199, 0.16);
      --sand: rgba(217, 179, 120, 0.28);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: var(--bg-grad), var(--bg);
      color: var(--text);
      min-height: 100vh;
      -webkit-font-smoothing: antialiased;
    }
    .wrap {
      max-width: 960px;
      margin: 0 auto;
      padding: 16px 14px 40px;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
      flex-wrap: wrap;
    }
    .title-group h1 {
      margin: 0;
      font-size: 1.35rem;
      letter-spacing: -0.02em;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .subtitle {
      font-size: 0.82rem;
      color: var(--muted);
      margin-top: 2px;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .live-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: var(--prime-fg);
      display: inline-block;
      box-shadow: 0 0 0 3px var(--prime-bg);
    }
    .live-dot.stale {
      background: var(--warn-fg);
      box-shadow: 0 0 0 3px var(--warn-bg);
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .nav-pill {
      text-decoration: none;
      color: var(--accent);
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 6px 10px;
      font-size: 0.78rem;
      font-weight: 600;
    }
    .segmented {
      display: inline-flex;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 2px;
    }
    .segmented button {
      border: 0;
      background: transparent;
      color: var(--muted);
      font-size: 0.78rem;
      font-weight: 600;
      padding: 5px 9px;
      border-radius: 8px;
      cursor: pointer;
    }
    .segmented button.active {
      background: var(--accent);
      color: #fff;
    }
    .icon-btn {
      border: 1px solid var(--border);
      background: var(--card);
      color: var(--text);
      border-radius: 10px;
      padding: 6px 10px;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
    }
    .banner {
      display: none;
      margin-bottom: 12px;
      padding: 10px 14px;
      border-radius: 12px;
      font-size: 0.86rem;
      font-weight: 500;
      border: 1px solid var(--border);
    }
    .banner.show { display: block; }
    .banner.warn { background: var(--warn-bg); color: var(--warn-fg); }
    .banner.info { background: var(--good-bg); color: var(--good-fg); }

    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 16px;
      margin-bottom: 14px;
    }
    .hero {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 16px;
      align-items: center;
    }
    @media (max-width: 680px) {
      .hero { grid-template-columns: 1fr; }
    }
    .pills {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-bottom: 14px;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.01em;
    }
    .pill.prime { background: var(--prime-bg); color: var(--prime-fg); }
    .pill.good, .pill.info { background: var(--good-bg); color: var(--good-fg); }
    .pill.warn, .pill.caution { background: var(--warn-bg); color: var(--warn-fg); }
    .pill.danger { background: var(--danger-bg); color: var(--danger-fg); }
    .pill.neutral { background: var(--neutral-bg); color: var(--neutral-fg); }

    .wind-numbers {
      display: flex;
      align-items: baseline;
      gap: 20px;
      flex-wrap: wrap;
    }
    .big-stat {
      display: flex;
      flex-direction: column;
    }
    .big-label {
      font-size: 0.72rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--muted);
      font-weight: 700;
    }
    .big-val {
      font-size: 3.1rem;
      font-weight: 800;
      line-height: 1.02;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
    }
    .big-val.gust {
      color: var(--gust);
      font-size: 2.35rem;
    }
    .unit-tag {
      font-size: 0.95rem;
      font-weight: 600;
      color: var(--muted);
      margin-left: 3px;
    }
    .sub-stats {
      margin-top: 14px;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
    }
    .mini-stat .k {
      font-size: 0.72rem;
      color: var(--muted);
      display: block;
    }
    .mini-stat .v {
      font-size: 0.95rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }

    .compass-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }
    .compass-svg {
      width: 176px;
      height: 176px;
      display: block;
    }
    .dir-caption {
      text-align: center;
      font-size: 0.86rem;
      font-weight: 700;
    }
    .dir-sub {
      text-align: center;
      font-size: 0.75rem;
      color: var(--muted);
    }

    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
      flex-wrap: wrap;
    }
    .section-head h2 {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .legend {
      display: flex;
      gap: 12px;
      font-size: 0.76rem;
      color: var(--muted);
      align-items: center;
      flex-wrap: wrap;
    }
    .swatch {
      width: 10px;
      height: 3px;
      border-radius: 2px;
      display: inline-block;
      margin-right: 4px;
      vertical-align: middle;
    }
    .chart-box {
      position: relative;
      width: 100%;
    }
    canvas.chart {
      width: 100%;
      display: block;
      touch-action: pan-y;
    }
    .tooltip {
      position: absolute;
      pointer-events: none;
      background: var(--card-2);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 7px 10px;
      font-size: 0.76rem;
      line-height: 1.4;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
      display: none;
      z-index: 10;
      white-space: nowrap;
    }

    .grid-2 {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 14px;
    }
    @media (max-width: 760px) {
      .grid-2 { grid-template-columns: 1fr; }
    }

    .tide-meta {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
    }
    .cond-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .cond-tile {
      background: var(--card-2);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px 12px;
    }
    .cond-tile .k {
      font-size: 0.72rem;
      color: var(--muted);
      display: block;
    }
    .cond-tile .v {
      font-size: 1.15rem;
      font-weight: 700;
      margin-top: 2px;
      display: block;
      font-variant-numeric: tabular-nums;
    }
    .cond-tile .s {
      font-size: 0.73rem;
      color: var(--muted);
      margin-top: 2px;
      display: block;
    }

    footer {
      margin-top: 16px;
      text-align: center;
      font-size: 0.75rem;
      color: var(--muted);
      line-height: 1.6;
    }
    footer a {
      color: var(--accent);
      text-decoration: none;
    }
    footer a:hover {
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="title-group">
        <h1>${safeName} <span id="hdrSub" style="font-weight:500;color:var(--muted);font-size:0.95rem;">Live Wind</span></h1>
        <div class="subtitle">
          <span id="liveDot" class="live-dot"></span>
          <span id="freshnessText">Loading…</span>
          <span>·</span>
          <span>${safeRegion}</span>
        </div>
      </div>
      <div class="controls">
        <a id="gridLink" class="nav-pill" href="https://grid.dev.pr">⚡ LUMA &amp; AAA</a>
        <div class="segmented" role="group" aria-label="Language">
          <button id="langEs" type="button" lang="es">Español</button>
          <button id="langEn" class="active" type="button" lang="en">English</button>
        </div>
        <div class="segmented" role="group" aria-label="Wind speed units">
          <button id="unitKt" class="active" type="button">kt</button>
          <button id="unitMph" type="button">mph</button>
        </div>
        <button id="themeBtn" class="icon-btn" type="button" title="Toggle light/dark theme">☀️</button>
      </div>
    </header>

    <div id="statusBanner" class="banner"></div>

    <section class="card hero" aria-label="Current wind conditions">
      <div>
        <div id="pills" class="pills"></div>
        <div class="wind-numbers">
          <div class="big-stat">
            <span id="lblWind" class="big-label">Wind</span>
            <span class="big-val"><span id="valSpeed">--</span><span class="unit-tag" data-unit>kt</span></span>
          </div>
          <div class="big-stat">
            <span id="lblGust" class="big-label">Gust</span>
            <span class="big-val gust"><span id="valGust">--</span><span class="unit-tag" data-unit>kt</span></span>
          </div>
        </div>
        <div class="sub-stats">
          <div class="mini-stat">
            <span id="lbl30m" class="k">30m Range</span>
            <span class="v" id="val30m">--</span>
          </div>
          <div class="mini-stat">
            <span id="lblMaxToday" class="k">Max Today</span>
            <span class="v" id="valMaxToday">--</span>
          </div>
          <div class="mini-stat">
            <span id="lblRainNow" class="k">Rain Now</span>
            <span class="v" id="valRainNow">--</span>
          </div>
        </div>
      </div>

      <div class="compass-wrap">
        <svg id="compassSvg" class="compass-svg" viewBox="0 0 180 180" aria-label="Wind direction compass"></svg>
        <div id="dirCaption" class="dir-caption">--</div>
        <div id="dirSub" class="dir-sub">10m avg: --</div>
      </div>
    </section>

    <section class="card" aria-label="Wind history chart">
      <div class="section-head">
        <div>
          <h2 id="hWindChart">Wind, Gusts &amp; Direction</h2>
          <div class="legend">
            <span><i class="swatch" style="background:var(--accent)"></i><span id="legSustained">Sustained</span></span>
            <span><i class="swatch" style="background:var(--gust)"></i><span id="legGust">Gust</span></span>
            <span id="legDir">↑ Wind from</span>
          </div>
        </div>
        <div class="segmented" id="rangeTabs" role="tablist" aria-label="History window">
          <button type="button" data-range="3h">3h</button>
          <button type="button" data-range="12h">12h</button>
          <button type="button" data-range="24h" class="active">24h</button>
          <button type="button" data-range="3d">3d</button>
          <button type="button" data-range="7d">7d</button>
        </div>
      </div>
      <div class="chart-box">
        <canvas id="windChart" class="chart" height="260"></canvas>
        <div id="windTip" class="tooltip"></div>
      </div>
    </section>

    <section class="card" aria-label="Rain and pressure chart">
      <div class="section-head">
        <h2 id="hRainChart">Rain &amp; Barometric Pressure</h2>
        <div class="legend">
          <span><i class="swatch" style="background:var(--rain)"></i><span id="legRain">Rain rate (in/h)</span></span>
          <span><i class="swatch" style="background:var(--pressure)"></i><span id="legPress">Pressure (inHg)</span></span>
        </div>
      </div>
      <div class="chart-box">
        <canvas id="rainChart" class="chart" height="165"></canvas>
        <div id="rainTip" class="tooltip"></div>
      </div>
    </section>

    <div class="grid-2">
      <section class="card" aria-label="NOAA tides">
        <div class="section-head">
          <h2 id="tideTitle">Tides · Fajardo (NOAA)</h2>
          <span id="tideTrendPill" class="pill neutral">--</span>
        </div>
        <div class="chart-box">
          <canvas id="tideChart" class="chart" height="150"></canvas>
        </div>
        <div class="tide-meta">
          <div class="mini-stat">
            <span id="lblTideNow" class="k">Now</span>
            <span class="v" id="tideNow">--</span>
          </div>
          <div class="mini-stat">
            <span id="lblTideHigh" class="k">Next High</span>
            <span class="v" id="tideHigh">--</span>
          </div>
          <div class="mini-stat">
            <span id="lblTideLow" class="k">Next Low</span>
            <span class="v" id="tideLow">--</span>
          </div>
        </div>
      </section>

      <section class="card" aria-label="Outdoor conditions">
        <div class="section-head">
          <h2 id="hCond">Conditions</h2>
        </div>
        <div class="cond-grid">
          <div class="cond-tile">
            <span id="lblTemp" class="k">Air Temp</span>
            <span class="v" id="condTemp">--</span>
            <span class="s" id="condFeels">Feels --</span>
          </div>
          <div class="cond-tile">
            <span id="lblHum" class="k">Humidity</span>
            <span class="v" id="condHum">--</span>
            <span class="s" id="condDew">Dew --</span>
          </div>
          <div class="cond-tile">
            <span id="lblUv" class="k">UV &amp; Sun</span>
            <span class="v" id="condUv">--</span>
            <span class="s" id="condSolar">-- W/m²</span>
          </div>
          <div class="cond-tile">
            <span id="lblRainPress" class="k">Rain &amp; Pressure</span>
            <span class="v" id="condRainToday">--</span>
            <span class="s" id="condPressure">-- inHg</span>
          </div>
        </div>
      </section>
    </div>

    <footer>
      <span id="footLine1">${safeName}, ${safeRegion} · Rooftop ultrasonic sensor · Updates every 60s · Tides via NOAA CO-OPS</span><br/>
      <span id="footLine2">No login required · Read-only API:</span> <code>/api/latest</code> &amp; <code>/api/history?range=24h</code><br/>
      &copy; 2026 Adam Beguelin · <a href="https://blog.beguelin.com" target="_blank" rel="noopener noreferrer">blog.beguelin.com</a> · <a id="footGridLink" href="https://grid.dev.pr">grid.dev.pr</a>
    </footer>
  </div>

  <script>
    const BOOTSTRAP = ${bootstrapJson};
    const INITIAL_LANG = ${initialLangJson};
    const SPOT_NAME = ${JSON.stringify(spotName)};
    const SPOT_REGION = ${JSON.stringify(spotRegion)};
    const PR_TZ = "America/Puerto_Rico";

    const I18N = {
      en: {
        locale: "en-US",
        pageTitle: SPOT_NAME + " Live Wind · wind.dev.pr",
        hdrSub: "Live Wind",
        gridLink: "⚡ LUMA & AAA",
        wind: "Wind",
        gust: "Gust",
        range30m: "30m Range",
        maxToday: "Max Today",
        rainNow: "Rain Now",
        dry: "Dry",
        rainingPill: "🌧 Rain Now",
        windChart: "Wind, Gusts & Direction",
        sustained: "Sustained",
        dirLegend: "↑ Wind from",
        rainChart: "Rain & Barometric Pressure",
        rainRate: "Rain rate (in/h)",
        pressure: "Pressure (inHg)",
        tidesPrefix: "Tides · ",
        rising: "↗ Rising",
        falling: "↘ Falling",
        now: "Now",
        nextHigh: "Next High",
        nextLow: "Next Low",
        conditions: "Conditions",
        airTemp: "Air Temp",
        feelsLike: "Feels like ",
        humidity: "Humidity",
        dewpoint: "Dewpoint ",
        uvSun: "UV & Sun",
        rainPress: "Rain & Pressure",
        today: " today",
        ocean: "OCEAN",
        land: "LAND",
        avg10m: "10m avg: ",
        amberDot: " (amber dot)",
        noReadings: "No readings yet",
        waiting: "Waiting for first sensor reading",
        waitingBanner: "Station is online and waiting for the first Ecowitt reading to arrive.",
        staleBanner: (m) => "Sensor data is " + m + " minutes old — check back shortly before driving over.",
        updatedSec: (s) => "Updated " + s + "s ago",
        updatedMin: (m) => "Updated " + m + "m ago",
        updatedHr: (h, m) => "Updated " + h + "h " + m + "m ago",
        noWindHist: "No wind history yet for this range",
        noRainHist: "No rain / pressure history yet",
        tipDir: "Dir: ",
        tipRain: "Rain: ",
        tipPress: "Pressure: ",
        foot1: SPOT_NAME + ", " + SPOT_REGION + " · Rooftop ultrasonic sensor · Updates every 60s · Tides via NOAA CO-OPS",
        foot2: "No login required · Read-only API:",
        kite: {
          calm: "Light / Calm",
          foil: "Foil / Light Wind",
          prime: "Prime Kite",
          strong: "Strong Wind",
          storm: "Storm / Nuking",
          unknown: "No Data",
        },
        angle: {
          onshore: "Onshore",
          "side-onshore": "Side-Onshore",
          "side-shore": "Side-Shore",
          "side-offshore": "Side-Offshore",
          offshore: "Offshore",
          unknown: "Direction N/A",
        },
        gustiness: {
          steady: "Steady",
          moderate: "Moderately Gusty",
          gusty: "Gusty / Punchy",
        },
      },
      es: {
        locale: "es-PR",
        pageTitle: SPOT_NAME + " Viento en Vivo · wind.dev.pr",
        hdrSub: "Viento en Vivo",
        gridLink: "⚡ LUMA y AAA",
        wind: "Viento",
        gust: "Ráfaga",
        range30m: "Rango 30m",
        maxToday: "Máx Hoy",
        rainNow: "Lluvia",
        dry: "Seco",
        rainingPill: "🌧 Lloviendo",
        windChart: "Viento, Ráfagas y Dirección",
        sustained: "Sostenido",
        dirLegend: "↑ Dirección",
        rainChart: "Lluvia y Presión Barométrica",
        rainRate: "Tasa de lluvia (in/h)",
        pressure: "Presión (inHg)",
        tidesPrefix: "Mareas · ",
        rising: "↗ Subiendo",
        falling: "↘ Bajando",
        now: "Ahora",
        nextHigh: "Próxima Alta",
        nextLow: "Próxima Baja",
        conditions: "Condiciones",
        airTemp: "Temperatura",
        feelsLike: "Sensación ",
        humidity: "Humedad",
        dewpoint: "Rocío ",
        uvSun: "UV y Sol",
        rainPress: "Lluvia y Presión",
        today: " hoy",
        ocean: "OCÉANO",
        land: "TIERRA",
        avg10m: "Prom. 10m: ",
        amberDot: " (punto ámbar)",
        noReadings: "Sin lecturas aún",
        waiting: "Esperando primera lectura del sensor",
        waitingBanner: "La estación está en línea esperando la primera lectura del sensor.",
        staleBanner: (m) => "Los datos tienen " + m + " minutos de atraso — verifica antes de salir hacia la playa.",
        updatedSec: (s) => "Actualizado hace " + s + "s",
        updatedMin: (m) => "Actualizado hace " + m + "m",
        updatedHr: (h, m) => "Actualizado hace " + h + "h " + m + "m",
        noWindHist: "Aún no hay historial de viento en este rango",
        noRainHist: "Aún no hay historial de lluvia o presión",
        tipDir: "Dir: ",
        tipRain: "Lluvia: ",
        tipPress: "Presión: ",
        foot1: SPOT_NAME + ", " + SPOT_REGION + " · Sensor ultrasónico en techo · Actualiza cada 60s · Mareas vía NOAA CO-OPS",
        foot2: "Sin registro · API de solo lectura:",
        kite: {
          calm: "Calma / Suave",
          foil: "Foil / Brisa Suave",
          prime: "Óptimo para Kite",
          strong: "Viento Fuerte",
          storm: "Tormenta / Muy Fuerte",
          unknown: "Sin Datos",
        },
        angle: {
          onshore: "Onshore (De mar)",
          "side-onshore": "Side-Onshore",
          "side-shore": "Side-Shore",
          "side-offshore": "Side-Offshore",
          offshore: "Offshore (De tierra)",
          unknown: "Dirección N/D",
        },
        gustiness: {
          steady: "Constante",
          moderate: "Algo Racheado",
          gusty: "Muy Racheado",
        },
      },
    };

    let lang = INITIAL_LANG || (localStorage.getItem("devpr_lang") === "es" ? "es" : "en");
    let unit = localStorage.getItem("wind_unit") === "mph" ? "mph" : "kt";
    let activeRange = "24h";
    let latestData = BOOTSTRAP;
    let historyData = null;

    function tr() { return I18N[lang]; }

    function applyStaticI18n() {
      const t = tr();
      document.documentElement.lang = lang === "es" ? "es-PR" : "en";
      document.title = t.pageTitle;
      document.getElementById("langEs").classList.toggle("active", lang === "es");
      document.getElementById("langEn").classList.toggle("active", lang === "en");
      document.getElementById("hdrSub").textContent = t.hdrSub;
      document.getElementById("gridLink").textContent = t.gridLink;
      document.getElementById("gridLink").href = lang === "es" ? "https://grid.dev.pr/es" : "https://grid.dev.pr";
      document.getElementById("footGridLink").href = lang === "es" ? "https://grid.dev.pr/es" : "https://grid.dev.pr";
      document.getElementById("lblWind").textContent = t.wind;
      document.getElementById("lblGust").textContent = t.gust;
      document.getElementById("lbl30m").textContent = t.range30m;
      document.getElementById("lblMaxToday").textContent = t.maxToday;
      document.getElementById("lblRainNow").textContent = t.rainNow;
      document.getElementById("hWindChart").textContent = t.windChart;
      document.getElementById("legSustained").textContent = t.sustained;
      document.getElementById("legGust").textContent = t.gust;
      document.getElementById("legDir").textContent = t.dirLegend;
      document.getElementById("hRainChart").textContent = t.rainChart;
      document.getElementById("legRain").textContent = t.rainRate;
      document.getElementById("legPress").textContent = t.pressure;
      document.getElementById("lblTideNow").textContent = t.now;
      document.getElementById("lblTideHigh").textContent = t.nextHigh;
      document.getElementById("lblTideLow").textContent = t.nextLow;
      document.getElementById("hCond").textContent = t.conditions;
      document.getElementById("lblTemp").textContent = t.airTemp;
      document.getElementById("lblHum").textContent = t.humidity;
      document.getElementById("lblUv").textContent = t.uvSun;
      document.getElementById("lblRainPress").textContent = t.rainPress;
      document.getElementById("footLine1").textContent = t.foot1;
      document.getElementById("footLine2").textContent = t.foot2;
    }

    function setLang(next) {
      lang = next === "es" ? "es" : "en";
      localStorage.setItem("devpr_lang", lang);
      try {
        const targetPath = lang === "es" ? "/es" : "/";
        if (window.location.pathname !== targetPath) {
          history.replaceState(null, "", targetPath);
        }
      } catch {}
      applyStaticI18n();
      renderAll();
    }
    document.getElementById("langEs").addEventListener("click", () => setLang("es"));
    document.getElementById("langEn").addEventListener("click", () => setLang("en"));

    function initTheme() {
      const saved = localStorage.getItem("wind_theme");
      const theme = saved === "light" || saved === "dark" ? saved : "dark";
      document.documentElement.setAttribute("data-theme", theme);
      document.getElementById("themeBtn").textContent = theme === "dark" ? "☀️" : "🌙";
    }
    initTheme();

    document.getElementById("themeBtn").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme");
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("wind_theme", next);
      document.getElementById("themeBtn").textContent = next === "dark" ? "☀️" : "🌙";
      renderAll();
    });

    function setUnit(u) {
      unit = u;
      localStorage.setItem("wind_unit", u);
      document.getElementById("unitKt").classList.toggle("active", u === "kt");
      document.getElementById("unitMph").classList.toggle("active", u === "mph");
      document.querySelectorAll("[data-unit]").forEach((el) => (el.textContent = u));
      renderAll();
    }
    document.getElementById("unitKt").addEventListener("click", () => setUnit("kt"));
    document.getElementById("unitMph").addEventListener("click", () => setUnit("mph"));

    document.getElementById("rangeTabs").addEventListener("click", (ev) => {
      const btn = ev.target.closest("button[data-range]");
      if (!btn) return;
      activeRange = btn.dataset.range;
      document.querySelectorAll("#rangeTabs button").forEach((b) => b.classList.toggle("active", b === btn));
      loadHistory(activeRange);
    });

    function fmtNum(v, dec = 1) {
      return v === null || v === undefined || Number.isNaN(v) ? "--" : Number(v).toFixed(dec);
    }

    function fmtAge(sec) {
      const t = tr();
      if (sec === null || sec === undefined) return t.noReadings;
      if (sec < 60) return t.updatedSec(Math.max(0, Math.round(sec)));
      const min = Math.floor(sec / 60);
      if (min < 60) return t.updatedMin(min);
      const hr = Math.floor(min / 60);
      return t.updatedHr(hr, min % 60);
    }

    function fmtTime(ts, includeDate = false) {
      const d = new Date(ts * 1000);
      const loc = tr().locale;
      if (includeDate) {
        return d.toLocaleString(loc, {
          timeZone: PR_TZ,
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        });
      }
      return d.toLocaleTimeString(loc, {
        timeZone: PR_TZ,
        hour: "numeric",
        minute: "2-digit",
      });
    }

    function cssVar(name) {
      return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

    function renderCompass(dirDeg, avg10mDeg, beachNormalDeg) {
      const t = tr();
      const svg = document.getElementById("compassSvg");
      const cx = 90, cy = 90, r = 68;
      const seaStart = (beachNormalDeg - 90 - 90) * Math.PI / 180;
      const seaEnd = (beachNormalDeg + 90 - 90) * Math.PI / 180;
      const x1 = cx + r * Math.cos(seaStart), y1 = cy + r * Math.sin(seaStart);
      const x2 = cx + r * Math.cos(seaEnd), y2 = cy + r * Math.sin(seaEnd);

      let ticks = "";
      for (let a = 0; a < 360; a += 15) {
        const major = a % 45 === 0;
        const rad = (a - 90) * Math.PI / 180;
        const rIn = major ? r - 8 : r - 4;
        ticks += '<line x1="' + (cx + rIn * Math.cos(rad)).toFixed(1) + '" y1="' + (cy + rIn * Math.sin(rad)).toFixed(1) +
                 '" x2="' + (cx + r * Math.cos(rad)).toFixed(1) + '" y2="' + (cy + r * Math.sin(rad)).toFixed(1) +
                 '" stroke="currentColor" stroke-opacity="' + (major ? "0.45" : "0.2") + '" stroke-width="' + (major ? "1.6" : "1") + '"/>';
      }

      const avgMarker = avg10mDeg !== null && avg10mDeg !== undefined
        ? '<g transform="rotate(' + avg10mDeg + ' ' + cx + ' ' + cy + ')">' +
          '<circle cx="' + cx + '" cy="' + (cy - r + 1) + '" r="4.5" fill="var(--gust)" stroke="var(--card)" stroke-width="1.5"/>' +
          '</g>'
        : "";

      const arrow = dirDeg !== null && dirDeg !== undefined
        ? '<g transform="rotate(' + dirDeg + ' ' + cx + ' ' + cy + ')">' +
          '<line x1="' + cx + '" y1="' + (cy - r + 14) + '" x2="' + cx + '" y2="' + (cy + 34) + '" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round"/>' +
          '<polygon points="' + cx + ',' + (cy + 44) + ' ' + (cx - 8) + ',' + (cy + 27) + ' ' + (cx + 8) + ',' + (cy + 27) + '" fill="var(--accent)"/>' +
          '<circle cx="' + cx + '" cy="' + (cy - r + 14) + '" r="4" fill="var(--accent)"/>' +
          '</g>'
        : "";

      const westLbl = lang === "es" ? "O" : "W";
      svg.innerHTML =
        '<path d="M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' A ' + r + ' ' + r + ' 0 0 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + ' Z" fill="var(--sea)"/>' +
        '<path d="M ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + ' A ' + r + ' ' + r + ' 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' Z" fill="var(--sand)"/>' +
        '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="var(--muted)" stroke-dasharray="3 3" stroke-opacity="0.45" stroke-width="1.2"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="var(--border)" stroke-width="1.5"/>' +
        ticks +
        '<text x="90" y="14" text-anchor="middle" fill="var(--muted)" font-size="11" font-weight="700">N</text>' +
        '<text x="169" y="94" text-anchor="middle" fill="var(--muted)" font-size="11" font-weight="700">E</text>' +
        '<text x="90" y="175" text-anchor="middle" fill="var(--muted)" font-size="11" font-weight="700">S</text>' +
        '<text x="11" y="94" text-anchor="middle" fill="var(--muted)" font-size="11" font-weight="700">' + westLbl + '</text>' +
        '<text x="90" y="42" text-anchor="middle" fill="var(--accent)" font-size="8.5" font-weight="700" opacity="0.85">' + t.ocean + '</text>' +
        '<text x="90" y="146" text-anchor="middle" fill="var(--muted)" font-size="8.5" font-weight="700" opacity="0.75">' + t.land + '</text>' +
        avgMarker +
        arrow +
        '<circle cx="' + cx + '" cy="' + cy + '" r="3.5" fill="var(--text)"/>';
    }

    function renderLatest() {
      const t = tr();
      const d = latestData;
      const banner = document.getElementById("statusBanner");
      const dot = document.getElementById("liveDot");
      const fresh = document.getElementById("freshnessText");

      if (!d || !d.current) {
        dot.classList.add("stale");
        fresh.textContent = t.waiting;
        banner.className = "banner info show";
        banner.textContent = t.waitingBanner;
        renderCompass(null, null, d?.spot?.beach_normal_deg ?? 20);
        if (d?.tides) renderTides(d.tides);
        return;
      }

      const ageSec = d.updated_at ? Math.max(0, Math.floor(Date.now() / 1000) - d.updated_at) : d.age_sec;
      const isStale = ageSec !== null && ageSec > 300;
      dot.classList.toggle("stale", isStale);
      fresh.textContent = fmtAge(ageSec);

      if (isStale) {
        banner.className = "banner warn show";
        banner.textContent = t.staleBanner(Math.floor(ageSec / 60));
      } else {
        banner.className = "banner";
      }

      const c = d.current;
      const spd = unit === "kt" ? c.wind_speed_kt : c.wind_speed_mph;
      const gst = unit === "kt" ? c.wind_gust_kt : c.wind_gust_mph;
      const maxToday = unit === "kt" ? c.max_daily_gust_kt : c.max_daily_gust_mph;

      document.getElementById("valSpeed").textContent = fmtNum(spd, 1);
      document.getElementById("valGust").textContent = fmtNum(gst, 1);
      document.getElementById("valMaxToday").textContent = fmtNum(maxToday, 1) + " " + unit;

      const s30 = d.summary_30m;
      if (s30 && s30.samples > 0) {
        const minV = unit === "kt" ? s30.min_speed_kt : (s30.min_speed_kt !== null ? s30.min_speed_kt / 0.868976 : null);
        const peakV = unit === "kt" ? s30.max_gust_kt : s30.max_gust_mph;
        document.getElementById("val30m").textContent = fmtNum(minV, 0) + "–" + fmtNum(peakV, 0) + " " + unit;
      } else {
        document.getElementById("val30m").textContent = "--";
      }

      document.getElementById("valRainNow").textContent = c.rain_state
        ? fmtNum(c.rain_rate_in ?? 0, 2) + " in/h"
        : t.dry;

      const pills = [];
      const k = d.assessment.kiteability;
      pills.push('<span class="pill ' + k.tone + '">' + (t.kite[k.code] || k.label) + '</span>');
      const r = d.assessment.riding_angle;
      pills.push('<span class="pill ' + r.tone + '">' + (t.angle[r.code] || r.label) + '</span>');
      const g = d.assessment.gustiness;
      if (g.code !== "unknown") {
        const spread = unit === "kt" ? g.spread_kt : g.spread_mph;
        const gTone = g.code === "steady" ? "good" : g.code === "moderate" ? "warn" : "danger";
        pills.push('<span class="pill ' + gTone + '">' + (t.gustiness[g.code] || g.label) + " (+" + fmtNum(spread, 1) + " " + unit + ')</span>');
      }
      if (c.rain_state) {
        pills.push('<span class="pill danger">' + t.rainingPill + '</span>');
      } else {
        pills.push('<span class="pill neutral">' + t.dry + '</span>');
      }
      document.getElementById("pills").innerHTML = pills.join("");

      renderCompass(c.wind_dir_deg, c.wind_dir_10m_deg, d.spot.beach_normal_deg);
      document.getElementById("dirCaption").textContent =
        (c.wind_dir_cardinal ?? "--") + " " + (c.wind_dir_deg !== null ? c.wind_dir_deg + "°" : "");
      document.getElementById("dirSub").textContent =
        c.wind_dir_10m_deg !== null
          ? t.avg10m + (c.wind_dir_10m_cardinal ?? "") + " " + c.wind_dir_10m_deg + "°" + t.amberDot
          : t.avg10m + "--";

      document.getElementById("condTemp").textContent = fmtNum(c.temp_f, 1) + "°F";
      document.getElementById("condFeels").textContent = t.feelsLike + fmtNum(c.feels_like_f, 1) + "°F";
      document.getElementById("condHum").textContent = fmtNum(c.humidity_pct, 0) + "%";
      document.getElementById("condDew").textContent = t.dewpoint + fmtNum(c.dewpoint_f, 1) + "°F";
      document.getElementById("condUv").textContent = "UV " + fmtNum(c.uv_index, 0);
      document.getElementById("condSolar").textContent = fmtNum(c.solar_wm2, 0) + " W/m²";
      document.getElementById("condRainToday").textContent = fmtNum(c.rain_daily_in, 2) + '"' + t.today;
      let pTxt = fmtNum(c.pressure_inhg, 2) + " inHg";
      if (c.pressure_trend_3h_inhg !== null) {
        const sign = c.pressure_trend_3h_inhg > 0 ? "+" : "";
        pTxt += " (" + sign + c.pressure_trend_3h_inhg.toFixed(2) + " / 3h)";
      }
      document.getElementById("condPressure").textContent = pTxt;

      if (d.tides) renderTides(d.tides);
    }

    function setupCanvas(canvas, cssHeight) {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.parentElement.clientWidth;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.floor(cssHeight * dpr);
      canvas.style.height = cssHeight + "px";
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, cssHeight);
      return { ctx, w, h: cssHeight };
    }

    function renderWindChart() {
      const t = tr();
      const canvas = document.getElementById("windChart");
      const { ctx, w, h } = setupCanvas(canvas, 260);
      const pts = historyData?.points ?? [];
      if (pts.length === 0) {
        ctx.fillStyle = cssVar("--muted");
        ctx.font = "13px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(t.noWindHist, w / 2, h / 2);
        return;
      }

      const pad = { top: 34, right: 12, bottom: 28, left: 38 };
      const cw = w - pad.left - pad.right;
      const ch = h - pad.top - pad.bottom;

      const vals = pts.flatMap((p) => {
        const s = unit === "kt" ? p.wind_speed_kt : p.wind_speed_mph;
        const g = unit === "kt" ? p.wind_gust_kt : p.wind_gust_mph;
        return [s, g].filter((x) => x !== null);
      });
      const rawMax = vals.length ? Math.max(...vals) : 20;
      const yMax = Math.max(20, Math.ceil((rawMax + 3) / 5) * 5);

      const minTs = historyData.from_ts;
      const maxTs = Math.max(historyData.to_ts, pts[pts.length - 1].ts);
      const xOf = (ts) => pad.left + ((ts - minTs) / Math.max(1, maxTs - minTs)) * cw;
      const yOf = (v) => pad.top + ch - (v / yMax) * ch;

      ctx.strokeStyle = cssVar("--grid");
      ctx.fillStyle = cssVar("--muted");
      ctx.font = "11px system-ui, sans-serif";
      ctx.textAlign = "right";
      const step = yMax > 35 ? 10 : 5;
      for (let v = 0; v <= yMax; v += step) {
        const y = yOf(v);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
        ctx.fillText(String(v), pad.left - 6, y + 4);
      }

      const primeLo = unit === "kt" ? 14 : 16;
      const primeHi = Math.min(yMax, unit === "kt" ? 24 : 28);
      if (primeLo < yMax) {
        ctx.fillStyle = "rgba(16, 185, 129, 0.06)";
        ctx.fillRect(pad.left, yOf(primeHi), cw, yOf(primeLo) - yOf(primeHi));
      }

      ctx.beginPath();
      let started = false;
      for (const p of pts) {
        const g = unit === "kt" ? p.wind_gust_kt : p.wind_gust_mph;
        if (g === null) continue;
        const x = xOf(p.ts), y = yOf(g);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const s = unit === "kt" ? p.wind_speed_kt : p.wind_speed_mph;
        if (s === null) continue;
        ctx.lineTo(xOf(p.ts), yOf(s));
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
      ctx.fill();

      ctx.beginPath();
      started = false;
      for (const p of pts) {
        const g = unit === "kt" ? p.wind_gust_kt : p.wind_gust_mph;
        if (g === null) continue;
        const x = xOf(p.ts), y = yOf(g);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = cssVar("--gust");
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      started = false;
      for (const p of pts) {
        const s = unit === "kt" ? p.wind_speed_kt : p.wind_speed_mph;
        if (s === null) continue;
        const x = xOf(p.ts), y = yOf(s);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = cssVar("--accent");
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const maxArrows = Math.max(8, Math.floor(cw / 34));
      const stride = Math.max(1, Math.ceil(pts.length / maxArrows));
      ctx.strokeStyle = cssVar("--muted");
      ctx.fillStyle = cssVar("--muted");
      for (let i = 0; i < pts.length; i += stride) {
        const p = pts[i];
        if (p.wind_dir_deg === null) continue;
        const x = xOf(p.ts);
        const y = 16;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((p.wind_dir_deg + 180) * Math.PI) / 180);
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(0, 6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(-3.5, -1);
        ctx.lineTo(3.5, -1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = cssVar("--muted");
      ctx.font = "11px system-ui, sans-serif";
      ctx.textAlign = "center";
      const labelCount = Math.min(6, Math.max(3, Math.floor(cw / 95)));
      const showDate = activeRange === "3d" || activeRange === "7d";
      for (let i = 0; i <= labelCount; i++) {
        const ts = minTs + ((maxTs - minTs) * i) / labelCount;
        const x = xOf(ts);
        const d = new Date(ts * 1000);
        const lbl = showDate
          ? d.toLocaleDateString(t.locale, { timeZone: PR_TZ, weekday: "short", day: "numeric" })
          : d.toLocaleTimeString(t.locale, { timeZone: PR_TZ, hour: "numeric", minute: "2-digit" });
        ctx.fillText(lbl, Math.min(w - 28, Math.max(pad.left + 16, x)), h - 8);
      }

      canvas._meta = { pts, minTs, maxTs, pad, cw };
    }

    function renderRainChart() {
      const t = tr();
      const canvas = document.getElementById("rainChart");
      const { ctx, w, h } = setupCanvas(canvas, 165);
      const pts = historyData?.points ?? [];
      if (pts.length === 0) {
        ctx.fillStyle = cssVar("--muted");
        ctx.font = "13px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(t.noRainHist, w / 2, h / 2);
        return;
      }

      const pad = { top: 14, right: 44, bottom: 26, left: 38 };
      const cw = w - pad.left - pad.right;
      const ch = h - pad.top - pad.bottom;
      const minTs = historyData.from_ts;
      const maxTs = Math.max(historyData.to_ts, pts[pts.length - 1].ts);
      const xOf = (ts) => pad.left + ((ts - minTs) / Math.max(1, maxTs - minTs)) * cw;

      const maxRain = Math.max(0.25, ...pts.map((p) => p.rain_rate_in ?? 0));
      const pressures = pts.map((p) => p.pressure_inhg).filter((v) => v !== null);
      const pMin = pressures.length ? Math.min(...pressures) - 0.04 : 29.7;
      const pMax = pressures.length ? Math.max(...pressures) + 0.04 : 30.2;

      const yRain = (v) => pad.top + ch - (v / maxRain) * ch;
      const yPress = (v) => pad.top + ch - ((v - pMin) / Math.max(0.05, pMax - pMin)) * ch;

      ctx.strokeStyle = cssVar("--grid");
      ctx.font = "10.5px system-ui, sans-serif";
      for (let i = 0; i <= 3; i++) {
        const y = pad.top + (ch * i) / 3;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();

        ctx.fillStyle = cssVar("--rain");
        ctx.textAlign = "right";
        ctx.fillText((maxRain * (1 - i / 3)).toFixed(2), pad.left - 5, y + 3);

        ctx.fillStyle = cssVar("--pressure");
        ctx.textAlign = "left";
        ctx.fillText((pMax - ((pMax - pMin) * i) / 3).toFixed(2), w - pad.right + 5, y + 3);
      }

      const barW = Math.max(2, cw / Math.max(20, pts.length) - 1);
      ctx.fillStyle = cssVar("--rain");
      for (const p of pts) {
        const r = p.rain_rate_in ?? 0;
        if (r <= 0) continue;
        const x = xOf(p.ts);
        const y = yRain(r);
        ctx.fillRect(x - barW / 2, y, barW, pad.top + ch - y);
      }

      ctx.beginPath();
      let started = false;
      for (const p of pts) {
        if (p.pressure_inhg === null) continue;
        const x = xOf(p.ts), y = yPress(p.pressure_inhg);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = cssVar("--pressure");
      ctx.lineWidth = 2;
      ctx.stroke();

      canvas._meta = { pts, minTs, maxTs, pad, cw };
    }

    function renderTides(tides) {
      const t = tr();
      document.getElementById("tideTitle").textContent = t.tidesPrefix + tides.station_name + " (NOAA)";
      const pill = document.getElementById("tideTrendPill");
      if (tides.trend === "rising") {
        pill.className = "pill good";
        pill.textContent = t.rising;
      } else if (tides.trend === "falling") {
        pill.className = "pill warn";
        pill.textContent = t.falling;
      } else {
        pill.className = "pill neutral";
        pill.textContent = "--";
      }

      document.getElementById("tideNow").textContent =
        tides.current_height_ft !== null ? tides.current_height_ft.toFixed(2) + " ft" : "--";
      document.getElementById("tideHigh").textContent = tides.next_high
        ? tides.next_high.height_ft.toFixed(2) + " ft · " + fmtTime(tides.next_high.ts)
        : "--";
      document.getElementById("tideLow").textContent = tides.next_low
        ? tides.next_low.height_ft.toFixed(2) + " ft · " + fmtTime(tides.next_low.ts)
        : "--";

      const canvas = document.getElementById("tideChart");
      const { ctx, w, h } = setupCanvas(canvas, 150);
      const events = tides.events ?? [];
      if (events.length < 2) return;

      const now = Math.floor(Date.now() / 1000);
      const fromTs = now - 6 * 3600;
      const toTs = now + 18 * 3600;
      const pad = { top: 22, right: 12, bottom: 24, left: 32 };
      const cw = w - pad.left - pad.right;
      const ch = h - pad.top - pad.bottom;

      const heights = events.map((e) => e.height_ft);
      const minH = Math.min(0, Math.min(...heights) - 0.25);
      const maxH = Math.max(...heights) + 0.3;

      const xOf = (ts) => pad.left + ((ts - fromTs) / (toTs - fromTs)) * cw;
      const yOf = (ft) => pad.top + ch - ((ft - minH) / (maxH - minH)) * ch;

      function interpHeight(ts) {
        for (let i = 0; i < events.length - 1; i++) {
          const a = events[i], b = events[i + 1];
          if (ts >= a.ts && ts <= b.ts) {
            const f = (ts - a.ts) / (b.ts - a.ts);
            return a.height_ft + (b.height_ft - a.height_ft) * (1 - Math.cos(Math.PI * f)) / 2;
          }
        }
        return null;
      }

      const samples = 96;
      ctx.beginPath();
      let firstX = null, lastX = null;
      for (let i = 0; i <= samples; i++) {
        const ts = fromTs + ((toTs - fromTs) * i) / samples;
        const ft = interpHeight(ts);
        if (ft === null) continue;
        const x = xOf(ts), y = yOf(ft);
        if (firstX === null) { ctx.moveTo(x, y); firstX = x; } else ctx.lineTo(x, y);
        lastX = x;
      }
      ctx.strokeStyle = cssVar("--tide");
      ctx.lineWidth = 2.4;
      ctx.stroke();

      if (firstX !== null && lastX !== null) {
        ctx.lineTo(lastX, pad.top + ch);
        ctx.lineTo(firstX, pad.top + ch);
        ctx.closePath();
        ctx.fillStyle = "rgba(45, 212, 191, 0.14)";
        ctx.fill();
      }

      ctx.font = "10.5px system-ui, sans-serif";
      ctx.textAlign = "center";
      for (const ev of events) {
        if (ev.ts < fromTs || ev.ts > toTs) continue;
        const x = xOf(ev.ts), y = yOf(ev.height_ft);
        ctx.fillStyle = cssVar("--tide");
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = cssVar("--muted");
        const typeLbl = lang === "es" ? (ev.type === "H" ? "A" : "B") : ev.type;
        const lbl = typeLbl + " " + ev.height_ft.toFixed(1) + "ft";
        ctx.fillText(lbl, Math.min(w - 28, Math.max(pad.left + 20, x)), ev.type === "H" ? y - 8 : Math.min(pad.top + ch - 4, y + 13));
      }

      const nowH = interpHeight(now);
      if (nowH !== null) {
        const nx = xOf(now), ny = yOf(nowH);
        ctx.strokeStyle = cssVar("--accent");
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(nx, pad.top);
        ctx.lineTo(nx, pad.top + ch);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = cssVar("--accent");
        ctx.beginPath();
        ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = cssVar("--muted");
      ctx.textAlign = "center";
      for (let i = 0; i <= 4; i++) {
        const ts = fromTs + ((toTs - fromTs) * i) / 4;
        ctx.fillText(fmtTime(ts), Math.min(w - 24, Math.max(pad.left + 16, xOf(ts))), h - 6);
      }
    }

    function bindTooltip(canvasId, tipId, formatter) {
      const canvas = document.getElementById(canvasId);
      const tip = document.getElementById(tipId);
      function show(clientX) {
        const meta = canvas._meta;
        if (!meta || !meta.pts.length) return;
        const rect = canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const ratio = Math.min(1, Math.max(0, (x - meta.pad.left) / Math.max(1, meta.cw)));
        const targetTs = meta.minTs + ratio * (meta.maxTs - meta.minTs);
        let best = meta.pts[0], bestDist = Math.abs(best.ts - targetTs);
        for (const p of meta.pts) {
          const d = Math.abs(p.ts - targetTs);
          if (d < bestDist) { best = p; bestDist = d; }
        }
        tip.innerHTML = formatter(best);
        tip.style.display = "block";
        const left = Math.min(rect.width - tip.offsetWidth - 8, Math.max(8, x + 12));
        tip.style.left = left + "px";
        tip.style.top = "10px";
      }
      canvas.addEventListener("mousemove", (e) => show(e.clientX));
      canvas.addEventListener("touchstart", (e) => { if (e.touches[0]) show(e.touches[0].clientX); }, { passive: true });
      canvas.addEventListener("touchmove", (e) => { if (e.touches[0]) show(e.touches[0].clientX); }, { passive: true });
      canvas.addEventListener("mouseleave", () => (tip.style.display = "none"));
      canvas.addEventListener("touchend", () => setTimeout(() => (tip.style.display = "none"), 1800));
    }

    bindTooltip("windChart", "windTip", (p) => {
      const t = tr();
      const s = unit === "kt" ? p.wind_speed_kt : p.wind_speed_mph;
      const g = unit === "kt" ? p.wind_gust_kt : p.wind_gust_mph;
      return "<strong>" + fmtTime(p.ts, activeRange === "3d" || activeRange === "7d") + "</strong><br/>" +
        t.wind + ": " + fmtNum(s, 1) + " " + unit + " · " + t.gust + ": " + fmtNum(g, 1) + " " + unit + "<br/>" +
        t.tipDir + (p.wind_dir_deg !== null ? p.wind_dir_deg + "°" : "--");
    });

    bindTooltip("rainChart", "rainTip", (p) => {
      const t = tr();
      return "<strong>" + fmtTime(p.ts, activeRange === "3d" || activeRange === "7d") + "</strong><br/>" +
        t.tipRain + fmtNum(p.rain_rate_in ?? 0, 2) + " in/h<br/>" +
        t.tipPress + fmtNum(p.pressure_inhg, 2) + " inHg";
    });

    function renderAll() {
      renderLatest();
      renderWindChart();
      renderRainChart();
    }

    async function loadLatest() {
      try {
        const res = await fetch("/api/latest");
        if (res.ok) {
          latestData = await res.json();
          renderLatest();
        }
      } catch {}
    }

    async function loadHistory(range) {
      try {
        const res = await fetch("/api/history?range=" + encodeURIComponent(range));
        if (res.ok) {
          historyData = await res.json();
          renderWindChart();
          renderRainChart();
        }
      } catch {}
    }

    window.addEventListener("resize", () => {
      renderWindChart();
      renderRainChart();
      if (latestData?.tides) renderTides(latestData.tides);
    });

    applyStaticI18n();
    setUnit(unit);
    loadHistory(activeRange);

    setInterval(() => {
      if (document.visibilityState === "visible") {
        loadLatest();
        loadHistory(activeRange);
      }
    }, 60000);
  </script>
</body>
</html>`;
}
