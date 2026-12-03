import crypto from "crypto"
import { getDb } from "@/lib/mongodb"

/**
 * MongoDB-backed outbox for advertiser postbacks.
 *
 * The partner is acknowledged immediately ("1"); the actual crediting happens
 * in a worker so a slow database cannot cause partner timeouts or duplicate
 * deliveries. Unique (provider, externalTxId, kind) keys make enqueueing
 * idempotent. `kind` separates a credit from a later reversal of the same
 * transaction id.
 */

const LOCK_MS = 120_000
const MAX_ATTEMPTS = 5
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000

export interface PostbackJobPayload {
  provider: string
  externalTxId: string
  userId: string
  offerName: string
  taskType: "survey" | "offer" | "screenout"
  grossUsd: number
  grossInr: number
  userRewardInr: number
  platformProfitInr: number
  isReversal: boolean
  rawPayload: Record<string, string>
}

export interface PostbackJobDoc {
  _id: string
  provider: string
  externalTxId: string
  kind: "credit" | "reversal"
  payload: PostbackJobPayload
  status: "pending" | "processing" | "done" | "failed"
  attempts: number
  lockedUntil: Date | null
  lastError: string | null
  result: string | null
  expiresAt: Date
  createdAt: Date
  updatedAt: Date
}

export interface PostbackJobStore {
  insert(job: PostbackJobDoc): Promise<{ duplicate: boolean }>
  claim(limit: number, now: Date, lockMs: number): Promise<PostbackJobDoc[]>
  complete(id: string, action: string, now: Date): Promise<void>
  fail(
    id: string,
    error: string,
    now: Date,
    maxAttempts: number,
    backoffMs: number
  ): Promise<void>
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  )
}

function backoffMs(attempts: number): number {
  return Math.min(60_000, 1000 * 2 ** Math.max(0, attempts - 1))
}

export class MongoPostbackJobStore implements PostbackJobStore {
  private async collection() {
    return (await getDb()).collection<PostbackJobDoc>("postback_jobs")
  }

  async insert(job: PostbackJobDoc): Promise<{ duplicate: boolean }> {
    try {
      await (await this.collection()).insertOne(job)
      return { duplicate: false }
    } catch (err) {
      if (isDuplicateKeyError(err)) return { duplicate: true }
      throw err
    }
  }

  async claim(
    limit: number,
    now: Date,
    lockMs: number
  ): Promise<PostbackJobDoc[]> {
    const col = await this.collection()
    const claimed: PostbackJobDoc[] = []
    for (let i = 0; i < limit; i++) {
      const job = await col.findOneAndUpdate(
        {
          status: "pending",
          $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
        },
        {
          $set: {
            status: "processing",
            lockedUntil: new Date(now.getTime() + lockMs),
            updatedAt: now,
          },
          $inc: { attempts: 1 },
        },
        { sort: { createdAt: 1 }, returnDocument: "after" }
      )
      if (!job) break
      claimed.push(job)
    }
    return claimed
  }

  async complete(id: string, action: string, now: Date): Promise<void> {
    await (await this.collection()).updateOne(
      { _id: id },
      {
        $set: {
          status: "done",
          result: action,
          lockedUntil: null,
          updatedAt: now,
        },
      }
    )
  }

  async fail(
    id: string,
    error: string,
    now: Date,
    maxAttempts: number,
    delayMs: number
  ): Promise<void> {
    const job = await (await this.collection()).findOne({ _id: id })
    const terminal = (job?.attempts ?? 0) >= maxAttempts
    await (await this.collection()).updateOne(
      { _id: id },
      {
        $set: {
          status: terminal ? "failed" : "pending",
          lastError: error,
          lockedUntil: terminal ? null : new Date(now.getTime() + delayMs),
          updatedAt: now,
        },
      }
    )
  }
}

export type EnqueueResult =
  | { ok: true; action: "queued" | "duplicate" }
  | { ok: false; error: string }

export async function enqueuePostback(
  payload: PostbackJobPayload,
  store: PostbackJobStore = new MongoPostbackJobStore(),
  now: Date = new Date()
): Promise<EnqueueResult> {
  const job: PostbackJobDoc = {
    _id: crypto.randomUUID(),
    provider: payload.provider,
    externalTxId: payload.externalTxId,
    kind: payload.isReversal ? "reversal" : "credit",
    payload,
    status: "pending",
    attempts: 0,
    lockedUntil: null,
    lastError: null,
    result: null,
    expiresAt: new Date(now.getTime() + RETENTION_MS),
    createdAt: now,
    updatedAt: now,
  }

  try {
    const { duplicate } = await store.insert(job)
    return { ok: true, action: duplicate ? "duplicate" : "queued" }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "enqueue_failed",
    }
  }
}

export type JobProcessor = (
  payload: PostbackJobPayload
) => Promise<{ ok: true; action: string } | { ok: false; error: string }>

export interface ProcessOptions {
  store?: PostbackJobStore
  now?: Date
  limit?: number
  maxAttempts?: number
}

export interface ProcessResult {
  claimed: number
  succeeded: number
  failed: number
  terminal: number
}

export async function processPendingJobs(
  processor: JobProcessor,
  options: ProcessOptions = {}
): Promise<ProcessResult> {
  const store = options.store ?? new MongoPostbackJobStore()
  const now = options.now ?? new Date()
  const maxAttempts = options.maxAttempts ?? MAX_ATTEMPTS
  const jobs = await store.claim(options.limit ?? 20, now, LOCK_MS)

  let succeeded = 0
  let failed = 0
  let terminal = 0

  for (const job of jobs) {
    try {
      const result = await processor(job.payload)
      if (result.ok) {
        await store.complete(job._id, result.action, now)
        succeeded++
      } else if (result.error === "user_not_found") {
        await store.complete(job._id, "user_not_found", now)
        terminal++
      } else {
        await store.fail(
          job._id,
          result.error,
          now,
          maxAttempts,
          backoffMs(job.attempts)
        )
        failed++
      }
    } catch (err) {
      await store.fail(
        job._id,
        err instanceof Error ? err.message : "processing_error",
        now,
        maxAttempts,
        backoffMs(job.attempts)
      )
      failed++
    }
  }

  return { claimed: jobs.length, succeeded, failed, terminal }
}
