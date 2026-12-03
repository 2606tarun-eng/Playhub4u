import { NextResponse } from "next/server"
import { unauthorizedUser } from "@/lib/api"
import { getSession } from "@/lib/auth"
import { getDb, type UserDoc } from "@/lib/mongodb"

export async function GET() {
  const session = await getSession()
  if (!session) {
    return unauthorizedUser()
  }

  try {
    const db = await getDb()
    const user = await db
      .collection<UserDoc>("users")
      .findOne({ _id: session.userId })

      if (!user || user.status === "suspended") {
        return unauthorizedUser()
      }

      return NextResponse.json({
        user: {
          id: user._id,
          username: user.username,
          balance: Number(user.balance || 0),
          videos_watched: Number(user.videosWatched || 0),
          watch_seconds: Number(user.watchSeconds || 0),
          surveys_completed: Number(user.surveysCompleted || 0),
          total_earned: Number(user.totalEarned || 0),
          referral_earnings: Number(user.referralEarnings || 0),
          referrals_count: Number(user.referralsCount || 0),
          referred_by: user.referredBy || null,
        },
      })
    } catch {
      return NextResponse.json({ user: null }, { status: 500 })
    }
  }
