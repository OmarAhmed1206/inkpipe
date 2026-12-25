import Link from "next/link";
import { FileText, ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-600 hover:underline dark:text-teal-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>

        <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3.5 py-1.5 text-xs font-bold text-teal-700 dark:text-teal-300">
          <FileText className="h-3.5 w-3.5" /> Effective: December 24, 2026 · Version 2.0
        </div>

        <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Terms &amp; Conditions
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Please read these Terms &amp; Conditions carefully before using <strong>Inkpipe</strong>.
          By accessing the website, studio, or subscribing to a Free, Pro, or Team plan, you agree
          to be bound by these terms.
        </p>

        <div className="mt-8 space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              1. Service Tiers (Free, Pro &amp; Team)
            </h2>
            <p className="mt-2">
              Inkpipe offers a permanently free tier for standard local PDF workflows, alongside
              optional paid subscriptions (<strong>Pro</strong> and <strong>Team</strong>) that unlock
              higher batch capacities, cloud-synced recipes, reusable brand stamp libraries, team
              sharing, and future desktop/automation features. Feature limits may be updated reasonably
              over time with notice to existing paid subscribers.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              2. Billing, Renewals, Cancellation &amp; Refunds
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs">
              <li><strong>How you pay:</strong> Worldwide via Visa, Mastercard, Apple Pay, or Google Pay. In Egypt via local cards, Meeza, and mobile wallets.</li>
              <li><strong>Auto-renewal:</strong> Plans renew automatically each month or year unless you cancel first.</li>
              <li><strong>Taxes:</strong> Local VAT or sales tax may be added automatically at checkout depending on your country.</li>
              <li><strong>Easy cancellation:</strong> Cancel in one click anytime. You keep paid features until your paid period ends, then smoothly return to Free.</li>
              <li><strong>14-day refund:</strong> First-time buyers can ask for a full refund within <strong>14 days</strong> if it isn&apos;t the right fit.</li>
            </ul>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              3. Acceptable Use &amp; Legal Responsibility
            </h2>
            <p className="mt-2">
              You may use Inkpipe for legitimate personal, academic, freelance, and business workflows.
              You strictly agree <strong>not</strong> to use Inkpipe to:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              <li>Forge, alter, or falsify government IDs, financial statements, academic transcripts, or legal signatures.</li>
              <li>Process documents you do not own or lack authorization to modify.</li>
              <li>Abuse, reverse-engineer, scrape, or attempt to disrupt our APIs, payment webhooks, or shared infrastructure.</li>
              <li>Share illegal, malicious, or infringing text inside public recipe links.</li>
            </ul>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              4. Ownership of Your Documents &amp; Recipes
            </h2>
            <p className="mt-2">
              You retain <strong>100% ownership and copyright</strong> over all PDFs you process and
              any custom workflows you create. If you intentionally publish a recipe to the public
              community gallery, you grant Inkpipe a non-exclusive license to display and allow others
              to fork that recipe configuration.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              5. Backups &amp; Document Verification
            </h2>
            <p className="mt-2">
              Inkpipe processes PDFs in browser memory and does not overwrite your original files.
              However, because PDF specifications vary widely across software vendors, you should
              always visually inspect critical outputs (contracts, tax filings, exams, invoices)
              before distributing them.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              6. Account Suspension &amp; Termination
            </h2>
            <p className="mt-2">
              We reserve the right to suspend or terminate accounts that violate these Terms, commit
              payment fraud/chargeback abuse, or endanger the platform. You may delete your account at
              any time.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              7. Disclaimer of Warranties &amp; Limitation of Liability
            </h2>
            <p className="mt-2">
              Inkpipe is provided “as is.” While we work hard to keep everything fast and reliable,
              we can&apos;t promise zero downtime or guarantee it fits every legal rule in every country.
              The most we can ever be responsible for is the amount you paid us in the past 12 months
              (or $20 USD if you are on the Free plan).
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              8. Governing Law &amp; Contact
            </h2>
            <p className="mt-2">
              These Terms are governed by applicable laws in the Arab Republic of Egypt, without
              affecting mandatory consumer protections applicable in your country of residence. We aim
              to resolve all disputes informally and promptly first—reach us at{" "}
              <code>support@inkpipe.app</code>.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
