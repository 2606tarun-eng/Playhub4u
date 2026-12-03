import { NextResponse } from "next/server"
import { unauthorizedUser } from "@/lib/api"
import { getSession } from "@/lib/auth"
import { getDb, type UserDoc } from "@/lib/mongodb"

/**
 * Authenticated profile summary.
 *
 * Kept separate from /api/me so the existing dashboard contract stays stable.
 * All money values are returned as numbers in rupees.
 */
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
      profile: {
        id: user._id,
        username: user.username,
        email: user.email,
        status: user.status,
        balance: Number(user.balance || 0),
        totalEarned: Number(user.totalEarned || 0),
        totalWithdrawn: Number(user.totalWithdrawn || 0),
        videosWatched: Number(user.videosWatched || 0),
        watchSeconds: Number(user.watchSeconds || 0),
        surveysCompleted: Number(user.surveysCompleted || 0),
        referralEarnings: Number(user.referralEarnings || 0),
        referralsCount: Number(user.referralsCount || 0),
        referredBy: user.referredBy || null,
        memberSince: user.createdAt ? new Date(user.createdAt).toISOString() : null,
        lastLoginAt: user.lastLoginAt
          ? new Date(user.lastLoginAt).toISOString()
          : null,
      },
    })
  } catch {
    return NextResponse.json({ profile: null }, { status: 500 })
  }
}
