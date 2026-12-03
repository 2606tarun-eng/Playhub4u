import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/Logo";
import { Badge, Card } from "@/components/ui";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-canvas text-text">
      <header className="border-b border-border">
        <div className="mx-auto flex h-17 max-w-4xl items-center justify-between px-4">
          <Logo />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted hover:text-text"
          >
            <ArrowLeft className="size-4" /> Back
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12">
        <Badge tone="neutral">Last updated 30 November 2026</Badge>
        <h1 className="mt-5 font-display text-3xl font-semibold">
          Privacy Policy
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-text-muted">
          Clear, plain-language information about how playhub4u operates and
          protects its members.
        </p>

        <Card className="mt-8 space-y-8 p-6 md:p-9">
          <section>
            <h2 className="font-display text-base font-semibold">Overview</h2>
            <p className="mt-3 text-sm leading-7 text-text-muted">
              playhub4u.win operates an online rewards platform where registered
              users complete paid market-research surveys, app offers, and tasks
              provided by third-party partner networks.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold">
              1. Information we collect
            </h2>
            <p className="mt-3 text-sm leading-7 text-text-muted">
              We collect your verified email address, generated username,
              HTTP-only session cookies, task completion logs, and any UPI ID
              you voluntarily submit when requesting a payout.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold">
              2. Third-party survey &amp; offerwall partners
            </h2>
            <p className="mt-3 text-sm leading-7 text-text-muted">
              When you open a survey or offerwall (such as CPX Research, BitLabs,
              ToroX, or AyeT-Studios), we transmit a pseudonymous user ID and
              standard browser metadata (IP address and user-agent) so the
              partner can match relevant surveys, prevent fraud/VPN abuse, and
              send verified Server-to-Server (S2S) completion callbacks.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold">
              3. Data retention &amp; security
            </h2>
            <p className="mt-3 text-sm leading-7 text-text-muted">
              One-time passcodes are HMAC-hashed before storage and expire after
              10 minutes. Authentication cookies are HTTP-only and
              cryptographically signed. We never sell personal identifiers to
              unaffiliated third parties.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold">
              Your choices
            </h2>
            <p className="mt-3 text-sm leading-7 text-text-muted">
              You may request account information or closure through support.
              Required financial and fraud-prevention records may be retained
              where applicable by law.
            </p>
          </section>
        </Card>
      </main>
    </div>
  );
}
