"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Check,
  ShieldCheck,
  CreditCard,
  Sparkles,
  Lock,
  ArrowRight,
  HelpCircle,
  Wallet,
  Globe,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CommandPalette } from "@/components/CommandPalette";

export default function PricingPage() {
  const [billing, setBilling] = useState<"monthly" | "yearly">("yearly");
  const [paletteOpen, setPaletteOpen] = useState(false);

  const plans = [
    {
      id: "free",
      name: "Free",
      tagline: "Great for occasional everyday PDF cleanups.",
      price: "$0",
      egp: "0 EGP forever",
      period: "forever",
      highlight: false,
      cta: "Launch Studio Free",
      href: "/studio",
      features: [
        "100% browser-local (0 KB uploaded)",
        "All 8 core PDF pipeline blocks",
        "Up to 5 PDFs per batch run",
        "Up to 5 pipeline runs per day",
        "Up to 3 cloud-saved recipes",
        "Zero ads & zero watermarks",
      ],
    },
    {
      id: "pro",
      name: "Pro",
      tagline: "Built for freelancers, students, HR & daily power users.",
      price: billing === "yearly" ? "$4" : "$6",
      egp: billing === "yearly" ? "~120 EGP/mo (billed yearly)" : "~149 EGP/mo",
      period: "/ month",
      highlight: true,
      badge: "Most Popular",
      cta: "Get Pro (14-Day Refund)",
      href: "/account?upgrade=pro",
      features: [
        "Everything in Free, plus:",
        "Unlimited daily pipeline runs",
        "Big batches: up to 250 PDFs at once",
        "Unlimited cloud-synced recipes",
        "Save your own logos, stamps & signatures",
        "Permanent black-out hiding (coming in V2)",
      ],
    },
    {
      id: "team",
      name: "Team",
      tagline: "One bill so up to 5 people share the exact same setup.",
      price: billing === "yearly" ? "$15" : "$19",
      egp: billing === "yearly" ? "~450 EGP/mo (5 people)" : "~599 EGP/mo (5 people)",
      period: "/ month",
      highlight: false,
      cta: "Get Team (5 People)",
      href: "/account?upgrade=team",
      features: [
        "Pro benefits for 1 owner + 4 teammates",
        "One shared library of team recipes",
        "Invite teammates before they even sign up",
        "Add or remove teammates anytime",
        "Priority email help when you need it",
        "One simple monthly or yearly bill",
      ],
    },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar onOpenPalette={() => setPaletteOpen(true)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3.5 py-1 text-xs font-bold text-teal-700 dark:text-teal-300">
            <Sparkles className="h-3.5 w-3.5" /> Simple, honest pricing · Zero hidden fees
          </div>
          <h1 className="text-4xl font-black tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            Free for quick jobs.{" "}
            <span className="bg-gradient-to-r from-teal-500 to-emerald-400 bg-clip-text text-transparent">
              Pro for daily speed.
            </span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Your files stay 100% private on your computer on <strong>every plan</strong>—paid plans
            unlock unlimited daily runs, large batches, cloud sync, and 5-person teams.
          </p>

          <div className="mt-7 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-slate-900">
            <button
              onClick={() => setBilling("monthly")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                billing === "monthly"
                  ? "bg-teal-600 text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBilling("yearly")}
              className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                billing === "yearly"
                  ? "bg-teal-600 text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Yearly
              <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-600 dark:text-amber-300">
                Save 33%
              </span>
            </button>
          </div>
        </div>

        {/* Plan Cards */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {plans.map((p) => (
            <div
              key={p.id}
              className={`relative flex flex-col justify-between rounded-3xl border p-6 transition ${
                p.highlight
                  ? "border-teal-500 bg-gradient-to-b from-teal-500/10 via-white to-white shadow-2xl shadow-teal-500/15 dark:via-[#0b1b1d] dark:to-[#081314]"
                  : "glass-panel"
              }`}
            >
              {p.badge && (
                <div className="absolute -top-3 right-6 rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                  {p.badge}
                </div>
              )}

              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{p.name}</h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{p.tagline}</p>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
                    {p.price}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">{p.period}</span>
                </div>
                <div className="mt-1 text-[11px] font-semibold text-teal-600 dark:text-teal-300">
                  {p.egp}
                </div>

                <ul className="mt-6 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={p.href}
                className={`mt-7 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
                  p.highlight
                    ? "bg-gradient-to-r from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-500/25 hover:brightness-110"
                    : "border border-slate-300 bg-white text-slate-900 hover:border-teal-500/50 dark:border-white/15 dark:bg-white/5 dark:text-white"
                }`}
              >
                {p.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>

        {/* Payment Methods Showcase */}
        <section className="mt-14">
          <h2 className="mb-4 text-center text-lg font-black text-slate-900 dark:text-white">
            Supported Payment Methods
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: Wallet,
                title: "PayPal (Global USD)",
                desc: "Pay safely with your PayPal balance, linked bank account, or card—zero card numbers shared with Inkpipe.",
              },
              {
                icon: Globe,
                title: "Cards & Wallets (LemonSqueezy)",
                desc: "Instant checkout with Visa, Mastercard, Apple Pay, Google Pay, and automated global VAT invoices.",
              },
              {
                icon: CreditCard,
                title: "Egypt Local Pay (Paymob)",
                desc: "Pay in EGP with Egyptian Visa/Mastercard, Meeza, Vodafone Cash, Orange Cash, or InstaPay.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="glass-panel rounded-2xl p-5">
                  <Icon className="mb-2.5 h-5 w-5 text-teal-500" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="glass-panel flex items-start gap-3 rounded-2xl p-5">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Safe Checkout &amp; Verified Accounts
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Every upgrade requires a verified email and runs on encrypted checkout pages with
                cryptographically signed payment confirmations.
              </p>
            </div>
          </div>
          <div className="glass-panel flex items-start gap-3 rounded-2xl p-5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Cancel Anytime · 14-Day Refund
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                No lock-in. Cancel in one click whenever you want, and first-time buyers get 14
                days to request a full refund.
              </p>
            </div>
          </div>
        </section>

        <div className="mt-8 flex items-center justify-center gap-2 text-center text-xs text-slate-500 dark:text-slate-400">
          <HelpCircle className="h-3.5 w-3.5 text-teal-500" />
          <span>
            Ready to test or upgrade? Visit your{" "}
            <Link href="/account" className="font-bold text-teal-600 hover:underline dark:text-teal-300">
              Account &amp; Billing Page
            </Link>{" "}
            or read our{" "}
            <Link href="/privacy" className="font-bold text-teal-600 hover:underline dark:text-teal-300">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/terms" className="font-bold text-teal-600 hover:underline dark:text-teal-300">
              Terms
            </Link>
            .
          </span>
        </div>
      </main>
      <Footer />
    </div>
  );
}
