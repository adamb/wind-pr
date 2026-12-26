-- Initial schema for wind.dev.pr (outdoor weather readings + NOAA tide cache).
-- Strict privacy boundary: ONLY public outdoor meteorological fields exist here.
-- Indoor sensors, yard/soil sensors, battery diagnostics, and house metadata are never stored.

CREATE TABLE IF NOT EXISTS readings (
  ts INTEGER PRIMARY KEY,              -- UTC Unix timestamp in seconds
  wind_speed_mph REAL,                 -- Sustained wind speed (mph)
  wind_gust_mph REAL,                  -- Wind gust speed (mph)
  max_daily_gust_mph REAL,             -- Max daily wind gust (mph)
  wind_dir_deg REAL,                   -- Instantaneous wind direction (0-360 deg)
  wind_dir_10m_deg REAL,               -- 10-minute average wind direction (0-360 deg)
  rain_state INTEGER,                  -- 1 = raining now (piezo), 0 = dry
  rain_rate_in REAL,                   -- Current rain rate (in/h)
  rain_hourly_in REAL,                 -- Rain past hour (in)
  rain_daily_in REAL,                  -- Rain today (in)
  rain_24h_in REAL,                    -- Rolling 24h rain (in)
  rain_event_in REAL,                  -- Current rain event accumulation (in)
  temp_f REAL,                         -- Outdoor temperature (F)
  feels_like_f REAL,                   -- Outdoor feels-like temperature (F)
  humidity_pct REAL,                   -- Outdoor relative humidity (%)
  dewpoint_f REAL,                     -- Outdoor dewpoint (F)
  pressure_inhg REAL,                  -- Relative barometric pressure (inHg)
  solar_wm2 REAL,                      -- Solar radiation (W/m^2)
  uv_index REAL                        -- UV index
);

CREATE TABLE IF NOT EXISTS tide_cache (
  station_id TEXT PRIMARY KEY,
  fetched_at INTEGER NOT NULL,         -- UTC Unix timestamp in seconds
  payload_json TEXT NOT NULL           -- JSON array of NOAA hilo predictions
);
