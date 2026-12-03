import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import { hashIdentifier } from "@/lib/crypto-vault"
import { envOptional } from "@/lib/env"
import { checkRateLimit } from "@/lib/rate-limit"

const COOLDOWN_MS = 45_000
const MAX_DAILY_VAST_REQUESTS = 15
const DAY_MS = 24 * 60 * 60 * 1000

export async function GET() {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const rawUrl = envOptional("HILLTOP_VAST_URL")
  if (!rawUrl) {
    return NextResponse.json({ enabled: false, vastUrl: null })
  }

  let parsedUrl: URL
  try {
    parsedUrl = new URL(rawUrl)
  } catch {
    return NextResponse.json({ enabled: false, vastUrl: null })
  }

  if (parsedUrl.protocol !== "https:") {
    return NextResponse.json({ enabled: false, vastUrl: null })
  }

  // Persistent limiters replace the in-memory Map (which reset on every
  // serverless cold start and was not shared between instances).
  const cooldownKey = hashIdentifier(`vast:cooldown:${session.userId}`)
  const cooldown = await checkRateLimit(cooldownKey, 1, COOLDOWN_MS)
  if (!cooldown.ok) {
    return NextResponse.json({
      enabled: false,
      vastUrl: null,
      reason: "cooldown",
    })
  }

  const dailyKey = hashIdentifier(`vast:daily:${session.userId}`)
  const daily = await checkRateLimit(dailyKey, MAX_DAILY_VAST_REQUESTS, DAY_MS)
  if (!daily.ok) {
    return NextResponse.json({
      enabled: false,
      vastUrl: null,
      reason: "daily_cap",
    })
  }

  return NextResponse.json({
    enabled: true,
    vastUrl: parsedUrl.toString(),
  })
}
