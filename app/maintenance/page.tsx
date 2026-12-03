"use client";

import Link from "next/link";
import { ShieldCheck, Wrench } from "lucide-react";
import Logo from "@/components/Logo";
import { Badge, Card, buttonClass } from "@/components/ui";

export default function MaintenancePage() {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas p-4 text-text">
      <div className="hero-glow fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
      <Card className="relative w-full max-w-xl p-6 text-center md:p-10">
        <div className="mx-auto mb-7 w-fit">
          <Logo />
        </div>

        <Badge tone="warning">
          <span className="size-1.5 rounded-full bg-warning" /> Scheduled
          maintenance
        </Badge>

        <span className="mx-auto mt-7 grid size-16 place-items-center rounded-2xl bg-warning-subtle text-warning-soft">
          <Wrench className="size-7" />
        </span>

        <h1 className="mt-6 font-display text-2xl font-semibold">
          We&rsquo;re making playhub4u better
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-text-muted">
          A scheduled database upgrade is in progress. Your wallet and account
          data remain safe while we finish the work.
        </p>

        <div className="mt-8 grid gap-3 text-left sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-canvas p-4">
            <Badge tone="warning">In progress</Badge>
            <p className="mt-3 text-xs font-semibold">Database migration</p>
          </div>
          <div className="rounded-xl border border-border bg-canvas p-4">
            <Badge tone="success">
              <ShieldCheck className="size-3" /> Protected
            </Badge>
            <p className="mt-3 text-xs font-semibold">Security &amp; wallets</p>
          </div>
        </div>

        <p className="mt-7 text-[11px] text-text-dim">
          Logins, surveys, and withdrawals are temporarily paused.
        </p>

        <Link
          href="/"
          className={buttonClass({
            variant: "secondary",
            className: "mt-5",
          })}
        >
          Return home
        </Link>
      </Card>
    </div>
  );
}
