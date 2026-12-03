import { NextResponse } from "next/server"
import { apiError, isAllowedOrigin, parseJsonBody } from "@/lib/api"
import { hashIdentifier, safeEqual } from "@/lib/crypto-vault"
import { reviewWithdrawal } from "@/lib/db-ops"
import { envOptional } from "@/lib/env"
import { adminReviewSchema } from "@/lib/validation"

/**
 * Manual withdrawal review. No paid payment provider required: an admin
 * approves, then marks paid after transferring money outside the app and
 * records the UTR. Set ADMIN_SECRET (min 16 chars) to enable this endpoint.
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAllowedOrigin(req)) return apiError("Invalid request origin.", 403)

  const secret = envOptional("ADMIN_SECRET")
  if (secret.length < 16) {
    return NextResponse.json(
      { error: "ADMIN_SECRET is not configured (minimum 16 characters)." },
      { status: 503 }
    )
  }

  const authHeader = req.headers.get("authorization") || ""
  const provided =
    authHeader.replace(/^Bearer\s+/i, "") ||
    req.headers.get("x-admin-secret") ||
    ""
  if (!safeEqual(provided, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const parsed = await parseJsonBody(req, adminReviewSchema)
  if (!parsed.ok) return parsed.response

  const { id } = await context.params
  const result = await reviewWithdrawal({
    withdrawalId: id,
    action: parsed.data.action,
    utr: parsed.data.utr,
    adminHash: hashIdentifier(`admin:${secret}`),
  })

  if (!result.ok) {
    if (result.error === "not_found") {
      return NextResponse.json({ error: "Withdrawal not found." }, { status: 404 })
    }
    return apiError(
      result.error === "utr_required"
        ? "A UTR number is required to mark a withdrawal as paid."
        : result.error === "invalid_transition"
          ? "That status change is not allowed."
          : "The withdrawal changed while it was being reviewed."
    )
  }

  return NextResponse.json({
    ok: true,
    status: result.status,
    refunded: result.refunded,
  })
}
