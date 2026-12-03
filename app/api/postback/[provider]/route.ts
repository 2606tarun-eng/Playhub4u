import { NextResponse } from "next/server"
import { calculateRevenueSplit } from "@/lib/earn"
import { enqueuePostback } from "@/lib/postback-queue"
import { verifyAndParsePostback } from "@/lib/providers"
import { postbackParamsSchema } from "@/lib/validation"

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function handlePostback(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await context.params
  const provider = rawProvider.trim().toLowerCase()
  const url = new URL(req.url)

  const params: Record<string, string> = {}
  url.searchParams.forEach((value, key) => {
    params[key] = value
  })

  if (req.method === "POST") {
    const contentType = req.headers.get("content-type") || ""
    try {
      if (contentType.includes("application/json")) {
        const body = await req.json()
        for (const [k, v] of Object.entries(body || {})) {
          if (v !== undefined && v !== null) params[k] = String(v)
        }
      } else if (contentType.includes("application/x-www-form-urlencoded")) {
        const form = await req.formData()
        form.forEach((value, key) => {
          params[key] = String(value)
        })
      }
    } catch {
      // Ignore malformed body; query params still inspected
    }
  }

  const normalized = postbackParamsSchema.safeParse(params)
  if (!normalized.success) {
    return new NextResponse("Invalid postback payload", { status: 400 })
  }

  const parsed = verifyAndParsePostback(
    provider,
    url,
    normalized.data,
    req.headers
  )
  if (!parsed.ok) {
    return new NextResponse(parsed.error, { status: parsed.status })
  }

  const { externalTxId, userId, grossUsd, offerName, taskType, isReversal } =
    parsed.data

  if (!UUID_REGEX.test(userId)) {
    return new NextResponse("Invalid user_id", { status: 400 })
  }

  if (!isReversal && (!Number.isFinite(grossUsd) || grossUsd <= 0)) {
    return new NextResponse("Ignored zero payout", { status: 200 })
  }

  const split = calculateRevenueSplit(grossUsd)

  try {
    // Persist first, acknowledge immediately. The worker credits the ledger.
    const queued = await enqueuePostback({
      provider,
      externalTxId,
      userId,
      offerName,
      taskType,
      grossUsd: split.grossUsd,
      grossInr: split.grossInr,
      userRewardInr: split.userRewardInr,
      platformProfitInr: split.platformProfitInr,
      isReversal,
      rawPayload: normalized.data,
    })

    if (!queued.ok) {
      console.error("Postback enqueue error:", queued.error)
      return new NextResponse("Database error", { status: 500 })
    }

    return new NextResponse("1", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    })
  } catch (err) {
    console.error("Postback Mongo error:", err)
    return new NextResponse("Database error", { status: 500 })
  }
}

export async function GET(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  return handlePostback(req, context)
}

export async function POST(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  return handlePostback(req, context)
}
