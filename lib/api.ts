import { NextResponse } from "next/server"
import type { z, ZodType } from "zod"
import { SESSION_COOKIE_NAME } from "@/lib/auth"
import type { RateLimitResult } from "@/lib/rate-limit"

export function apiError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status })
}

/**
 * Browser requests that change state must come from our own origin.
 * Requests without an Origin header (cron, partner postbacks, curl) are
 * allowed — they are authenticated separately.
 */
export function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.get("origin")
  if (!origin) return true

  const host =
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    new URL(req.url).host
  const proto =
    req.headers.get("x-forwarded-proto") ||
    new URL(req.url).protocol.replace(":", "")

  try {
    return new URL(origin).origin === `${proto}://${host}`
  } catch {
    return false
  }
}

export function unauthorizedUser(): NextResponse {
  const res = NextResponse.json({ user: null }, { status: 401 })
  res.cookies.delete(SESSION_COOKIE_NAME)
  return res
}

export function rateLimitResponse(result: RateLimitResult): NextResponse {
  const retryAfter = Math.max(
    0,
    Math.ceil((result.resetAt.getTime() - Date.now()) / 1000)
  )
  return NextResponse.json(
    { error: "Too many requests. Please try again later." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  )
}

type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse }

/** Parse and validate a JSON body, returning a ready-to-send 400 on failure. */
export async function parseJsonBody<S extends ZodType>(
  req: Request,
  schema: S
): Promise<ParseResult<z.infer<S>>> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return { ok: false, response: apiError("Invalid JSON body.") }
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message || "Invalid request."
    return { ok: false, response: apiError(message) }
  }
  return { ok: true, data: parsed.data as z.infer<S> }
}
