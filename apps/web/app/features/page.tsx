"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Crown,
  Sparkles,
  CheckCircle2,
  Play,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { NODE_CATALOG, type NodeType } from "@/lib/recipes";

function FeatureVisual({ type }: { type: NodeType }) {
  switch (type) {
    case "merge":
      return (
        <div className="flex h-28 items-center justify-center gap-2 rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="flex flex-col gap-1">
            <div className="h-7 w-10 rounded border border-teal-500/40 bg-white p-1 text-[7px] font-bold text-teal-700 shadow-sm dark:bg-slate-800 dark:text-teal-300">PDF 1</div>
            <div className="h-7 w-10 rounded border border-indigo-500/40 bg-white p-1 text-[7px] font-bold text-indigo-700 shadow-sm dark:bg-slate-800 dark:text-indigo-300">PDF 2</div>
          </div>
          <ArrowRight className="h-4 w-4 text-teal-500" />
          <motion.div
            animate={{ y: [0, -2, 0] }}
            transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }}
            className="flex h-20 w-16 flex-col justify-between rounded-lg border border-violet-500/50 bg-white p-1.5 shadow-md dark:bg-slate-900"
          >
            <div className="h-2.5 rounded bg-teal-500/30" />
            <div className="h-2.5 rounded bg-indigo-500/30" />
            <div className="h-2.5 rounded bg-teal-500/30" />
            <div className="h-2.5 rounded bg-indigo-500/30" />
          </motion.div>
        </div>
      );
    case "split":
      return (
        <div className="flex h-28 items-center justify-center gap-2 rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="flex h-20 w-14 flex-col justify-between rounded-lg border border-slate-300 bg-white p-1.5 shadow-sm dark:border-white/15 dark:bg-slate-900">
            <div className="h-2 w-full rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-2 w-full rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-2 w-full rounded bg-slate-200 dark:bg-slate-700" />
          </div>
          <ArrowRight className="h-4 w-4 text-sky-500" />
          <motion.div
            animate={{ x: [0, 2, 0] }}
            transition={{ repeat: Infinity, duration: 2.2 }}
            className="flex gap-1.5"
          >
            {["P1", "P2", "P3"].map((p) => (
              <div
                key={p}
                className="flex h-16 w-10 items-center justify-center rounded-md border border-sky-500/40 bg-white text-[9px] font-black text-sky-600 shadow-sm dark:bg-slate-900 dark:text-sky-300"
              >
                {p}
              </div>
            ))}
          </motion.div>
        </div>
      );
    case "twoUp":
      return (
        <div className="flex h-28 items-center justify-center gap-2 rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="flex gap-1">
            <div className="h-12 w-9 rounded border border-slate-300 bg-white p-1 text-[7px] font-bold text-slate-500 dark:border-white/15 dark:bg-slate-900">S1</div>
            <div className="h-12 w-9 rounded border border-slate-300 bg-white p-1 text-[7px] font-bold text-slate-500 dark:border-white/15 dark:bg-slate-900">S2</div>
          </div>
          <ArrowRight className="h-4 w-4 text-emerald-500" />
          <div className="flex h-16 w-24 items-center justify-center gap-1 rounded-lg border border-emerald-500/50 bg-white p-1.5 shadow-md dark:bg-slate-900">
            <div className="h-full flex-1 rounded bg-emerald-500/15" />
            <div className="h-full w-px bg-slate-300 dark:bg-white/20" />
            <div className="h-full flex-1 rounded bg-emerald-500/15" />
          </div>
        </div>
      );
    case "booklet":
      return (
        <div className="flex h-28 items-center justify-center gap-2 rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <motion.div
            animate={{ rotateY: [0, 14, 0] }}
            transition={{ repeat: Infinity, duration: 2.8, ease: "easeInOut" }}
            className="flex h-16 w-24 items-center gap-1 rounded-lg border border-cyan-500/50 bg-white p-1.5 shadow-md dark:bg-slate-900"
          >
            <div className="flex h-full flex-1 items-center justify-center rounded bg-cyan-500/15 text-[8px] font-black text-cyan-700 dark:text-cyan-300">P4</div>
            <div className="h-full w-px border-l border-dashed border-cyan-400" />
            <div className="flex h-full flex-1 items-center justify-center rounded bg-cyan-500/15 text-[8px] font-black text-cyan-700 dark:text-cyan-300">P1</div>
          </motion.div>
        </div>
      );
    case "toc":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="w-36 rounded-lg border border-violet-500/40 bg-white p-2.5 shadow-md dark:bg-slate-900">
            <div className="mb-1.5 h-1.5 w-20 rounded bg-violet-500" />
            <div className="flex justify-between text-[7.5px] font-bold text-slate-600 dark:text-slate-300">
              <span>01. Intro</span><span className="text-violet-500">p.2</span>
            </div>
            <div className="mt-1 flex justify-between text-[7.5px] font-bold text-slate-600 dark:text-slate-300">
              <span>02. Finance</span><span className="text-violet-500">p.5</span>
            </div>
          </div>
        </div>
      );
    case "coverPage":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="relative flex h-22 h-[86px] w-16 flex-col justify-center overflow-hidden rounded-lg border border-teal-500/40 bg-white p-2.5 pl-4 shadow-md dark:bg-slate-900">
            <div className="absolute inset-y-0 left-0 w-2 bg-teal-500" />
            <div className="h-1.5 w-8 rounded bg-slate-800 dark:bg-white" />
            <div className="mt-1 h-1 w-10 rounded bg-slate-300 dark:bg-slate-600" />
          </div>
        </div>
      );
    case "stamp":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="relative h-20 w-28 rounded-lg border border-slate-300 bg-white p-2 shadow-sm dark:border-white/15 dark:bg-slate-900">
            <div className="space-y-1">
              <div className="h-1.5 w-14 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-1.5 w-20 rounded bg-slate-100 dark:bg-slate-800" />
            </div>
            <motion.div
              animate={{ scale: [1, 1.07, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="absolute bottom-2 right-2 rounded border border-dashed border-amber-500 bg-amber-500/15 px-1.5 py-0.5 text-[8px] font-black text-amber-600 dark:text-amber-300"
            >
              APPROVED
            </motion.div>
          </div>
        </div>
      );
    case "redact":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="relative h-20 w-28 rounded-lg border border-slate-300 bg-white p-2.5 shadow-sm dark:border-white/15 dark:bg-slate-900">
            <div className="h-1.5 w-16 rounded bg-slate-200 dark:bg-slate-700" />
            <motion.div
              animate={{ width: ["40%", "80%", "80%"] }}
              transition={{ repeat: Infinity, duration: 2.5 }}
              className="mt-2.5 h-3.5 rounded-sm bg-slate-950 dark:bg-black dark:ring-1 dark:ring-amber-400/60"
            />
            <div className="mt-2.5 h-1.5 w-12 rounded bg-slate-200 dark:bg-slate-700" />
          </div>
        </div>
      );
    case "watermark":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="relative flex h-20 w-28 items-center justify-center overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm dark:border-white/15 dark:bg-slate-900">
            <span className="-rotate-25 -rotate-[25deg] text-[10px] font-black tracking-widest text-rose-500/45">
              CONFIDENTIAL
            </span>
          </div>
        </div>
      );
    case "batesNumber":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="relative h-20 w-28 rounded-lg border border-slate-300 bg-white p-2 shadow-sm dark:border-white/15 dark:bg-slate-900">
            <span className="absolute right-2 top-2 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[8px] font-black text-amber-700 dark:text-amber-300">
              EXH-0001
            </span>
            <div className="mt-6 space-y-1">
              <div className="h-1.5 w-20 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-1.5 w-14 rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          </div>
        </div>
      );
    case "pageNumbers":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="relative flex h-20 w-28 flex-col justify-between rounded-lg border border-slate-300 bg-white p-2 shadow-sm dark:border-white/15 dark:bg-slate-900">
            <div className="space-y-1">
              <div className="h-1.5 w-16 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-1.5 w-20 rounded bg-slate-100 dark:bg-slate-800" />
            </div>
            <div className="text-center text-[7.5px] font-bold text-sky-600 dark:text-sky-300">
              Page 1 of 4
            </div>
          </div>
        </div>
      );
    case "reorder":
      return (
        <div className="flex h-28 items-center justify-center gap-2 rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <span className="rounded bg-white px-2 py-1 font-mono text-[9px] font-bold text-slate-500 shadow-sm dark:bg-slate-900">3, 2, 1</span>
          <ArrowRight className="h-4 w-4 text-orange-500" />
          <span className="rounded border border-orange-500/40 bg-white px-2 py-1 font-mono text-[9px] font-black text-orange-600 shadow-sm dark:bg-slate-900 dark:text-orange-300">1, 2, 3</span>
        </div>
      );
    case "filter":
      return (
        <div className="flex h-28 items-center justify-center gap-1.5 rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          {["1", "2", "3"].map((n, idx) => (
            <div
              key={n}
              className={`flex h-14 w-9 items-center justify-center rounded-md border text-[9px] font-black ${
                idx === 1
                  ? "border-dashed border-slate-300 opacity-35 dark:border-white/20"
                  : "border-teal-500/50 bg-white text-teal-600 shadow-sm dark:bg-slate-900 dark:text-teal-300"
              }`}
            >
              P{n}
            </div>
          ))}
        </div>
      );
    case "rotate":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <motion.div
            animate={{ rotate: [0, 90, 90, 0] }}
            transition={{ repeat: Infinity, duration: 3.2, ease: "easeInOut" }}
            className="flex h-14 w-10 items-center justify-center rounded-md border border-orange-500/50 bg-white text-[9px] font-black text-orange-600 shadow-sm dark:bg-slate-900 dark:text-orange-300"
          >
            TOP ↑
          </motion.div>
        </div>
      );
    case "metadata":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="rounded-xl border border-emerald-500/40 bg-white px-3 py-2 text-center shadow-sm dark:bg-slate-900">
            <div className="text-[8px] line-through text-rose-400">Author: PC-USER-99</div>
            <div className="mt-0.5 flex items-center justify-center gap-1 text-[9px] font-black text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Metadata Erased
            </div>
          </div>
        </div>
      );
    case "rename":
      return (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-slate-100/90 px-3 dark:bg-black/30">
          <div className="space-y-1 text-center">
            <div className="font-mono text-[8px] text-slate-400 line-through">scan_00492.pdf</div>
            <div className="rounded-full border border-pink-500/40 bg-white px-2.5 py-1 font-mono text-[8.5px] font-bold text-pink-600 shadow-sm dark:bg-slate-900 dark:text-pink-300">
              2026-12-29_01_Acme.pdf
            </div>
          </div>
        </div>
      );
  }
}

