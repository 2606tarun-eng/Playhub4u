import { describe, expect, it } from "vitest"
import {
  deviceFingerprintSchema,
  emailSchema,
  otpVerifySchema,
  upiIdSchema,
  watchCompleteSchema,
  withdrawSchema,
} from "@/lib/validation"

const fpHash = "a".repeat(64)

describe("validation schemas", () => {
  it("normalizes email to lowercase and trims whitespace", () => {
    expect(emailSchema.parse("  User@Example.COM  ")).toBe("user@example.com")
  })

  it("rejects malformed or oversized emails", () => {
    expect(emailSchema.safeParse("not-an-email").success).toBe(false)
    expect(emailSchema.safeParse(`a@${"b".repeat(130)}.com`).success).toBe(false)
  })

  it("accepts a valid OTP payload and normalizes ref and fingerprint", () => {
    const result = otpVerifySchema.parse({
      email: " User@Example.com ",
      otp: "123456",
      ref: " FRIEND_1 ",
      fp: {
        fpHash: fpHash.toUpperCase(),
        platform: "MacIntel",
        timezone: "Asia/Kolkata",
        screenRes: "1920x1080x24",
      },
    })
    expect(result.email).toBe("user@example.com")
    expect(result.otp).toBe("123456")
    expect(result.ref).toBe("friend_1")
    expect(result.fp?.fpHash).toBe(fpHash)
  })

  it("defaults a missing ref and fingerprint to empty/null", () => {
    const result = otpVerifySchema.parse({ email: "a@b.com", otp: "123456" })
    expect(result.ref).toBe("")
    expect(result.fp).toBeNull()
  })

  it("accepts an explicitly empty referral code", () => {
    const result = otpVerifySchema.parse({
      email: "a@b.com",
      otp: "123456",
      ref: "",
    })
    expect(result.ref).toBe("")
  })

  it("rejects a non-6-digit OTP and a malformed referral code", () => {
    expect(
      otpVerifySchema.safeParse({ email: "a@b.com", otp: "12a456" }).success
    ).toBe(false)
    expect(
      otpVerifySchema.safeParse({ email: "a@b.com", otp: "123456", ref: "!!" })
        .success
    ).toBe(false)
  })

  it("accepts a well-formed UPI id and rejects a bad one", () => {
    expect(upiIdSchema.parse(" name@okaxis ")).toBe("name@okaxis")
    expect(upiIdSchema.safeParse("name@").success).toBe(false)
    expect(upiIdSchema.safeParse("name okaxis").success).toBe(false)
  })

  it("validates withdraw and watch-completion bodies", () => {
    expect(withdrawSchema.safeParse({ upiId: "name@okaxis" }).success).toBe(true)
    expect(withdrawSchema.safeParse({ upiId: "" }).success).toBe(false)
    expect(
      watchCompleteSchema.safeParse({ videoId: "v1", watchedSeconds: 58 }).success
    ).toBe(true)
    expect(
      watchCompleteSchema.safeParse({ videoId: "v1", watchedSeconds: -1 }).success
    ).toBe(false)
    expect(
      watchCompleteSchema.safeParse({ videoId: "v1", watchedSeconds: Number.NaN })
        .success
    ).toBe(false)
  })

  it("rejects invalid device fingerprint hashes", () => {
    expect(
      deviceFingerprintSchema.safeParse({
        fpHash: "xyz",
        platform: "x",
        timezone: "x",
        screenRes: "x",
      }).success
    ).toBe(false)
  })
})
