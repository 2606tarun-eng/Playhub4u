import { NextResponse } from "next/server"
import { apiError, isAllowedOrigin, parseJsonBody } from "@/lib/api"
import { getSession } from "@/lib/auth"
import { getClientIp } from "@/lib/crypto-vault"
import { recordSecuritySignal, requestUpiWithdrawal } from "@/lib/db-ops"
import { MIN_WITHDRAWAL_INR } from "@/lib/earn"
import { getDb, type UserDoc, type WithdrawalDoc } from "@/lib/mongodb"
import { withdrawSchema } from "@/lib/validation"

export async function GET() {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const db = await getDb()
  const [user, withdrawals] = await Promise.all([
    db
      .collection<UserDoc>("users")
      .findOne({ _id: session.userId }, { projection: { balance: 1 } }),
    db
      .collection<WithdrawalDoc>("withdrawals")
      .find({ userId: session.userId })
      .sort({ createdAt: -1 })
      .toArray(),
  ])

  return NextResponse.json({
    balance: Number(user?.balance || 0),
    minWithdrawal: MIN_WITHDRAWAL_INR,
    withdrawals: withdrawals.map((w) => ({
      id: w._id,
      amount: Number(w.amountInr),
      upi_id: w.upiIdMasked,
      status: w.status,
      created_at: w.createdAt.toISOString(),
    })),
  })
}

export async function POST(req: Request) {
  if (!isAllowedOrigin(req)) return apiError("Invalid request origin.", 403)

  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const parsed = await parseJsonBody(req, withdrawSchema)
  if (!parsed.ok) return parsed.response
  const { upiId, fp } = parsed.data

  try {
    const ip = getClientIp(req)
    await recordSecuritySignal({
      userId: session.userId,
      ip,
      fp,
    })

    const result = await requestUpiWithdrawal({
      userId: session.userId,
      upiId,
      minAmount: MIN_WITHDRAWAL_INR,
      ip,
      fpHash: fp?.fpHash || null,
    })

    if (!result.ok) {
      if (result.error === "upi_already_linked") {
        return NextResponse.json(
          { error: "This UPI ID is already linked to another account." },
          { status: 409 }
        )
      }
      if (result.error === "account_suspended") {
        return NextResponse.json(
          { error: "Your account is suspended and cannot withdraw." },
          { status: 403 }
        )
      }
      if (result.error === "below_minimum") {
        return NextResponse.json(
          { error: `Minimum withdrawal amount is ₹${MIN_WITHDRAWAL_INR}.` },
          { status: 400 }
        )
      }
      return NextResponse.json({ error: "User not found." }, { status: 404 })
    }

    return NextResponse.json({
      ok: true,
      withdrawal: result.withdrawal,
      newBalance: result.newBalance,
    })
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 })
  }
}
