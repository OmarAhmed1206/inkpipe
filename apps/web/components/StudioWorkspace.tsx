"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { PDFDocument } from "pdf-lib";
import {
  Plus,
  Play,
  Download,
  FileUp,
  Trash2,
  ArrowUp,
  ArrowDown,
  Power,
  Share2,
  Save,
  Sparkles,
  CheckCircle2,
  Loader2,
  FileText,
  Archive,
  Check,
  Filter,
  Stamp,
  Droplets,
  Hash,
  RotateCw,
  Shield,
  Combine,
  Tag,
  GripVertical,
  ChevronDown,
  X,
  Scissors,
  BookOpen,
  ListOrdered,
  ArrowUpDown,
  Crown,
  Columns2,
  BookOpenCheck,
  EyeOff,
  ListTree,
  Copy,
  Undo2,
  Redo2,
  RotateCcw,
  Upload,
  FileDown,
  Minimize2,
  Crop,
  FileMinus2,
  FilePlus2,
  Lock,
  ScanText,
  AlertTriangle,
  Wand2,
} from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { A4Preview } from "./A4Preview";
import { ConversionsPanel } from "./ConversionsPanel";
import { useAuth } from "./AuthProvider";
import { apiFetch, type ApiUsageLimits } from "@/lib/api";
import {
  NODE_CATALOG,
  PRESET_RECIPES,
  makeNode,
  validatePipeline,
  type NodeType,
  type PipelineNode,
} from "@/lib/recipes";
import {
  generateDemoPdfs,
  runBatchPipeline,
  type BatchMode,
  type InputPdfFile,
  type PipelineRunResult,
} from "@/lib/pdfEngine";
import { suggestPipelineFromPrompt, type SuggestedWorkflow } from "@/lib/aiPlanner";
import { cn, decodeRecipe, encodeRecipe, formatBytes, todayStamp } from "@/lib/utils";

const NODE_ICONS: Record<NodeType, React.ComponentType<{ className?: string }>> = {
  filter: Filter,
  split: Scissors,
  reorder: ArrowUpDown,
  twoUp: Columns2,
  booklet: BookOpenCheck,
  coverPage: BookOpen,
  toc: ListTree,
  stamp: Stamp,
  redact: EyeOff,
  watermark: Droplets,
  pageNumbers: Hash,
  batesNumber: ListOrdered,
  rotate: RotateCw,
  metadata: Shield,
  merge: Combine,
  rename: Tag,
  compress: Minimize2,
  crop: Crop,
  deletePages: FileMinus2,
  extractPages: FilePlus2,
  flatten: Lock,
  ocr: ScanText,
};

