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
          <ShieldCheck className="h-3.5 w-3.5" /> Last updated: December 24, 2026 · Version 2.0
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

        {/* Quick trust strip */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { icon: ServerOff, title: "0 KB Uploaded", desc: "PDFs never leave your device, Free or Paid." },
            { icon: CreditCard, title: "No Card Storage", desc: "Payments run safely on trusted checkout providers." },
            { icon: UserCheck, title: "You Control Data", desc: "Export or delete your account anytime." },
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
              1. Document Processing &amp; Zero-Upload Architecture
            </h2>
            <p className="mt-2">
              All PDF steps—selecting pages, stamping text, watermarks, page numbers, rotating,
              removing hidden info, merging, renaming, and zipping—run <strong>right inside your own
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
              2. Data Collected: Free Users vs. Paid Users
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10">
                    <th className="py-2 pr-4 font-bold text-slate-900 dark:text-white">Category</th>
                    <th className="py-2 pr-4 font-bold text-slate-900 dark:text-white">Free Users</th>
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
                    <td className="py-2 pr-4">Saved privately in your browser</td>
                    <td className="py-2">Optionally synced online so you can use them on any device</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-semibold">Account Info</td>
                    <td className="py-2 pr-4">None required</td>
                    <td className="py-2">Email, display name, team role &amp; plan status</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-semibold">Payment Details</td>
                    <td className="py-2 pr-4">N/A</td>
                    <td className="py-2">Handled only by our payment provider; we never see your card number</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-semibold">Saved Stamps/Logos</td>
                    <td className="py-2 pr-4">Local only</td>
                    <td className="py-2">Optional private storage for your logos &amp; signatures</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
              <Lock className="h-4 w-4 text-teal-500" />
              3. Payment Processing &amp; Financial Security
            </h2>
            <p className="mt-2">
              Inkpipe never sees or stores your card numbers, security codes, bank passwords, or
              wallet PINs. Payments are handled securely by trusted providers (<strong>LemonSqueezy / Stripe</strong>{" "}
              worldwide and <strong>Paymob</strong> in Egypt).
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              <li>Every checkout page is locked and encrypted (HTTPS).</li>
              <li>We automatically double-check every payment confirmation with the provider before turning on your plan.</li>
              <li>We only receive basic receipt info (like plan name, renewal date, and country for tax rules).</li>
            </ul>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              4. Cookies, Local Storage &amp; Analytics
            </h2>
            <p className="mt-2">
              We avoid intrusive advertising trackers and third-party ad cookies. Inkpipe uses essential
              browser storage solely to remember your theme preference (Light/Dark), whether you dismissed
              the welcome guide, and any recipes you save locally. If lightweight privacy-friendly analytics
              are enabled in production, they measure aggregate page counts without recording document names
              or personally identifiable file data.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              5. Shareable Recipe Links
            </h2>
            <p className="mt-2">
              When you click <em>Share Link</em>, only your pipeline step definitions (node types, labels,
              and layout parameters) are encoded into the link. Never include confidential passwords,
              personal IDs, or private text inside a stamp node if you plan to share that recipe publicly.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              6. Data Retention, Security &amp; Deletion
            </h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              <li><strong>Local Data:</strong> Remains on your device until you clear your browser storage.</li>
              <li><strong>Account &amp; Synced Recipes:</strong> Retained only while your account is active. Deleting your account permanently purges your recipes and synced stamp assets within 30 days.</li>
              <li><strong>Billing Records:</strong> Invoice metadata may be retained as required by applicable tax and accounting regulations.</li>
              <li><strong>Security Measures:</strong> Encrypted connections (HTTPS), strict access controls, hashed credentials/magic links, and signed temporary URLs for any optional Pro brand assets.</li>
            </ul>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              7. Your Privacy Rights
            </h2>
            <p className="mt-2">
              Depending on where you live (including rights under the GDPR, CCPA, and Egypt&apos;s
              Personal Data Protection Law No. 151 of 2020), you have the right to access, correct,
              export, or permanently delete your account data, as well as withdraw consent for optional
              communications at any time.
            </p>
          </section>

          <section className="glass-panel rounded-2xl p-6">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              8. Children&apos;s Privacy &amp; Policy Updates
            </h2>
            <p className="mt-2">
              Inkpipe accounts and paid subscriptions are intended for users aged 16+ (or the age of
              digital consent in your jurisdiction). We may update this Privacy Policy as new features
              (such as cloud accounts or team libraries) launch; material updates will be posted clearly
              with a new effective date.
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Questions or deletion requests? Contact us at <code>privacy@inkpipe.app</code>.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
