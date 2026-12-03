import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/Logo";
import { Badge, Card } from "@/components/ui";

export default function TermsPage() {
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
          Terms of Service
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-text-muted">
          Clear, plain-language information about how playhub4u operates and
          protects its members.
        </p>

        <Card className="mt-8 space-y-8 p-6 md:p-9">
          <section>
            <h2 className="font-display text-base font-semibold">
              1. Eligibility &amp; one account rule
            </h2>
            <p className="mt-3 text-sm leading-7 text-text-muted">
              Users may maintain only one account per person and device.
              Creating multiple accounts to farm bonuses or referrals is
              strictly prohibited and results in permanent suspension.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold">
              2. Survey quality &amp; chargebacks
            </h2>
            <p className="mt-3 text-sm leading-7 text-text-muted">
              Rewards are credited only after verified confirmation from our
              survey and offerwall partners. Using VPNs, proxies, automated
              bots, or submitting falsified responses may cause the advertiser
              to reverse the transaction, which will deduct the reversed reward
              from your wallet balance.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold">
              3. Withdrawals
            </h2>
            <p className="mt-3 text-sm leading-7 text-text-muted">
              The minimum UPI withdrawal threshold is ₹50.00. Withdrawal
              requests are subject to anti-fraud verification before settlement.
            </p>
          </section>

          <section>
            <h2 className="font-display text-base font-semibold">
              4. Rewards &amp; payouts
            </h2>
            <p className="mt-3 text-sm leading-7 text-text-muted">
              Earnings are credited after partner verification. Rejected or
              reversed partner conversions are reflected transparently in your
              transaction ledger.
            </p>
          </section>
        </Card>
      </main>
    </div>
  );
}
