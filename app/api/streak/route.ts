import { NextResponse } from "next/server"
import { apiError, isAllowedOrigin } from "@/lib/api"
import { getSession } from "@/lib/auth"
import { claimDailyStreak } from "@/lib/db-ops"
import { getDb, type DailyClaimDoc } from "@/lib/mongodb"
import { computeStreakInfo } from "@/lib/streak"

export async function GET() {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const db = await getDb()
    const claims = await db
      .collection<DailyClaimDoc>("daily_claims")
      .find({ userId: session.userId })
      .sort({ claimDate: -1 })
      .limit(7)
      .toArray()

    return NextResponse.json(
      { streak: computeStreakInfo(claims) },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (err) {
    console.error("Daily streak read error:", err)
    return NextResponse.json(
      { error: "Could not load streak." },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  if (!isAllowedOrigin(req)) return apiError("Invalid request origin.", 403)

  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const data = await claimDailyStreak(session.userId)
    if (!data.ok) {
      if (data.error === "already_claimed") {
        return NextResponse.json(
          { error: "You already claimed today's check-in bonus." },
          { status: 409 }
        )
      }
      return NextResponse.json(
        { error: "Could not claim bonus." },
        { status: 400 }
      )
    }

    return NextResponse.json({
      ok: true,
      streakDay: data.streakDay,
      rewardInr: data.rewardInr,
      newBalance: data.newBalance,
    })
  } catch (err) {
    console.error("Daily streak error:", err)
    return NextResponse.json(
      { error: "Daily streak service unavailable." },
      { status: 500 }
    )
  }
}
