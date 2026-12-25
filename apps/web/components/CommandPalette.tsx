"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Search, ArrowRight, Layers, Sparkles, BookOpen, Wrench } from "lucide-react";
import { PRESET_RECIPES, MICRO_TOOLS, NODE_CATALOG, type NodeType } from "@/lib/recipes";

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  group: string;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onAddNode,
  onGenerateDemo,
}: {
  open: boolean;
  onClose: () => void;
  onAddNode?: (type: NodeType) => void;
  onGenerateDemo?: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const items: CommandItem[] = [
    {
      id: "nav-studio",
      title: "Open Visual Studio",
      subtitle: "Build and run multi-step local PDF pipelines",
      group: "Navigation",
      action: () => router.push("/studio"),
    },
    {
      id: "nav-recipes",
      title: "Browse Recipe Gallery",
      subtitle: "1-click reusable workflows for work & university",
      group: "Navigation",
      action: () => router.push("/recipes"),
    },
    ...(onGenerateDemo
      ? [
          {
            id: "action-demo",
            title: "Generate Demo PDFs",
            subtitle: "Create sample Invoice & Lab Report in memory",
            group: "Actions",
            action: () => onGenerateDemo(),
          },
        ]
      : []),
    ...(onAddNode
      ? NODE_CATALOG.map((n) => ({
          id: `add-${n.type}`,
          title: `Add Node: ${n.label}`,
          subtitle: n.shortDesc,
          group: "Pipeline Nodes",
          action: () => onAddNode(n.type),
        }))
      : []),
    ...PRESET_RECIPES.map((r) => ({
      id: `recipe-${r.id}`,
      title: r.title,
      subtitle: r.description,
      group: "Recipes",
      action: () => router.push(`/studio?preset=${r.id}`),
    })),
    ...MICRO_TOOLS.map((t) => ({
      id: `tool-${t.slug}`,
      title: t.keyword,
      subtitle: t.subtitle,
      group: "Quick Tools",
      action: () => router.push(`/tools/${t.slug}`),
    })),
  ];

  const filtered = items.filter(
    (i) =>
      i.title.toLowerCase().includes(query.toLowerCase()) ||
      i.subtitle.toLowerCase().includes(query.toLowerCase()) ||
      i.group.toLowerCase().includes(query.toLowerCase())
  );

  const iconFor = (group: string) => {
    if (group === "Pipeline Nodes") return Layers;
    if (group === "Recipes") return BookOpen;
    if (group === "Quick Tools") return Wrench;
    return Sparkles;
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-24 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-[#0c1a1c]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-white/10">
              <Search className="h-4 w-4 text-teal-500" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a tool, recipe, or add a pipeline node..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  No matching commands.
                </div>
              ) : (
                filtered.map((item) => {
                  const Icon = iconFor(item.group);
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        item.action();
                        onClose();
                      }}
                      className="group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-teal-500/10"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-teal-600 dark:bg-white/5 dark:text-teal-400">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-500" />
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
