CREATE TABLE IF NOT EXISTS route_queries (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  origin_name TEXT NOT NULL,
  destination_name TEXT NOT NULL,
  deadline_at TIMESTAMPTZ NOT NULL,
  route_summary TEXT NOT NULL,
  variant_count INTEGER NOT NULL,
  cache_hit BOOLEAN NOT NULL DEFAULT FALSE
);
