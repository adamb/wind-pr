import { describe, expect, it } from "vitest";
import { bucketReadings } from "../src/db.js";
import { buildTideSummary, parseNoaaPredictions } from "../src/tides.js";
import type { WeatherReading } from "../src/types.js";
import {
  circularMeanDeg,
  classifyGustiness,
  classifyKiteability,
  classifyRidingAngle,
  degToCardinal,
  mphToKnots,
  sanitizeIngestReading,
} from "../src/wind.js";

describe("wind utilities", () => {
  it("converts mph to knots accurately", () => {
    expect(mphToKnots(20)).toBe(17.4);
    expect(mphToKnots(0)).toBe(0);
    expect(mphToKnots(null)).toBeNull();
  });

  it("computes circular mean across 360/0 wrap-around", () => {
    expect(circularMeanDeg([355, 5])).toBe(0);
    expect(circularMeanDeg([350, 10, 0])).toBe(0);
    expect(circularMeanDeg([70, 80, 90])).toBe(80);
    expect(circularMeanDeg([0, 180])).toBeNull();
  });

  it("maps compass degrees to 16-point cardinals", () => {
    expect(degToCardinal(0)).toBe("N");
    expect(degToCardinal(68)).toBe("ENE");
    expect(degToCardinal(359)).toBe("N");
  });

  it("classifies Las Picuas riding angles (ocean normal ~20 deg NNE)", () => {
    expect(classifyRidingAngle(20, 20).code).toBe("onshore");
    expect(classifyRidingAngle(70, 20).code).toBe("side-onshore"); // Classic ENE trades
    expect(classifyRidingAngle(315, 20).code).toBe("side-onshore"); // NW
    expect(classifyRidingAngle(115, 20).code).toBe("side-shore");
    expect(classifyRidingAngle(200, 20).code).toBe("offshore"); // SSW over land
  });

  it("classifies kiteability and gustiness", () => {
    expect(classifyKiteability(8).code).toBe("calm");
    expect(classifyKiteability(12).code).toBe("foil");
    expect(classifyKiteability(18).code).toBe("prime");
    expect(classifyKiteability(27).code).toBe("strong");
    expect(classifyKiteability(34).code).toBe("storm");

    expect(classifyGustiness(15, 18).code).toBe("steady");
    expect(classifyGustiness(15, 22).code).toBe("moderate");
    expect(classifyGustiness(15, 28).code).toBe("gusty");
  });
});

describe("strict privacy allowlist sanitizer", () => {
  it("keeps outdoor metrics and drops all indoor/private/unknown fields", () => {
    const now = 1_800_000_000;
    const sanitized = sanitizeIngestReading(
      {
        ts: now,
        wind_speed_mph: "18.5",
        wind_gust_mph: 23.2,
        wind_dir_deg: 68,
        wind_dir_10m_deg: 70,
        rain_state: "off",
        rain_rate_in: 0,
        temp_f: 83.4,
        humidity_pct: 74,
        pressure_inhg: 29.92,
        // Private / unexpected fields that must be discarded:
        indoor_temp_f: 72.1,
        indoor_humidity_pct: 48,
        soil_moisture_1: 42,
        wh90_battery: 3.16,
        house_name: "ExampleHouse",
        ip: "192.0.2.10",
      },
      now
    );

    expect(sanitized).not.toBeNull();
    expect(sanitized!.wind_speed_mph).toBe(18.5);
    expect(sanitized!.wind_gust_mph).toBe(23.2);
    expect(sanitized!.rain_state).toBe(0);
    expect(Object.keys(sanitized!).sort()).toEqual([
      "dewpoint_f",
      "feels_like_f",
      "humidity_pct",
      "max_daily_gust_mph",
      "pressure_inhg",
      "rain_24h_in",
      "rain_daily_in",
      "rain_event_in",
      "rain_hourly_in",
      "rain_rate_in",
      "rain_state",
      "solar_wm2",
      "temp_f",
      "ts",
      "uv_index",
      "wind_dir_10m_deg",
      "wind_dir_deg",
      "wind_gust_mph",
      "wind_speed_mph",
    ]);
  });

  it("handles HA unavailable/unknown strings gracefully and rejects empty payloads", () => {
    const now = 1_800_000_000;
    const partial = sanitizeIngestReading(
      {
        ts: now,
        wind_speed_mph: 14,
        wind_gust_mph: "unavailable",
        temp_f: "unknown",
      },
      now
    );
    expect(partial?.wind_speed_mph).toBe(14);
    expect(partial?.wind_gust_mph).toBeNull();
    expect(partial?.temp_f).toBeNull();

    expect(
      sanitizeIngestReading({ ts: now, indoor_temp_f: 72 }, now)
    ).toBeNull();
  });
});

describe("history bucketing", () => {
  it("preserves peak gust and circular mean wind direction per bucket", () => {
    const base = 1_800_000_000;
    const rows: WeatherReading[] = [
      {
        ts: base + 10,
        wind_speed_mph: 10,
        wind_gust_mph: 14,
        max_daily_gust_mph: 20,
        wind_dir_deg: 355,
        wind_dir_10m_deg: 355,
        rain_state: 0,
        rain_rate_in: 0,
        rain_hourly_in: 0,
        rain_daily_in: 0,
        rain_24h_in: 0,
        rain_event_in: 0,
        temp_f: 82,
        feels_like_f: 86,
        humidity_pct: 75,
        dewpoint_f: 73,
        pressure_inhg: 29.9,
        solar_wm2: 400,
        uv_index: 4,
      },
      {
        ts: base + 70,
        wind_speed_mph: 20,
        wind_gust_mph: 28,
        max_daily_gust_mph: 28,
        wind_dir_deg: 5,
        wind_dir_10m_deg: 5,
        rain_state: 1,
        rain_rate_in: 0.25,
        rain_hourly_in: 0.1,
        rain_daily_in: 0.1,
        rain_24h_in: 0.1,
        rain_event_in: 0.1,
        temp_f: 80,
        feels_like_f: 84,
        humidity_pct: 85,
        dewpoint_f: 75,
        pressure_inhg: 29.88,
        solar_wm2: 200,
        uv_index: 2,
      },
    ];

    const pts = bucketReadings(rows, 300);
    expect(pts).toHaveLength(1);
    expect(pts[0].wind_speed_mph).toBe(15);
    expect(pts[0].wind_gust_mph).toBe(28);
    expect(pts[0].wind_dir_deg).toBe(0);
    expect(pts[0].rain_state).toBe(1);
    expect(pts[0].rain_rate_in).toBe(0.25);
    expect(pts[0].samples).toBe(2);
  });
});

describe("NOAA tides parsing & interpolation", () => {
  it("interpolates current height and detects rising/falling trend", () => {
    const events = parseNoaaPredictions({
      predictions: [
        { t: "2026-12-26 12:00", v: "0.20", type: "L" },
        { t: "2026-12-26 18:00", v: "1.40", type: "H" },
        { t: "2026-12-27 00:00", v: "0.10", type: "L" },
      ],
    });
    expect(events).toHaveLength(3);

    // Midpoint between 12:00 (0.20 ft) and 18:00 (1.40 ft) -> 15:00 should be 0.80 ft rising
    const midTs = Math.floor(Date.UTC(2026, 11, 26, 15, 0) / 1000);
    const summary = buildTideSummary("9753216", "Fajardo", events, midTs, midTs);
    expect(summary.current_height_ft).toBe(0.8);
    expect(summary.trend).toBe("rising");
    expect(summary.next_high?.height_ft).toBe(1.4);
    expect(summary.next_low?.height_ft).toBe(0.1);
  });
});
