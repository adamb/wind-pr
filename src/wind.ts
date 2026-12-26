import type {
  Gustiness,
  KiteCondition,
  RidingAngle,
  WeatherReading,
} from "./types.js";

export const MPH_TO_KNOTS = 0.8689762419;

const CARDINALS = [
  "N",
  "NNE",
  "NE",
  "ENE",
  "E",
  "ESE",
  "SE",
  "SSE",
  "S",
  "SSW",
  "SW",
  "WSW",
  "W",
  "WNW",
  "NW",
  "NNW",
] as const;

export function round1(n: number | null): number | null {
  if (n === null || !Number.isFinite(n)) return null;
  return Math.round(n * 10) / 10;
}

export function round2(n: number | null): number | null {
  if (n === null || !Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

export function round3(n: number | null): number | null {
  if (n === null || !Number.isFinite(n)) return null;
  return Math.round(n * 1000) / 1000;
}

export function mphToKnots(mph: number | null): number | null {
  if (mph === null || !Number.isFinite(mph)) return null;
  return round1(mph * MPH_TO_KNOTS);
}

export function normalizeDeg(deg: number | null): number | null {
  if (deg === null || !Number.isFinite(deg)) return null;
  const wrapped = ((deg % 360) + 360) % 360;
  return Math.round(wrapped);
}

export function degToCardinal(deg: number | null): string | null {
  if (deg === null || !Number.isFinite(deg)) return null;
  const wrapped = ((deg % 360) + 360) % 360;
  const idx = Math.round(wrapped / 22.5) % 16;
  return CARDINALS[idx];
}

/**
 * Circular mean of compass bearings in degrees (0..359).
 * Avoids the 355° + 5° = 180° bug of linear averaging.
 */
export function circularMeanDeg(angles: number[]): number | null {
  let sumSin = 0;
  let sumCos = 0;
  let count = 0;
  for (const deg of angles) {
    if (!Number.isFinite(deg)) continue;
    const rad = (deg * Math.PI) / 180;
    sumSin += Math.sin(rad);
    sumCos += Math.cos(rad);
    count++;
  }
  if (count === 0) return null;
  // If vectors cancel completely (exact opposite winds), avoid arbitrary 0°.
  if (Math.hypot(sumSin, sumCos) < 1e-6) return null;
  const meanRad = Math.atan2(sumSin / count, sumCos / count);
  return normalizeDeg((meanRad * 180) / Math.PI);
}

/**
 * Classify wind direction relative to the beach's outward ocean normal.
 * At Las Picúas (Río Grande, PR), the beach faces roughly NNE (~20°),
 * so classic ENE/NE trade winds (50°–95°) are prime side-onshore.
 */
export function classifyRidingAngle(
  windFromDeg: number | null,
  beachNormalDeg: number
): RidingAngle {
  if (windFromDeg === null || !Number.isFinite(windFromDeg)) {
    return {
      code: "unknown",
      label: "Direction N/A",
      tone: "neutral",
      relative_deg: null,
    };
  }
  const diff = Math.abs(
    ((((windFromDeg - beachNormalDeg) % 360) + 540) % 360) - 180
  );
  const roundedDiff = Math.round(diff);

  if (diff <= 30) {
    return {
      code: "onshore",
      label: "Onshore",
      tone: "good",
      relative_deg: roundedDiff,
    };
  }
  if (diff <= 85) {
    return {
      code: "side-onshore",
      label: "Side-Onshore",
      tone: "prime",
      relative_deg: roundedDiff,
    };
  }
  if (diff <= 105) {
    return {
      code: "side-shore",
      label: "Side-Shore",
      tone: "good",
      relative_deg: roundedDiff,
    };
  }
  if (diff <= 135) {
    return {
      code: "side-offshore",
      label: "Side-Offshore",
      tone: "caution",
      relative_deg: roundedDiff,
    };
  }
  return {
    code: "offshore",
    label: "Offshore",
    tone: "danger",
    relative_deg: roundedDiff,
  };
}

export function classifyKiteability(speedKt: number | null): KiteCondition {
  if (speedKt === null || !Number.isFinite(speedKt)) {
    return { code: "unknown", label: "No Data", tone: "neutral" };
  }
  if (speedKt < 10) {
    return { code: "calm", label: "Light / Calm", tone: "neutral" };
  }
  if (speedKt < 14) {
    return { code: "foil", label: "Foil / Light Wind", tone: "info" };
  }
  if (speedKt < 24) {
    return { code: "prime", label: "Prime Kite", tone: "prime" };
  }
  if (speedKt < 30) {
    return { code: "strong", label: "Strong Wind", tone: "warn" };
  }
  return { code: "storm", label: "Storm / Nuking", tone: "danger" };
}

export function classifyGustiness(
  speedMph: number | null,
  gustMph: number | null
): Gustiness {
  if (
    speedMph === null ||
    gustMph === null ||
    !Number.isFinite(speedMph) ||
    !Number.isFinite(gustMph)
  ) {
    return {
      code: "unknown",
      label: "Spread N/A",
      spread_kt: null,
      spread_mph: null,
    };
  }
  const spreadMph = Math.max(0, gustMph - speedMph);
  const spreadKt = spreadMph * MPH_TO_KNOTS;
  if (spreadKt <= 4) {
    return {
      code: "steady",
      label: "Steady",
      spread_kt: round1(spreadKt),
      spread_mph: round1(spreadMph),
    };
  }
  if (spreadKt <= 8) {
    return {
      code: "moderate",
      label: "Moderately Gusty",
      spread_kt: round1(spreadKt),
      spread_mph: round1(spreadMph),
    };
  }
  return {
    code: "gusty",
    label: "Gusty / Punchy",
    spread_kt: round1(spreadKt),
    spread_mph: round1(spreadMph),
  };
}

function parseBoundedNumber(
  value: unknown,
  min: number,
  max: number
): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "boolean") return null;
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n)) return null;
  if (n < min || n > max) return null;
  return n;
}

