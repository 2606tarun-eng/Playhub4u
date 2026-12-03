import { describe, expect, it } from "vitest"
import {
  enqueuePostback,
  processPendingJobs,
  type PostbackJobDoc,
  type PostbackJobPayload,
  type PostbackJobStore,
} from "@/lib/postback-queue"

class MemoryStore implements PostbackJobStore {
  readonly jobs = new Map<string, PostbackJobDoc>()

  async insert(
    job: PostbackJobDoc
  ): Promise<{ duplicate: boolean }> {
    const duplicate = [...this.jobs.values()].some(
      (existing) =>
        existing.provider === job.provider &&
        existing.externalTxId === job.externalTxId &&
        existing.kind === job.kind
    )
    if (duplicate) return { duplicate: true }
    this.jobs.set(job._id, job)
    return { duplicate: false }
  }

  async claim(
    limit: number,
    now: Date,
    lockMs: number
  ): Promise<PostbackJobDoc[]> {
    const claimed: PostbackJobDoc[] = []
    for (const job of this.jobs.values()) {
      if (claimed.length >= limit) break
      if (job.status !== "pending") continue
      if (job.lockedUntil && job.lockedUntil > now) continue
      const next: PostbackJobDoc = {
        ...job,
        status: "processing",
        attempts: job.attempts + 1,
        lockedUntil: new Date(now.getTime() + lockMs),
      }
      this.jobs.set(job._id, next)
      claimed.push(next)
    }
    return claimed
  }

  async complete(id: string, action: string, now: Date): Promise<void> {
    const job = this.jobs.get(id)
    if (!job) return
    this.jobs.set(id, {
      ...job,
      status: "done",
      result: action,
      updatedAt: now,
    })
  }

  async fail(
    id: string,
    error: string,
    now: Date,
    maxAttempts: number,
    backoffMs: number
  ): Promise<void> {
    const job = this.jobs.get(id)
    if (!job) return
    const terminal = job.attempts >= maxAttempts
    this.jobs.set(id, {
      ...job,
      status: terminal ? "failed" : "pending",
      lastError: error,
      lockedUntil: terminal
        ? job.lockedUntil
        : new Date(now.getTime() + backoffMs),
      updatedAt: now,
    })
  }
}

const payload: PostbackJobPayload = {
  provider: "cpx",
  externalTxId: "tx-1",
  userId: "user-1",
  offerName: "CPX Research Survey",
  taskType: "survey",
  grossUsd: 1,
  grossInr: 84,
  userRewardInr: 46.2,
  platformProfitInr: 37.8,
  isReversal: false,
  rawPayload: { trans_id: "tx-1" },
}

const now = new Date("2026-12-02T12:00:00.000Z")

describe("postback outbox", () => {
  it("queues a credit once and ignores a duplicate delivery", async () => {
    const store = new MemoryStore()
    const first = await enqueuePostback(payload, store, now)
    const second = await enqueuePostback(payload, store, now)

    expect(first).toEqual({ ok: true, action: "queued" })
    expect(second).toEqual({ ok: true, action: "duplicate" })
    expect(store.jobs.size).toBe(1)
  })

  it("allows a reversal for the same external transaction id", async () => {
    const store = new MemoryStore()
    await enqueuePostback(payload, store, now)
    const reversal = await enqueuePostback(
      { ...payload, isReversal: true },
      store,
      now
    )

    expect(reversal).toEqual({ ok: true, action: "queued" })
    expect(store.jobs.size).toBe(2)
  })

  it("processes a pending job and records the credited action", async () => {
    const store = new MemoryStore()
    await enqueuePostback(payload, store, now)
    const result = await processPendingJobs(
      async () => ({ ok: true, action: "credited" }),
      { store, now }
    )

    expect(result).toMatchObject({ claimed: 1, succeeded: 1, failed: 0 })
    expect([...store.jobs.values()][0]?.status).toBe("done")
    expect([...store.jobs.values()][0]?.result).toBe("credited")
  })

  it("retries a failed job after backoff", async () => {
    const store = new MemoryStore()
    await enqueuePostback(payload, store, now)
    await processPendingJobs(async () => ({ ok: false, error: "db_busy" }), {
      store,
      now,
    })

    const afterFailure = [...store.jobs.values()][0]
    expect(afterFailure?.status).toBe("pending")
    expect(afterFailure?.attempts).toBe(1)
    expect(afterFailure?.lockedUntil?.getTime()).toBeGreaterThan(now.getTime())

    const result = await processPendingJobs(
      async () => ({ ok: true, action: "credited" }),
      {
        store,
        now: new Date(afterFailure!.lockedUntil!.getTime() + 1),
      }
    )
    expect(result.succeeded).toBe(1)
    expect([...store.jobs.values()][0]?.status).toBe("done")
  })

  it("stops retrying after the maximum number of attempts", async () => {
    const store = new MemoryStore()
    await enqueuePostback(payload, store, now)

    let current = now
    for (let i = 0; i < 5; i++) {
      await processPendingJobs(async () => ({ ok: false, error: "db_busy" }), {
        store,
        now: current,
      })
      const job = [...store.jobs.values()][0]
      current = new Date(job!.lockedUntil!.getTime() + 1)
    }

    expect([...store.jobs.values()][0]?.status).toBe("failed")
    expect([...store.jobs.values()][0]?.attempts).toBe(5)
  })

  it("treats user_not_found as terminal instead of retrying forever", async () => {
    const store = new MemoryStore()
    await enqueuePostback(payload, store, now)
    await processPendingJobs(
      async () => ({ ok: false, error: "user_not_found" }),
      { store, now }
    )

    expect([...store.jobs.values()][0]?.status).toBe("done")
    expect([...store.jobs.values()][0]?.result).toBe("user_not_found")
  })
})
