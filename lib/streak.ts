import { DAILY_STREAK_REWARDS } from "@/lib/earn"

export interface StreakClaim {
  claimDate: string
  streakDay: number
}

export interface StreakInfo {
  claimedToday: boolean
  currentStreak: number
  nextStreakDay: number
  nextReward: number
  rewards: number[]
}

export interface StreakClaimResult {
  streakDay: number
  rewardInr: number
  newBalance: number
}

function utcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/**
 * Mirrors `claimDailyStreak`: claim dates are UTC day keys, streaks advance
 * from the previous day's claim, and the reward cycle wraps after the final
 * entry in the rewards list.
 */
export function computeStreakInfo(
  claims: readonly StreakClaim[],
  now: Date = new Date(),
  rewards: readonly number[] = DAILY_STREAK_REWARDS
): StreakInfo {
  const cycle = rewards.length > 0 ? [...rewards] : [...DAILY_STREAK_REWARDS]
  const todayStr = utcDateKey(now)
  const yesterday = new Date(now)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  const yesterdayStr = utcDateKey(yesterday)

  const relevant = claims.filter((claim) => claim.claimDate <= todayStr)
  const todayClaim = relevant.find((claim) => claim.claimDate === todayStr)
  const latestClaim = relevant.reduce<StreakClaim | null>((latest, claim) => {
    if (!latest || claim.claimDate > latest.claimDate) return claim
    return latest
  }, null)

  const claimedToday = Boolean(todayClaim)
  let currentStreak = 0
  if (todayClaim) {
    currentStreak = todayClaim.streakDay
  } else if (latestClaim?.claimDate === yesterdayStr) {
    currentStreak = latestClaim.streakDay
  }

  const nextStreakDay = claimedToday
    ? currentStreak
    : (currentStreak % cycle.length) + 1
  const nextReward =
    cycle[Math.max(0, nextStreakDay - 1)] ?? cycle[cycle.length - 1] ?? 0

  return {
    claimedToday,
    currentStreak,
    nextStreakDay,
    nextReward,
    rewards: cycle,
  }
}
