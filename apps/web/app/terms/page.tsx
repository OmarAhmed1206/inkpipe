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
          <FileText className="h-3.5 w-3.5" /> Effective: December 29, 2026 · Version 2.1
        </div>

        <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Terms &amp; Conditions
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Please read these Terms &amp; Conditions carefully before using <strong>Inkpipe</strong>.
          By accessing the website, studio, or upgrading to a Pro or Team plan, you agree to these terms.
        </p>

        <div className="mt-8 space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              1. Service Tiers (Free, Pro &amp; Team)
            </h2>
            <p className="mt-2">
              Inkpipe offers a permanently free tier (up to 5 PDFs per batch, 5 runs per day, and 3
              cloud-saved recipes), alongside paid <strong>Pro</strong> and <strong>Team</strong> plans
              that unlock Pro automation tools, unlimited daily runs, 250-file batches, unlimited cloud
              recipes, and 5-seat team sharing.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              2. Payments, Billing Cycles &amp; 14-Day Refund Policy
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs">
              <li><strong>How you pay:</strong> Globally in USD via <strong>PayPal</strong> (PayPal balance, bank, or Visa/Mastercard), and locally in EGP via <strong>Paymob</strong> (Egyptian cards, Meeza, mobile wallets, and InstaPay).</li>
              <li><strong>Billing Cycle:</strong> Paid plans are billed for the monthly or yearly cycle you select at checkout. When a paid period ends or is cancelled, your account returns smoothly to the Free tier.</li>
              <li><strong>Verified Email Required:</strong> You must verify your email address before upgrading so receipts and account notices can be delivered reliably.</li>
              <li><strong>14-Day Refund Guarantee:</strong> First-time Pro or Team buyers may request a full refund within <strong>14 days</strong> of purchase by emailing <code>omarahmed120607@gmail.com</code> with your order email.</li>
            </ul>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              3. Acceptable Use &amp; Legal Responsibility
            </h2>
            <p className="mt-2">
              You may use Inkpipe for personal, academic, freelance, and business workflows.
              You strictly agree <strong>not</strong> to use Inkpipe to:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              <li>Forge, alter, or falsify government IDs, financial statements, academic transcripts, or legal signatures.</li>
              <li>Process documents you do not own or lack authorization to modify.</li>
              <li>Abuse, scrape, bypass usage limits, or attempt to disrupt our APIs or payment webhooks.</li>
              <li>Publish illegal, malicious, or infringing text inside public community recipes.</li>
            </ul>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              4. Ownership of Your Documents &amp; Recipes
            </h2>
            <p className="mt-2">
              You retain <strong>100% ownership and copyright</strong> over all PDFs you process and
              any custom workflows you create. If you intentionally publish a recipe to the public
              community gallery, you grant Inkpipe permission to display and allow others to fork that
              recipe configuration.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              5. Backups &amp; Document Verification
            </h2>
            <p className="mt-2">
              Inkpipe processes PDFs in browser memory and never overwrites your original files.
              Still, because PDF files vary across software vendors, always visually inspect critical
              outputs (legal contracts, invoices, exams, redacted files) before sending them out.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              6. Account Suspension, Warranty &amp; Liability
            </h2>
            <p className="mt-2">
              We may suspend accounts that violate these Terms or commit payment/chargeback fraud.
              Inkpipe is provided “as is” without warranties of uninterrupted uptime. To the maximum
              extent allowed by law, our total liability is limited to the amount you paid Inkpipe in
              the past 12 months (or $20 USD on the Free plan).
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              7. Governing Law &amp; Contact
            </h2>
            <p className="mt-2">
              These Terms are governed by applicable laws in the Arab Republic of Egypt, without
              affecting mandatory consumer protections in your country of residence. For support or
              refund requests, contact <code>omarahmed120607@gmail.com</code>.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
