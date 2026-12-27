import type {
  HistoryPoint,
  HistoryRange,
  LatestResponse,
  TideSummary,
  WeatherReading,
} from "./types.js";
import {
  circularMeanDeg,
  classifyGustiness,
  classifyKiteability,
  classifyRidingAngle,
  degToCardinal,
  mphToKnots,
  round1,
  round2,
  round3,
} from "./wind.js";

export const RANGE_CONFIG: Record<
  HistoryRange,
  { windowSec: number; bucketSec: number; cacheSec: number }
> = {
  "3h": { windowSec: 3 * 3600, bucketSec: 60, cacheSec: 30 },
  "12h": { windowSec: 12 * 3600, bucketSec: 180, cacheSec: 45 },
  "24h": { windowSec: 24 * 3600, bucketSec: 300, cacheSec: 60 },
  "3d": { windowSec: 3 * 86400, bucketSec: 900, cacheSec: 120 },
  "7d": { windowSec: 7 * 86400, bucketSec: 1800, cacheSec: 180 },
};

export function parseHistoryRange(input: string | null): HistoryRange {
  if (input && input in RANGE_CONFIG) {
    return input as HistoryRange;
  }
  return "24h";
}

export async function upsertReadings(
  db: D1Database,
  readings: WeatherReading[]
): Promise<number> {
  if (readings.length === 0) return 0;

  const sql = `
    INSERT OR REPLACE INTO readings (
      ts, wind_speed_mph, wind_gust_mph, max_daily_gust_mph,
      wind_dir_deg, wind_dir_10m_deg,
      rain_state, rain_rate_in, rain_hourly_in, rain_daily_in, rain_24h_in, rain_event_in,
      temp_f, feels_like_f, humidity_pct, dewpoint_f, pressure_inhg, solar_wm2, uv_index
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  // Batch in chunks of 100 to stay comfortably under D1 statement limits
  const chunkSize = 100;
  for (let i = 0; i < readings.length; i += chunkSize) {
    const chunk = readings.slice(i, i + chunkSize);
    const stmts = chunk.map((r) =>
      db
        .prepare(sql)
        .bind(
          r.ts,
          r.wind_speed_mph,
          r.wind_gust_mph,
          r.max_daily_gust_mph,
          r.wind_dir_deg,
          r.wind_dir_10m_deg,
          r.rain_state,
          r.rain_rate_in,
          r.rain_hourly_in,
          r.rain_daily_in,
          r.rain_24h_in,
          r.rain_event_in,
          r.temp_f,
          r.feels_like_f,
          r.humidity_pct,
          r.dewpoint_f,
          r.pressure_inhg,
          r.solar_wm2,
          r.uv_index
        )
    );
    await db.batch(stmts);
  }
  return readings.length;
}

export async function pruneOldReadings(
  db: D1Database,
  retentionDays: number,
  nowSec: number = Math.floor(Date.now() / 1000)
): Promise<number> {
  const cutoff = nowSec - Math.max(1, retentionDays) * 86400;
  const result = await db
    .prepare("DELETE FROM readings WHERE ts < ?")
    .bind(cutoff)
    .run();
  return result.meta?.changes ?? 0;
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  let sum = 0;
  for (const n of nums) sum += n;
  return sum / nums.length;
}

function max(nums: number[]): number | null {
  if (nums.length === 0) return null;
  let m = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] > m) m = nums[i];
  }
  return m;
}

function min(nums: number[]): number | null {
  if (nums.length === 0) return null;
  let m = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] < m) m = nums[i];
  }
  return m;
}

export async function getLatestSnapshot(
  db: D1Database,
  opts: {
    spotName: string;
    spotRegion: string;
    beachNormalDeg: number;
    tides: TideSummary | null;
    nowSec?: number;
  }
): Promise<LatestResponse> {
  const nowSec = opts.nowSec ?? Math.floor(Date.now() / 1000);

  const latest = await db
    .prepare("SELECT * FROM readings ORDER BY ts DESC LIMIT 1")
    .first<WeatherReading>();

  if (!latest) {
    return {
      spot: {
        name: opts.spotName,
        region: opts.spotRegion,
        beach_normal_deg: opts.beachNormalDeg,
      },
      updated_at: null,
      age_sec: null,
      stale: true,
      current: null,
      summary_30m: {
        avg_speed_kt: null,
        avg_speed_mph: null,
        min_speed_kt: null,
        max_gust_kt: null,
        max_gust_mph: null,
        avg_dir_deg: null,
        samples: 0,
      },
      assessment: {
        kiteability: classifyKiteability(null),
        gustiness: classifyGustiness(null, null),
        riding_angle: classifyRidingAngle(null, opts.beachNormalDeg),
      },
      tides: opts.tides,
    };
  }

  // Last 30 minutes relative to the latest sample (or now, whichever is tighter)
  const since30m = latest.ts - 30 * 60;
  const recent30m = await db
    .prepare(
      `SELECT wind_speed_mph, wind_gust_mph, wind_dir_deg
       FROM readings
       WHERE ts >= ? AND ts <= ?
       ORDER BY ts ASC`
    )
    .bind(since30m, latest.ts)
    .all<{
      wind_speed_mph: number | null;
      wind_gust_mph: number | null;
      wind_dir_deg: number | null;
    }>();

  const speeds: number[] = [];
  const gusts: number[] = [];
  const dirs: number[] = [];
  for (const r of recent30m.results ?? []) {
    if (r.wind_speed_mph !== null) speeds.push(r.wind_speed_mph);
    if (r.wind_gust_mph !== null) gusts.push(r.wind_gust_mph);
    if (r.wind_dir_deg !== null) dirs.push(r.wind_dir_deg);
  }

  // Pressure ~3 hours ago for barometric trend (squall / front detector)
  const target3hAgo = latest.ts - 3 * 3600;
  const pressure3hRow = await db
    .prepare(
      `SELECT pressure_inhg FROM readings
       WHERE ts BETWEEN ? AND ? AND pressure_inhg IS NOT NULL
       ORDER BY ABS(ts - ?) ASC
       LIMIT 1`
    )
    .bind(target3hAgo - 1800, target3hAgo + 1800, target3hAgo)
    .first<{ pressure_inhg: number | null }>();

  const pressureTrend3h =
    latest.pressure_inhg !== null &&
    pressure3hRow?.pressure_inhg !== null &&
    pressure3hRow?.pressure_inhg !== undefined
      ? round3(latest.pressure_inhg - pressure3hRow.pressure_inhg)
      : null;

  const ageSec = Math.max(0, nowSec - latest.ts);
  const speedKt = mphToKnots(latest.wind_speed_mph);
  const gustKt = mphToKnots(latest.wind_gust_mph);
  const avgSpeed30mMph = avg(speeds);
  const minSpeed30mMph = min(speeds);
  const maxGust30mMph = max(gusts);
  const avgDir30m = circularMeanDeg(dirs);

  // Classify riding angle from the live wind direction shown by the compass arrow
  // so the badge always matches the arrow (falling back to 10m avg only if null).
  const primaryDir = latest.wind_dir_deg ?? latest.wind_dir_10m_deg ?? avgDir30m;

  return {
    spot: {
      name: opts.spotName,
      region: opts.spotRegion,
      beach_normal_deg: opts.beachNormalDeg,
    },
    updated_at: latest.ts,
    age_sec: ageSec,
    stale: ageSec > 5 * 60,
    current: {
      wind_speed_kt: speedKt,
      wind_speed_mph: round1(latest.wind_speed_mph),
      wind_gust_kt: gustKt,
      wind_gust_mph: round1(latest.wind_gust_mph),
      max_daily_gust_kt: mphToKnots(latest.max_daily_gust_mph),
      max_daily_gust_mph: round1(latest.max_daily_gust_mph),
      wind_dir_deg: latest.wind_dir_deg,
      wind_dir_cardinal: degToCardinal(latest.wind_dir_deg),
      wind_dir_10m_deg: latest.wind_dir_10m_deg,
      wind_dir_10m_cardinal: degToCardinal(latest.wind_dir_10m_deg),
      rain_state: latest.rain_state === 1 || (latest.rain_rate_in ?? 0) > 0,
      rain_rate_in: round2(latest.rain_rate_in),
      rain_hourly_in: round2(latest.rain_hourly_in),
      rain_daily_in: round2(latest.rain_daily_in),
      rain_24h_in: round2(latest.rain_24h_in),
      rain_event_in: round2(latest.rain_event_in),
      temp_f: round1(latest.temp_f),
      feels_like_f: round1(latest.feels_like_f),
      humidity_pct: round1(latest.humidity_pct),
      dewpoint_f: round1(latest.dewpoint_f),
      pressure_inhg: round2(latest.pressure_inhg),
      pressure_trend_3h_inhg: pressureTrend3h,
      solar_wm2: round1(latest.solar_wm2),
      uv_index: round1(latest.uv_index),
    },
    summary_30m: {
      avg_speed_kt: mphToKnots(avgSpeed30mMph),
      avg_speed_mph: round1(avgSpeed30mMph),
      min_speed_kt: mphToKnots(minSpeed30mMph),
      max_gust_kt: mphToKnots(maxGust30mMph),
      max_gust_mph: round1(maxGust30mMph),
      avg_dir_deg: avgDir30m,
      samples: recent30m.results?.length ?? 0,
    },
    assessment: {
      kiteability: classifyKiteability(speedKt),
      gustiness: classifyGustiness(latest.wind_speed_mph, latest.wind_gust_mph),
      riding_angle: classifyRidingAngle(primaryDir, opts.beachNormalDeg),
    },
    tides: opts.tides,
  };
}

export function bucketReadings(
  rows: WeatherReading[],
  bucketSec: number
): HistoryPoint[] {
  const buckets = new Map<number, WeatherReading[]>();
  for (const r of rows) {
    const key = Math.floor(r.ts / bucketSec) * bucketSec;
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(r);
  }

  const keys = Array.from(buckets.keys()).sort((a, b) => a - b);
  const points: HistoryPoint[] = [];

  for (const key of keys) {
    const group = buckets.get(key)!;
    const speeds: number[] = [];
    const gusts: number[] = [];
    const dirs: number[] = [];
    const rainRates: number[] = [];
    const pressures: number[] = [];
    const temps: number[] = [];
    const hums: number[] = [];
    const solars: number[] = [];
    const uvs: number[] = [];
    let anyRain = 0;

    for (const r of group) {
      if (r.wind_speed_mph !== null) speeds.push(r.wind_speed_mph);
      if (r.wind_gust_mph !== null) gusts.push(r.wind_gust_mph);
      if (r.wind_dir_deg !== null) dirs.push(r.wind_dir_deg);
      if (r.rain_rate_in !== null) rainRates.push(r.rain_rate_in);
      if (r.rain_state === 1) anyRain = 1;
      if (r.pressure_inhg !== null) pressures.push(r.pressure_inhg);
      if (r.temp_f !== null) temps.push(r.temp_f);
      if (r.humidity_pct !== null) hums.push(r.humidity_pct);
      if (r.solar_wm2 !== null) solars.push(r.solar_wm2);
      if (r.uv_index !== null) uvs.push(r.uv_index);
    }

    const avgSpeedMph = avg(speeds);
    const maxGustMph = max(gusts);

    points.push({
      ts: key,
      wind_speed_kt: mphToKnots(avgSpeedMph),
      wind_speed_mph: round1(avgSpeedMph),
      wind_gust_kt: mphToKnots(maxGustMph),
      wind_gust_mph: round1(maxGustMph),
      wind_dir_deg: circularMeanDeg(dirs),
      rain_rate_in: round2(max(rainRates)),
      rain_state: anyRain,
      pressure_inhg: round2(avg(pressures)),
      temp_f: round1(avg(temps)),
      humidity_pct: round1(avg(hums)),
      solar_wm2: round1(avg(solars)),
      uv_index: round1(avg(uvs)),
      samples: group.length,
    });
  }

  return points;
}

export async function getHistorySeries(
  db: D1Database,
  range: HistoryRange,
  nowSec: number = Math.floor(Date.now() / 1000)
): Promise<{
  range: HistoryRange;
  bucket_sec: number;
  from_ts: number;
  to_ts: number;
  points: HistoryPoint[];
}> {
  const cfg = RANGE_CONFIG[range];
  const fromTs = nowSec - cfg.windowSec;

  const res = await db
    .prepare(
      `SELECT ts, wind_speed_mph, wind_gust_mph, wind_dir_deg,
              rain_state, rain_rate_in, pressure_inhg,
              temp_f, humidity_pct, solar_wm2, uv_index
       FROM readings
       WHERE ts >= ? AND ts <= ?
       ORDER BY ts ASC`
    )
    .bind(fromTs, nowSec)
    .all<WeatherReading>();

  const rows = res.results ?? [];
  const points = bucketReadings(rows, cfg.bucketSec);

  return {
    range,
    bucket_sec: cfg.bucketSec,
    from_ts: fromTs,
    to_ts: nowSec,
    points,
  };
}