function downloadBlob(bytes: Uint8Array, filename: string, mime: string) {
  const ab = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([ab], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function StudioWorkspace({
  initialPresetId,
  initialSingleNode,
  toolHeader,
}: {
  initialPresetId?: string;
  initialSingleNode?: NodeType;
  toolHeader?: { title: string; subtitle: string };
}) {
  const [nodes, setNodes] = useState<PipelineNode[]>(() => {
    if (initialSingleNode) return [makeNode(initialSingleNode)];
    const preset =
      PRESET_RECIPES.find((r) => r.id === initialPresetId) ?? PRESET_RECIPES[0];
    return preset.nodes.map((n) => ({
      ...n,
      id: `${n.type}_${Math.random().toString(36).slice(2, 8)}`,
      config: { ...n.config },
    }));
  });

  const [activePresetId, setActivePresetId] = useState<string | null>(() => {
    if (initialSingleNode) return null;
    return PRESET_RECIPES.find((r) => r.id === initialPresetId)?.id ?? PRESET_RECIPES[0].id;
  });

  // Inline expanded step card (null = collapsed, string = expanded step id)
  const [expandedId, setExpandedId] = useState<string | null>(nodes[0]?.id ?? null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);

  const [files, setFiles] = useState<InputPdfFile[]>([]);
  const [dragOverFiles, setDragOverFiles] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  const [recipeName, setRecipeName] = useState(() => {
    if (initialSingleNode) {
      return NODE_CATALOG.find((n) => n.type === initialSingleNode)?.label ?? "Quick Tool";
    }
    return (
      PRESET_RECIPES.find((r) => r.id === initialPresetId)?.title ??
      PRESET_RECIPES[0].title
    );
  });

  const [nodeStates, setNodeStates] = useState<Record<string, "idle" | "running" | "done">>({});
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<PipelineRunResult | null>(null);
  const [totalBytesLocal, setTotalBytesLocal] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  // Phase 3: Undo/Redo + JSON Import
  const [past, setPast] = useState<PipelineNode[][]>([]);
  const [future, setFuture] = useState<PipelineNode[][]>([]);
  const jsonImportRef = useRef<HTMLInputElement>(null);

  // Phase 4 & 8: Studio Mode & Optional AI Planner
  const [studioView, setStudioView] = useState<"pipeline" | "conversions">("pipeline");
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiSuggestion, setAiSuggestion] = useState<SuggestedWorkflow | null>(null);

  // Phase 5: Smart Batch Modes & Progress
  const [batchMode, setBatchMode] = useState<BatchMode>("combined");
  const [groupSize, setGroupSize] = useState(2);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number; label: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const [shareWithTeam, setShareWithTeam] = useState(false);
  const [publishPublic, setPublishPublic] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [limits, setLimits] = useState<ApiUsageLimits>({
    plan: "free",
    max_files_per_batch: 5,
    max_daily_runs: 5,
    runs_used_today: 0,
    remaining_runs_today: 5,
    max_cloud_recipes: 3,
    team_seats: 0,
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const getGuestRunsToday = (): number => {
    if (typeof window === "undefined") return 0;
    try {
      const raw = JSON.parse(localStorage.getItem("inkpipe-guest-quota") || "{}");
      return raw.date === todayStamp() ? Number(raw.count || 0) : 0;
    } catch {
      return 0;
    }
  };

  const incrementGuestRuns = (): number => {
    const next = getGuestRunsToday() + 1;
    localStorage.setItem(
      "inkpipe-guest-quota",
      JSON.stringify({ date: todayStamp(), count: next })
    );
    return next;
  };

  const syncLimits = useCallback(async () => {
    if (!user) {
      const used = getGuestRunsToday();
      setLimits({
        plan: "free",
        max_files_per_batch: 5,
        max_daily_runs: 5,
        runs_used_today: used,
        remaining_runs_today: Math.max(0, 5 - used),
        max_cloud_recipes: 3,
        team_seats: 0,
      });
      return;
    }
    try {
      const srv = await apiFetch<ApiUsageLimits>("/v1/usage/limits");
      setLimits(srv);
    } catch {
      // keep defaults
    }
  }, [user]);

  useEffect(() => {
    syncLimits();
  }, [syncLimits]);

  // Load shared recipe from URL (?recipe=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get("recipe");
    if (encoded) {
      const decoded = decodeRecipe<{ name: string; nodes: PipelineNode[] }>(encoded);
      if (decoded?.nodes?.length) {
        setNodes(decoded.nodes);
        setRecipeName(decoded.name || "Shared Recipe");
        setActivePresetId(null);
        setExpandedId(decoded.nodes[0].id);
        showToast("Loaded shared recipe!");
      }
    }
  }, []);

  const activePreset = PRESET_RECIPES.find((r) => r.id === activePresetId) ?? null;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    setQuotaError(null);
    const added: InputPdfFile[] = [];
    for (const f of Array.from(fileList)) {
      if (!f.name.toLowerCase().endsWith(".pdf")) continue;
      if (files.length + added.length >= limits.max_files_per_batch) {
        setQuotaError(
          `Your ${limits.plan.toUpperCase()} plan supports up to ${limits.max_files_per_batch} PDFs per batch. Upgrade to Pro for up to 250 PDFs at once!`
        );
        break;
      }
      const buf = new Uint8Array(await f.arrayBuffer());
      let pageCount = 1;
      try {
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        pageCount = doc.getPageCount();
      } catch {
        pageCount = 1;
      }
      added.push({
        id: `f_${Math.random().toString(36).slice(2, 8)}`,
        name: f.name,
        size: buf.byteLength,
        bytes: buf,
        pageCount,
      });
    }
    if (added.length > 0) {
      setFiles((prev) => [...prev, ...added]);
      setResult(null);
      showToast(`Added ${added.length} PDF(s)`);
    }
  };

  const handleGenerateDemo = async () => {
    const demos = await generateDemoPdfs();
    setFiles(demos);
    setResult(null);
    showToast("Loaded 2 sample PDFs");
  };

  const commitNodes = (updater: (prev: PipelineNode[]) => PipelineNode[]) => {
    setNodes((prev) => {
      const next = updater(prev);
      setPast((p) => [...p.slice(-19), prev]);
      setFuture([]);
      return next;
    });
    setResult(null);
  };

  const handleUndo = () => {
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [nodes, ...f]);
    setNodes(prev);
    setResult(null);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, nodes]);
    setNodes(next);
    setResult(null);
  };

  const addNode = (type: NodeType) => {
    const meta = NODE_CATALOG.find((m) => m.type === type)!;
    const userPlan = user?.plan ?? "free";
    if (meta.tier === "pro" && userPlan === "free") {
      setQuotaError(
        `"${meta.label}" is a Pro automation block. Upgrade to Pro (or switch to Pro in Account Local Test Mode) to unlock it!`
      );
      setAddMenuOpen(false);
      return;
    }
    if (!meta.allowMultiple) {
      const existing = nodes.find((n) => n.type === type);
      if (existing) {
        setExpandedId(existing.id);
        setAddMenuOpen(false);
        showToast(`${meta.label} is already in your flow`);
        return;
      }
    }
    const n = makeNode(type);
    commitNodes((prev) => [...prev, n]);
    setExpandedId(n.id);
    setAddMenuOpen(false);
  };

  const duplicateNode = (id: string) => {
    const idx = nodes.findIndex((n) => n.id === id);
    if (idx === -1) return;
    const orig = nodes[idx];
    const copy: PipelineNode = {
      ...orig,
      id: `${orig.type}_${Math.random().toString(36).slice(2, 8)}`,
      config: { ...orig.config },
    };
    commitNodes((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setExpandedId(copy.id);
    showToast(`Duplicated "${orig.label}"`);
  };

  const resetNodeConfig = (id: string) => {
    commitNodes((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const meta = NODE_CATALOG.find((m) => m.type === n.type);
        return meta ? { ...n, config: { ...meta.defaultConfig } } : n;
      })
    );
    showToast("Reset step settings to default");
  };

  const updateNodeConfig = (
    nodeId: string,
    key: string,
    value: string | number | boolean
  ) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId ? { ...n, config: { ...n.config, [key]: value } } : n
      )
    );
  };

  const updateStampCoords = (nodeId: string, xMm: number, yMm: number) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId ? { ...n, config: { ...n.config, xMm, yMm } } : n
      )
    );
  };

  const moveNode = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= nodes.length || fromIndex === toIndex) return;
    commitNodes((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const removeNode = (id: string) => {
    commitNodes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      if (expandedId === id) setExpandedId(next[0]?.id ?? null);
      return next;
    });
  };

  const toggleNode = (id: string) => {
    commitNodes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, enabled: !n.enabled } : n))
    );
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ name: recipeName, batchMode, nodes }, null, 2);
    downloadBlob(new TextEncoder().encode(payload), `${recipeName.replace(/\s+/g, "_")}.inkpipe.json`, "application/json");
    showToast("Exported pipeline JSON");
  };

  const handleImportJson = async (file: File | null) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.nodes)) throw new Error("Invalid pipeline JSON file.");
      commitNodes(() => parsed.nodes);
      if (parsed.name) setRecipeName(String(parsed.name));
      if (parsed.batchMode) setBatchMode(parsed.batchMode as BatchMode);
      setExpandedId(parsed.nodes[0]?.id ?? null);
      showToast(`Imported "${parsed.name || file.name}"`);
    } catch (err) {
      showToast((err as Error).message || "Could not import JSON");
    }
  };

  const loadPreset = (presetId: string) => {
    const preset = PRESET_RECIPES.find((r) => r.id === presetId);
    if (!preset) return;
    const built = preset.nodes.map((n) => ({
      ...n,
      id: `${n.type}_${Math.random().toString(36).slice(2, 8)}`,
      config: { ...n.config },
    }));
    setNodes(built);
    setActivePresetId(presetId);
    setExpandedId(built[0]?.id ?? null);
    setRecipeName(preset.title);
    setNodeStates({});
    setResult(null);
  };

  const startBlank = () => {
    setNodes([]);
    setActivePresetId(null);
    setExpandedId(null);
    setRecipeName("Custom Flow");
    setNodeStates({});
    setResult(null);
    setAddMenuOpen(true);
  };

  const handleSave = async () => {
    const existing = JSON.parse(localStorage.getItem("inkpipe-saved-recipes") || "[]");
    existing.unshift({
      name: recipeName,
      savedAt: new Date().toISOString(),
      nodes,
    });
    localStorage.setItem("inkpipe-saved-recipes", JSON.stringify(existing.slice(0, 12)));

    if (!user) {
      showToast("Saved in your browser! Sign in to sync across devices.");
      return;
    }

    try {
      await apiFetch("/v1/recipes", {
        method: "POST",
        body: JSON.stringify({
          title: recipeName,
          description: activePreset?.description || `Custom ${nodes.length}-step flow`,
          category: activePreset?.category || "Personal",
          nodes_json: nodes,
          is_public: publishPublic,
          is_team_shared: Boolean(user.team_id && shareWithTeam),
        }),
      });
      showToast(
        publishPublic
          ? "Saved & published to Recipes!"
          : user.team_id && shareWithTeam
          ? "Saved to your Team Library!"
          : "Saved to your Cloud Account!"
      );
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleShareLink = () => {
    const hash = encodeRecipe({ name: recipeName, nodes });
    const url = `${window.location.origin}/studio?recipe=${hash}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
    showToast("Shareable flow link copied!");
  };

  const validation = validatePipeline(nodes, files.length);

  const moveFile = (from: number, to: number) => {
    if (to < 0 || to >= files.length) return;
    setFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setResult(null);
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setResult(null);
  };

  const handleRun = async (overrideFiles?: InputPdfFile[]) => {
    setQuotaError(null);
    let workingFiles = overrideFiles ?? files;
    if (workingFiles.length === 0) {
      workingFiles = await generateDemoPdfs();
      setFiles(workingFiles);
    }
    const active = nodes.filter((n) => n.enabled);
    if (active.length === 0) {
      showToast("Add or turn on at least one step first!");
      return;
    }

    const v = validatePipeline(nodes, workingFiles.length);
    if (!v.valid) {
      setQuotaError(v.errors[0]);
      return;
    }

    const userPlan = user?.plan ?? "free";
    const proStep = active.find((n) => NODE_CATALOG.find((m) => m.type === n.type)?.tier === "pro");
    if (proStep && userPlan === "free") {
      setQuotaError(
        `"${proStep.label}" is a Pro automation block. Upgrade to Pro (or switch to Pro in Account Local Test Mode) to run it!`
      );
      return;
    }

    if (workingFiles.length > limits.max_files_per_batch) {
      setQuotaError(
        `Your ${limits.plan.toUpperCase()} plan supports up to ${limits.max_files_per_batch} PDFs per run. Upgrade to Pro for up to 250 PDFs!`
      );
      return;
    }

    if (user) {
      try {
        const updatedLimits = await apiFetch<ApiUsageLimits>("/v1/usage/consume-run", {
          method: "POST",
          body: JSON.stringify({ file_count: workingFiles.length }),
        });
        setLimits(updatedLimits);
      } catch (err) {
        setQuotaError((err as Error).message);
        return;
      }
    } else {
      const used = getGuestRunsToday();
      if (used >= 5) {
        setQuotaError(
          "You used all 5 Free runs for today. Upgrade to Pro for unlimited daily runs!"
        );
        return;
      }
      const nextUsed = incrementGuestRuns();
      setLimits((prev) => ({
        ...prev,
        runs_used_today: nextUsed,
        remaining_runs_today: Math.max(0, 5 - nextUsed),
      }));
    }

    setRunning(true);
    setResult(null);
    setBatchProgress({ done: 0, total: workingFiles.length, label: "Starting..." });
    const reset: Record<string, "idle" | "running" | "done"> = {};
    nodes.forEach((n) => (reset[n.id] = "idle"));
    setNodeStates(reset);

    try {
      const res = await runBatchPipeline(workingFiles, nodes, {
        mode: batchMode,
        groupSize,
        onStep: (id, state) => setNodeStates((prev) => ({ ...prev, [id]: state })),
        onFileProgress: (done, total, label) => setBatchProgress({ done, total, label }),
      });
      setResult(res);
      setTotalBytesLocal((prev) => prev + res.bytesProcessed);
    } catch (err) {
      showToast(`Error: ${(err as Error).message}`);
    } finally {
      setRunning(false);
      setBatchProgress(null);
    }
  };

  const handleRetryFailed = () => {
    if (!result?.failedFiles?.length) return;
    const failedIds = new Set(result.failedFiles.map((f) => f.id));
    const retryList = files.filter((f) => failedIds.has(f.id));
    if (retryList.length > 0) handleRun(retryList);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar bytesProcessed={totalBytesLocal} />

      {toolHeader && (
        <div className="border-b border-teal-500/20 bg-teal-500/[0.06] px-4 py-3 sm:px-6">
          <div className="mx-auto max-w-[1320px]">
            <h1 className="text-base font-extrabold text-slate-900 dark:text-white">
              {toolHeader.title}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {toolHeader.subtitle}
            </p>
          </div>
        </div>
      )}

      {/* Studio View Mode Switcher + AI Assistant Toggle */}
      <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
        <div className="inline-flex rounded-full border border-slate-200 bg-white/80 p-1 dark:border-white/10 dark:bg-white/5">
          <button
            type="button"
            onClick={() => setStudioView("pipeline")}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-extrabold transition",
              studioView === "pipeline"
                ? "bg-teal-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            )}
          >
            Pipeline Studio
          </button>
          <button
            type="button"
            onClick={() => setStudioView("conversions")}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-extrabold transition",
              studioView === "conversions"
                ? "bg-teal-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            )}
          >
            Conversions, Compare &amp; OCR
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAiOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/35 bg-teal-500/10 px-3.5 py-1.5 text-xs font-extrabold text-teal-700 transition hover:bg-teal-500/20 dark:text-teal-300"
        >
          <Wand2 className="h-3.5 w-3.5" />
          {aiOpen ? "Hide Workflow Planner" : "Local Keyword Workflow Planner"}
        </button>
      </div>

      {/* Optional AI Workflow Assistant (100% local, editable, requires approval) */}
      {aiOpen && (
        <div className="mx-auto mt-3 w-full max-w-[1320px] px-4 sm:px-6">
          <div className="rounded-3xl border border-teal-500/30 bg-teal-500/[0.06] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                Local Keyword Workflow Planner (rule-based · no LLM · 0 PDF bytes sent)
              </span>
              <span className="text-[10.5px] text-slate-500">
                Suggests supported steps only — you review &amp; approve before anything runs.
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder='e.g. "I have 10 lecture PDFs. Merge them, arrange two pages per sheet, and compress the result."'
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-white/10 dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={() => setAiSuggestion(suggestPipelineFromPrompt(aiPrompt))}
                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-500"
              >
                Suggest Pipeline
              </button>
            </div>
            {aiSuggestion && (
              <div className="mt-3 space-y-2 rounded-2xl border border-slate-200 bg-white/85 p-3 text-xs dark:border-white/10 dark:bg-slate-950/70">
                {aiSuggestion.explanations.length === 0 ? (
                  <p className="text-slate-500">
                    No matching operations detected yet. Try mentioning merge, split, compress, 2-up, stamp, watermark, OCR, or rename.
                  </p>
                ) : (
                  <>
                    <div className="font-bold text-slate-800 dark:text-slate-200">
                      Suggested {aiSuggestion.nodes.length}-step workflow:
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                      {aiSuggestion.explanations.map((ex, i) => (
                        <li key={`${ex.type}-${i}`}>
                          <strong>{i + 1}. {ex.label}</strong> — {ex.reason}
                        </li>
                      ))}
                    </ul>
                    {aiSuggestion.unsupportedNotes.map((note, idx) => (
                      <div key={idx} className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        Note: {note}
                      </div>
                    ))}
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          commitNodes(() => aiSuggestion.nodes);
                          setExpandedId(aiSuggestion.nodes[0]?.id ?? null);
                          setStudioView("pipeline");
                          setAiSuggestion(null);
                          setAiOpen(false);
                          showToast("Applied suggested workflow — review steps before running!");
                        }}
                        className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-500"
                      >
                        Approve &amp; Load into Pipeline
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiSuggestion(null)}
                        className="rounded-full border border-slate-300 px-3 py-1.5 text-xs font-bold dark:border-white/15"
                      >
                        Dismiss
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {studioView === "conversions" ? (
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6">
          <ConversionsPanel />
        </main>
      ) : (
      /* Clean Main 2-Pane Progressive Studio */
      <main className="mx-auto grid w-full max-w-[1320px] flex-1 grid-cols-1 gap-8 px-4 py-6 lg:grid-cols-[1.2fr_0.8fr] sm:px-6">
        {/* LEFT PANE: Progressive Step-by-Step Builder */}
        <div className="flex flex-col gap-5">
          {/* Header & Preset Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                aria-label="Flow name"
                className="w-52 rounded-xl border border-transparent bg-transparent px-2 py-1 text-lg font-black tracking-tight text-slate-900 transition hover:border-slate-300 focus:border-teal-500 focus:bg-white focus:outline-none dark:text-white dark:hover:border-white/15 dark:focus:bg-slate-900"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_RECIPES.slice(0, 3).map((p) => (
                <button
                  key={p.id}
                  onClick={() => loadPreset(p.id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[11px] font-bold transition",
                    activePresetId === p.id
                      ? "border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300"
                      : "border-slate-200 bg-white text-slate-600 hover:border-teal-500/40 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                  )}
                >
                  {p.title.split(" ").slice(0, 2).join(" ")}
                </button>
              ))}
              <button
                onClick={startBlank}
                className={cn(
                  "rounded-full border px-3 py-1 text-[11px] font-bold transition",
                  activePresetId === null && nodes.length === 0
                    ? "border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300"
                    : "border-slate-200 bg-white text-slate-500 hover:border-teal-500/40 dark:border-white/10 dark:bg-white/5 dark:text-slate-400"
                )}
              >
                Blank
              </button>
            </div>
          </div>

          {/* STEP 1: Files Card (smoothly compacts once files are loaded) */}
          <section className="glass-panel rounded-3xl p-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            {files.length === 0 ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverFiles(true);
                }}
                onDragLeave={() => setDragOverFiles(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverFiles(false);
                  handleFiles(e.dataTransfer.files);
                }}
                className={cn(
                  "flex flex-col items-center justify-between gap-4 rounded-2xl border-2 border-dashed p-5 text-center transition sm:flex-row sm:text-left",
                  dragOverFiles
                    ? "border-teal-500 bg-teal-500/10"
                    : "border-slate-300/80 bg-slate-50/60 dark:border-white/15 dark:bg-white/[0.02]"
                )}
              >
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="flex cursor-pointer items-center gap-3.5"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-300">
                    <FileUp className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                      1. Drop your PDFs here
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Or click to browse — stays 100% on your computer
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateDemo}
                  className="flex shrink-0 items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-4 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-500/20 dark:text-teal-300"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Try Sample PDFs
                </button>
              </div>
            ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {files.map((f, idx) => (
                    <div
                      key={f.id}
                      className="flex items-center gap-1.5 rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-200"
                    >
                      <FileText className="h-3.5 w-3.5 text-teal-500" />
                      <span className="max-w-[130px] truncate">{f.name}</span>
                      <span className="font-mono text-[10px] opacity-70">
                        {f.pageCount}p · {formatBytes(f.size)}
                      </span>
                      <button
                        type="button"
                        onClick={() => moveFile(idx, idx - 1)}
                        disabled={idx === 0}
                        title="Move file earlier"
                        className="rounded p-0.5 hover:bg-teal-500/20 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveFile(idx, idx + 1)}
                        disabled={idx === files.length - 1}
                        title="Move file later"
                        className="rounded p-0.5 hover:bg-teal-500/20 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFile(f.id)}
                        title="Remove file"
                        className="rounded p-0.5 text-rose-500 hover:bg-rose-500/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-slate-700 hover:border-teal-500/50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                  >
                    + Add PDF
                  </button>
                  <button
                    onClick={() => {
                      setFiles([]);
                      setResult(null);
                    }}
                    className="text-[11px] font-bold text-rose-500 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Phase 5: Smart Batch Mode Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] dark:border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-500">Batch Mode:</span>
                  {(
                    [
                      { id: "individual", label: "Individual (1→1)" },
                      { id: "combined", label: "Combined" },
                      { id: "grouped", label: "Grouped" },
                      { id: "zip", label: "Batch ZIP" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setBatchMode(m.id)}
                      className={cn(
                        "rounded-full px-2.5 py-0.5 font-bold transition",
                        batchMode === m.id
                          ? "bg-teal-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300"
                      )}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {batchMode === "grouped" && (
                  <label className="flex items-center gap-1.5 font-semibold text-slate-500">
                    Group size:
                    <input
                      type="number"
                      min={2}
                      max={20}
                      value={groupSize}
                      onChange={(e) => setGroupSize(Math.max(2, Number(e.target.value)))}
                      className="w-12 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-center text-xs dark:border-white/10 dark:bg-slate-950"
                    />
                  </label>
                )}
              </div>
            </div>
            )}
          </section>

          {quotaError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-xs font-semibold text-amber-900 dark:text-amber-200">
              <span>{quotaError}</span>
              <Link
                href="/pricing"
                className="rounded-full bg-amber-600 px-3.5 py-1 text-[11px] font-extrabold text-white hover:bg-amber-500"
              >
                Upgrade →
              </Link>
            </div>
          )}

          {/* STEP 2: Inline Expanding Step Flow */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                2. Your Flow Steps ({nodes.filter((n) => n.enabled).length} active)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={past.length === 0}
                  title="Undo step change"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-teal-500/40 disabled:opacity-35 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  <Undo2 className="h-3 w-3" /> Undo
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={future.length === 0}
                  title="Redo step change"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-teal-500/40 disabled:opacity-35 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  <Redo2 className="h-3 w-3" /> Redo
                </button>
                <input
                  ref={jsonImportRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => handleImportJson(e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  onClick={() => jsonImportRef.current?.click()}
                  title="Import pipeline JSON"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-teal-500/40 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  <Upload className="h-3 w-3" /> Import
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  title="Export pipeline JSON"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:border-teal-500/40 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  <FileDown className="h-3 w-3" /> Export
                </button>
              </div>
            </div>

            {(!validation.valid || validation.warnings.length > 0) && (
              <div className="space-y-1">
                {validation.errors.map((err, i) => (
                  <div
                    key={`err-${i}`}
                    className="flex items-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{err}</span>
                  </div>
                ))}
                {validation.warnings.map((w, i) => (
                  <div
                    key={`warn-${i}`}
                    className="flex items-center gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            {nodes.length === 0 && (
              <div className="rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-white/15">
                No steps yet. Click <strong>+ Add Step</strong> below to start building your PDF flow!
              </div>
            )}

            <AnimatePresence mode="popLayout">
              {nodes.map((node, index) => {
                const meta = NODE_CATALOG.find((m) => m.type === node.type)!;
                const Icon = NODE_ICONS[node.type];
                const state = nodeStates[node.id] ?? "idle";
                const isExpanded = expandedId === node.id;
                const isDragTarget =
                  dropTargetIndex === index && dragIndex !== null && dragIndex !== index;

                return (
                  <motion.div
                    key={node.id}
                    layout
                    initial={{ opacity: 0, y: 12, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ type: "spring", stiffness: 360, damping: 30 }}
                    draggable
                    onDragStart={(e) => {
                      setDragIndex(index);
                      const dt = (e as unknown as React.DragEvent).dataTransfer;
                      if (dt) {
                        dt.effectAllowed = "move";
                        dt.setData("text/plain", String(index));
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && dropTargetIndex !== index) {
                        setDropTargetIndex(index);
                      }
                    }}
                    onDragLeave={() => {
                      if (dropTargetIndex === index) setDropTargetIndex(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const from = dragIndex ?? parseInt(e.dataTransfer.getData("text/plain"), 10);
                      if (!Number.isNaN(from)) moveNode(from, index);
                      setDragIndex(null);
                      setDropTargetIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDropTargetIndex(null);
                    }}
                    className={cn(
                      "overflow-hidden rounded-2xl border transition-all",
                      isDragTarget &&
                        "border-dashed border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/30",
                      dragIndex === index && "opacity-50",
                      !isDragTarget &&
                        (isExpanded
                          ? "border-teal-500/60 bg-white shadow-lg shadow-teal-500/10 dark:bg-[#0c1d1f]"
                          : "border-slate-200/90 bg-white/85 hover:border-teal-500/40 dark:border-white/[0.08] dark:bg-[#0a1618]"),
                      !node.enabled && "opacity-50 grayscale"
                    )}
                  >
                    {/* Step Header */}
                    <div
                      onClick={() => setExpandedId(isExpanded ? null : node.id)}
                      className="flex cursor-pointer items-center justify-between gap-2 px-3.5 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          title="Drag to reorder"
                          onClick={(e) => e.stopPropagation()}
                          className="cursor-grab rounded p-0.5 text-slate-300 hover:text-slate-500 active:cursor-grabbing dark:text-slate-600"
                        >
                          <GripVertical className="h-4 w-4" />
                        </div>
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                          style={{ backgroundColor: meta.accent }}
                        >
                          {state === "running" ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : state === "done" ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <Icon className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold text-slate-400">
                              0{index + 1}
                            </span>
                            <span className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                              {node.label}
                            </span>
                            {state === "done" && (
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-300">
                                DONE
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {summarizeNodeFriendly(node)}
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex shrink-0 items-center gap-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => moveNode(index, index - 1)}
                          disabled={index === 0}
                          title="Move up"
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-25 dark:hover:bg-white/10"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => moveNode(index, index + 1)}
                          disabled={index === nodes.length - 1}
                          title="Move down"
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-25 dark:hover:bg-white/10"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => duplicateNode(node.id)}
                          title="Duplicate step"
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-teal-600 dark:hover:bg-white/10"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => resetNodeConfig(node.id)}
                          title="Clear / reset step settings"
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-amber-500 dark:hover:bg-white/10"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => toggleNode(node.id)}
                          title={node.enabled ? "Turn off" : "Turn on"}
                          className={cn(
                            "rounded p-1 transition",
                            node.enabled ? "text-emerald-500" : "text-slate-400"
                          )}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => removeNode(node.id)}
                          title="Remove"
                          className="rounded p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : node.id)}
                          aria-label="Expand step"
                          className="ml-0.5 rounded p-1 text-slate-400"
                        >
                          <ChevronDown
                            className={cn(
                              "h-3.5 w-3.5 transition-transform duration-200",
                              isExpanded && "rotate-180 text-teal-500"
                            )}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Smooth Inline Expanded Controls */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden border-t border-slate-200/80 bg-slate-50/70 dark:border-white/[0.07] dark:bg-black/20"
                        >
                          <div className="p-4">
                            <NodeInspector
                              node={node}
                              sampleFileName={files[0]?.name ?? "Invoice_2041_Acme.pdf"}
                              onChange={(k, v) => updateNodeConfig(node.id, k, v)}
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {/* + Add Step Drawer Button */}
            <div className="pt-1">
              <button
                onClick={() => setAddMenuOpen((v) => !v)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-xs font-extrabold text-slate-600 transition hover:border-teal-500 hover:bg-teal-500/5 hover:text-teal-700 dark:border-white/15 dark:text-slate-300 dark:hover:text-teal-300"
              >
                {addMenuOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {addMenuOpen ? "Close Step Picker" : "Add Step"}
              </button>

              <AnimatePresence>
                {addMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: "auto" }}
                    exit={{ opacity: 0, y: -8, height: 0 }}
                    className="mt-2.5 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-white/10 dark:bg-[#0b191b]"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {NODE_CATALOG.map((meta) => {
                        const Icon = NODE_ICONS[meta.type];
                        const added =
                          !meta.allowMultiple && nodes.some((n) => n.type === meta.type);
                        const isProLocked = meta.tier === "pro" && (user?.plan ?? "free") === "free";
                        return (
                          <button
                            key={meta.type}
                            onClick={() => addNode(meta.type)}
                            className={cn(
                              "flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition",
                              added
                                ? "border-emerald-500/25 bg-emerald-500/10"
                                : "border-slate-200/70 hover:border-teal-500/50 hover:bg-teal-500/5 dark:border-white/10"
                            )}
                          >
                            <div
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                              style={{ backgroundColor: meta.accent }}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                                  {meta.label}
                                </span>
                                {added ? (
                                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                                    ✓ Added
                                  </span>
                                ) : meta.tier === "pro" ? (
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase",
                                      isProLocked
                                        ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                        : "bg-teal-500/20 text-teal-700 dark:text-teal-300"
                                    )}
                                  >
                                    <Crown className="h-2.5 w-2.5" /> Pro
                                  </span>
                                ) : null}
                              </div>
                              <p className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                                {meta.shortDesc}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>

          {/* Compact Secondary Save & Share Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/60 px-4 py-2.5 text-xs dark:border-white/[0.08] dark:bg-white/[0.02]">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleSave}
                className="flex items-center gap-1.5 font-bold text-slate-700 hover:text-teal-600 dark:text-slate-300 dark:hover:text-teal-300"
              >
                <Save className="h-3.5 w-3.5" />
                {user ? "Save Cloud" : "Save"}
              </button>
              <button
                onClick={handleShareLink}
                className="flex items-center gap-1.5 font-bold text-slate-700 hover:text-teal-600 dark:text-slate-300 dark:hover:text-teal-300"
              >
                {copiedShare ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                {copiedShare ? "Copied Link!" : "Share Link"}
              </button>
              {user && (
                <label className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={publishPublic}
                    onChange={(e) => setPublishPublic(e.target.checked)}
                    className="accent-teal-600"
                  />
                  Public
                </label>
              )}
              {user?.team_id && (
                <label className="flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={shareWithTeam}
                    onChange={(e) => setShareWithTeam(e.target.checked)}
                    className="accent-teal-600"
                  />
                  Team
                </label>
              )}
            </div>

            <div className="font-mono text-[10.5px] font-semibold text-slate-500">
              {limits.plan.toUpperCase()} ·{" "}
              {limits.remaining_runs_today === null
                ? `Unlimited (${limits.max_files_per_batch} max)`
                : `${limits.remaining_runs_today}/${limits.max_daily_runs} runs left`}
            </div>
          </div>
        </div>

        {/* RIGHT PANE: Sticky Live Building Document + Primary Run CTA */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="glass-panel rounded-3xl p-5">
            <A4Preview
              nodes={nodes}
              sampleFileName={files[0]?.name}
              fileCount={files.length || 2}
              onUpdateStampCoords={updateStampCoords}
              onSelectNode={(id) => setExpandedId(id)}
            />

            <button
              onClick={() => handleRun()}
              disabled={running || !validation.valid}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-xl shadow-teal-500/25 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
              <span>
                {running && batchProgress
                  ? `Processing ${batchProgress.done}/${batchProgress.total}...`
                  : running
                  ? "Building PDFs..."
                  : "Run & Download"}
              </span>
            </button>

            {running && batchProgress && (
              <div className="mt-2 space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className="h-full bg-teal-500 transition-all"
                    style={{
                      width: `${Math.round(
                        (batchProgress.done / Math.max(1, batchProgress.total)) * 100
                      )}%`,
                    }}
                  />
                </div>
                <div className="truncate text-[10.5px] text-slate-500">{batchProgress.label}</div>
              </div>
            )}

            {/* Smooth Result Drawer + Quality Control Report */}
            <AnimatePresence>
              {result && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-4 space-y-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-200">
                      Ready in {result.totalMs}ms · 0 KB uploaded
                    </div>
                    {result.zipBytes && (
                      <button
                        onClick={() =>
                          downloadBlob(
                            result.zipBytes!,
                            `${recipeName.replace(/\s+/g, "_")}.zip`,
                            "application/zip"
                          )
                        }
                        className="flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                      >
                        <Archive className="h-3 w-3" /> All ZIP
                      </button>
                    )}
                  </div>

                  {result.failedFiles && result.failedFiles.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300">
                      <span>
                        <strong>{result.failedFiles.length} file(s) failed:</strong>{" "}
                        {result.failedFiles.map((f) => `${f.name} (${f.error})`).join("; ")}
                      </span>
                      <button
                        type="button"
                        onClick={handleRetryFailed}
                        className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-rose-500"
                      >
                        Retry Failed
                      </button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {result.outputs.map((out, i) => (
                      <div
                        key={`${out.name}-${i}`}
                        className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 text-[11px] dark:bg-black/30"
                      >
                        <span className="truncate font-semibold">{out.name}</span>
                        <button
                          onClick={() =>
                            downloadBlob(out.bytes, out.name, "application/pdf")
                          }
                          className="ml-2 flex shrink-0 items-center gap-1 font-bold text-teal-600 hover:underline dark:text-teal-300"
                        >
                          <Download className="h-3 w-3" /> Save ({out.pageCount}p)
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Phase 6: Document Quality Control Report */}
                  {result.qcReports && result.qcReports.length > 0 && (
                    <div className="space-y-1.5 border-t border-emerald-500/20 pt-2.5">
                      <div className="text-[10.5px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                        Quality Control Verification
                      </div>
                      {result.qcReports.map((qc, idx) => (
                        <div
                          key={`${qc.outputName}-${idx}`}
                          className="rounded-xl border border-slate-200/70 bg-white/85 p-2.5 text-[10.5px] dark:border-white/10 dark:bg-slate-950/60"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold">
                            <span className="truncate text-slate-900 dark:text-white">
                              {qc.originalName} → {qc.outputName}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase",
                                qc.status === "PASS"
                                  ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                  : qc.status === "WARNING"
                                  ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                  : qc.status === "NOT VERIFIED"
                                  ? "bg-slate-500/20 text-slate-700 dark:text-slate-300"
                                  : "bg-rose-500/20 text-rose-700 dark:text-rose-300"
                              )}
                            >
                              {qc.status}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10px] text-slate-500">
                            <span>
                              Size: {formatBytes(qc.originalSize)} → {formatBytes(qc.finalSize)}
                              {qc.savedBytes > 0 ? ` (−${qc.savedPercent}%)` : qc.savedBytes < 0 ? " (+0%)" : ""}
                            </span>
                            <span>
                              Pages: {qc.inputPages} → {qc.outputPages}
                            </span>
                            <span>{qc.durationMs}ms</span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1.5 text-[9.5px]">
                            <span className={qc.checks.opensSuccessfully ? "text-emerald-600" : "text-rose-500"}>
                              {qc.checks.opensSuccessfully ? "✓ Opens" : "✗ Open failed"}
                            </span>
                            <span className={qc.checks.pagesAccountedFor ? "text-emerald-600" : "text-rose-500"}>
                              {qc.checks.pagesAccountedFor ? "✓ Pages verified" : "✗ Page mismatch"}
                            </span>
                            <span className={qc.checks.notCorrupted ? "text-emerald-600" : "text-rose-500"}>
                              {qc.checks.notCorrupted ? "✓ Valid %PDF" : "✗ Corrupt"}
                            </span>
                            <span className={qc.checks.downloadable ? "text-emerald-600" : "text-rose-500"}>
                              {qc.checks.downloadable ? "✓ Downloadable" : "✗ Empty"}
                            </span>
                            {qc.checks.metadataStripped !== null && (
                              <span className={qc.checks.metadataStripped ? "text-emerald-600" : "text-amber-600"}>
                                {qc.checks.metadataStripped ? "✓ Metadata stripped" : "! Metadata partial"}
                              </span>
                            )}
                          </div>
                          {qc.checks.operationChecks.length > 0 && (
                            <div className="mt-1.5 space-y-0.5 border-t border-slate-200/70 pt-1 text-[9.5px] dark:border-white/10">
                              {qc.checks.operationChecks.map((oc, oi) => (
                                <div key={oi} className="flex items-start justify-between gap-2">
                                  <span className="text-slate-600 dark:text-slate-300">
                                    <strong>{oc.operation}:</strong> {oc.detail}
                                  </span>
                                  <span
                                    className={cn(
                                      "shrink-0 font-bold",
                                      oc.status === "PASS"
                                        ? "text-emerald-600"
                                        : oc.status === "WARNING"
                                        ? "text-amber-600"
                                        : oc.status === "NOT VERIFIED"
                                        ? "text-slate-500"
                                        : "text-rose-500"
                                    )}
                                  >
                                    {oc.status}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          {qc.warnings.map((w, wi) => (
                            <div key={wi} className="mt-1 text-[10px] text-amber-700 dark:text-amber-300">
                              ⚠ {w}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </aside>
      </main>
      )}

      <Footer />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border border-teal-500/30 bg-slate-900/95 px-4 py-2 text-xs font-semibold text-white shadow-2xl"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function previewTokens(raw: string, sampleName = "Invoice_2041_Acme.pdf"): string {
  const base = sampleName.replace(/\.pdf$/i, "");
  return raw
    .replaceAll("{{date}}", todayStamp())
    .replaceAll("{{name}}", base)
    .replaceAll("{{index}}", "01")
    .replaceAll("{{pages}}", "2")
    .replaceAll("{{page}}", "1")
    .replaceAll("{{total}}", "2");
}

function summarizeNodeFriendly(node: PipelineNode): string {
  switch (node.type) {
    case "split":
      return `Splits every ${node.config.everyNPages} page(s) into separate PDFs`;
    case "coverPage":
      return `Adds cover page "${String(node.config.title ?? "REPORT")}"`;
    case "batesNumber":
      return `Stamps ${node.config.prefix}0001, 0002... (${node.config.position})`;
    case "reorder":
      return node.config.action === "reverse"
        ? "Reverses page order"
        : node.config.action === "dropLast"
        ? "Removes last page"
        : "Removes first page";
    case "twoUp":
      return "Packs 2 pages side-by-side per landscape sheet";
    case "booklet":
      return "Arranges pages into a printable foldable booklet";
    case "toc":
      return `Generates "${String(node.config.heading ?? "TABLE OF CONTENTS")}" index page`;
    case "redact":
      return `Covers sensitive text (${node.config.applyTo === "all" ? "every page" : "page 1"})`;
    case "stamp":
      return `Writes "${previewTokens(String(node.config.text ?? ""))}" (${
        node.config.applyTo === "all" ? "every page" : "page 1 only"
      })`;
    case "watermark":
      return `"${String(node.config.text ?? "")}" across center`;
    case "pageNumbers":
      return `Adds "${previewTokens(String(node.config.format ?? ""))}"`;
    case "filter":
      return node.config.mode === "range"
        ? `Keeps pages ${node.config.range}`
        : node.config.mode === "all"
        ? "Keeps every page"
        : `Keeps ${node.config.mode} pages only`;
    case "rotate":
      return `Turns pages ${node.config.degrees}° clockwise`;
    case "metadata":
      return node.config.title
        ? `Clears author & sets title "${node.config.title}"`
        : "Erases hidden author & software info";
    case "merge": {
      const m = String(node.config.mergeMode ?? "append");
      const modeLabel =
        m === "interleave"
          ? "1-by-1 alternating"
          : m === "reverseSecond"
          ? "duplex zipper"
          : m === "oddEven"
          ? "odd + even"
          : m === "oddOnly"
          ? "odd pages"
          : m === "evenOnly"
          ? "even pages"
          : "normal";
      return `Merges (${modeLabel}) into ${previewTokens(String(node.config.outputName ?? "merged"))}.pdf`;
    }
    case "rename":
      return `Saves as ${previewTokens(String(node.config.template ?? ""))}.pdf`;
    case "compress":
      return "Optimizes & rebuilds PDF streams locally";
    case "crop":
      return `Crops ${node.config.topMm ?? 10}mm / ${node.config.rightMm ?? 10}mm / ${node.config.bottomMm ?? 10}mm / ${node.config.leftMm ?? 10}mm`;
    case "deletePages":
      return `Deletes pages "${String(node.config.pages ?? "1")}"`;
    case "extractPages":
      return `Extracts pages "${String(node.config.pages ?? "1")}"`;
    case "flatten":
      return "Flattens interactive AcroForm fields permanently";
    case "ocr":
      return `Runs local Tesseract OCR (${String(node.config.lang ?? "eng")})`;
    default:
      return "";
  }
}

function TokenChips({
  tokens,
  onInsert,
}: {
  tokens: { label: string; value: string }[];
  onInsert: (token: string) => void;
}) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      <span className="text-[10px] font-semibold text-slate-400">Insert:</span>
      {tokens.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onInsert(t.value)}
          className="rounded-full border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 text-[10px] font-bold text-teal-700 transition hover:bg-teal-500/20 dark:text-teal-300"
        >
          + {t.label}
        </button>
      ))}
    </div>
  );
}

function NodeInspector({
  node,
  sampleFileName,
  onChange,
}: {
  node: PipelineNode;
  sampleFileName: string;
  onChange: (key: string, value: string | number | boolean) => void;
}) {
  const meta = NODE_CATALOG.find((m) => m.type === node.type)!;
  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-500 focus:outline-none dark:border-white/10 dark:bg-slate-950 dark:text-white";
  const labelCls =
    "mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-300";

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        {meta.friendlyExplanation}
      </p>

      {node.type === "split" && (
        <div>
          <label className={labelCls}>How many pages per split PDF?</label>
          <input
            type="number"
            min="1"
            max="50"
            className={inputCls}
            value={Number(node.config.everyNPages ?? 1)}
            onChange={(e) => onChange("everyNPages", Math.max(1, Number(e.target.value)))}
          />
        </div>
      )}

      {node.type === "reorder" && (
        <div>
          <label className={labelCls}>Fix Scan Action</label>
          <select
            className={inputCls}
            value={String(node.config.action ?? "reverse")}
            onChange={(e) => onChange("action", e.target.value)}
          >
            <option value="reverse">Reverse entire page order (backwards scan)</option>
            <option value="dropLast">Remove trailing blank/last page</option>
            <option value="dropFirst">Remove cover/first page</option>
          </select>
        </div>
      )}

      {node.type === "twoUp" && (
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={Boolean(node.config.dividerLine ?? true)}
            onChange={(e) => onChange("dividerLine", e.target.checked)}
            className="accent-teal-500"
          />
          Draw a subtle center divider line between the 2 pages
        </label>
      )}

      {node.type === "booklet" && (
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={Boolean(node.config.dividerLine ?? false)}
            onChange={(e) => onChange("dividerLine", e.target.checked)}
            className="accent-teal-500"
          />
          Draw a subtle center fold line between pages
        </label>
      )}

      {node.type === "toc" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className={labelCls}>Index Page Heading</label>
            <input
              className={inputCls}
              value={String(node.config.heading ?? "TABLE OF CONTENTS")}
              onChange={(e) => onChange("heading", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Accent</label>
            <input
              type="color"
              className="h-8 w-full cursor-pointer rounded-xl border border-slate-200 bg-transparent dark:border-white/10"
              value={String(node.config.accentColor ?? "#0d9488")}
              onChange={(e) => onChange("accentColor", e.target.value)}
            />
          </div>
        </div>
      )}

      {node.type === "redact" && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div>
              <label className={labelCls}>From Left (mm)</label>
              <input
                type="number"
                className={inputCls}
                value={Number(node.config.xMm ?? 105)}
                onChange={(e) => onChange("xMm", Number(e.target.value))}
              />
            </div>
            <div>
              <label className={labelCls}>From Top (mm)</label>
              <input
                type="number"
                className={inputCls}
                value={Number(node.config.yMm ?? 80)}
                onChange={(e) => onChange("yMm", Number(e.target.value))}
              />
            </div>
            <div>
              <label className={labelCls}>Width (mm)</label>
              <input
                type="number"
                min="8"
                max="190"
                className={inputCls}
                value={Number(node.config.widthMm ?? 60)}
                onChange={(e) => onChange("widthMm", Number(e.target.value))}
              />
            </div>
            <div>
              <label className={labelCls}>Height (mm)</label>
              <input
                type="number"
                min="4"
                max="150"
                className={inputCls}
                value={Number(node.config.heightMm ?? 12)}
                onChange={(e) => onChange("heightMm", Number(e.target.value))}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Apply Black-Out Box To</label>
              <select
                className={inputCls}
                value={String(node.config.applyTo ?? "first")}
                onChange={(e) => onChange("applyTo", e.target.value)}
              >
                <option value="first">First page only</option>
                <option value="all">Every page</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Redaction Mode</label>
              <select
                className={inputCls}
                value={String(node.config.mode ?? "mask")}
                onChange={(e) => onChange("mode", e.target.value)}
              >
                <option value="mask">Visual Mask Only (keeps underlying text)</option>
                <option value="raster">Permanent Raster Burn-In (removes text)</option>
              </select>
            </div>
          </div>
          <div className="text-[10.5px] text-amber-700 dark:text-amber-300">
            {node.config.mode === "raster"
              ? "Permanent Raster Burn-In converts pages to images so hidden text cannot be copied (reduces vector sharpness)."
              : "Visual Mask draws an opaque box visually; underlying text remains selectable unless Raster Burn-In is selected."}
          </div>
        </div>
      )}

      {node.type === "coverPage" && (
        <div className="space-y-2">
          <div>
            <label className={labelCls}>Cover Title</label>
            <input
              className={inputCls}
              value={String(node.config.title ?? "")}
              onChange={(e) => onChange("title", e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Subtitle</label>
              <input
                className={inputCls}
                value={String(node.config.subtitle ?? "")}
                onChange={(e) => onChange("subtitle", e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Accent</label>
              <input
                type="color"
                className="h-8 w-full cursor-pointer rounded-xl border border-slate-200 bg-transparent dark:border-white/10"
                value={String(node.config.accentColor ?? "#0d9488")}
                onChange={(e) => onChange("accentColor", e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Prepared By / Student ID</label>
            <input
              className={inputCls}
              value={String(node.config.author ?? "")}
              onChange={(e) => onChange("author", e.target.value)}
            />
          </div>
        </div>
      )}

      {node.type === "batesNumber" && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div>
            <label className={labelCls}>Prefix</label>
            <input
              className={inputCls}
              value={String(node.config.prefix ?? "EXH-")}
              onChange={(e) => onChange("prefix", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Start At #</label>
            <input
              type="number"
              min="1"
              className={inputCls}
              value={Number(node.config.startAt ?? 1)}
              onChange={(e) => onChange("startAt", Math.max(1, Number(e.target.value)))}
            />
          </div>
          <div>
            <label className={labelCls}>Corner</label>
            <select
              className={inputCls}
              value={String(node.config.position ?? "top-right")}
              onChange={(e) => onChange("position", e.target.value)}
            >
              <option value="top-right">Top Right</option>
              <option value="top-left">Top Left</option>
              <option value="bottom-right">Bottom Right</option>
              <option value="bottom-left">Bottom Left</option>
            </select>
          </div>
        </div>
      )}

      {node.type === "stamp" && (
        <>
          <div>
            <label className={labelCls}>Text on the PDF</label>
            <input
              className={inputCls}
              value={String(node.config.text ?? "")}
              onChange={(e) => onChange("text", e.target.value)}
            />
            <TokenChips
              tokens={[
                { label: "Today's Date", value: "{{date}}" },
                { label: "File Name", value: "{{name}}" },
              ]}
              onInsert={(tok) =>
                onChange("text", `${String(node.config.text ?? "")} ${tok}`.trim())
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div>
              <label className={labelCls}>From Left (mm)</label>
              <input
                type="number"
                className={inputCls}
                value={Number(node.config.xMm ?? 105)}
                onChange={(e) => onChange("xMm", Number(e.target.value))}
              />
            </div>
            <div>
              <label className={labelCls}>From Top (mm)</label>
              <input
                type="number"
                className={inputCls}
                value={Number(node.config.yMm ?? 22)}
                onChange={(e) => onChange("yMm", Number(e.target.value))}
              />
            </div>
            <div>
              <label className={labelCls}>Pages</label>
              <select
                className={inputCls}
                value={String(node.config.applyTo ?? "first")}
                onChange={(e) => onChange("applyTo", e.target.value)}
              >
                <option value="first">First page only</option>
                <option value="all">Every page</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Color</label>
              <input
                type="color"
                className="h-8 w-full cursor-pointer rounded-xl border border-slate-200 bg-transparent dark:border-white/10"
                value={String(node.config.color ?? "#0d9488")}
                onChange={(e) => onChange("color", e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      {node.type === "watermark" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className={labelCls}>Watermark Text</label>
            <input
              className={inputCls}
              value={String(node.config.text ?? "")}
              onChange={(e) => onChange("text", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Color</label>
            <input
              type="color"
              className="h-8 w-full cursor-pointer rounded-xl border border-slate-200 bg-transparent dark:border-white/10"
              value={String(node.config.color ?? "#dc2626")}
              onChange={(e) => onChange("color", e.target.value)}
            />
          </div>
        </div>
      )}

      {node.type === "pageNumbers" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Format</label>
            <input
              className={inputCls}
              value={String(node.config.format ?? "Page {{page}} of {{total}}")}
              onChange={(e) => onChange("format", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Position</label>
            <select
              className={inputCls}
              value={String(node.config.position ?? "bottom-center")}
              onChange={(e) => onChange("position", e.target.value)}
            >
              <option value="bottom-left">Bottom Left</option>
              <option value="bottom-center">Bottom Center</option>
              <option value="bottom-right">Bottom Right</option>
            </select>
          </div>
        </div>
      )}

      {node.type === "filter" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Keep Pages</label>
            <select
              className={inputCls}
              value={String(node.config.mode ?? "all")}
              onChange={(e) => onChange("mode", e.target.value)}
            >
              <option value="all">Every page</option>
              <option value="range">Specific range (e.g. 1-2, 4)</option>
              <option value="odd">Odd pages only</option>
              <option value="even">Even pages only</option>
            </select>
          </div>
          {node.config.mode === "range" && (
            <div>
              <label className={labelCls}>Pages</label>
              <input
                className={inputCls}
                placeholder="1-2, 4"
                value={String(node.config.range ?? "1")}
                onChange={(e) => onChange("range", e.target.value)}
              />
            </div>
          )}
        </div>
      )}

      {node.type === "rotate" && (
        <div>
          <label className={labelCls}>Turn Direction</label>
          <select
            className={inputCls}
            value={String(node.config.degrees ?? 90)}
            onChange={(e) => onChange("degrees", Number(e.target.value))}
          >
            <option value="90">Turn Right (90°)</option>
            <option value="180">Flip Upside Down (180°)</option>
            <option value="270">Turn Left (270°)</option>
          </select>
        </div>
      )}

      {node.type === "metadata" && (
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={Boolean(node.config.stripAll ?? true)}
              onChange={(e) => onChange("stripAll", e.target.checked)}
              className="accent-teal-500"
            />
            Erase hidden author &amp; app details
          </label>
          <input
            className={inputCls}
            placeholder="Optional clean document title"
            value={String(node.config.title ?? "")}
            onChange={(e) => onChange("title", e.target.value)}
          />
        </div>
      )}

      {node.type === "merge" && (
        <div className="space-y-2.5">
          <div>
            <label className={labelCls}>How should we merge your PDFs?</label>
            <select
              className={inputCls}
              value={String(node.config.mergeMode ?? "append")}
              onChange={(e) => onChange("mergeMode", e.target.value)}
            >
              <option value="append">Normal Merge (all of PDF 1, then PDF 2)</option>
              <option value="interleave">Alternate 1-by-1 (P1 of PDF 1, P1 of PDF 2...)</option>
              <option value="reverseSecond">Double-Sided Scan Fix (1-by-1 + reverse 2nd PDF)</option>
              <option value="oddEven">Odd pages from 1st PDF + Even pages from 2nd PDF</option>
              <option value="oddOnly">Odd pages only from each PDF</option>
              <option value="evenOnly">Even pages only from each PDF</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Combined Filename</label>
            <input
              className={inputCls}
              value={String(node.config.outputName ?? "inkpipe_merged_{{date}}")}
              onChange={(e) => onChange("outputName", e.target.value)}
            />
          </div>
        </div>
      )}

      {node.type === "rename" && (
        <div>
          <label className={labelCls}>New Filename Pattern</label>
          <input
            className={inputCls}
            value={String(node.config.template ?? "{{date}}_{{index}}_{{name}}")}
            onChange={(e) => onChange("template", e.target.value)}
          />
          <TokenChips
            tokens={[
              { label: "Today's Date", value: "{{date}}" },
              { label: "File #", value: "{{index}}" },
              { label: "Original Name", value: "{{name}}" },
              { label: "Pages", value: "{{pages}}" },
            ]}
            onInsert={(tok) =>
              onChange("template", `${String(node.config.template ?? "")}_${tok}`)
            }
          />
          <div className="mt-1.5 text-[10.5px] text-slate-500">
            Preview: <strong className="font-mono">{previewTokens(String(node.config.template ?? ""), sampleFileName)}.pdf</strong>
          </div>
        </div>
      )}

      {node.type === "compress" && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Compression Strategy</label>
              <select
                className={inputCls}
                value={String(node.config.mode ?? "recompress")}
                onChange={(e) => onChange("mode", e.target.value)}
              >
                <option value="lossless">Lossless Stream Optimization (preserves all)</option>
                <option value="recompress">Balanced (recompress embedded images + keep text)</option>
                <option value="raster">Strong Rasterize (smallest scans, loses selectable text)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Image Quality</label>
              <select
                className={inputCls}
                value={String(node.config.quality ?? 0.72)}
                onChange={(e) => onChange("quality", Number(e.target.value))}
              >
                <option value="0.85">High Quality (85%)</option>
                <option value="0.72">Balanced (72%)</option>
                <option value="0.52">High Compression (52%)</option>
              </select>
            </div>
          </div>
          {node.config.mode === "raster" && (
            <div className="text-[10.5px] text-amber-700 dark:text-amber-300">
              Warning: Strong Rasterize converts PDF pages into JPEG images and removes selectable text.
            </div>
          )}
        </div>
      )}

      {node.type === "crop" && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              ["topMm", "Top (mm)"],
              ["rightMm", "Right (mm)"],
              ["bottomMm", "Bottom (mm)"],
              ["leftMm", "Left (mm)"],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className={labelCls}>{label}</label>
              <input
                type="number"
                min={0}
                max={90}
                className={inputCls}
                value={Number(node.config[key] ?? 10)}
                onChange={(e) => onChange(key, Math.max(0, Number(e.target.value)))}
              />
            </div>
          ))}
        </div>
      )}

      {(node.type === "deletePages" || node.type === "extractPages") && (
        <div>
          <label className={labelCls}>
            {node.type === "deletePages"
              ? "Pages to delete (e.g. 2, 4-6)"
              : "Pages to extract (e.g. 1-3, 5)"}
          </label>
          <input
            className={inputCls}
            placeholder="1, 3-4"
            value={String(node.config.pages ?? "1")}
            onChange={(e) => onChange("pages", e.target.value)}
          />
        </div>
      )}

      {node.type === "flatten" && (
        <div className="text-xs text-slate-600 dark:text-slate-300">
          Flattens fillable PDF form fields into static page content so values cannot be edited after export.
        </div>
      )}

      {node.type === "ocr" && (
        <div>
          <label className={labelCls}>OCR Language (Tesseract.js in Browser)</label>
          <select
            className={inputCls}
            value={String(node.config.lang ?? "eng")}
            onChange={(e) => onChange("lang", e.target.value)}
          >
            <option value="eng">English (eng)</option>
            <option value="ara">Arabic (ara)</option>
            <option value="eng+ara">Mixed English + Arabic (eng+ara)</option>
            <option value="fra">French (fra)</option>
            <option value="deu">German (deu)</option>
          </select>
        </div>
      )}
    </div>
  );
}
