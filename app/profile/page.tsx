"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Clock3,
  Film,
  Gift,
  Mail,
  RefreshCw,
  ShieldCheck,
  Target,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import {
  Badge,
  Button,
  Card,
  PageTitle,
  Stat,
  buttonClass,
} from "@/components/ui";

interface Profile {
  id: string;
  username: string;
  email: string;
  status: "active" | "flagged" | "suspended";
  balance: number;
  totalEarned: number;
  totalWithdrawn: number;
  videosWatched: number;
  watchSeconds: number;
  surveysCompleted: number;
  referralEarnings: number;
  referralsCount: number;
  referredBy: string | null;
  memberSince: string | null;
  lastLoginAt: string | null;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

function formatWatchTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const res = await fetch("/api/profile", {
          signal,
          cache: "no-store",
        });

        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        if (!res.ok) throw new Error("Failed to load profile");

        const data = (await res.json()) as { profile: Profile };
        setProfile(data.profile);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError("Couldn't load your profile right now.");
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/profile", { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/login");
          return null;
        }
        if (!res.ok) throw new Error("Failed to load profile");
        return (await res.json()) as { profile: Profile };
      })
      .then((data) => {
        if (!data || controller.signal.aborted) return;
        setProfile(data.profile);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === "AbortError") return;
        setError("Couldn't load your profile right now.");
        setLoading(false);
      });

    return () => controller.abort();
  }, [router]);

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
  }

  if (loading) {
    return (
      <AppShell loading>
        <div className="animate-pulse space-y-5">
          <div className="h-16 rounded-[1.15rem] border border-border bg-surface" />
          <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="h-80 rounded-[1.15rem] border border-border bg-surface" />
            <div className="h-80 rounded-[1.15rem] border border-border bg-surface" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !profile) {
    return (
      <AppShell
        username={profile?.username}
        balance={profile?.balance}
        onLogout={handleLogout}
      >
        <PageTitle
          eyebrow="Account"
          title="Your profile"
          description="Your account details live here."
        />
        <Card className="p-6 md:p-8">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-subtle text-danger-soft">
              <UserRound className="size-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-medium">
                Profile unavailable
              </h2>
              <p className="mt-2 text-xs leading-5 text-text-muted">
                {error || "We couldn't find your account details."}
              </p>
              <Button
                variant="secondary"
                className="mt-5"
                onClick={() => {
                  setError(null);
                  setLoading(true);
                  void loadProfile();
                }}
              >
                <RefreshCw className="size-4" />
                Try again
              </Button>
            </div>
          </div>
        </Card>
      </AppShell>
    );
  }

  const avatar = (profile.username || "P").slice(0, 1).toUpperCase();
  const statusTone =
    profile.status === "active"
      ? "success"
      : profile.status === "flagged"
        ? "warning"
        : "danger";
  const statusLabel =
    profile.status === "active"
      ? "Verified"
      : profile.status === "flagged"
        ? "Under review"
        : "Suspended";

  return (
    <AppShell
      username={profile.username}
      balance={profile.balance}
      onLogout={handleLogout}
    >
      <PageTitle
        eyebrow="Account"
        title="Your profile"
        description="The identity and progress linked to your playhub4u account."
        action={
          <Link
            href="/withdraw"
            className={buttonClass({ variant: "secondary" })}
          >
            Open wallet <ArrowRight className="size-4" />
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-6 md:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl border border-primary-border bg-primary-subtle text-primary-soft shadow-glow">
              <span className="font-display text-2xl font-semibold">
                {avatar}
              </span>
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-2xl font-semibold tracking-tight">
                  {profile.username}
                </h2>
                <Badge tone={statusTone}>
                  <BadgeCheck className="size-3" />
                  {statusLabel}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-text-muted">
                @{profile.username} · member since {formatDate(profile.memberSince)}
              </p>
            </div>
          </div>

          <div className="mt-7 space-y-3 border-t border-border pt-6">
            {[
              {
                icon: Mail,
                label: "Email address",
                value: profile.email || "Not set",
              },
              {
                icon: CalendarDays,
                label: "Member since",
                value: formatDate(profile.memberSince),
              },
              {
                icon: Clock3,
                label: "Last login",
                value: formatDateTime(profile.lastLoginAt),
              },
              {
                icon: Users,
                label: "Referred by",
                value: profile.referredBy ? `@${profile.referredBy}` : "Direct signup",
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.label}
                  className="flex items-center gap-3 rounded-xl border border-border bg-canvas px-4 py-3"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white-subtle text-primary-soft">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-text-dim">
                      {row.label}
                    </p>
                    <p className="truncate text-xs font-medium text-text">
                      {row.value}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-xl border border-success-border bg-success-subtle px-4 py-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success-soft" />
            <p className="text-[11px] leading-5 text-text-muted">
              Your account is protected with email OTP sign-in. Sessions are
              invalidated whenever you sign out, so you can safely close the app
              at any time.
            </p>
          </div>
        </Card>

        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Stat
              label="Available balance"
              value={`₹${profile.balance.toFixed(2)}`}
              detail="Ready for UPI payout"
              icon={<Wallet className="size-5" />}
            />
            <Stat
              label="Lifetime earned"
              value={`₹${profile.totalEarned.toFixed(2)}`}
              detail={`₹${profile.totalWithdrawn.toFixed(2)} withdrawn`}
              icon={<Gift className="size-5" />}
              tone="success"
            />
            <Stat
              label="Surveys completed"
              value={String(profile.surveysCompleted)}
              detail="Verified provider tasks"
              icon={<Target className="size-5" />}
            />
            <Stat
              label="Videos watched"
              value={String(profile.videosWatched)}
              detail={`${formatWatchTime(profile.watchSeconds)} watched`}
              icon={<Film className="size-5" />}
            />
            <Stat
              label="Friends invited"
              value={String(profile.referralsCount)}
              detail="10% lifetime commission"
              icon={<Users className="size-5" />}
            />
            <Stat
              label="Referral earnings"
              value={`₹${profile.referralEarnings.toFixed(2)}`}
              detail="From your referrals"
              icon={<Gift className="size-5" />}
              tone="success"
            />
          </div>

          <Card className="p-6">
            <h3 className="font-display text-sm font-medium">
              Need to change something?
            </h3>
            <p className="mt-2 text-xs leading-5 text-text-muted">
              Some details, like your UPI ID and payout settings, are managed
              from the wallet. Reach out to support for anything else.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/withdraw"
                className={buttonClass({ variant: "secondary", size: "sm" })}
              >
                <Wallet className="size-4" /> Wallet settings
              </Link>
              <Link
                href="/surveys"
                className={buttonClass({ size: "sm" })}
              >
                Earn more <ArrowRight className="size-4" />
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
