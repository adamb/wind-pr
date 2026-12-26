# wind-pr (`wind.dev.pr`)

Public, zero-registration live wind, rain, and tide dashboard for **Las Picúas, Río Grande, PR** — powered by Cloudflare Workers + D1 and fed by an outbound push of strictly allowlisted outdoor Ecowitt sensor readings.

## Privacy & Security Boundary

- **Outbound push only:** No inbound tunnel or port into the home network.
- **Strict allowlist:** `POST /api/ingest` accepts and stores **only** outdoor meteorological fields (wind speed/gust/direction, piezo rain, outdoor temp/feels-like/humidity/dewpoint, barometric pressure, solar radiation, UV). Indoor sensors, yard/soil sensors, battery voltages, house name, and exact coordinates are never stored or served.
- **Edge cached:** Public reads (`/`, `/api/latest`, `/api/history`, `/api/tides`) are cached at Cloudflare's edge (`30s`–`300s`).

## Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/` | `GET` | Mobile-first kitesurfer dashboard (`kt`/`mph`, compass rose, wind/gust/dir charts, rain/pressure, NOAA Fajardo tides) |
| `/api/latest` | `GET` | Current snapshot, 30-min summary, riding angle (`Onshore`/`Side-Onshore`/etc.), kiteability, and tides |
| `/api/history?range=24h` | `GET` | Bucketed history (`3h`, `12h`, `24h`, `3d`, `7d`) with circular-mean wind direction and peak gusts |
| `/api/tides` | `GET` | Cached NOAA CO-OPS station `9753216` (Fajardo) tide height & upcoming High/Low events |
| `/api/ingest` | `POST` | Authenticated (`Authorization: Bearer <INGEST_TOKEN>`) single reading or `{ readings: [...] }` batch (up to 2,000 rows for backfill) |
| `/health` | `GET` | Latest sample timestamp and age |

## Local Development

```bash
bun install
cp .dev.vars.example .dev.vars
bun run db:local
bun run dev
```

## Validation

```bash
bun run typecheck
bun run test
bun run build
```

## First-Time Cloudflare Production Setup

```bash
# 1. Create the D1 database and paste the returned database_id into wrangler.toml
bun --bun ./node_modules/.bin/wrangler d1 create wind-pr

# 2. Apply migrations to production D1
bun --bun ./node_modules/.bin/wrangler d1 migrations apply wind-pr --remote

# 3. Set the ingest Bearer token secret (generate with `openssl rand -hex 32`)
bun --bun ./node_modules/.bin/wrangler secret put INGEST_TOKEN

# 4. Deploy Worker + custom domain wind.dev.pr
bun --bun ./node_modules/.bin/wrangler deploy
```

## License / Copyright

© 2026 Adam Beguelin · [blog.beguelin.com](https://blog.beguelin.com)

