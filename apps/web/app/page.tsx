"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, AnimatePresence, useScroll, useSpring } from "framer-motion";
import {
  ArrowRight,
  ShieldCheck,
  Stamp,
  Droplets,
  Hash,
  Tag,
  Sparkles,
  Check,
  Play,
  Layers,
  Zap,
  Lock,
  Repeat,
  Combine,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PRESET_RECIPES, MICRO_TOOLS } from "@/lib/recipes";

const DEMO_STEPS = [
  { id: "stamp", label: "Stamp Approval", icon: Stamp, color: "#f59e0b" },
  { id: "watermark", label: "Add Watermark", icon: Droplets, color: "#6366f1" },
  { id: "numbers", label: "Number Pages", icon: Hash, color: "#0284c7" },
  { id: "rename", label: "Smart Rename", icon: Tag, color: "#ec4899" },
];

export default function HomePage() {
  const [active, setActive] = useState<string[]>(["stamp", "numbers", "rename"]);
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 28 });

  const toggle = (id: string) =>
    setActive((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  return (
    <div className="min-h-screen flex flex-col">
      <motion.div
        style={{ scaleX: smoothProgress, transformOrigin: "0% 50%" }}
        className="fixed inset-x-0 top-0 z-50 h-[2.5px] bg-gradient-to-r from-teal-400 via-emerald-400 to-amber-400"
      />

      <Navbar />

      {/* Minimalist Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/70 dark:border-white/[0.07]">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-[480px] w-[860px] -translate-x-1/2 rounded-full bg-gradient-to-r from-teal-500/20 via-emerald-400/15 to-amber-400/10 blur-3xl" />

        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          {/* Left Copy */}
          <div className="lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3.5 py-1 text-xs font-bold text-teal-700 dark:text-teal-300"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Local-First Document Automation Studio · Your documents. Your workflow. Your control.
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.05 }}
              className="text-4xl font-black tracking-tight text-slate-900 sm:text-5xl lg:text-[50px] lg:leading-[1.06] dark:text-white"
            >
              Stop processing documents.{" "}
              <span className="bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
                Start automating them.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="mt-5 max-w-lg text-base leading-relaxed text-slate-600 dark:text-slate-300"
            >
              Build reusable document workflows, process files in batches, and verify your results.
              All while keeping your documents under your control.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15 }}
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <Link
                href="/studio"
                className="group flex items-center gap-2 rounded-full bg-gradient-to-r from-teal-500 to-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-xl shadow-teal-500/25 transition hover:brightness-110"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Open Studio
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/recipes"
                className="rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 transition hover:border-teal-500/50 dark:border-white/15 dark:bg-white/5 dark:text-white"
              >
                Browse Recipes
              </Link>
            </motion.div>
          </div>

          {/* Right Live Progressive Paper Builder */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.12 }}
            className="lg:col-span-6"
          >
            <div className="studio-grid rounded-3xl border border-slate-200/80 bg-white/80 p-5 shadow-2xl shadow-slate-900/10 backdrop-blur-xl dark:border-white/10 dark:bg-[#091517]/90 dark:shadow-black/40">
              <div className="mb-4 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-600 dark:text-slate-300">
                  <Sparkles className="h-3.5 w-3.5 text-teal-500" />
                  Tap a step — watch the page build live
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                  {active.length} active
                </span>
              </div>

              <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-2">
                {/* Interactive Step Switches */}
                <div className="space-y-2">
                  {DEMO_STEPS.map((s) => {
                    const Icon = s.icon;
                    const on = active.includes(s.id);
                    return (
                      <motion.button
                        key={s.id}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => toggle(s.id)}
                        className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition ${
                          on
                            ? "border-teal-500/50 bg-teal-500/10 shadow-sm"
                            : "border-slate-200 bg-white/60 opacity-60 hover:opacity-90 dark:border-white/10 dark:bg-white/[0.03]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
                            style={{ backgroundColor: s.color }}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {s.label}
                          </span>
                        </div>
                        <div
                          className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${
                            on
                              ? "border-teal-500 bg-teal-500 text-white"
                              : "border-slate-300 dark:border-white/20"
                          }`}
                        >
                          {on && <Check className="h-3 w-3" />}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Live Animated Mini A4 Sheet */}
                <div className="flex flex-col items-center">
                  <div className="relative aspect-[210/297] w-full max-w-[185px] overflow-hidden rounded-xl border border-slate-300 bg-white p-3.5 text-slate-800 shadow-lg dark:border-white/20">
                    <div className="mb-2.5 rounded border-l-2 border-teal-500 bg-teal-50 p-1.5">
                      <div className="text-[8px] font-black">INVOICE #2041</div>
                      <div className="text-[6px] text-slate-500">Acme Creative</div>
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 w-11/12 rounded bg-slate-200" />
                      <div className="h-1.5 w-full rounded bg-slate-200" />
                      <div className="h-1.5 w-3/4 rounded bg-slate-200" />
                    </div>
                    <div className="mt-3 space-y-1 rounded border border-slate-100 p-1.5">
                      <div className="h-1 w-full rounded bg-slate-100" />
                      <div className="h-1 w-4/5 rounded bg-slate-100" />
                    </div>

                    <AnimatePresence>
                      {active.includes("watermark") && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 0.16, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          className="pointer-events-none absolute inset-0 flex items-center justify-center"
                        >
                          <span className="-rotate-45 text-lg font-black tracking-widest text-rose-600">
                            CONFIDENTIAL
                          </span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <AnimatePresence>
                      {active.includes("stamp") && (
                        <motion.div
                          initial={{ opacity: 0, y: -6, scale: 0.85 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.85 }}
                          className="absolute right-3 top-3 rounded border border-dashed border-amber-600 bg-amber-50/90 px-1.5 py-0.5 text-[7px] font-black text-amber-700"
                        >
                          APPROVED
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <AnimatePresence>
                      {active.includes("numbers") && (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 6 }}
                          className="absolute inset-x-0 bottom-2 text-center text-[6.5px] font-semibold text-slate-400"
                        >
                          Page 1 of 2
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <motion.div
                    layout
                    className="mt-2.5 rounded-full bg-slate-900 px-3 py-1 font-mono text-[10px] font-bold text-emerald-300 dark:bg-white/10"
                  >
                    {active.includes("rename")
                      ? "INV_2026-12-25_01.pdf"
                      : "Invoice_2041.pdf"}
                  </motion.div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 3 Simple Steps */}
      <section className="mx-auto w-full max-w-[1280px] px-4 py-16 sm:px-6">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Built to feel effortless
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Three quiet steps—zero ads, zero waiting, zero uploads.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              icon: Layers,
              step: "01",
              title: "Drop your PDFs",
              desc: "Files open straight in browser memory. Nothing ever travels to a server.",
            },
            {
              icon: Zap,
              step: "02",
              title: "Add & adjust steps live",
              desc: "Each step expands right in place while your live A4 page updates in real time.",
            },
            {
              icon: ShieldCheck,
              step: "03",
              title: "Export & reuse anytime",
              desc: "Download a clean PDF or ZIP in milliseconds, or save the recipe for next week.",
            },
          ].map((c, i) => {
            const Icon = c.icon;
            return (
              <motion.div
                key={c.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.35, delay: i * 0.08 }}
                className="glass-panel rounded-3xl p-6 transition hover:-translate-y-1 hover:border-teal-500/40"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-black text-slate-300 dark:text-slate-600">
                    {c.step}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {c.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {c.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Why Choose Us — Highlighted Showcase */}
      <section className="mx-auto w-full max-w-[1280px] px-4 pb-16 sm:px-6">
        <div className="relative overflow-hidden rounded-[2rem] border-2 border-teal-500/35 bg-gradient-to-br from-teal-500/[0.09] via-white/85 to-emerald-500/[0.09] p-6 shadow-2xl shadow-teal-950/10 sm:p-10 dark:border-teal-400/30 dark:from-teal-500/[0.14] dark:via-slate-900/80 dark:to-emerald-500/[0.12] dark:shadow-teal-950/40">
          {/* Ambient highlight glows */}
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-teal-400/20 blur-3xl dark:bg-teal-400/15" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl dark:bg-emerald-400/15" />

          <div className="relative mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/15 px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-teal-700 shadow-sm dark:text-teal-300">
                <Sparkles className="h-3.5 w-3.5" /> Why Choose Inkpipe
              </span>
              <h2 className="mt-3 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Not another slow PDF button grid.
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Other websites force you to upload private documents, click 5 separate tools one by one,
                and pay just to do basic jobs. Inkpipe replaces repetitive manual work with{" "}
                <strong className="text-slate-900 dark:text-white">one private, reusable flow</strong>.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Link
                href="/features"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white/80 px-4 py-2 text-xs font-extrabold text-slate-800 transition hover:border-teal-500/50 hover:text-teal-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:text-teal-300"
              >
                Explore 16 Tools
              </Link>
              <Link
                href="/studio"
                className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-5 py-2 text-xs font-extrabold text-white shadow-md shadow-teal-600/25 transition hover:bg-teal-500"
              >
                Try It Live <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="relative grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Lock,
                title: "0 KB Ever Uploaded",
                badge: "True Privacy",
                accent: "from-emerald-500/20 to-teal-500/10 text-emerald-700 dark:text-emerald-300",
                desc: "Contracts, IDs, and invoices stay inside your browser RAM. Even if our servers go offline, your PDFs never leave your PC.",
              },
              {
                icon: Combine,
                title: "Smart Merging & Booklets",
                badge: "Zero Manual Labor",
                accent: "from-teal-500/20 to-cyan-500/10 text-teal-700 dark:text-teal-300",
                desc: "Interleave front & back scans 1-by-1, pair odd/even pages, or turn notes into foldable booklets—impossible in Word.",
              },
              {
                icon: Repeat,
                title: "One Flow, Infinite Reuse",
                badge: "Save Hours",
                accent: "from-amber-500/20 to-orange-500/10 text-amber-700 dark:text-amber-300",
                desc: "Build your sequence once (Cover Sheet → Bates IDs → Stamp → Rename), save it, or share a 1-click recipe link with your team.",
              },
              {
                icon: Sparkles,
                title: "Auto Index & Black-Out",
                badge: "Pro Grade",
                accent: "from-indigo-500/20 to-purple-500/10 text-indigo-700 dark:text-indigo-300",
                desc: "Generate a full Table of Contents across 10 merged PDFs or drop black-out redaction boxes right on the live A4 preview.",
              },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: i * 0.06 }}
                  className="group rounded-3xl border border-slate-200/80 bg-white/85 p-5 shadow-sm transition hover:-translate-y-1 hover:border-teal-500/50 hover:shadow-lg dark:border-white/10 dark:bg-slate-900/75 dark:hover:border-teal-400/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${item.accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full bg-teal-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-sm font-extrabold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>

          {/* Quick Side-by-Side Comparison Strip */}
          <div className="relative mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-teal-500/20 bg-white/60 p-4 sm:grid-cols-3 dark:border-white/10 dark:bg-slate-950/50">
            {[
              {
                bad: "Upload private PDFs to servers",
                good: "0 KB uploaded — 100% browser RAM",
              },
              {
                bad: "Click 5 separate tools manually",
                good: "Chain up to 16 steps in 1 flow",
              },
              {
                bad: "Basic splits locked behind paywalls",
                good: "11 Free tools + Pro automation",
              },
            ].map((row) => (
              <div key={row.good} className="flex flex-col gap-1 text-xs">
                <div className="flex items-center gap-1.5 text-slate-400 line-through dark:text-slate-500">
                  <X className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span>{row.bad}</span>
                </div>
                <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-emerald-300">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>{row.good}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Starter Recipes */}
      <section className="mx-auto w-full max-w-[1280px] px-4 pb-16 sm:px-6">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Ready-Made Flows
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Start from a popular template and customize any step.
            </p>
          </div>
          <Link
            href="/recipes"
            className="text-xs font-bold text-teal-600 hover:underline dark:text-teal-300"
          >
            All recipes →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {PRESET_RECIPES.slice(0, 3).map((r) => (
            <Link
              key={r.id}
              href={`/studio?preset=${r.id}`}
              className="group glass-panel flex flex-col justify-between rounded-3xl p-5 transition hover:-translate-y-1 hover:border-teal-500/50"
            >
              <div>
                <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-teal-700 dark:text-teal-300">
                  {r.category}
                </span>
                <h3 className="mt-3 text-base font-extrabold text-slate-900 group-hover:text-teal-600 dark:text-white dark:group-hover:text-teal-300">
                  {r.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {r.description}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 text-xs font-bold text-teal-600 dark:border-white/10 dark:text-teal-300">
                <span>{r.nodes.length} steps</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>

        {/* Clean compact SEO quick-tools pills */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 text-xs font-bold text-slate-400">Quick tools:</span>
          {MICRO_TOOLS.map((t) => (
            <Link
              key={t.slug}
              href={`/tools/${t.slug}`}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-500/50 hover:text-teal-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:text-teal-300"
            >
              {t.keyword}
            </Link>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
}
