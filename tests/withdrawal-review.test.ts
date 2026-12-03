import { describe, expect, it } from "vitest"
import { nextWithdrawalStatus } from "@/lib/db-ops"
import { adminReviewSchema } from "@/lib/validation"

describe("withdrawal review state machine", () => {
  it("approves a withdrawal that is pending review", () => {
    expect(nextWithdrawalStatus("pending_review", "approve")).toBe("approved")
  })

  it("rejects a withdrawal that is pending review or approved", () => {
    expect(nextWithdrawalStatus("pending_review", "reject")).toBe("rejected")
    expect(nextWithdrawalStatus("approved", "reject")).toBe("rejected")
  })

  it("only pays a withdrawal that was approved first", () => {
    expect(nextWithdrawalStatus("approved", "pay")).toBe("paid")
    expect(nextWithdrawalStatus("pending_review", "pay")).toBeNull()
  })

  it("does not change a terminal withdrawal", () => {
    expect(nextWithdrawalStatus("paid", "approve")).toBeNull()
    expect(nextWithdrawalStatus("rejected", "pay")).toBeNull()
  })

  it("rejects unknown actions", () => {
    expect(nextWithdrawalStatus("pending_review", "delete" as never)).toBeNull()
  })
})

describe("admin review validation", () => {
  it("accepts approve and reject without a UTR", () => {
    expect(adminReviewSchema.safeParse({ action: "approve" }).success).toBe(true)
    expect(adminReviewSchema.safeParse({ action: "reject" }).success).toBe(true)
  })

  it("accepts a pay action with a UTR", () => {
    expect(
      adminReviewSchema.safeParse({ action: "pay", utr: "  UTR123456  " }).data
        ?.utr
    ).toBe("UTR123456")
  })

  it("rejects an unknown action", () => {
    expect(adminReviewSchema.safeParse({ action: "ship" }).success).toBe(false)
  })
})
