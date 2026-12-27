import { describe, expect, it } from "vitest";
import worker from "../src/index.js";
import type { Env, WeatherReading } from "../src/types.js";

/**
 * Lightweight in-memory D1 mock supporting the exact SQL statements used by wind-pr.
 */
function createMockD1() {
  const readings = new Map<number, WeatherReading>();
  const tideCache = new Map<string, { fetched_at: number; payload_json: string }>();

  class MockStatement {
    private params: unknown[] = [];
    constructor(private sql: string) {}
    bind(...params: unknown[]) {
      this.params = params;
      return this;
    }
    async run() {
      const s = this.sql.trim().toUpperCase();
      if (s.startsWith("INSERT OR REPLACE INTO READINGS")) {
        const [
          ts,
          wind_speed_mph,
          wind_gust_mph,
          max_daily_gust_mph,
          wind_dir_deg,
          wind_dir_10m_deg,
          rain_state,
          rain_rate_in,
          rain_hourly_in,
          rain_daily_in,
          rain_24h_in,
          rain_event_in,
          temp_f,
          feels_like_f,
          humidity_pct,
          dewpoint_f,
          pressure_inhg,
          solar_wm2,
          uv_index,
        ] = this.params as (number | null)[];
        readings.set(ts as number, {
          ts: ts as number,
          wind_speed_mph,
          wind_gust_mph,
          max_daily_gust_mph,
          wind_dir_deg,
          wind_dir_10m_deg,
          rain_state,
          rain_rate_in,
          rain_hourly_in,
          rain_daily_in,
          rain_24h_in,
          rain_event_in,
          temp_f,
          feels_like_f,
          humidity_pct,
          dewpoint_f,
          pressure_inhg,
          solar_wm2,
          uv_index,
        });
        return { success: true, meta: { changes: 1 } };
      }
      if (s.startsWith("INSERT INTO TIDE_CACHE")) {
        const [stationId, fetchedAt, payloadJson] = this.params as [
          string,
          number,
          string
        ];
        tideCache.set(stationId, { fetched_at: fetchedAt, payload_json: payloadJson });
        return { success: true, meta: { changes: 1 } };
      }
      if (s.startsWith("DELETE FROM READINGS")) {
        const cutoff = this.params[0] as number;
        let changes = 0;
        for (const ts of Array.from(readings.keys())) {
          if (ts < cutoff) {
            readings.delete(ts);
            changes++;
          }
        }
        return { success: true, meta: { changes } };
      }
      return { success: true, meta: { changes: 0 } };
    }
    async first<T>() {
      const s = this.sql.trim().toUpperCase();
      if (s.includes("FROM TIDE_CACHE")) {
        const row = tideCache.get(this.params[0] as string);
        return (row ?? null) as T | null;
      }
      if (s.includes("ORDER BY TS DESC LIMIT 1")) {
        const sorted = Array.from(readings.values()).sort((a, b) => b.ts - a.ts);
        return (sorted[0] ?? null) as T | null;
      }
      if (s.includes("ORDER BY ABS(TS - ?) ASC")) {
        const [lo, hi, target] = this.params as [number, number, number];
        const candidates = Array.from(readings.values())
          .filter((r) => r.ts >= lo && r.ts <= hi && r.pressure_inhg !== null)
          .sort((a, b) => Math.abs(a.ts - target) - Math.abs(b.ts - target));
        return (candidates[0] ?? null) as T | null;
      }
      return null;
    }
    async all<T>() {
      const [lo, hi] = this.params as [number, number];
      const rows = Array.from(readings.values())
        .filter((r) => r.ts >= lo && r.ts <= hi)
        .sort((a, b) => a.ts - b.ts);
      return { results: rows as unknown as T[] };
    }
  }

  return {
    db: {
      prepare(sql: string) {
        return new MockStatement(sql);
      },
      async batch(stmts: MockStatement[]) {
        const out = [];
        for (const st of stmts) out.push(await st.run());
        return out;
      },
    } as unknown as D1Database,
    readings,
    tideCache,
  };
}

