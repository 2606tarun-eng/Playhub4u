import { describe, expect, it } from "vitest"
import { computeStreakInfo, type StreakClaim } from "@/lib/streak"

const NOW = new Date("2026-12-04T12:00:00.000Z")

function claim(claimDate: string, streakDay: number): StreakClaim {
  return { claimDate, streakDay }
}

describe("computeStreakInfo", () => {
  it("starts a fresh streak when there are no claims", () => {
    const streak = computeStreakInfo([], NOW)
    expect(streak).toEqual({
      claimedToday: false,
      currentStreak: 0,
      nextStreakDay: 1,
      nextReward: 0.5,
      rewards: [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0],
    })
  })

  it("keeps today's claim and reward when already checked in", () => {
    const streak = computeStreakInfo([claim("2026-12-04", 4)], NOW)
    expect(streak).toMatchObject({
      claimedToday: true,
      currentStreak: 4,
      nextStreakDay: 4,
      nextReward: 1.25,
    })
  })

  it("continues yesterday's streak with the next day's reward", () => {
    const streak = computeStreakInfo([claim("2026-12-03", 4)], NOW)
    expect(streak).toMatchObject({
      claimedToday: false,
      currentStreak: 4,
      nextStreakDay: 5,
      nextReward: 1.5,
    })
  })

  it("resets a stale streak older than yesterday", () => {
    const streak = computeStreakInfo([claim("2026-12-02", 6)], NOW)
    expect(streak).toMatchObject({
      claimedToday: false,
      currentStreak: 0,
      nextStreakDay: 1,
      nextReward: 0.5,
    })
  })

  it("wraps back to day one after completing day seven", () => {
    const streak = computeStreakInfo([claim("2026-12-03", 7)], NOW)
    expect(streak).toMatchObject({
      claimedToday: false,
      currentStreak: 7,
      nextStreakDay: 1,
      nextReward: 0.5,
    })
  })

  it("picks the latest claim regardless of array order", () => {
    const streak = computeStreakInfo(
      [
        claim("2026-11-20", 2),
        claim("2026-12-03", 5),
        claim("2026-11-28", 3),
      ],
      NOW
    )
    expect(streak).toMatchObject({
      currentStreak: 5,
      nextStreakDay: 6,
      nextReward: 2.0,
    })
  })

  it("uses the UTC day key so late IST check-ins count for the same day", () => {
    // 2026-12-05 00:30 IST is still 2026-12-04 in UTC.
    const lateIstNow = new Date("2026-12-04T19:00:00.000Z")
    const streak = computeStreakInfo([claim("2026-12-04", 2)], lateIstNow)
    expect(streak.claimedToday).toBe(true)
    expect(streak.currentStreak).toBe(2)
  })

  it("accepts a custom reward cycle and returns a copy", () => {
    const rewards = [1, 2, 3]
    const streak = computeStreakInfo([claim("2026-12-03", 3)], NOW, rewards)
    expect(streak.nextStreakDay).toBe(1)
    expect(streak.nextReward).toBe(1)
    expect(streak.rewards).toEqual(rewards)
    expect(streak.rewards).not.toBe(rewards)
  })

  it("falls back to the default cycle for an empty reward list", () => {
    const streak = computeStreakInfo([], NOW, [])
    expect(streak.rewards).toHaveLength(7)
    expect(streak.nextReward).toBe(0.5)
  })
})
