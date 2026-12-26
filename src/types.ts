export interface Env {
  DB: D1Database;
  INGEST_TOKEN?: string;
  SPOT_NAME?: string;
  SPOT_REGION?: string;
  BEACH_NORMAL_DEG?: string;
  NOAA_STATION_ID?: string;
  NOAA_STATION_NAME?: string;
  RETENTION_DAYS?: string;
}

/**
 * Strictly allowlisted outdoor weather reading stored in D1.
 * Units are stored in Ecowitt native units (mph, in, F, inHg, W/m^2, deg)
 * and converted to knots / display units at read time to avoid rounding drift.
 */
export interface WeatherReading {
  ts: number; // UTC Unix epoch seconds
  wind_speed_mph: number | null;
  wind_gust_mph: number | null;
  max_daily_gust_mph: number | null;
  wind_dir_deg: number | null;
  wind_dir_10m_deg: number | null;
  rain_state: number | null; // 0 or 1
  rain_rate_in: number | null;
  rain_hourly_in: number | null;
  rain_daily_in: number | null;
  rain_24h_in: number | null;
  rain_event_in: number | null;
  temp_f: number | null;
  feels_like_f: number | null;
  humidity_pct: number | null;
  dewpoint_f: number | null;
  pressure_inhg: number | null;
  solar_wm2: number | null;
  uv_index: number | null;
}

export type HistoryRange = "3h" | "12h" | "24h" | "3d" | "7d";

export interface HistoryPoint {
  ts: number;
  wind_speed_kt: number | null;
  wind_speed_mph: number | null;
  wind_gust_kt: number | null;
  wind_gust_mph: number | null;
  wind_dir_deg: number | null;
  rain_rate_in: number | null;
  rain_state: number | null;
  pressure_inhg: number | null;
  temp_f: number | null;
  humidity_pct: number | null;
  solar_wm2: number | null;
  uv_index: number | null;
  samples: number;
}

export type RidingAngleCode =
  | "onshore"
  | "side-onshore"
  | "side-shore"
  | "side-offshore"
  | "offshore"
  | "unknown";

export interface RidingAngle {
  code: RidingAngleCode;
  label: string;
  tone: "prime" | "good" | "caution" | "danger" | "neutral";
  relative_deg: number | null;
}

export interface KiteCondition {
  code: "calm" | "foil" | "prime" | "strong" | "storm" | "unknown";
  label: string;
  tone: "neutral" | "info" | "prime" | "warn" | "danger";
}

export interface Gustiness {
  code: "steady" | "moderate" | "gusty" | "unknown";
  label: string;
  spread_kt: number | null;
  spread_mph: number | null;
}

export interface TideEvent {
  ts: number; // UTC Unix epoch seconds
  type: "H" | "L";
  height_ft: number;
}

export interface TideSummary {
  station_id: string;
  station_name: string;
  current_height_ft: number | null;
  trend: "rising" | "falling" | "unknown";
  next_event: TideEvent | null;
  next_high: TideEvent | null;
  next_low: TideEvent | null;
  events: TideEvent[]; // ~48h window around now for smooth chart curve
  fetched_at: number | null;
  stale: boolean;
}

export interface LatestResponse {
  spot: {
    name: string;
    region: string;
    beach_normal_deg: number;
  };
  updated_at: number | null;
  age_sec: number | null;
  stale: boolean;
  current: {
    wind_speed_kt: number | null;
    wind_speed_mph: number | null;
    wind_gust_kt: number | null;
    wind_gust_mph: number | null;
    max_daily_gust_kt: number | null;
    max_daily_gust_mph: number | null;
    wind_dir_deg: number | null;
    wind_dir_cardinal: string | null;
    wind_dir_10m_deg: number | null;
    wind_dir_10m_cardinal: string | null;
    rain_state: boolean;
    rain_rate_in: number | null;
    rain_hourly_in: number | null;
    rain_daily_in: number | null;
    rain_24h_in: number | null;
    rain_event_in: number | null;
    temp_f: number | null;
    feels_like_f: number | null;
    humidity_pct: number | null;
    dewpoint_f: number | null;
    pressure_inhg: number | null;
    pressure_trend_3h_inhg: number | null;
    solar_wm2: number | null;
    uv_index: number | null;
  } | null;
  summary_30m: {
    avg_speed_kt: number | null;
    avg_speed_mph: number | null;
    min_speed_kt: number | null;
    max_gust_kt: number | null;
    max_gust_mph: number | null;
    avg_dir_deg: number | null;
    samples: number;
  };
  assessment: {
    kiteability: KiteCondition;
    gustiness: Gustiness;
    riding_angle: RidingAngle;
  };
  tides: TideSummary | null;
}

export interface HistoryResponse {
  range: HistoryRange;
  bucket_sec: number;
  from_ts: number;
  to_ts: number;
  points: HistoryPoint[];
}
