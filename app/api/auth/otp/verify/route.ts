import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { apiError, isAllowedOrigin, parseJsonBody } from "@/lib/api"
import { verifyOtpHash, verifySignedPayload } from "@/lib/auth"
import { getClientIp, hashIdentifier } from "@/lib/crypto-vault"
import type { EmailOtpDoc } from "@/lib/mongodb"
import { getDb } from "@/lib/mongodb"
import { loginOrCreateUserByEmail } from "@/lib/otp-user"
import { checkRateLimit } from "@/lib/rate-limit"
import { otpVerifySchema } from "@/lib/validation"

const MAX_OTP_ATTEMPTS = 5
const OTP_CHALLENGE_COOKIE = "playhub_otp_challenge"

interface OtpChallengePayload {
  otpId: string
  email: string
  exp: number
}

export async function POST(req: Request) {
  if (!isAllowedOrigin(req)) return apiError("Invalid request origin.", 403)

  const ip = getClientIp(req)

  const limit = await checkRateLimit(
    hashIdentifier(`otp:verify:${ip}`),
    20,
    15 * 60_000
  )
  if (!limit.ok) {
    return apiError("Too many verification attempts. Please try again later.", 429)
  }

  const parsed = await parseJsonBody(req, otpVerifySchema)
  if (!parsed.ok) return parsed.response
  const { email, otp, ref, fp } = parsed.data

  try {
    const cookieStore = await cookies()
    const challengeRaw = cookieStore.get(OTP_CHALLENGE_COOKIE)?.value
    const challenge = challengeRaw
      ? verifySignedPayload<OtpChallengePayload>(challengeRaw)
      : null

    if (
      !challenge ||
      challenge.exp < Date.now() ||
      challenge.email !== email
    ) {
      return NextResponse.json(
        { error: "OTP session expired. Please request a new code." },
        { status: 401 }
      )
    }

    const db = await getDb()
    const otpsCol = db.collection<EmailOtpDoc>("email_otps")
    const otpRow = await otpsCol.findOne({ _id: challenge.otpId, email })

    if (!otpRow) {
      return NextResponse.json(
        { error: "OTP not found. Please request a new code." },
        { status: 401 }
      )
    }

    if (otpRow.usedAt || otpRow.expiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: "OTP expired or already used. Please request a new code." },
        { status: 401 }
      )
    }

    if (otpRow.attempts >= MAX_OTP_ATTEMPTS) {
      return NextResponse.json(
        { error: "Too many wrong attempts. Please request a new OTP." },
        { status: 429 }
      )
    }

    if (!verifyOtpHash(email, otp, otpRow.otpHash)) {
      const updated = await otpsCol.findOneAndUpdate(
        { _id: otpRow._id },
        { $inc: { attempts: 1 } },
        { returnDocument: "after" }
      )
      const remaining = Math.max(
        0,
        MAX_OTP_ATTEMPTS - Number(updated?.attempts || otpRow.attempts + 1)
      )
      const failRes = NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} left.`
              : "Too many wrong attempts. Please request a new OTP.",
        },
        { status: remaining > 0 ? 401 : 429 }
      )
      if (remaining === 0) {
        failRes.cookies.delete(OTP_CHALLENGE_COOKIE)
      }
      return failRes
    }

    const consumed = await otpsCol.findOneAndUpdate(
      { _id: otpRow._id, usedAt: null },
      { $set: { usedAt: new Date() } },
      { returnDocument: "after" }
    )

    if (!consumed) {
      return NextResponse.json(
        { error: "OTP already used. Please request a new code." },
        { status: 401 }
      )
    }

    const res = await loginOrCreateUserByEmail(email, {
      ref,
      ip,
      fp,
    })
    await otpsCol.deleteOne({ _id: otpRow._id })
    res.cookies.delete(OTP_CHALLENGE_COOKIE)
    return res
  } catch (err) {
    console.error("OTP verify error:", err)
    return NextResponse.json({ error: "Verification error." }, { status: 500 })
  }
}
