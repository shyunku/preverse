import { Pool } from "pg";

const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://deadline_user:deadline_password@localhost:5432/deadline_map";

export const pool = new Pool({
  connectionString: databaseUrl,
});

export async function ensureSchema() {
  await pool.query(`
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
  `);
}

export async function recordRouteQuery(input: {
  originName: string;
  destinationName: string;
  deadlineAt: string;
  routeSummary: string;
  variantCount: number;
  cacheHit: boolean;
}) {
  await pool.query(
    `
      INSERT INTO route_queries (
        origin_name,
        destination_name,
        deadline_at,
        route_summary,
        variant_count,
        cache_hit
      ) VALUES ($1, $2, $3, $4, $5, $6)
    `,
    [
      input.originName,
      input.destinationName,
      input.deadlineAt,
      input.routeSummary,
      input.variantCount,
      input.cacheHit,
    ],
  );
}
