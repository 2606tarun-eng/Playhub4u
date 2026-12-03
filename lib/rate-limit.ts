import { getDb } from "@/lib/mongodb"

/**
 * MongoDB-backed rate limiter.
 *
 * The previous implementation used in-memory Maps, which reset on every
 * serverless cold start and were not shared between instances. This store
 * lives in the database we already pay for (Atlas M0 free tier) and uses a
 * TTL index so expired keys clean themselves up.
 */

export interface RateLimitDoc {
  _id: string
  count: number
  resetAt: Date
  expiresAt: Date
}

export interface RateLimitResult {
  ok: boolean
  remaining: number
  resetAt: Date
}

/** Small interface so the logic can be unit-tested without a database. */
export interface RateLimitStore {
  get(key: string): Promise<RateLimitDoc | null>
  reset(key: string, resetAt: Date, expiresAt: Date): Promise<void>
  increment(key: string): Promise<RateLimitDoc | null>
}

export class MongoRateLimitStore implements RateLimitStore {
  private async collection() {
    const db = await getDb()
    return db.collection<RateLimitDoc>("rate_limits")
  }

  async get(key: string): Promise<RateLimitDoc | null> {
    return (await this.collection()).findOne({ _id: key })
  }

  async reset(key: string, resetAt: Date, expiresAt: Date): Promise<void> {
    await (await this.collection()).updateOne(
      { _id: key },
      { $set: { count: 1, resetAt, expiresAt } },
      { upsert: true }
    )
  }

  async increment(key: string): Promise<RateLimitDoc | null> {
    return (await this.collection()).findOneAndUpdate(
      { _id: key },
      { $inc: { count: 1 } },
      { returnDocument: "after" }
    )
  }
}

export async function checkRateLimit(
  key: string,
  max: number,
  windowMs: number,
  store: RateLimitStore = new MongoRateLimitStore(),
  now: Date = new Date()
): Promise<RateLimitResult> {
  const record = await store.get(key)

  if (!record || record.resetAt.getTime() <= now.getTime()) {
    const resetAt = new Date(now.getTime() + windowMs)
    // TTL index removes the document shortly after the window closes.
    const expiresAt = new Date(resetAt.getTime() + 60_000)
    await store.reset(key, resetAt, expiresAt)
    return { ok: true, remaining: Math.max(0, max - 1), resetAt }
  }

  if (record.count >= max) {
    return { ok: false, remaining: 0, resetAt: record.resetAt }
  }

  const updated = await store.increment(key)
  return {
    ok: true,
    remaining: Math.max(0, max - (updated?.count ?? record.count + 1)),
    resetAt: record.resetAt,
  }
}
