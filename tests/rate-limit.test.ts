import { describe, expect, it } from "vitest"
import {
  checkRateLimit,
  type RateLimitDoc,
  type RateLimitStore,
} from "@/lib/rate-limit"

class MemoryStore implements RateLimitStore {
  readonly data = new Map<string, RateLimitDoc>()

  async get(key: string): Promise<RateLimitDoc | null> {
    return this.data.get(key) ?? null
  }

  async reset(key: string, resetAt: Date, expiresAt: Date): Promise<void> {
    this.data.set(key, { _id: key, count: 1, resetAt, expiresAt })
  }

  async increment(key: string): Promise<RateLimitDoc | null> {
    const doc = this.data.get(key)
    if (!doc) return null
    const next: RateLimitDoc = { ...doc, count: doc.count + 1 }
    this.data.set(key, next)
    return next
  }
}

const now = new Date("2026-12-02T10:00:00.000Z")

describe("checkRateLimit", () => {
  it("allows requests up to the configured maximum", async () => {
    const store = new MemoryStore()
    const first = await checkRateLimit("ip:1", 3, 60_000, store, now)
    const second = await checkRateLimit("ip:1", 3, 60_000, store, now)
    const third = await checkRateLimit("ip:1", 3, 60_000, store, now)

    expect([first.ok, second.ok, third.ok]).toEqual([true, true, true])
    expect([first.remaining, second.remaining, third.remaining]).toEqual([2, 1, 0])
  })

  it("blocks the next request in the same window and reports the reset time", async () => {
    const store = new MemoryStore()
    await checkRateLimit("ip:1", 2, 60_000, store, now)
    await checkRateLimit("ip:1", 2, 60_000, store, now)
    const blocked = await checkRateLimit("ip:1", 2, 60_000, store, now)

    expect(blocked.ok).toBe(false)
    expect(blocked.remaining).toBe(0)
    expect(blocked.resetAt.toISOString()).toBe("2026-12-02T10:01:00.000Z")
  })

  it("starts a fresh window once resetAt has passed", async () => {
    const store = new MemoryStore()
    await checkRateLimit("ip:1", 1, 60_000, store, now)
    const later = await checkRateLimit(
      "ip:1",
      1,
      60_000,
      store,
      new Date(now.getTime() + 60_001)
    )

    expect(later.ok).toBe(true)
    expect(later.remaining).toBe(0)
    expect(later.resetAt.toISOString()).toBe("2026-12-02T10:02:00.001Z")
  })

  it("keeps separate counts for separate keys", async () => {
    const store = new MemoryStore()
    await checkRateLimit("ip:1", 1, 60_000, store, now)
    const other = await checkRateLimit("ip:2", 1, 60_000, store, now)

    expect(other.ok).toBe(true)
  })
})
