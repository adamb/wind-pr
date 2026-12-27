import {
  getHistorySeries,
  getLatestSnapshot,
  parseHistoryRange,
  pruneOldReadings,
  RANGE_CONFIG,
  upsertReadings,
} from "./db.js";
import { getTideSummary } from "./tides.js";
import type { Env, WeatherReading } from "./types.js";
import {
  renderFaviconSvg,
  renderManifest,
  renderPageHtml,
  renderRobotsTxt,
  renderSitemapXml,
} from "./ui.js";
import { sanitizeIngestReading } from "./wind.js";

const MAX_INGEST_BATCH = 2000;

function getDefaultCache(): Cache | null {
  try {
    const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
    return c ?? null;
  } catch {
    return null;
  }
}

/**
 * Cache public GET responses in Cloudflare's edge Cache API using a canonical
 * key (ignoring arbitrary query params so cache-busting DoS strings still hit).
 */
async function withEdgeCache(
  request: Request,
  ctx: ExecutionContext,
  canonicalKeyUrl: string,
  cacheable: boolean,
  compute: () => Promise<Response>
): Promise<Response> {
  const cache = cacheable && request.method === "GET" ? getDefaultCache() : null;
  const cacheKey = cache ? new Request(canonicalKeyUrl, { method: "GET" }) : null;

  if (cache && cacheKey) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const resp = new Response(hit.body, hit);
      resp.headers.set("X-Edge-Cache", "HIT");
      return resp;
    }
  }

  const fresh = await compute();
  if (cache && cacheKey && fresh.status === 200) {
    const toStore = fresh.clone();
    toStore.headers.set("X-Edge-Cache", "MISS");
    const putPromise = cache.put(cacheKey, toStore);
    if (typeof ctx?.waitUntil === "function") {
      ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }
  const out = new Response(fresh.body, fresh);
  if (cache) out.headers.set("X-Edge-Cache", "MISS");
  return out;
}

