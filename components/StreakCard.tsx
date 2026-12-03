"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Flame,
  Gift,
  RefreshCw,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import type { StreakClaimResult, StreakInfo } from "@/lib/streak";

interface StreakCardProps {
  onClaimed?: (result: StreakClaimResult) => void;
  className?: string;
}

interface Feedback {
  tone: "success" | "danger";
  text: string;
}

export default function StreakCard({
  onClaimed,
  className = "",
}: StreakCardProps) {
  const router = useRouter();
  const [streak, setStreak] = useState<StreakInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const loadStreak = useCallback(
    async (options: { silent?: boolean } = {}) => {
      const { silent = false } = options;

      try {
        const res = await fetch("/api/streak", { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/");
          return;
        }
        if (!res.ok) throw new Error("Failed to load streak");

        const data = (await res.json()) as { streak: StreakInfo };
        setStreak(data.streak);
        setError(null);
        setLoading(false);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (!silent || !streak) setError("Couldn't load your streak.");
        setLoading(false);
      }
    },
    [router, streak]
  );

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/streak", { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/");
          return null;
        }
        if (!res.ok) throw new Error("Failed to load streak");
        return (await res.json()) as { streak: StreakInfo };
      })
      .then((data) => {
        if (!data || controller.signal.aborted) return;
        setStreak(data.streak);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setError("Couldn't load your streak.");
        setLoading(false);
      });

    return () => controller.abort();
  }, [router]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        void loadStreak({ silent: true });
      }
    };

    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadStreak]);

  async function handleClaim() {
    if (!streak || streak.claimedToday || claiming) return;
    setClaiming(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/streak", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        streakDay?: number;
        rewardInr?: number;
        newBalance?: number;
      };

      if (res.status === 401) {
        router.replace("/");
        return;
      }

      if (!res.ok) {
        setFeedback({
          tone: "danger",
          text: data.error || "Could not claim bonus.",
        });
        if (res.status === 409) {
          void loadStreak({ silent: true });
        }
        return;
      }

      const streakDay = Number(data.streakDay);
      const rewardInr = Number(data.rewardInr);
      const newBalance = Number(data.newBalance);

      setStreak({
        ...streak,
        claimedToday: true,
        currentStreak: streakDay,
        nextStreakDay: streakDay,
        nextReward: streak.rewards[streakDay - 1] ?? streak.nextReward,
      });
      setFeedback({
        tone: "success",
        text: `Claimed Day ${streakDay} bonus (+₹${rewardInr.toFixed(2)})!`,
      });
      onClaimed?.({ streakDay, rewardInr, newBalance });
    } catch {
      setFeedback({
        tone: "danger",
        text: "Network error claiming bonus.",
      });
    } finally {
      setClaiming(false);
    }
  }

  if (loading && !streak) {
    return (
      <Card className={`p-6 ${className}`} aria-busy="true">
        <div className="flex items-start justify-between">
          <span className="size-11 rounded-full bg-white-subtle" />
          <span className="h-5 w-16 rounded-full bg-white-subtle" />
        </div>
        <div className="mt-6 h-5 w-40 rounded bg-white-subtle" />
        <div className="mt-3 h-3 w-full rounded bg-white-subtle" />
        <div className="mt-2 h-3 w-3/4 rounded bg-white-subtle" />
        <div className="mt-6 flex items-center gap-1.5">
          {Array.from({ length: 7 }, (_, index) => (
            <span
              key={index}
              className="h-2 flex-1 rounded-full bg-white-subtle"
            />
          ))}
        </div>
        <div className="mt-6 h-11 w-full rounded-full bg-white-subtle" />
      </Card>
    );
  }

  if (error && !streak) {
    return (
      <Card className={`p-6 ${className}`}>
        <div className="flex items-start justify-between">
          <span className="grid size-11 place-items-center rounded-full bg-primary-subtle text-primary-soft">
            <Flame className="size-5" />
          </span>
          <Badge tone="danger">Unavailable</Badge>
        </div>
        <h3 className="mt-6 font-display text-lg font-medium">
          Keep your streak alive
        </h3>
        <p className="mt-2 flex items-start gap-2 text-xs leading-5 text-text-muted">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-danger-soft" />
          {error}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void loadStreak();
          }}
          className="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-border py-2.5 text-xs font-semibold text-primary-soft transition hover:border-border-strong hover:text-primary"
        >
          <RefreshCw className="size-3.5" />
          Try again
        </button>
      </Card>
    );
  }

  if (!streak) return null;

  const ready = !streak.claimedToday;
  const cycleWrapped = ready && streak.currentStreak >= streak.rewards.length;
  const completeDays = cycleWrapped ? 0 : streak.currentStreak;

  return (
    <Card className={`p-6 ${className}`}>
      <div className="flex items-start justify-between">
        <span className="grid size-11 place-items-center rounded-full bg-primary-subtle text-primary-soft">
          <Flame className="size-5" />
        </span>
        <Badge tone={streak.claimedToday ? "success" : "warning"}>
          {streak.claimedToday
            ? `${streak.currentStreak} day streak`
            : `Day ${streak.nextStreakDay}`}
        </Badge>
      </div>
      <h3 className="mt-6 font-display text-lg font-medium">
        Keep your streak alive
      </h3>
      <p className="mt-2 text-xs leading-5 text-text-muted">
        {streak.claimedToday
          ? streak.currentStreak >= streak.rewards.length
            ? "Seven days complete! Your next cycle starts tomorrow."
            : `Day ${streak.currentStreak} is locked in. Come back tomorrow to keep your streak going.`
          : `Check in today to claim ₹${streak.nextReward.toFixed(
              2
            )}. Reach day seven for the ₹3.00 bonus.`}
      </p>
      <div
        className="mt-6 flex items-center gap-1.5"
        role="img"
        aria-label={`${completeDays} of ${streak.rewards.length} streak days complete`}
      >
        {streak.rewards.map((_, index) => {
          const day = index + 1;
          const complete = day <= completeDays;
          const current = ready && day === streak.nextStreakDay;
          return (
            <span
              key={day}
              className={`h-2 flex-1 rounded-full transition-colors ${
                complete
                  ? "bg-primary"
                  : current
                    ? "bg-primary/45"
                    : "bg-white-subtle"
              }`}
            />
          );
        })}
      </div>
      <Button
        type="button"
        variant="secondary"
        className="mt-6 w-full rounded-full"
        disabled={!ready}
        loading={claiming}
        onClick={handleClaim}
      >
        {ready ? (
          <>
            <Gift className="size-4" />
            {`Claim ₹${streak.nextReward.toFixed(2)}`}
          </>
        ) : (
          <>
            <Check className="size-4" />
            Reward added
          </>
        )}
      </Button>
      {feedback && (
        <p
          aria-live="polite"
          className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-medium ${
            feedback.tone === "success"
              ? "border-success-border bg-success-subtle text-success-soft"
              : "border-danger-border bg-danger-subtle text-danger-soft"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </Card>
  );
}
