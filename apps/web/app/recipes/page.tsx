"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Search,
  ArrowRight,
  Bookmark,
  Layers,
  Globe,
  GitFork,
  Clock,
  Lock,
  Crown,
  Sparkles,
  Copy,
  FileDown,
  Upload,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch, type ApiRecipe } from "@/lib/api";
import { PRESET_RECIPES, type PipelineNode } from "@/lib/recipes";
import { encodeRecipe } from "@/lib/utils";

interface SavedRecipe {
  name: string;
  savedAt: string;
  nodes: PipelineNode[];
}

const TIERS = [
  { id: "all", label: "All Flows" },
  { id: "free", label: "Free" },
  { id: "pro", label: "Pro" },
  { id: "team", label: "Team" },
] as const;

const CATEGORIES = ["All", "Finance", "University", "Legal", "Freelance", "Personal"];

export default function RecipesPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"all" | "free" | "pro" | "team">("all");
  const [category, setCategory] = useState("All");
  const [saved, setSaved] = useState<SavedRecipe[]>([]);
  const [community, setCommunity] = useState<ApiRecipe[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const userPlan = user?.plan ?? "free";

  const canUseTier = (recipeTier: "free" | "pro" | "team") => {
    if (recipeTier === "free") return true;
    if (recipeTier === "pro") return userPlan === "pro" || userPlan === "team";
    return userPlan === "team";
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem("inkpipe-saved-recipes");
      if (raw) setSaved(JSON.parse(raw));
    } catch {
      // ignore
    }
    apiFetch<ApiRecipe[]>("/v1/recipes")
      .then((rows) => {
        const presetSlugs = new Set(PRESET_RECIPES.map((p) => p.slug));
        setCommunity(rows.filter((r) => !presetSlugs.has(r.slug)));
      })
      .catch(() => setCommunity([]));
  }, []);

  const handleFork = async (slug: string) => {
    try {
      await apiFetch(`/v1/recipes/${slug}/fork`, { method: "POST" });
      setToast("Forked recipe into your Cloud Account!");
      setTimeout(() => setToast(null), 2600);
    } catch (err) {
      setToast((err as Error).message);
      setTimeout(() => setToast(null), 3000);
    }
  };

  const filtered = PRESET_RECIPES.filter((r) => {
    const matchTier = tierFilter === "all" || r.tier === tierFilter;
    const matchCat = category === "All" || r.category === category;
    const matchQ =
      r.title.toLowerCase().includes(query.toLowerCase()) ||
      r.description.toLowerCase().includes(query.toLowerCase());
    return matchTier && matchCat && matchQ;
  });

  const filteredCommunity = community.filter((r) => {
    const matchCat = category === "All" || r.category === category;
    const matchQ =
      r.title.toLowerCase().includes(query.toLowerCase()) ||
      r.description.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQ;
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-10 sm:px-6">
        {/* Hero Header */}
        <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-[11px] font-bold text-teal-700 dark:text-teal-300">
              <Sparkles className="h-3.5 w-3.5" /> Automation Library · Built to kill manual work
            </div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Ready-Made PDF Workflows
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-300">
              Pick a workflow that normally takes 20–45 minutes by hand—split stacks, stamp Bates
              exhibit IDs, prepend cover sheets, or fix backwards scans in one click.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search workflows..."
              className="w-full rounded-full border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-xs text-slate-900 shadow-sm focus:border-teal-500 focus:outline-none dark:border-white/10 dark:bg-[#0b191b] dark:text-white"
            />
          </div>
        </div>

        {/* Tier Segmented Tabs + Category Chips */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex rounded-full border border-slate-200/80 bg-white/80 p-1 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
            {TIERS.map((t) => {
              const active = tierFilter === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTierFilter(t.id)}
                  className={`relative rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    active
                      ? "text-teal-700 dark:text-white"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="recipe-tier-pill"
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className="absolute inset-0 rounded-full bg-teal-500/15 ring-1 ring-teal-500/30"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  category === c
                    ? "border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300"
                    : "border-slate-200 bg-white text-slate-600 hover:border-teal-500/40 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Workflow Cards Grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r, i) => {
            const unlocked = canUseTier(r.tier);
            const targetHref = unlocked
              ? `/studio?preset=${r.id}`
              : `/account?upgrade=${r.tier === "team" ? "team" : "pro"}`;

            return (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.35, delay: (i % 3) * 0.06 }}
              >
                <Link
                  href={targetHref}
                  className="group glass-panel flex h-full flex-col justify-between rounded-3xl p-5 transition duration-200 hover:-translate-y-1 hover:border-teal-500/50 hover:shadow-xl hover:shadow-teal-500/10"
                >
                  <div>
                    {/* Top badges */}
                    <div className="mb-3.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                            r.tier === "free"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : r.tier === "pro"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                          }`}
                        >
                          {r.tier !== "free" && <Crown className="h-2.5 w-2.5" />}
                          {r.tier}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">
                          {r.category}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-teal-600 dark:text-teal-300">
                        <Clock className="h-3 w-3" /> {r.timeSaved}
                      </span>
                    </div>

                    <h2 className="text-base font-extrabold text-slate-900 group-hover:text-teal-600 dark:text-white dark:group-hover:text-teal-300">
                      {r.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {r.description}
                    </p>

                    {(r.intendedUse || r.expectedOutput) && (
                      <div className="mt-3 space-y-1 rounded-xl border border-slate-200/70 bg-slate-50/70 p-2.5 text-[10.5px] text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
                        {r.intendedUse && (
                          <div><strong>Use:</strong> {r.intendedUse}</div>
                        )}
                        {r.requiredInput && (
                          <div><strong>Input:</strong> {r.requiredInput}</div>
                        )}
                        {r.expectedOutput && (
                          <div><strong>Output:</strong> {r.expectedOutput}</div>
                        )}
                        {r.estimatedProcessing && (
                          <div className="font-mono text-[10px] text-teal-600 dark:text-teal-300">
                            {r.estimatedProcessing}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Connected Flow Pills */}
                    <div className="mt-4 flex flex-wrap items-center gap-1">
                      {r.nodes.map((n, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1">
                          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
                            {n.label}
                          </span>
                          {idx < r.nodes.length - 1 && (
                            <span className="text-[10px] text-slate-400">→</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-3.5 text-xs font-extrabold dark:border-white/10">
                    {unlocked ? (
                      <span className="flex items-center gap-1.5 text-teal-600 dark:text-teal-300">
                        <Layers className="h-3.5 w-3.5" /> Open in Studio
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-300">
                        <Lock className="h-3.5 w-3.5" /> Unlock with {r.tier.toUpperCase()}
                      </span>
                    )}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Duplicate into My Browser Recipes"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const cloned = {
                            name: `${r.title} (Copy)`,
                            savedAt: new Date().toISOString(),
                            nodes: r.nodes.map((n) => ({
                              ...n,
                              id: `${n.type}_${Math.random().toString(36).slice(2, 8)}`,
                              config: { ...n.config },
                            })),
                          };
                          const next = [cloned, ...saved].slice(0, 20);
                          setSaved(next);
                          localStorage.setItem("inkpipe-saved-recipes", JSON.stringify(next));
                          setToast(`Duplicated "${r.title}" to My Saved Flows!`);
                          setTimeout(() => setToast(null), 2400);
                        }}
                        className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:border-teal-500 hover:text-teal-600 dark:border-white/10"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Export Recipe JSON"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const blob = new Blob(
                            [JSON.stringify({ name: r.title, nodes: r.nodes }, null, 2)],
                            { type: "application/json" }
                          );
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = `${r.slug}.inkpipe.json`;
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(url), 1000);
                        }}
                        className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:border-teal-500 hover:text-teal-600 dark:border-white/10"
                      >
                        <FileDown className="h-3 w-3" />
                      </button>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-teal-500" />
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>

        {/* Live Community Published Recipes */}
        {filteredCommunity.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <Globe className="h-4 w-4 text-teal-500" />
              Community Workflows ({filteredCommunity.length})
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCommunity.map((r) => (
                <div
                  key={r.id}
                  className="glass-panel flex flex-col justify-between rounded-3xl p-5"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-teal-700 dark:text-teal-300">
                        {r.category}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {r.fork_count} forks
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {r.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {r.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 dark:border-white/10">
                    <Link
                      href={`/studio?recipe=${encodeRecipe({ name: r.title, nodes: r.nodes_json })}`}
                      className="text-xs font-bold text-teal-600 hover:underline dark:text-teal-300"
                    >
                      Open in Studio →
                    </Link>
                    {user && (
                      <button
                        onClick={() => handleFork(r.slug)}
                        className="flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-700 hover:border-teal-500 dark:border-white/10 dark:text-slate-200"
                      >
                        <GitFork className="h-3 w-3" /> Fork
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Saved in Browser */}
        {saved.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <Bookmark className="h-4 w-4 text-teal-500" />
              Saved in Your Browser ({saved.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {saved.map((s, idx) => {
                const hash = encodeRecipe({ name: s.name, nodes: s.nodes });
                return (
                  <Link
                    key={idx}
                    href={`/studio?recipe=${hash}`}
                    className="glass-panel rounded-2xl p-4 transition hover:border-teal-500/50"
                  >
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {s.name}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {s.nodes.length} steps · Saved {new Date(s.savedAt).toLocaleDateString()}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-full border border-teal-500/30 bg-slate-900/95 px-4 py-2 text-xs font-semibold text-white shadow-2xl">
          {toast}
        </div>
      )}

      <Footer />
    </div>
  );
}
