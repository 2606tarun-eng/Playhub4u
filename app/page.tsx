"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Rocket,
  Smartphone,
  Sparkles,
  TrendingUp,
  Wallet,
  Zap,
} from "lucide-react";
import Logo from "@/components/Logo";
import { Badge, Card, Progress, buttonClass } from "@/components/ui";

const EARN_PATHS = [
  {
    icon: FileText,
    title: "Paid Surveys",
    copy: "Answer quick, matched surveys from verified research partners.",
    value: "₹10–₹45",
    tone: "text-primary-soft bg-primary-subtle",
  },
  {
    icon: Rocket,
    title: "App Quests & Streaks",
    copy: "Complete partner offers and keep a 7-day streak for bonus cash.",
    value: "Daily rewards",
    tone: "text-warning-soft bg-warning-subtle",
  },
  {
    icon: Smartphone,
    title: "UPI Withdrawals",
    copy: "Cash out securely to any verified UPI ID after reaching ₹50.",
    value: "From ₹50",
    tone: "text-success-soft bg-success-subtle",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas text-text">
      <header className="sticky top-0 z-40 border-b border-border bg-canvas-glass backdrop-blur-xl">
        <div className="mx-auto flex h-17 max-w-7xl items-center justify-between px-4 md:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className={buttonClass({ variant: "ghost" })}
            >
              Sign in
            </Link>
            <Link
              href="/login"
              className={buttonClass({ className: "hidden sm:inline-flex" })}
            >
              Start earning <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="hero-grid absolute inset-0 opacity-40" />
          <div className="hero-glow absolute left-1/2 top-0 -translate-x-1/2" />
          <div className="relative mx-auto grid max-w-7xl gap-14 px-4 pb-20 pt-16 md:px-6 md:pb-28 md:pt-24 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
            <div>
              <Badge tone="primary" className="mb-6">
                <Sparkles className="size-3" /> Built for smarter side income
              </Badge>
              <h1 className="max-w-3xl font-display text-4xl font-semibold leading-[1.06] tracking-[-0.045em] text-text sm:text-5xl md:text-6xl">
                Earn real UPI cash from{" "}
                <span className="text-gradient">surveys & partner apps.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-text-muted md:text-lg">
                Turn your spare time into verified earnings. Choose trusted
                surveys, complete app offers, and withdraw directly to UPI.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/login" className={buttonClass({ size: "lg" })}>
                  Start earning free <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/withdraw"
                  className={buttonClass({ size: "lg", variant: "secondary" })}
                >
                  How payouts work
                </Link>
              </div>
              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-xs text-text-muted">
                {[
                  ["55%", "Revenue share"],
                  ["₹50", "Minimum payout"],
                  ["10%", "Friend commission"],
                ].map(([value, label]) => (
                  <div key={label} className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 text-success-soft" />
                    <span>
                      <strong className="font-display text-text">{value}</strong>{" "}
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-lg">
              <div className="absolute -inset-8 rounded-full bg-primary-subtle blur-3xl" />
              <Card className="relative overflow-hidden p-5 md:p-7">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-text-muted">
                      Available balance
                    </p>
                    <p className="mt-2 font-display text-4xl font-semibold tabular-nums">
                      ₹1,284.50
                    </p>
                  </div>
                  <span className="grid size-12 place-items-center rounded-2xl bg-success-subtle text-success-soft">
                    <Wallet className="size-5" />
                  </span>
                </div>
                <div className="mt-7 rounded-xl border border-border bg-canvas p-4">
                  <div className="flex justify-between text-xs">
                    <span className="text-text-muted">UPI withdrawal ready</span>
                    <span className="font-semibold text-success-soft">100%</span>
                  </div>
                  <div className="mt-3">
                    <Progress value={100} tone="success" />
                  </div>
                </div>
                <div className="mt-5 space-y-3">
                  {[
                    ["CPX Research", "Survey completed", "+ ₹42.50"],
                    ["Daily streak", "Day 6 reward", "+ ₹2.00"],
                    ["Friend commission", "Rahul earned ₹105", "+ ₹10.50"],
                  ].map(([source, detail, amount]) => (
                    <div
                      key={source}
                      className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-white-subtle"
                    >
                      <span className="grid size-9 place-items-center rounded-xl bg-success-subtle text-success-soft">
                        <TrendingUp className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold">
                          {source}
                        </span>
                        <span className="block truncate text-[11px] text-text-dim">
                          {detail}
                        </span>
                      </span>
                      <span className="font-display text-xs font-semibold text-success-soft">
                        {amount}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
              <div className="absolute -bottom-5 -left-4 flex items-center gap-3 rounded-xl border border-border bg-surface-raised p-3 shadow-float md:-left-10">
                <span className="grid size-9 place-items-center rounded-lg bg-primary-subtle text-primary-soft">
                  <Zap className="size-4" />
                </span>
                <div>
                  <p className="text-[10px] text-text-dim">Just credited</p>
                  <p className="font-display text-xs font-semibold">
                    ₹52.25 earned
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-surface-soft">
          <div className="mx-auto max-w-7xl px-4 py-16 md:px-6">
            <div className="mb-9 text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary-soft">
                Three ways to earn
              </p>
              <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
                Simple tasks. Transparent rewards.
              </h2>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {EARN_PATHS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card
                    key={item.title}
                    className="group p-6 transition hover:-translate-y-1 hover:border-border-strong"
                  >
                    <span
                      className={`grid size-11 place-items-center rounded-xl ${item.tone}`}
                    >
                      <Icon className="size-5" />
                    </span>
                    <h3 className="mt-6 font-display text-lg font-semibold">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-text-muted">
                      {item.copy}
                    </p>
                    <p className="mt-6 text-xs font-semibold text-text">
                      {item.value}{" "}
                      <ArrowRight className="ml-1 inline size-3.5" />
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-canvas">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 text-xs text-text-dim md:flex-row md:items-center md:justify-between md:px-6">
          <Logo />
          <div className="flex flex-wrap gap-5">
            <Link href="/login">Surveys</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/maintenance">System status</Link>
          </div>
          <span>© 2026 playhub4u</span>
        </div>
      </footer>
    </div>
  );
}
