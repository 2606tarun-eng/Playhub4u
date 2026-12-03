import { NextResponse } from "next/server"
import { apiError, isAllowedOrigin } from "@/lib/api"
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth"
import { bumpSessionVersion } from "@/lib/db-ops"

export async function POST(req: Request) {
  if (!isAllowedOrigin(req)) return apiError("Invalid request origin.", 403)
  return NextResponse.json(
    { error: "Password login is disabled. Please sign in with Email OTP." },
    { status: 410 }
  )
}

export async function DELETE(req: Request) {
  if (!isAllowedOrigin(req)) return apiError("Invalid request origin.", 403)

  const session = await getSession()
  if (session) {
    await bumpSessionVersion(session.userId)
  }

  const res = NextResponse.json({ ok: true })
  res.cookies.delete(SESSION_COOKIE_NAME)
  return res
}