function parseRainState(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number") return value > 0 ? 1 : 0;
  const s = String(value).trim().toLowerCase();
  if (s === "on" || s === "true" || s === "1" || s === "yes") return 1;
  if (s === "off" || s === "false" || s === "0" || s === "no") return 0;
  return null;
}

function parseTimestampSec(value: unknown, fallbackNowSec: number): number | null {
  if (value === null || value === undefined || value === "") {
    return Math.floor(fallbackNowSec);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    // Support milliseconds if accidentally sent
    const sec = value > 1e12 ? Math.floor(value / 1000) : Math.floor(value);
    return sec >= 1577836800 && sec <= fallbackNowSec + 600 ? sec : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const n = Number(trimmed);
      const sec = n > 1e12 ? Math.floor(n / 1000) : Math.floor(n);
      return sec >= 1577836800 && sec <= fallbackNowSec + 600 ? sec : null;
    }
    const parsedMs = Date.parse(trimmed);
    if (Number.isFinite(parsedMs)) {
      const sec = Math.floor(parsedMs / 1000);
      return sec >= 1577836800 && sec <= fallbackNowSec + 600 ? sec : null;
    }
  }
  return null;
}

/**
 * Strict allowlist sanitizer for incoming Ecowitt weather payloads.
 * Unknown or private fields (indoor temp/humidity, soil sensors, battery,
 * device IDs, IPs, house names) are unconditionally discarded.
 */
export function sanitizeIngestReading(
  raw: unknown,
  nowSec: number = Math.floor(Date.now() / 1000)
): WeatherReading | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const ts = parseTimestampSec(obj.ts, nowSec);
  if (ts === null) return null;

  const reading: WeatherReading = {
    ts,
    wind_speed_mph: parseBoundedNumber(obj.wind_speed_mph, 0, 220),
    wind_gust_mph: parseBoundedNumber(obj.wind_gust_mph, 0, 250),
    max_daily_gust_mph: parseBoundedNumber(obj.max_daily_gust_mph, 0, 250),
    wind_dir_deg: normalizeDeg(parseBoundedNumber(obj.wind_dir_deg, 0, 360)),
    wind_dir_10m_deg: normalizeDeg(
      parseBoundedNumber(obj.wind_dir_10m_deg, 0, 360)
    ),
    rain_state: parseRainState(obj.rain_state),
    rain_rate_in: parseBoundedNumber(obj.rain_rate_in, 0, 40),
    rain_hourly_in: parseBoundedNumber(obj.rain_hourly_in, 0, 40),
    rain_daily_in: parseBoundedNumber(obj.rain_daily_in, 0, 100),
    rain_24h_in: parseBoundedNumber(obj.rain_24h_in, 0, 100),
    rain_event_in: parseBoundedNumber(obj.rain_event_in, 0, 150),
    temp_f: parseBoundedNumber(obj.temp_f, 20, 135),
    feels_like_f: parseBoundedNumber(obj.feels_like_f, 10, 155),
    humidity_pct: parseBoundedNumber(obj.humidity_pct, 0, 100),
    dewpoint_f: parseBoundedNumber(obj.dewpoint_f, 10, 110),
    pressure_inhg: parseBoundedNumber(obj.pressure_inhg, 25, 32),
    solar_wm2: parseBoundedNumber(obj.solar_wm2, 0, 1800),
    uv_index: parseBoundedNumber(obj.uv_index, 0, 25),
  };

  // Reject completely empty payloads where every meteorological field is null
  const hasAnyMetric =
    reading.wind_speed_mph !== null ||
    reading.wind_gust_mph !== null ||
    reading.wind_dir_deg !== null ||
    reading.temp_f !== null ||
    reading.rain_rate_in !== null ||
    reading.pressure_inhg !== null;

  return hasAnyMetric ? reading : null;
}
