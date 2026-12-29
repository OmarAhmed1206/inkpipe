import Link from "next/link";
import { ShieldCheck, ArrowLeft, Lock, ServerOff, CreditCard, UserCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export default function PrivacyPage() {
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

        <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" /> Last updated: December 29, 2026 · Version 2.1
        </div>

        <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          This Privacy Policy explains how <strong>Inkpipe</strong> handles information for{" "}
          <strong>Free</strong>, <strong>Pro</strong>, and <strong>Team</strong> users. Our core
          architecture is built on <strong>privacy by design</strong>: your PDF documents are processed
          exclusively inside your browser and never uploaded to our servers—on any plan.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { icon: ServerOff, title: "0 KB Uploaded", desc: "PDFs never leave your device, Free or Paid." },
            { icon: CreditCard, title: "No Card Storage", desc: "Payments run safely on PayPal & Paymob." },
            { icon: UserCheck, title: "Full Control", desc: "Delete your account & cloud recipes anytime." },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="glass-panel rounded-2xl p-4">
                <Icon className="mb-2 h-4 w-4 text-teal-500" />
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">{c.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{c.desc}</div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              1. Document Processing &amp; Zero-Upload Guarantee
            </h2>
            <p className="mt-2">
              All PDF steps—splitting, merging, booklet imposition, 2-per-sheet layout, table of
              contents generation, stamping, black-out redaction, watermarks, page numbers, Bates IDs,
              rotating, metadata cleaning, renaming, and zipping—run <strong>right inside your own
              browser</strong>.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              <li>We never receive, store, scan, analyze, or sell your PDF files or their contents.</li>
              <li>This guarantee applies equally to Free, Pro, and Team subscribers.</li>
              <li>Original files on your computer remain untouched; processed copies are generated in memory only when you click Run.</li>
            </ul>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              2. Data Collected: Free Users vs. Paid &amp; Signed-In Users
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10">
                    <th className="py-2 pr-4 font-bold text-slate-900 dark:text-white">Category</th>
                    <th className="py-2 pr-4 font-bold text-slate-900 dark:text-white">Guest / Free Users</th>
                    <th className="py-2 font-bold text-slate-900 dark:text-white">Pro &amp; Team Subscribers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
                  <tr>
                    <td className="py-2 pr-4 font-semibold">PDF Files</td>
                    <td className="py-2 pr-4 text-emerald-600 dark:text-emerald-400">Never collected (local only)</td>
                    <td className="py-2 text-emerald-600 dark:text-emerald-400">Never collected (local only)</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-semibold">Saved Recipes</td>
                    <td className="py-2 pr-4">Saved in browser (or up to 3 in cloud if signed in)</td>
                    <td className="py-2">Unlimited cloud sync across devices &amp; 5-seat teams</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-semibold">Account Info</td>
                    <td className="py-2 pr-4">Optional (email + hashed password only if signed up)</td>
                    <td className="py-2">Verified email, display name, team role &amp; plan status</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-semibold">Usage Counters</td>
                    <td className="py-2 pr-4">Daily run count (5/day limit)</td>
                    <td className="py-2">Plan status &amp; team seat count</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-semibold">Payment Details</td>
                    <td className="py-2 pr-4">N/A</td>
                    <td className="py-2">Handled strictly by PayPal / Paymob; we never see your card number</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
              <Lock className="h-4 w-4 text-teal-500" />
              3. Payment Processing &amp; Infrastructure Partners
            </h2>
            <p className="mt-2">
              Inkpipe never sees or stores your card numbers, security codes, bank passwords, or
              mobile-wallet PINs. Payments are processed securely by{" "}
              <strong>PayPal</strong> (global USD) and <strong>Paymob</strong> (Egypt EGP).
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              <li>Every checkout page and API call is encrypted with HTTPS/TLS.</li>
              <li>We double-check cryptographic payment confirmations before upgrading any account.</li>
              <li>We use trusted cloud providers solely for app hosting and account data: <strong>Vercel</strong> (frontend), <strong>Render</strong> (API), <strong>Neon</strong> (PostgreSQL database), and <strong>Brevo / Resend</strong> (verification &amp; password-reset emails).</li>
            </ul>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              4. Browser Storage, External Assets &amp; Redaction Notice
            </h2>
            <p className="mt-2">
              We do not use invasive ad trackers or sell user data. Browser storage remembers your
              Light/Dark theme, local guest run counter, and saved recipes. During signup, we verify
              that your email domain can genuinely receive mail (blocking temporary burner domains)
              and keep minimal security audit logs (login/plan changes—never document contents).
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              <li>
                <strong>Local Worker &amp; Fonts:</strong> Inkpipe bundles its PDF.js worker (<code>/pdf.worker.min.mjs</code>) and Noto Unicode/Arabic fonts locally so PDF rendering never contacts third-party CDNs.
              </li>
              <li>
                <strong>OCR Language Data:</strong> When you explicitly run Local OCR, Tesseract.js downloads the selected language model (<code>.traineddata</code>) into your browser; your PDF bytes never leave your device.
              </li>
              <li>
                <strong>Visual Mask vs. Permanent Redaction:</strong> Default Visual Mask mode draws opaque boxes while keeping underlying vector text intact. Choose <em>Permanent Raster Burn-In</em> if you need underlying text destroyed.
              </li>
            </ul>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              5. Shareable Recipe Links &amp; Public Gallery
            </h2>
            <p className="mt-2">
              When you click <em>Share Link</em> or check <em>Public</em>, only your pipeline step
              definitions (node types and text settings) are shared—never your PDFs. Avoid putting
              private IDs or confidential text inside a stamp if you publish a recipe publicly.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              6. Data Retention, Deletion &amp; Your Privacy Rights
            </h2>
            <p className="mt-2">
              You can permanently delete your account anytime right from your{" "}
              <Link href="/account" className="font-bold text-teal-600 hover:underline dark:text-teal-300">
                Account Page
              </Link>
              , which immediately purges your profile and saved cloud recipes (billing ledger
              metadata may be kept only where required by tax law). Under GDPR, CCPA, and Egypt&apos;s
              Personal Data Protection Law No. 151 of 2020, you may request access, correction, or
              deletion at <code>omarahmed120607@gmail.com</code>.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
