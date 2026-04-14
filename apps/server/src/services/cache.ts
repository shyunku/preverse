import { createClient } from "redis";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
export const redis = createClient({ url: redisUrl });

redis.on("error", (error) => {
  console.error("[redis]", error);
});

export async function connectRedis() {
  if (!redis.isOpen) {
    await redis.connect();
  }
}
