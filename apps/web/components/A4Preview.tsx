"use client";

import React, { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crosshair, RotateCw, Shield, Layers, FileText, Scissors, ArrowUpDown, Columns2, BookOpen } from "lucide-react";
import { type PipelineNode } from "@/lib/recipes";
import { todayStamp } from "@/lib/utils";

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

export function A4Preview({
  nodes,
  sampleFileName,
  fileCount = 1,
  onUpdateStampCoords,
  onSelectNode,
}: {
  nodes: PipelineNode[];
  sampleFileName?: string;
  fileCount?: number;
  onUpdateStampCoords?: (nodeId: string, xMm: number, yMm: number) => void;
  onSelectNode?: (nodeId: string) => void;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const stampRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const stampNodes = nodes.filter((n) => n.type === "stamp" && n.enabled);
  const redactNodes = nodes.filter((n) => n.type === "redact" && n.enabled);
  const watermarkNodes = nodes.filter((n) => n.type === "watermark" && n.enabled);
  const numberNode = nodes.find((n) => n.type === "pageNumbers" && n.enabled);
  const rotateNode = nodes.find((n) => n.type === "rotate" && n.enabled);
  const filterNode = nodes.find((n) => n.type === "filter" && n.enabled);
  const metadataNode = nodes.find((n) => n.type === "metadata" && n.enabled);
  const mergeNode = nodes.find((n) => n.type === "merge" && n.enabled);
  const renameNode = nodes.find((n) => n.type === "rename" && n.enabled);
  const coverNode = nodes.find((n) => n.type === "coverPage" && n.enabled);
  const tocNode = nodes.find((n) => n.type === "toc" && n.enabled);
  const batesNode = nodes.find((n) => n.type === "batesNumber" && n.enabled);
  const splitNode = nodes.find((n) => n.type === "split" && n.enabled);
  const reorderNode = nodes.find((n) => n.type === "reorder" && n.enabled);
  const twoUpNode = nodes.find((n) => n.type === "twoUp" && n.enabled);
  const bookletNode = nodes.find((n) => n.type === "booklet" && n.enabled);

  const rotationDeg = rotateNode ? Number(rotateNode.config.degrees ?? 0) : 0;
  const activeDraggable = stampNodes[0] ?? redactNodes[0] ?? null;

  const getBoundsForStamp = (stampId: string) => {
    const sheetEl = sheetRef.current;
    const stampEl = stampRefs.current[stampId];
    if (!sheetEl || sheetEl.clientWidth === 0 || sheetEl.clientHeight === 0) {
      return { minX: 0.18, maxX: 0.82, minY: 0.06, maxY: 0.94 };
    }
    const padPx = 6;
    const halfW = stampEl ? stampEl.offsetWidth / 2 + padPx : 42;
    const halfH = stampEl ? stampEl.offsetHeight / 2 + padPx : 12;
    const minX = Math.min(0.45, halfW / sheetEl.clientWidth);
    const maxX = Math.max(0.55, 1 - halfW / sheetEl.clientWidth);
    const minY = Math.min(0.45, halfH / sheetEl.clientHeight);
    const maxY = Math.max(0.55, 1 - halfH / sheetEl.clientHeight);
    return { minX, maxX, minY, maxY };
  };

  const updateFromPointer = (nodeId: string, clientX: number, clientY: number) => {
    if (!onUpdateStampCoords || !sheetRef.current) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const { minX, maxX, minY, maxY } = getBoundsForStamp(nodeId);
    const xPct = Math.min(Math.max(minX, (clientX - rect.left) / rect.width), maxX);
    const yPct = Math.min(Math.max(minY, (clientY - rect.top) / rect.height), maxY);
    onUpdateStampCoords(
      nodeId,
      Math.round(xPct * A4_WIDTH_MM),
      Math.round(yPct * A4_HEIGHT_MM)
    );
  };

  const baseFileName = (sampleFileName ?? "Invoice_2041_Acme.pdf").replace(/\.pdf$/i, "");

  const computeOutputName = () => {
    if (splitNode) {
      return `${baseFileName}_part01.pdf (+ZIP)`;
    }
    if (tocNode) {
      return `Binder_TOC_${todayStamp()}.pdf`;
    }
    if (mergeNode) {
      return (
        String(mergeNode.config.outputName ?? "inkpipe_merged_{{date}}")
          .replaceAll("{{date}}", todayStamp())
          .replaceAll("{{pages}}", "4") + ".pdf"
      );
    }
    if (renameNode) {
      return (
        String(renameNode.config.template ?? "{{date}}_{{index}}_{{name}}")
          .replaceAll("{{date}}", todayStamp())
          .replaceAll("{{index}}", "01")
          .replaceAll("{{name}}", baseFileName)
          .replaceAll("{{pages}}", "2") + ".pdf"
      );
    }
    return `${baseFileName}.pdf`;
  };

  const numFormat = numberNode
    ? String(numberNode.config.format ?? "Page {{page}} of {{total}}")
        .replaceAll("{{page}}", "1")
        .replaceAll("{{total}}", mergeNode ? "4" : "2")
    : "";
  const numPos = numberNode ? String(numberNode.config.position ?? "bottom-center") : "bottom-center";

  const batesLabel = batesNode
    ? `${String(batesNode.config.prefix ?? "EXH-")}${String(
        Number(batesNode.config.startAt ?? 1)
      ).padStart(Number(batesNode.config.digits ?? 4), "0")}`
    : "";
  const batesPos = batesNode ? String(batesNode.config.position ?? "top-right") : "top-right";

  return (
    <div className="flex flex-col items-center">
      {/* Live Status Header */}
      <div className="mb-3 flex w-full items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <Crosshair className="h-3.5 w-3.5 text-teal-500" />
          {activeDraggable ? "Drag or click on page to position" : "Live Document Preview"}
        </span>
        <div className="flex items-center gap-1.5">
          {rotationDeg !== 0 && (
            <span className="flex items-center gap-1 rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-600 dark:text-orange-300">
              <RotateCw className="h-2.5 w-2.5" /> {rotationDeg}°
            </span>
          )}
          {filterNode && filterNode.config.mode !== "all" && (
            <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:text-teal-300">
              {filterNode.config.mode === "range"
                ? `p.${filterNode.config.range}`
                : `${filterNode.config.mode} pages`}
            </span>
          )}
        </div>
      </div>

      {/* Stacked sheets indicator */}
      <div className="relative flex w-full max-w-[300px] items-center justify-center">
        {!mergeNode && fileCount > 1 && (
          <div className="pointer-events-none absolute -right-2 top-2 h-full w-full rounded-xl border border-slate-300/70 bg-slate-100/80 dark:border-white/10 dark:bg-slate-800/50" />
        )}

        {/* Main A4 Sheet */}
        <motion.div
          ref={sheetRef}
          animate={{
            rotate: rotationDeg,
            scale: rotationDeg === 90 || rotationDeg === 270 ? 0.72 : 1,
          }}
          transition={{ type: "spring", stiffness: 220, damping: 24 }}
          onPointerDown={(e) => {
            const targetId = draggingId || activeDraggable?.id;
            if (!targetId) return;
            setDraggingId(targetId);
            updateFromPointer(targetId, e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingId) return;
            updateFromPointer(draggingId, e.clientX, e.clientY);
          }}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => setDraggingId(null)}
          className={`relative aspect-[210/297] w-full select-none overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl shadow-slate-900/15 dark:border-white/20 dark:shadow-black/50 ${
            activeDraggable ? "cursor-crosshair touch-none" : "cursor-default"
          }`}
        >
          {/* Subtle millimeter grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.25]"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(13,148,136,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(13,148,136,0.12) 1px, transparent 1px)",
              backgroundSize: "10% 10%",
            }}
          />

          {/* Either Styled Cover Page, Auto-TOC, OR Document Body */}
          {tocNode ? (
            <div className="pointer-events-none relative p-5 text-slate-800">
              <div
                className="mb-3 rounded-lg p-2.5"
                style={{
                  backgroundColor: `${String(tocNode.config.accentColor ?? "#0d9488")}18`,
                  borderLeft: `4px solid ${String(tocNode.config.accentColor ?? "#0d9488")}`,
                }}
              >
                <div className="text-[11px] font-black tracking-tight text-slate-900">
                  {String(tocNode.config.heading ?? "TABLE OF CONTENTS")}
                </div>
                <div className="text-[7px] text-slate-500">Auto-indexed pages · {todayStamp()}</div>
              </div>
              <div className="space-y-2 pt-1">
                {["01. Invoice_2041_Acme", "02. Lab_Report_CSE311"].map((row, idx) => (
                  <div key={row} className="flex items-center justify-between border-b border-slate-100 pb-1.5 text-[8.5px]">
                    <span className="font-bold text-slate-700">{row}</span>
                    <span className="font-mono font-bold text-teal-600">Page {idx === 0 ? 2 : 4}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : coverNode ? (
            <div className="pointer-events-none relative flex h-full flex-col justify-between p-6 text-slate-800">
              <div
                className="absolute inset-y-0 left-0 w-3"
                style={{ backgroundColor: String(coverNode.config.accentColor ?? "#0d9488") }}
              />
              <div className="mt-12 pl-3">
                <div
                  className="mb-3 h-1 w-10 rounded"
                  style={{ backgroundColor: String(coverNode.config.accentColor ?? "#0d9488") }}
                />
                <div className="text-sm font-black tracking-tight text-slate-900">
                  {String(coverNode.config.title ?? "SUBMISSION REPORT").replaceAll("{{date}}", todayStamp())}
                </div>
                <div className="mt-1 text-[9px] text-slate-500">
                  {String(coverNode.config.subtitle ?? "").replaceAll("{{date}}", todayStamp())}
                </div>
              </div>
              <div className="pl-3">
                <div className="text-[8.5px] font-bold text-slate-700">
                  {String(coverNode.config.author ?? "").replaceAll("{{date}}", todayStamp())}
                </div>
                <div className="text-[7px] text-slate-400">Cover Page · {todayStamp()}</div>
              </div>
            </div>
          ) : (
            <div className="pointer-events-none relative p-5 text-slate-800">
              <div className="mb-3.5 rounded-lg border-l-4 border-teal-600 bg-teal-50/80 p-2.5">
                <div className="truncate text-[11px] font-extrabold tracking-tight text-slate-900">
                  {metadataNode && String(metadataNode.config.title || "").trim()
                    ? String(metadataNode.config.title)
                    : baseFileName.replace(/_/g, " ")}
                </div>
                <div className="text-[7.5px] text-slate-500">
                  {mergeNode
                    ? `Combined ${fileCount || 2} documents`
                    : "Live Page 1 · 100% Local"}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="h-2 w-11/12 rounded bg-slate-200" />
                <div className="h-2 w-full rounded bg-slate-200" />
                <div className="h-2 w-4/5 rounded bg-slate-200" />
              </div>

              <div className="mt-4 rounded-lg border border-slate-200 p-2.5">
                <div className="mb-2 flex justify-between">
                  <div className="h-1.5 w-20 rounded bg-slate-300" />
                  <div className="h-1.5 w-10 rounded bg-slate-300" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-1.5 w-full rounded bg-slate-100" />
                  <div className="h-1.5 w-5/6 rounded bg-slate-100" />
                  <div className="h-1.5 w-3/4 rounded bg-slate-100" />
                </div>
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="h-2 w-full rounded bg-slate-200" />
                <div className="h-2 w-2/3 rounded bg-slate-200" />
                <div className="h-2 w-5/6 rounded bg-slate-200" />
              </div>
            </div>
          )}

          {/* Live Watermarks */}
          <AnimatePresence>
            {watermarkNodes.map((wm) => (
              <motion.div
                key={wm.id}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: Number(wm.config.opacity ?? 0.14), scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
              >
                <span
                  className="whitespace-nowrap font-black tracking-widest"
                  style={{
                    color: String(wm.config.color ?? "#dc2626"),
                    fontSize: `${Math.max(14, Number(wm.config.fontSize ?? 46) * 0.42)}px`,
                    transform: `rotate(${Number(wm.config.angle ?? -38)}deg)`,
                  }}
                >
                  {String(wm.config.text ?? "CONFIDENTIAL")}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Live Interactive Stamps (outer div owns translate(-50%,-50%) so Framer Motion never breaks centering!) */}
          <AnimatePresence>
            {stampNodes.map((st) => {
              const { minX, maxX, minY, maxY } = getBoundsForStamp(st.id);
              const safeXPct = Math.min(Math.max(minX, Number(st.config.xMm ?? 105) / A4_WIDTH_MM), maxX);
              const safeYPct = Math.min(Math.max(minY, Number(st.config.yMm ?? 22) / A4_HEIGHT_MM), maxY);
              const text = String(st.config.text ?? "APPROVED")
                .replaceAll("{{date}}", todayStamp())
                .replaceAll("{{name}}", baseFileName)
                .replaceAll("{{index}}", "01");

              return (
                <div
                  key={st.id}
                  ref={(el) => {
                    stampRefs.current[st.id] = el;
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setDraggingId(st.id);
                    onSelectNode?.(st.id);
                  }}
                  style={{
                    left: `${safeXPct * 100}%`,
                    top: `${safeYPct * 100}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  className="absolute max-w-[88%] cursor-grab active:cursor-grabbing"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: Number(st.config.opacity ?? 0.92), scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    style={{
                      color: String(st.config.color ?? "#0d9488"),
                      fontSize: `${Math.max(7.5, Number(st.config.fontSize ?? 13) * 0.7)}px`,
                    }}
                    className="truncate whitespace-nowrap rounded border border-dashed border-current bg-white/90 px-1.5 py-0.5 font-extrabold shadow-sm"
                  >
                    {text}
                  </motion.div>
                </div>
              );
            })}
          </AnimatePresence>

          {/* Live Black-Out Redact Boxes */}
          <AnimatePresence>
            {redactNodes.map((rd) => {
              const safeXPct = Math.min(Math.max(0.16, Number(rd.config.xMm ?? 105) / A4_WIDTH_MM), 0.84);
              const safeYPct = Math.min(Math.max(0.08, Number(rd.config.yMm ?? 80) / A4_HEIGHT_MM), 0.92);
              const wPct = Math.min(85, Math.max(8, (Number(rd.config.widthMm ?? 60) / A4_WIDTH_MM) * 100));
              const hPct = Math.min(40, Math.max(2.5, (Number(rd.config.heightMm ?? 12) / A4_HEIGHT_MM) * 100));
              return (
                <div
                  key={rd.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setDraggingId(rd.id);
                    onSelectNode?.(rd.id);
                  }}
                  style={{
                    left: `${safeXPct * 100}%`,
                    top: `${safeYPct * 100}%`,
                    width: `${wPct}%`,
                    height: `${hPct}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  className="absolute cursor-grab rounded-sm bg-slate-950 shadow-sm ring-1 ring-amber-400/50 active:cursor-grabbing"
                />
              );
            })}
          </AnimatePresence>

          {/* Live Bates Stamp */}
          <AnimatePresence>
            {batesNode && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`pointer-events-none absolute font-mono text-[8px] font-bold text-slate-700 ${
                  batesPos.includes("bottom") ? "bottom-3" : "top-2.5"
                } ${batesPos.includes("left") ? "left-3" : "right-3"}`}
              >
                {batesLabel}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Live Page Number Footer */}
          <AnimatePresence>
            {numberNode && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className={`pointer-events-none absolute text-[7.5px] font-semibold text-slate-500 ${
                  numPos === "bottom-left"
                    ? "left-3 text-left"
                    : numPos === "bottom-right"
                    ? "right-3 text-right"
                    : "inset-x-0 text-center"
                }`}
                style={{
                  bottom: `${Math.max(2, (Number(numberNode.config.marginMm ?? 11) / A4_HEIGHT_MM) * 100)}%`,
                }}
              >
                {numFormat}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Live Output Pills underneath the sheet */}
      <div className="mt-3.5 flex w-full flex-col gap-1.5">
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2 text-[11px] dark:border-white/10 dark:bg-white/[0.04]">
          <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <FileText className="h-3.5 w-3.5 text-teal-500" />
            Output Name
          </span>
          <strong className="ml-2 truncate font-mono text-[10.5px] text-slate-900 dark:text-white">
            {computeOutputName()}
          </strong>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px]">
          {bookletNode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-700 dark:text-cyan-300">
              <BookOpen className="h-2.5 w-2.5" /> Foldable Booklet
            </span>
          )}
          {twoUpNode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
              <Columns2 className="h-2.5 w-2.5" /> 2-Per-Sheet Landscape
            </span>
          )}
          {splitNode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 font-bold text-sky-700 dark:text-sky-300">
              <Scissors className="h-2.5 w-2.5" /> Split every {splitNode.config.everyNPages}p
            </span>
          )}
          {reorderNode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/15 px-2 py-0.5 font-bold text-orange-700 dark:text-orange-300">
              <ArrowUpDown className="h-2.5 w-2.5" /> {String(reorderNode.config.action)}
            </span>
          )}
          {mergeNode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 font-bold text-violet-700 dark:text-violet-300">
              <Layers className="h-2.5 w-2.5" /> Merged into 1 PDF
            </span>
          )}
          {metadataNode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
              <Shield className="h-2.5 w-2.5" /> Hidden Info Erased
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
