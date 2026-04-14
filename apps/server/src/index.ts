import cors from "cors";
import express from "express";
import { z } from "zod";
import { buildDepartureVariants } from "./lib/reversePlanner.js";
import { connectRedis, redis } from "./services/cache.js";
import { ensureSchema, pool, recordRouteQuery } from "./services/db.js";
import { searchPlaces } from "./services/placeService.js";
import { searchTransitRoutes } from "./services/transitService.js";

const app = express();
const port = Number(process.env.PORT ?? 4000);

app.use(cors());
app.use(express.json());

const placeQuerySchema = z.object({
  q: z.string().default(""),
});

const reversePlanSchema = z.object({
  origin: z.object({
    id: z.string(),
    name: z.string(),
    address: z.string(),
    lat: z.number(),
    lng: z.number(),
  }),
  destination: z.object({
    id: z.string(),
    name: z.string(),
    address: z.string(),
    lat: z.number(),
    lng: z.number(),
  }),
  deadline: z.object({
    date: z.string(),
    time: z.string(),
    timezone: z.string(),
  }),
});

app.get("/api/health", async (_request, response) => {
  const dbResult = await pool.query("SELECT 1");
  const redisResult = await redis.ping();

  response.json({
    ok: true,
    db: dbResult.rowCount === 1 ? "up" : "down",
    cache: redisResult === "PONG" ? "up" : "down",
  });
});

app.get("/api/places", async (request, response) => {
  const { q } = placeQuerySchema.parse(request.query);
  const cacheKey = `places:${q.trim().toLowerCase()}`;
  const cached = await redis.get(cacheKey);

  if (cached) {
    response.json(JSON.parse(cached));
    return;
  }

  const results = await searchPlaces(q);
  await redis.set(cacheKey, JSON.stringify(results), { EX: 60 * 10 });
  response.json(results);
});

app.post("/api/reverse-plan", async (request, response) => {
  const payload = reversePlanSchema.parse(request.body);
  const cacheKey = [
    "reverse-plan",
    payload.origin.id,
    payload.destination.id,
    payload.deadline.date,
    payload.deadline.time,
  ].join(":");

  const cached = await redis.get(cacheKey);

  if (cached) {
    const parsed = JSON.parse(cached) as { variants: Array<{ route?: { summary?: string } }> };
    await recordRouteQuery({
      originName: payload.origin.name,
      destinationName: payload.destination.name,
      deadlineAt: `${payload.deadline.date}T${payload.deadline.time}:00`,
      routeSummary: parsed.variants[0]?.route?.summary ?? "cached",
      variantCount: parsed.variants.length,
      cacheHit: true,
    });
    response.json({ ...parsed, cacheHit: true });
    return;
  }

  const routes = await searchTransitRoutes(payload.origin, payload.destination);
  const primaryRoute = routes[0];

  if (!primaryRoute) {
    response.json({ variants: [], cacheHit: false });
    return;
  }

  const variants = buildDepartureVariants(payload.deadline, primaryRoute);
  const result = { variants };

  await redis.set(cacheKey, JSON.stringify(result), { EX: 60 * 5 });
  await recordRouteQuery({
    originName: payload.origin.name,
    destinationName: payload.destination.name,
    deadlineAt: `${payload.deadline.date}T${payload.deadline.time}:00`,
    routeSummary: primaryRoute.summary,
    variantCount: variants.length,
    cacheHit: false,
  });

  response.json({ ...result, cacheHit: false });
});

app.use(
  (
    error: unknown,
    _request: express.Request,
    response: express.Response,
    _next: express.NextFunction,
  ) => {
    if (error instanceof z.ZodError) {
      response.status(400).json({
        message: "잘못된 요청 형식입니다.",
        issues: error.issues,
      });
      return;
    }

    console.error(error);
    response.status(500).json({
      message: error instanceof Error ? error.message : "서버 내부 오류가 발생했습니다.",
    });
  },
);

async function bootstrap() {
  await connectRedis();
  await ensureSchema();

  app.listen(port, () => {
    console.log(`[server] listening on ${port}`);
  });
}

bootstrap().catch(async (error) => {
  console.error("[bootstrap]", error);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
