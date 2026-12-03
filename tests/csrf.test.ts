import { describe, expect, it } from "vitest"
import { isAllowedOrigin } from "@/lib/api"

function request(origin: string | null, host = "playhub4u.win") {
  const headers = new Headers()
  headers.set("host", host)
  if (origin) headers.set("origin", origin)
  return new Request("https://playhub4u.win/api/withdraw", {
    method: "POST",
    headers,
  })
}

describe("isAllowedOrigin", () => {
  it("allows a same-origin browser request", () => {
    expect(isAllowedOrigin(request("https://playhub4u.win"))).toBe(true)
  })

  it("allows a request with no Origin header (server-to-server clients)", () => {
    expect(isAllowedOrigin(request(null))).toBe(true)
  })

  it("rejects a cross-origin browser request", () => {
    expect(isAllowedOrigin(request("https://evil.example"))).toBe(false)
  })

  it("uses forwarded proxy headers when present", () => {
    const headers = new Headers()
    headers.set("host", "127.0.0.1:3000")
    headers.set("x-forwarded-host", "playhub4u.win")
    headers.set("x-forwarded-proto", "https")
    headers.set("origin", "https://playhub4u.win")
    const req = new Request("http://127.0.0.1:3000/api/streak", {
      method: "POST",
      headers,
    })
    expect(isAllowedOrigin(req)).toBe(true)
  })
})
