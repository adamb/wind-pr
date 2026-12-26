import type { TideEvent, TideSummary } from "./types.js";
import { round2 } from "./wind.js";

const TIDE_CACHE_TTL_SEC = 60 * 60; // Refresh NOAA predictions hourly
const TIDE_STALE_SEC = 6 * 60 * 60;

interface NoaaPredictionRow {
  t: string; // "YYYY-MM-DD HH:MM" in GMT
  v: string; // height in feet
  type: "H" | "L";
}

interface NoaaResponse {
  predictions?: NoaaPredictionRow[];
}

function formatNoaaDateUtc(tsSec: number): string {
  const d = new Date(tsSec * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

/**
 * Parse NOAA CO-OPS GMT timestamp ("YYYY-MM-DD HH:MM") into UTC epoch seconds.
 */
export function parseNoaaGmtTime(t: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/.exec(t.trim());
  if (!match) return null;
  const ms = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5])
  );
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

export function parseNoaaPredictions(payload: unknown): TideEvent[] {
  if (!payload || typeof payload !== "object") return [];
  const rows = (payload as NoaaResponse).predictions;
  if (!Array.isArray(rows)) return [];

  const events: TideEvent[] = [];
  for (const row of rows) {
    if (!row || (row.type !== "H" && row.type !== "L")) continue;
    const ts = typeof row.t === "string" ? parseNoaaGmtTime(row.t) : null;
    const height = Number(row.v);
    if (ts === null || !Number.isFinite(height)) continue;
    events.push({
      ts,
      type: row.type,
      height_ft: Math.round(height * 100) / 100,
    });
  }
  events.sort((a, b) => a.ts - b.ts);
  return events;
}

/**
 * Compute current tide height (cosine interpolation between surrounding
 * High/Low extrema), rising/falling trend, and upcoming events.
 */
export function buildTideSummary(
  stationId: string,
  stationName: string,
  events: TideEvent[],
  nowSec: number,
  fetchedAt: number | null
): TideSummary {
  const sorted = [...events].sort((a, b) => a.ts - b.ts);
  let prev: TideEvent | null = null;
  let next: TideEvent | null = null;
  let nextHigh: TideEvent | null = null;
  let nextLow: TideEvent | null = null;

  for (const ev of sorted) {
    if (ev.ts <= nowSec) {
      prev = ev;
    } else {
      if (!next) next = ev;
      if (ev.type === "H" && !nextHigh) nextHigh = ev;
      if (ev.type === "L" && !nextLow) nextLow = ev;
    }
  }

  let currentHeight: number | null = null;
  let trend: "rising" | "falling" | "unknown" = "unknown";

  if (prev && next && next.ts > prev.ts) {
    const frac = Math.min(1, Math.max(0, (nowSec - prev.ts) / (next.ts - prev.ts)));
    const cosWeight = (1 - Math.cos(Math.PI * frac)) / 2;
    currentHeight = round2(prev.height_ft + (next.height_ft - prev.height_ft) * cosWeight);
    trend = next.height_ft >= prev.height_ft ? "rising" : "falling";
  }

  // Keep a clean ~48h window around now so the UI can draw today's full tide wave
  const windowStart = nowSec - 18 * 3600;
  const windowEnd = nowSec + 36 * 3600;
  const windowEvents = sorted.filter((e) => e.ts >= windowStart && e.ts <= windowEnd);

  return {
    station_id: stationId,
    station_name: stationName,
    current_height_ft: currentHeight,
    trend,
    next_event: next,
    next_high: nextHigh,
    next_low: nextLow,
    events: windowEvents,
    fetched_at: fetchedAt,
    stale: fetchedAt === null || nowSec - fetchedAt > TIDE_STALE_SEC,
  };
}

export async function fetchNoaaTides(
  stationId: string,
  nowSec: number,
  fetchFn: typeof fetch = fetch
): Promise<TideEvent[]> {
  const beginDate = formatNoaaDateUtc(nowSec - 24 * 3600);
  const url =
    `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter` +
    `?begin_date=${encodeURIComponent(beginDate)}` +
    `&range=72` +
    `&station=${encodeURIComponent(stationId)}` +
    `&product=predictions` +
    `&datum=MLLW` +
    `&time_zone=gmt` +
    `&units=english` +
    `&interval=hilo` +
    `&format=json`;

  const res = await fetchFn(url, {
    headers: { "User-Agent": "wind.dev.pr (Las Picuas public wind/tide page)" },
  });
  if (!res.ok) {
    throw new Error(`NOAA CO-OPS HTTP ${res.status}`);
  }
  const json = await res.json();
  return parseNoaaPredictions(json);
}

/**
 * Return cached NOAA tide predictions from D1, refreshing hourly in the background/inline.
 */
export async function getTideSummary(
  db: D1Database,
  stationId: string,
  stationName: string,
  nowSec: number = Math.floor(Date.now() / 1000),
  forceRefresh = false,
  fetchFn: typeof fetch = fetch
): Promise<TideSummary | null> {
  let cachedEvents: TideEvent[] | null = null;
  let cachedAt: number | null = null;

  try {
    const row = await db
      .prepare("SELECT fetched_at, payload_json FROM tide_cache WHERE station_id = ?")
      .bind(stationId)
      .first<{ fetched_at: number; payload_json: string }>();

    if (row) {
      cachedAt = row.fetched_at;
      const parsed = JSON.parse(row.payload_json) as TideEvent[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        cachedEvents = parsed;
      }
    }
  } catch {
    // Table may not exist yet or JSON corrupted; proceed to fetch
  }

  const isFresh =
    !forceRefresh &&
    cachedEvents !== null &&
    cachedAt !== null &&
    nowSec - cachedAt < TIDE_CACHE_TTL_SEC;

  if (isFresh && cachedEvents) {
    return buildTideSummary(stationId, stationName, cachedEvents, nowSec, cachedAt);
  }

  try {
    const fresh = await fetchNoaaTides(stationId, nowSec, fetchFn);
    if (fresh.length > 0) {
      await db
        .prepare(
          `INSERT INTO tide_cache (station_id, fetched_at, payload_json)
           VALUES (?, ?, ?)
           ON CONFLICT(station_id) DO UPDATE SET
             fetched_at = excluded.fetched_at,
             payload_json = excluded.payload_json`
        )
        .bind(stationId, nowSec, JSON.stringify(fresh))
        .run();
      return buildTideSummary(stationId, stationName, fresh, nowSec, nowSec);
    }
  } catch {
    // Fall back to stale cache if NOAA is temporarily unreachable
  }

  if (cachedEvents) {
    return buildTideSummary(stationId, stationName, cachedEvents, nowSec, cachedAt);
  }
  return null;
}