function jsonResponse(
  data: unknown,
  status = 200,
  cacheSec = 0
): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
  };
  if (cacheSec > 0) {
    headers["Cache-Control"] = `public, max-age=${cacheSec}, s-maxage=${cacheSec}`;
  } else {
    headers["Cache-Control"] = "no-store";
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function isAuthorized(request: Request, env: Env): boolean {
  const expected = env.INGEST_TOKEN?.trim();
  if (!expected) return false;
  const auth = request.headers.get("Authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
  if (!match) return false;
  return timingSafeEqual(match[1].trim(), expected);
}

function getSpotConfig(env: Env) {
  const beachNormalRaw = Number(env.BEACH_NORMAL_DEG ?? "20");
  const retentionRaw = Number(env.RETENTION_DAYS ?? "30");
  return {
    spotName: env.SPOT_NAME?.trim() || "Las Picúas",
    spotRegion: env.SPOT_REGION?.trim() || "Río Grande, PR",
    beachNormalDeg: Number.isFinite(beachNormalRaw) ? beachNormalRaw : 20,
    noaaStationId: env.NOAA_STATION_ID?.trim() || "9753216",
    noaaStationName: env.NOAA_STATION_NAME?.trim() || "Fajardo",
    retentionDays: Number.isFinite(retentionRaw) && retentionRaw >= 1 ? retentionRaw : 30,
  };
}

async function handleIngest(request: Request, env: Env): Promise<Response> {
  if (!isAuthorized(request, env)) {
    return jsonResponse({ ok: false, error: "unauthorized" }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "invalid_json" }, 400);
  }

  let items: unknown[];
  if (Array.isArray(body)) {
    items = body;
  } else if (
    body &&
    typeof body === "object" &&
    Array.isArray((body as { readings?: unknown[] }).readings)
  ) {
    items = (body as { readings: unknown[] }).readings;
  } else {
    items = [body];
  }

  if (items.length === 0) {
    return jsonResponse({ ok: false, error: "empty_payload" }, 400);
  }
  if (items.length > MAX_INGEST_BATCH) {
    return jsonResponse(
      { ok: false, error: "batch_too_large", max: MAX_INGEST_BATCH },
      413
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const valid: WeatherReading[] = [];
  let rejected = 0;

  for (const item of items) {
    const cleaned = sanitizeIngestReading(item, nowSec);
    if (cleaned) {
      valid.push(cleaned);
    } else {
      rejected++;
    }
  }

  if (valid.length === 0) {
    return jsonResponse(
      { ok: false, error: "no_valid_readings", rejected },
      400
    );
  }

  const accepted = await upsertReadings(env.DB, valid);
  return jsonResponse({ ok: true, accepted, rejected }, 200);
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const cfg = getSpotConfig(env);

    if (request.method === "OPTIONS" && pathname.startsWith("/api/")) {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    if (pathname === "/api/ingest") {
      if (request.method !== "POST") {
        return jsonResponse({ ok: false, error: "method_not_allowed" }, 405);
      }
      return handleIngest(request, env);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse({ ok: false, error: "method_not_allowed" }, 405);
    }

    if (pathname === "/robots.txt") {
      const isWorkersDev = url.hostname.endsWith(".workers.dev");
      const body = isWorkersDev
        ? "User-agent: *\nDisallow: /\n"
        : renderRobotsTxt("https://wind.dev.pr");
      return new Response(request.method === "HEAD" ? null : body, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    if (pathname === "/sitemap.xml") {
      const latest = await env.DB.prepare(
        "SELECT ts FROM readings ORDER BY ts DESC LIMIT 1"
      ).first<{ ts: number }>();
      const lastmod = latest ? new Date(latest.ts * 1000).toISOString() : undefined;
      return new Response(
        request.method === "HEAD" ? null : renderSitemapXml("https://wind.dev.pr", lastmod),
        {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        }
      );
    }

    if (pathname === "/favicon.svg") {
      return new Response(renderFaviconSvg(), {
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    if (pathname === "/manifest.webmanifest") {
      return new Response(renderManifest(cfg.spotName), {
        headers: {
          "Content-Type": "application/manifest+json; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    if (pathname === "/health") {
      const latest = await env.DB.prepare(
        "SELECT ts FROM readings ORDER BY ts DESC LIMIT 1"
      ).first<{ ts: number }>();
      const nowSec = Math.floor(Date.now() / 1000);
      return jsonResponse({
        ok: true,
        latest_ts: latest?.ts ?? null,
        age_sec: latest ? Math.max(0, nowSec - latest.ts) : null,
      });
    }

    const isWorkersDev = url.hostname.endsWith(".workers.dev");
    const cacheable = !isWorkersDev && request.method === "GET";

    if (pathname === "/api/tides") {
      return withEdgeCache(
        request,
        ctx,
        `${url.origin}/api/tides`,
        cacheable,
        async () => {
          const tides = await getTideSummary(
            env.DB,
            cfg.noaaStationId,
            cfg.noaaStationName
          );
          return jsonResponse(tides ?? { error: "tides_unavailable" }, tides ? 200 : 503, 300);
        }
      );
    }

    if (pathname === "/api/latest") {
      return withEdgeCache(
        request,
        ctx,
        `${url.origin}/api/latest`,
        cacheable,
        async () => {
          const tides = await getTideSummary(
            env.DB,
            cfg.noaaStationId,
            cfg.noaaStationName
          );
          const snapshot = await getLatestSnapshot(env.DB, {
            spotName: cfg.spotName,
            spotRegion: cfg.spotRegion,
            beachNormalDeg: cfg.beachNormalDeg,
            tides,
          });
          return jsonResponse(snapshot, 200, 30);
        }
      );
    }

    if (pathname === "/api/history") {
      const range = parseHistoryRange(url.searchParams.get("range"));
      return withEdgeCache(
        request,
        ctx,
        `${url.origin}/api/history?range=${range}`,
        cacheable,
        async () => {
          const series = await getHistorySeries(env.DB, range);
          return jsonResponse(series, 200, RANGE_CONFIG[range].cacheSec);
        }
      );
    }

    if (
      pathname === "/" ||
      pathname === "/index.html" ||
      pathname === "/es" ||
      pathname === "/es/" ||
      pathname === "/en" ||
      pathname === "/en/"
    ) {
      const initialLang =
        pathname.startsWith("/es") || url.searchParams.get("lang") === "es"
          ? "es"
          : pathname.startsWith("/en") || url.searchParams.get("lang") === "en"
            ? "en"
            : null;
      const cacheKey = `${url.origin}${initialLang === "es" ? "/es" : "/"}`;
      return withEdgeCache(request, ctx, cacheKey, cacheable, async () => {
        const tides = await getTideSummary(
          env.DB,
          cfg.noaaStationId,
          cfg.noaaStationName
        );
        const latest = await getLatestSnapshot(env.DB, {
          spotName: cfg.spotName,
          spotRegion: cfg.spotRegion,
          beachNormalDeg: cfg.beachNormalDeg,
          tides,
        });
        const html = renderPageHtml(cfg.spotName, cfg.spotRegion, latest, initialLang);
        const headers: Record<string, string> = {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=30, s-maxage=30",
          "X-Content-Type-Options": "nosniff",
        };
        if (isWorkersDev) {
          headers["X-Robots-Tag"] = "noindex, nofollow";
        }
        return new Response(request.method === "HEAD" ? null : html, { headers });
      });
    }

    return new Response("Not Found", { status: 404 });
  },

  async scheduled(
    _controller: ScheduledController,
    env: Env,
    _ctx: ExecutionContext
  ): Promise<void> {
    const cfg = getSpotConfig(env);
    await pruneOldReadings(env.DB, cfg.retentionDays);
    await getTideSummary(
      env.DB,
      cfg.noaaStationId,
      cfg.noaaStationName,
      Math.floor(Date.now() / 1000),
      true
    );
  },
} satisfies ExportedHandler<Env>;
