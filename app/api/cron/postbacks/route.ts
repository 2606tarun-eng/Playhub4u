import { NextResponse } from "next/server"
import { safeEqual } from "@/lib/crypto-vault"
import { creditOfferPostback } from "@/lib/db-ops"
import { envOptional } from "@/lib/env"
import { logger } from "@/lib/logger"
import { processPendingJobs } from "@/lib/postback-queue"

async function handle(req: Request): Promise<NextResponse> {
  const secret = envOptional("CRON_SECRET")
  if (secret.length < 16) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured (minimum 16 characters)." },
      { status: 503 }
    )
  }

  const authHeader = req.headers.get("authorization") || ""
  const headerToken = authHeader.replace(/^Bearer\s+/i, "")
  const queryToken = new URL(req.url).searchParams.get("secret") || ""
  const provided = headerToken || queryToken

  if (!safeEqual(provided, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const result = await processPendingJobs(creditOfferPostback, { limit: 20 })
    return NextResponse.json(
      { ok: true, ...result },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (err) {
    logger.error("Postback worker error", {
      error: err instanceof Error ? err.message : "unknown",
    })
    return NextResponse.json({ error: "Worker error" }, { status: 500 })
  }
}

// Vercel Cron uses GET; GitHub Actions uses POST. Both are protected.
export async function GET(req: Request) {
  return handle(req)
}

export async function POST(req: Request) {
  return handle(req)
}