describe("worker HTTP endpoints", () => {
  function makeEnv(db: D1Database): Env {
    return {
      DB: db,
      INGEST_TOKEN: "test-secret-token",
      SPOT_NAME: "Las Picúas",
      SPOT_REGION: "Río Grande, PR",
      BEACH_NORMAL_DEG: "20",
      NOAA_STATION_ID: "9753216",
      NOAA_STATION_NAME: "Fajardo",
      RETENTION_DAYS: "30",
    };
  }

  it("rejects unauthorized ingest requests", async () => {
    const { db } = createMockD1();
    const res = await worker.fetch(
      new Request("https://wind.dev.pr/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wind_speed_mph: 15 }),
      }),
      makeEnv(db),
      {} as ExecutionContext
    );
    expect(res.status).toBe(401);
  });

  it("ingests readings, strips private fields, and serves /api/latest, /api/history, and /", async () => {
    const { db, tideCache } = createMockD1();
    const nowSec = Math.floor(Date.now() / 1000);

    // Pre-seed tide cache so tests don't make live network requests to NOAA
    tideCache.set("9753216", {
      fetched_at: nowSec,
      payload_json: JSON.stringify([
        { ts: nowSec - 7200, type: "L", height_ft: 0.2 },
        { ts: nowSec + 14400, type: "H", height_ft: 1.35 },
      ]),
    });

    const ingestRes = await worker.fetch(
      new Request("https://wind.dev.pr/api/ingest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer test-secret-token",
        },
        body: JSON.stringify({
          readings: [
            {
              ts: nowSec - 600,
              wind_speed_mph: 17.0,
              wind_gust_mph: 20.5,
              wind_dir_deg: 65,
              wind_dir_10m_deg: 66,
              rain_state: "off",
              rain_rate_in: 0,
              temp_f: 83.0,
              pressure_inhg: 29.94,
            },
            {
              ts: nowSec - 30,
              wind_speed_mph: 19.5,
              wind_gust_mph: 23.0,
              max_daily_gust_mph: 25.0,
              wind_dir_deg: 57,
              wind_dir_10m_deg: 212,
              rain_state: "off",
              rain_rate_in: 0,
              rain_daily_in: 0.12,
              temp_f: 83.5,
              feels_like_f: 89.2,
              humidity_pct: 73,
              dewpoint_f: 74.1,
              pressure_inhg: 29.92,
              solar_wm2: 640,
              uv_index: 6,
              // Private field that must never appear in responses:
              indoor_temp_f: 71.0,
            },
          ],
        }),
      }),
      makeEnv(db),
      {} as ExecutionContext
    );

    expect(ingestRes.status).toBe(200);
    expect(await ingestRes.json()).toEqual({ ok: true, accepted: 2, rejected: 0 });

    const latestRes = await worker.fetch(
      new Request("https://wind.dev.pr/api/latest"),
      makeEnv(db),
      {} as ExecutionContext
    );
    expect(latestRes.status).toBe(200);
    const latestText = await latestRes.text();
    expect(latestText).not.toContain("indoor_temp");
    const latest = JSON.parse(latestText);
    expect(latest.spot.name).toBe("Las Picúas");
    expect(latest.current.wind_speed_kt).toBe(16.9);
    expect(latest.current.wind_dir_cardinal).toBe("ENE");
    expect(latest.assessment.kiteability.code).toBe("prime");
    expect(latest.assessment.riding_angle.code).toBe("side-onshore");
    expect(latest.tides.station_name).toBe("Fajardo");
    expect(latest.tides.trend).toBe("rising");

    const historyRes = await worker.fetch(
      new Request("https://wind.dev.pr/api/history?range=3h"),
      makeEnv(db),
      {} as ExecutionContext
    );
    expect(historyRes.status).toBe(200);
    const history = (await historyRes.json()) as { points: unknown[] };
    expect(history.points).toHaveLength(2);

    const pageRes = await worker.fetch(
      new Request("https://wind.dev.pr/"),
      makeEnv(db),
      {} as ExecutionContext
    );
    expect(pageRes.status).toBe(200);
    const html = await pageRes.text();
    expect(html).toContain("Las Picúas");
    expect(html).toContain("Adam Beguelin");
    expect(html).toContain("https://blog.beguelin.com");
    expect(html).toContain("Español");
    expect(html).toContain("English");
    expect(html).not.toContain("indoor_temp");

    const esRes = await worker.fetch(
      new Request("https://wind.dev.pr/es"),
      makeEnv(db),
      {} as ExecutionContext
    );
    expect(esRes.status).toBe(200);
    expect(await esRes.text()).toContain('lang="es-PR"');

    const robotsRes = await worker.fetch(
      new Request("https://wind.dev.pr/robots.txt"),
      makeEnv(db),
      {} as ExecutionContext
    );
    expect(robotsRes.status).toBe(200);
    expect(await robotsRes.text()).toContain("Sitemap: https://wind.dev.pr/sitemap.xml");

    const sitemapRes = await worker.fetch(
      new Request("https://wind.dev.pr/sitemap.xml"),
      makeEnv(db),
      {} as ExecutionContext
    );
    expect(sitemapRes.status).toBe(200);
    const xml = await sitemapRes.text();
    expect(xml).toContain("<loc>https://wind.dev.pr/</loc>");
    expect(xml).toContain("<loc>https://wind.dev.pr/es</loc>");
  });

  it("caches GET /api/history in caches.default and ignores cache-busting query strings", async () => {
    const { db } = createMockD1();
    const store = new Map<string, Response>();
    const mockCache = {
      async match(req: Request) {
        const hit = store.get(req.url);
        return hit ? hit.clone() : undefined;
      },
      async put(req: Request, res: Response) {
        store.set(req.url, res.clone());
      },
      async delete(req: Request) {
        return store.delete(req.url);
      },
    };
    const origCaches = (globalThis as unknown as { caches?: unknown }).caches;
    (globalThis as unknown as { caches: unknown }).caches = { default: mockCache };
    try {
      const r1 = await worker.fetch(
        new Request("https://wind.dev.pr/api/history?range=7d"),
        makeEnv(db),
        {} as ExecutionContext
      );
      expect(r1.headers.get("X-Edge-Cache")).toBe("MISS");

      const r2 = await worker.fetch(
        new Request("https://wind.dev.pr/api/history?range=7d&bust=random123"),
        makeEnv(db),
        {} as ExecutionContext
      );
      expect(r2.headers.get("X-Edge-Cache")).toBe("HIT");
    } finally {
      (globalThis as unknown as { caches: unknown }).caches = origCaches;
    }
  });
});