export default function FeaturesPage() {
  const [tier, setTier] = useState<"all" | "free" | "pro">("all");

  const visible = NODE_CATALOG.filter((n) => tier === "all" || n.tier === tier);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3.5 py-1 text-xs font-bold text-teal-700 dark:text-teal-300">
            <Sparkles className="h-3.5 w-3.5" /> All 16 Local PDF Blocks Explained
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            Every tool,{" "}
            <span className="bg-gradient-to-r from-teal-500 to-emerald-400 bg-clip-text text-transparent">
              visually explained.
            </span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            See exactly what each block does to your pages before you even open Studio—and launch any
            tool in one click.
          </p>

          <div className="mt-6 inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
            {(
              [
                ["all", `All Tools (${NODE_CATALOG.length})`],
                ["free", "Free Plan Tools"],
                ["pro", "Pro Automation Tools"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTier(id)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  tier === id
                    ? "bg-teal-600 text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Feature Cards */}
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((meta, i) => (
            <motion.div
              key={meta.type}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.3, delay: (i % 3) * 0.05 }}
              className="glass-panel flex flex-col justify-between rounded-3xl p-5"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-black text-slate-900 dark:text-white">
                    {meta.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      meta.tier === "pro"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {meta.tier === "pro" && <Crown className="h-2.5 w-2.5" />}
                    {meta.tier}
                  </span>
                </div>

                {/* Live Animated Visual Example */}
                <FeatureVisual type={meta.type} />

                <p className="mt-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {meta.friendlyExplanation}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 dark:border-white/10">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  {meta.allowMultiple ? "Repeatable" : "Single Step"}
                </span>
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-teal-600 hover:underline dark:text-teal-300"
                >
                  <Play className="h-3 w-3 fill-current" /> Try in Studio
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
