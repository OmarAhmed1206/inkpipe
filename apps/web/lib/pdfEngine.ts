"use client";

import { PDFDocument, PDFName, PDFRawStream, StandardFonts, degrees, rgb } from "pdf-lib";
import { zipSync } from "fflate";
import { type PipelineNode } from "./recipes";
import { pdfToImages, runLocalOcrOnPdf } from "./conversions";
import { todayStamp } from "./utils";

const MM_TO_PT = 2.8346456693;

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return rgb(0.05, 0.46, 0.43);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function parsePageRange(range: string, total: number, mode: string): number[] {
  if (mode === "odd") return Array.from({ length: total }, (_, i) => i).filter((i) => i % 2 === 0);
  if (mode === "even") return Array.from({ length: total }, (_, i) => i).filter((i) => i % 2 === 1);
  if (mode === "all" || range.trim().toLowerCase() === "all" || range.trim() === "") {
    return Array.from({ length: total }, (_, i) => i);
  }
  const indices = new Set<number>();
  for (const part of range.split(",")) {
    const p = part.trim();
    if (!p) continue;
    if (p.includes("-")) {
      const [aStr, bStr] = p.split("-");
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(total, parseInt(bStr, 10) || total);
      for (let i = a; i <= b; i++) indices.add(i - 1);
    } else {
      const n = parseInt(p, 10);
      if (n >= 1 && n <= total) indices.add(n - 1);
    }
  }
  return indices.size > 0 ? Array.from(indices).sort((a, b) => a - b) : [0];
}

function applyTemplate(
  template: string,
  vars: { name: string; index: number; pages: number }
): string {
  const base = vars.name.replace(/\.pdf$/i, "");
  return template
    .replaceAll("{{name}}", base)
    .replaceAll("{{date}}", todayStamp())
    .replaceAll("{{index}}", String(vars.index + 1).padStart(2, "0"))
    .replaceAll("{{pages}}", String(vars.pages))
    .replace(/[<>:"/\\|?*]+/g, "_");
}

export interface InputPdfFile {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
  pageCount: number;
}

export interface OutputPdfFile {
  name: string;
  bytes: Uint8Array;
  pageCount: number;
}

export interface RunLogEntry {
  nodeId: string;
  label: string;
  ms: number;
  detail: string;
}

export type BatchMode = "individual" | "combined" | "grouped" | "zip";

export type QcVerificationStatus = "PASS" | "WARNING" | "FAIL" | "NOT VERIFIED";

export interface OperationQcCheck {
  operation: string;
  status: QcVerificationStatus;
  detail: string;
}

export interface QualityChecks {
  opensSuccessfully: boolean;
  pagesAccountedFor: boolean;
  notCorrupted: boolean;
  metadataStripped: boolean | null;
  operationsApplied: boolean;
  downloadable: boolean;
  operationChecks: OperationQcCheck[];
}

export interface QualityReportItem {
  originalName: string;
  outputName: string;
  originalSize: number;
  finalSize: number;
  savedBytes: number;
  savedPercent: number;
  inputPages: number;
  outputPages: number;
  operationsExecuted: string[];
  status: QcVerificationStatus;
  errors: string[];
  warnings: string[];
  durationMs: number;
  checks: QualityChecks;
}

export interface FailedFileEntry {
  id: string;
  name: string;
  error: string;
}

export interface PipelineRunResult {
  outputs: OutputPdfFile[];
  logs: RunLogEntry[];
  totalMs: number;
  bytesProcessed: number;
  zipBytes: Uint8Array | null;
  qcReports?: QualityReportItem[];
  failedFiles?: FailedFileEntry[];
}

export async function generateDemoPdfs(): Promise<InputPdfFile[]> {
  const specs = [
    {
      name: "Invoice_2041_Acme.pdf",
      title: "INVOICE #2041",
      subtitle: "Acme Creative Studio · Billed to: Client Alpha",
      lines: [
        "Date Issued: 2026-12-20    Due Date: 2027-01-05",
        "Item 01 — Product Design Sprint                $1,400.00",
        "Item 02 — Interactive Prototype                $  850.00",
        "Item 03 — Design System Documentation          $  450.00",
        "--------------------------------------------------------",
        "TOTAL DUE:                                     $2,700.00",
      ],
      pages: 2,
      accent: [0.05, 0.58, 0.53] as [number, number, number],
    },
    {
      name: "Lab_Report_CSE311.pdf",
      title: "LAB REPORT · CSE311",
      subtitle: "Algorithms & Dynamic Programming — Ain Shams University",
      lines: [
        "Topic: Content-Aware Image Resizing (Seam Carving DAG)",
        "Status: Draft ready for final formatting and page numbers.",
        "",
        "1. Energy Function Evaluation across RGB gradients",
        "2. Topological Shortest Path in Directed Acyclic Graph",
        "3. Time Complexity Analysis: O(W × H) per seam",
      ],
      pages: 2,
      accent: [0.31, 0.27, 0.90] as [number, number, number],
    },
  ];

  const results: InputPdfFile[] = [];

  for (const spec of specs) {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);

    for (let p = 0; p < spec.pages; p++) {
      const page = doc.addPage([595.28, 841.89]);
      const { width, height } = page.getSize();

      page.drawRectangle({
        x: 42,
        y: height - 115,
        width: width - 84,
        height: 62,
        color: rgb(spec.accent[0], spec.accent[1], spec.accent[2]),
        opacity: 0.1,
      });
      page.drawRectangle({
        x: 42,
        y: height - 115,
        width: 5,
        height: 62,
        color: rgb(spec.accent[0], spec.accent[1], spec.accent[2]),
      });
      page.drawText(`${spec.title}${p > 0 ? " (Continued)" : ""}`, {
        x: 58,
        y: height - 80,
        size: 19,
        font: bold,
        color: rgb(0.08, 0.12, 0.18),
      });
      page.drawText(spec.subtitle, {
        x: 58,
        y: height - 101,
        size: 10.5,
        font,
        color: rgb(0.32, 0.38, 0.45),
      });

      let y = height - 160;
      const bodyLines =
        p === 0
          ? spec.lines
          : [
              `Appendix / Sheet ${p + 1} — Verification Notes`,
              "",
              "This sample page exists so you can test splitting,",
              "cover sheets, sequential Bates IDs, page reversing,",
              "stamps, watermarks, and batch renaming locally.",
            ];
      for (const line of bodyLines) {
        page.drawText(line, {
          x: 50,
          y,
          size: 11.5,
          font: line.startsWith("TOTAL") ? bold : font,
          color: rgb(0.15, 0.2, 0.28),
        });
        y -= 24;
      }

      page.drawLine({
        start: { x: 42, y: 62 },
        end: { x: width - 42, y: 62 },
        thickness: 0.6,
        color: rgb(0.82, 0.85, 0.89),
      });
    }

    const bytes = await doc.save();
    results.push({
      id: `demo_${Math.random().toString(36).slice(2, 8)}`,
      name: spec.name,
      size: bytes.byteLength,
      bytes,
      pageCount: spec.pages,
    });
  }

  return results;
}

export async function runPipeline(
  files: InputPdfFile[],
  nodes: PipelineNode[],
  onStep?: (nodeId: string, state: "running" | "done") => void
): Promise<PipelineRunResult> {
  const startAll = performance.now();
  const activeNodes = nodes.filter((n) => n.enabled);
  const logs: RunLogEntry[] = [];
  const bytesProcessed = files.reduce((acc, f) => acc + f.size, 0);

  let working: { name: string; doc: PDFDocument }[] = [];
  for (const f of files) {
    const doc = await PDFDocument.load(f.bytes, { ignoreEncryption: true });
    working.push({ name: f.name, doc });
  }

  for (const node of activeNodes) {
    onStep?.(node.id, "running");
    const t0 = performance.now();
    let detail = "";

    await new Promise((r) => setTimeout(r, 75));

    if (node.type === "split") {
      const everyN = Math.max(1, Number(node.config.everyNPages ?? 1));
      const next: { name: string; doc: PDFDocument }[] = [];
      for (const item of working) {
        const total = item.doc.getPageCount();
        const base = item.name.replace(/\.pdf$/i, "");
        let part = 1;
        for (let start = 0; start < total; start += everyN) {
          const end = Math.min(total, start + everyN);
          const indices = Array.from({ length: end - start }, (_, k) => start + k);
          const out = await PDFDocument.create();
          const copied = await out.copyPages(item.doc, indices);
          copied.forEach((p) => out.addPage(p));
          next.push({ name: `${base}_part${String(part).padStart(2, "0")}.pdf`, doc: out });
          part++;
        }
      }
      working = next;
      detail = `Split into ${working.length} file(s) (every ${everyN} page${everyN > 1 ? "s" : ""})`;
    } else if (node.type === "reorder") {
      const action = String(node.config.action ?? "reverse");
      const next: { name: string; doc: PDFDocument }[] = [];
      for (const item of working) {
        const total = item.doc.getPageCount();
        let indices = Array.from({ length: total }, (_, i) => i);
        if (action === "reverse") {
          indices = indices.reverse();
        } else if (action === "dropLast" && total > 1) {
          indices = indices.slice(0, total - 1);
        } else if (action === "dropFirst" && total > 1) {
          indices = indices.slice(1);
        }
        const out = await PDFDocument.create();
        const copied = await out.copyPages(item.doc, indices);
        copied.forEach((p) => out.addPage(p));
        next.push({ name: item.name, doc: out });
      }
      working = next;
      detail = `Reordered pages (${action})`;
    } else if (node.type === "twoUp") {
      const dividerLine = Boolean(node.config.dividerLine ?? true);
      const next: { name: string; doc: PDFDocument }[] = [];
      for (const item of working) {
        const srcPages = item.doc.getPages();
        const out = await PDFDocument.create();
        const embedded = await out.embedPages(srcPages);
        const sheetW = 841.89; // Landscape A4 width
        const sheetH = 595.28; // Landscape A4 height
        const margin = 20;
        const gap = 16;
        const slotW = (sheetW - margin * 2 - gap) / 2;
        const slotH = sheetH - margin * 2;

        for (let i = 0; i < embedded.length; i += 2) {
          const sheet = out.addPage([sheetW, sheetH]);
          for (let col = 0; col < 2; col++) {
            const ep = embedded[i + col];
            if (!ep) continue;
            const scale = Math.min(slotW / ep.width, slotH / ep.height);
            const drawW = ep.width * scale;
            const drawH = ep.height * scale;
            const slotX = margin + col * (slotW + gap);
            const x = slotX + (slotW - drawW) / 2;
            const y = margin + (slotH - drawH) / 2;
            sheet.drawPage(ep, { x, y, width: drawW, height: drawH });
          }
          if (dividerLine) {
            sheet.drawLine({
              start: { x: sheetW / 2, y: margin },
              end: { x: sheetW / 2, y: sheetH - margin },
              thickness: 0.7,
              color: rgb(0.82, 0.85, 0.89),
            });
          }
        }
        next.push({ name: item.name, doc: out });
      }
      working = next;
      detail = `Packed 2 pages per landscape sheet`;
    } else if (node.type === "booklet") {
      const dividerLine = Boolean(node.config.dividerLine ?? false);
      const next: { name: string; doc: PDFDocument }[] = [];
      for (const item of working) {
        const srcPages = item.doc.getPages();
        const total = srcPages.length;
        // Pad up to multiple of 4 for true saddle-stitch booklet imposition
        const paddedTotal = Math.ceil(total / 4) * 4;
        const out = await PDFDocument.create();
        const embedded = await out.embedPages(srcPages);
        const sheetW = 841.89;
        const sheetH = 595.28;
        const margin = 20;
        const gap = 16;
        const slotW = (sheetW - margin * 2 - gap) / 2;
        const slotH = sheetH - margin * 2;

        // Build saddle-stitch spreads: (last, first), (second, second-to-last), etc.
        let left = 0;
        let right = paddedTotal - 1;
        let sheetNum = 0;
        while (left < right) {
          const sheet = out.addPage([sheetW, sheetH]);
          const leftPageIdx = sheetNum % 2 === 0 ? right : left;
          const rightPageIdx = sheetNum % 2 === 0 ? left : right;

          [leftPageIdx, rightPageIdx].forEach((pIdx, col) => {
            if (pIdx >= embedded.length) return; // Blank padding page
            const ep = embedded[pIdx];
            const scale = Math.min(slotW / ep.width, slotH / ep.height);
            const drawW = ep.width * scale;
            const drawH = ep.height * scale;
            const slotX = margin + col * (slotW + gap);
            sheet.drawPage(ep, {
              x: slotX + (slotW - drawW) / 2,
              y: margin + (slotH - drawH) / 2,
              width: drawW,
              height: drawH,
            });
          });

          if (dividerLine) {
            sheet.drawLine({
              start: { x: sheetW / 2, y: margin },
              end: { x: sheetW / 2, y: sheetH - margin },
              thickness: 0.6,
              color: rgb(0.84, 0.87, 0.91),
            });
          }
          left++;
          right--;
          sheetNum++;
        }
        next.push({ name: item.name, doc: out });
      }
      working = next;
      detail = `Imposed foldable booklet spreads`;
    } else if (node.type === "toc") {
      const heading = String(node.config.heading ?? "TABLE OF CONTENTS");
      const accent = hexToRgb(String(node.config.accentColor ?? "#0d9488"));

      // Combines all documents into a clean binder with a Table of Contents at Page 1
      const combined = await PDFDocument.create();
      const tocPage = combined.addPage([595.28, 841.89]);
      const { width, height } = tocPage.getSize();
      const font = await combined.embedFont(StandardFonts.Helvetica);
      const bold = await combined.embedFont(StandardFonts.HelveticaBold);

      tocPage.drawRectangle({ x: 0, y: height - 90, width, height: 90, color: accent, opacity: 0.1 });
      tocPage.drawRectangle({ x: 0, y: height - 90, width: 6, height: 90, color: accent });
      tocPage.drawText(heading, { x: 48, y: height - 56, size: 20, font: bold, color: rgb(0.08, 0.12, 0.18) });
      tocPage.drawText(`Auto-generated index · ${working.length} section(s) · ${todayStamp()}`, {
        x: 48,
        y: height - 76,
        size: 9.5,
        font,
        color: rgb(0.4, 0.46, 0.54),
      });

      let currentStartPage = 2;
      let rowY = height - 135;
      for (let i = 0; i < working.length; i++) {
        const item = working[i];
        const count = item.doc.getPageCount();
        const label = `${String(i + 1).padStart(2, "0")}.  ${item.name.replace(/\.pdf$/i, "")}`;
        const pageStr = `Page ${currentStartPage} (${count}p)`;
        if (rowY > 64) {
          tocPage.drawText(label.slice(0, 56), {
            x: 48,
            y: rowY,
            size: 11,
            font: bold,
            color: rgb(0.14, 0.19, 0.27),
          });
          const pw = font.widthOfTextAtSize(pageStr, 10);
          tocPage.drawText(pageStr, {
            x: width - pw - 48,
            y: rowY,
            size: 10,
            font,
            color: accent,
          });
          tocPage.drawLine({
            start: { x: 48, y: rowY - 8 },
            end: { x: width - 48, y: rowY - 8 },
            thickness: 0.5,
            color: rgb(0.88, 0.9, 0.93),
          });
          rowY -= 28;
        }
        const copied = await combined.copyPages(item.doc, item.doc.getPageIndices());
        copied.forEach((p) => combined.addPage(p));
        currentStartPage += count;
      }

      working = [{ name: `Binder_TOC_${todayStamp()}.pdf`, doc: combined }];
      detail = `Generated Table of Contents + ${combined.getPageCount() - 1} content page(s)`;
    } else if (node.type === "redact") {
      const xMm = Number(node.config.xMm ?? 105);
      const yMm = Number(node.config.yMm ?? 80);
      const wMm = Math.max(8, Number(node.config.widthMm ?? 60));
      const hMm = Math.max(4, Number(node.config.heightMm ?? 12));
      const applyTo = String(node.config.applyTo ?? "first");
      const redactMode = String(node.config.mode ?? "mask");

      let boxed = 0;
      for (const item of working) {
        item.doc.getPages().forEach((page, pIdx) => {
          if (applyTo === "first" && pIdx !== 0) return;
          const { width, height } = page.getSize();
          const boxW = wMm * MM_TO_PT;
          const boxH = hMm * MM_TO_PT;
          const x = Math.min(Math.max(4, xMm * MM_TO_PT - boxW / 2), width - boxW - 4);
          const y = Math.min(Math.max(4, height - yMm * MM_TO_PT - boxH / 2), height - boxH - 4);
          page.drawRectangle({ x, y, width: boxW, height: boxH, color: rgb(0.03, 0.04, 0.06) });
          boxed++;
        });
      }

      if (redactMode === "raster" && typeof document !== "undefined") {
        const next: { name: string; doc: PDFDocument }[] = [];
        for (const item of working) {
          const maskedBytes = await item.doc.save();
          const rendered = await pdfToImages(maskedBytes, "png", item.name, 1.5);
          const rasterDoc = await PDFDocument.create();
          const origPages = item.doc.getPages();
          for (let p = 0; p < rendered.length; p++) {
            const emb = await rasterDoc.embedPng(rendered[p].bytes);
            const w = origPages[p]?.getWidth() ?? 595.28;
            const h = origPages[p]?.getHeight() ?? 841.89;
            const page = rasterDoc.addPage([w, h]);
            page.drawImage(emb, { x: 0, y: 0, width: w, height: h });
          }
          next.push({ name: item.name, doc: rasterDoc });
        }
        working = next;
        detail = `Applied permanent raster burn-in redaction on ${boxed} page(s)`;
      } else {
        detail = `Applied visual mask box to ${boxed} page(s) (vector text remains underneath unless Raster Burn-In is enabled)`;
      }
    } else if (node.type === "coverPage") {
      const title = String(node.config.title ?? "DOCUMENT REPORT").replaceAll("{{date}}", todayStamp());
      const subtitle = String(node.config.subtitle ?? "").replaceAll("{{date}}", todayStamp());
      const author = String(node.config.author ?? "").replaceAll("{{date}}", todayStamp());
      const accent = hexToRgb(String(node.config.accentColor ?? "#0d9488"));

      const next: { name: string; doc: PDFDocument }[] = [];
      for (const item of working) {
        const out = await PDFDocument.create();
        const cover = out.addPage([595.28, 841.89]);
        const { width, height } = cover.getSize();
        const font = await out.embedFont(StandardFonts.Helvetica);
        const bold = await out.embedFont(StandardFonts.HelveticaBold);

        cover.drawRectangle({ x: 0, y: 0, width: 22, height, color: accent });
        cover.drawRectangle({ x: 64, y: height - 210, width: 72, height: 5, color: accent });
        cover.drawText(title, { x: 64, y: height - 260, size: 28, font: bold, color: rgb(0.08, 0.12, 0.18) });
        if (subtitle) {
          cover.drawText(subtitle, { x: 64, y: height - 295, size: 14, font, color: rgb(0.35, 0.42, 0.5) });
        }
        if (author) {
          cover.drawText(author, { x: 64, y: 95, size: 11, font: bold, color: rgb(0.25, 0.3, 0.38) });
        }
        cover.drawText(`Generated locally · ${todayStamp()}`, {
          x: 64,
          y: 74,
          size: 9,
          font,
          color: rgb(0.5, 0.55, 0.62),
        });

        const copied = await out.copyPages(item.doc, item.doc.getPageIndices());
        copied.forEach((p) => out.addPage(p));
        next.push({ name: item.name, doc: out });
      }
      working = next;
      detail = `Prepended cover sheet to ${working.length} file(s)`;
    } else if (node.type === "batesNumber") {
      const prefix = String(node.config.prefix ?? "EXH-");
      let counter = Math.max(1, Number(node.config.startAt ?? 1));
      const digits = Math.min(8, Math.max(2, Number(node.config.digits ?? 4)));
      const position = String(node.config.position ?? "top-right");

      let totalStamped = 0;
      for (const item of working) {
        const font = await item.doc.embedFont(StandardFonts.CourierBold);
        item.doc.getPages().forEach((page) => {
          const label = `${prefix}${String(counter).padStart(digits, "0")}`;
          const { width, height } = page.getSize();
          const tw = font.widthOfTextAtSize(label, 10);
          const x = position.includes("left") ? 28 : width - tw - 28;
          const y = position.includes("bottom") ? 24 : height - 30;
          page.drawText(label, { x, y, size: 10, font, color: rgb(0.15, 0.2, 0.28) });
          counter++;
          totalStamped++;
        });
      }
      detail = `Stamped ${totalStamped} sequential Bates IDs (${prefix}...)`;
    } else if (node.type === "filter") {
      const range = String(node.config.range ?? "all");
      const mode = String(node.config.mode ?? "all");
      const next: { name: string; doc: PDFDocument }[] = [];
      let keptTotal = 0;
      for (const item of working) {
        const keep = parsePageRange(range, item.doc.getPageCount(), mode);
        const out = await PDFDocument.create();
        const copied = await out.copyPages(item.doc, keep);
        copied.forEach((p) => out.addPage(p));
        keptTotal += keep.length;
        next.push({ name: item.name, doc: out });
      }
      working = next;
      detail = `Kept ${keptTotal} page(s) (${mode === "range" ? range : mode})`;
    } else if (node.type === "merge") {
      const mergeMode = String(node.config.mergeMode ?? "append");
      const merged = await PDFDocument.create();

      if (mergeMode === "interleave" || mergeMode === "reverseSecond") {
        // Alternate 1 page from each PDF (optional reverse of 2nd PDF for duplex feeders)
        const queues = working.map((w, idx) => {
          const indices = w.doc.getPageIndices();
          return mergeMode === "reverseSecond" && idx === 1 ? indices.reverse() : indices;
        });
        const maxLen = Math.max(0, ...queues.map((q) => q.length));
        for (let p = 0; p < maxLen; p++) {
          for (let f = 0; f < working.length; f++) {
            const pageIdx = queues[f][p];
            if (pageIdx !== undefined) {
              const [copied] = await merged.copyPages(working[f].doc, [pageIdx]);
              merged.addPage(copied);
            }
          }
        }
      } else if (mergeMode === "oddEven") {
        // Odd pages (1,3,5...) from 1st PDF interleaved with Even pages (2,4,6...) from 2nd PDF (or remaining)
        const queues = working.map((w, idx) => {
          const indices = w.doc.getPageIndices();
          return idx === 0
            ? indices.filter((i) => i % 2 === 0) // 1-based odd
            : indices.filter((i) => i % 2 === 1); // 1-based even
        });
        const maxLen = Math.max(0, ...queues.map((q) => q.length));
        for (let p = 0; p < maxLen; p++) {
          for (let f = 0; f < working.length; f++) {
            const pageIdx = queues[f][p];
            if (pageIdx !== undefined) {
              const [copied] = await merged.copyPages(working[f].doc, [pageIdx]);
              merged.addPage(copied);
            }
          }
        }
      } else if (mergeMode === "oddOnly" || mergeMode === "evenOnly") {
        for (const item of working) {
          const indices = item.doc.getPageIndices().filter((i) =>
            mergeMode === "oddOnly" ? i % 2 === 0 : i % 2 === 1
          );
          if (indices.length > 0) {
            const copied = await merged.copyPages(item.doc, indices);
            copied.forEach((p) => merged.addPage(p));
          }
        }
      } else {
        for (const item of working) {
          const copied = await merged.copyPages(item.doc, item.doc.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
      }

      const outName = applyTemplate(String(node.config.outputName ?? "merged_{{date}}"), {
        name: working[0]?.name ?? "document",
        index: 0,
        pages: merged.getPageCount(),
      });
      working = [{ name: `${outName}.pdf`, doc: merged }];
      detail = `Merged (${mergeMode}) into 1 PDF (${merged.getPageCount()} pages)`;
    } else if (node.type === "rotate") {
      const deg = Number(node.config.degrees ?? 90);
      const applyTo = String(node.config.applyTo ?? "all");
      let count = 0;
      for (const item of working) {
        item.doc.getPages().forEach((page, idx) => {
          if (applyTo === "first" && idx !== 0) return;
          const current = page.getRotation().angle;
          page.setRotation(degrees((current + deg) % 360));
          count++;
        });
      }
      detail = `Rotated ${count} page(s) by ${deg}°`;
    } else if (node.type === "stamp") {
      const rawText = String(node.config.text ?? "APPROVED");
      const xMm = Number(node.config.xMm ?? 105);
      const yMm = Number(node.config.yMm ?? 22);
      const fontSize = Number(node.config.fontSize ?? 13);
      const color = hexToRgb(String(node.config.color ?? "#0d9488"));
      const opacity = Number(node.config.opacity ?? 0.92);
      const applyTo = String(node.config.applyTo ?? "first");

      let stamped = 0;
      for (let i = 0; i < working.length; i++) {
        const item = working[i];
        const font = await item.doc.embedFont(StandardFonts.HelveticaBold);
        const text = rawText
          .replaceAll("{{date}}", todayStamp())
          .replaceAll("{{name}}", item.name.replace(/\.pdf$/i, ""))
          .replaceAll("{{index}}", String(i + 1).padStart(2, "0"));
        const pages = item.doc.getPages();
        pages.forEach((page, pIdx) => {
          if (applyTo === "first" && pIdx !== 0) return;
          const { width, height } = page.getSize();
          const textWidth = font.widthOfTextAtSize(text, fontSize);
          const x = Math.min(Math.max(8, xMm * MM_TO_PT - textWidth / 2), width - textWidth - 8);
          const y = Math.min(Math.max(8, height - yMm * MM_TO_PT - fontSize / 2), height - fontSize - 8);
          page.drawText(text, { x, y, size: fontSize, font, color, opacity });
          stamped++;
        });
      }
      detail = `Stamped "${rawText.slice(0, 22)}" on ${stamped} page(s)`;
    } else if (node.type === "watermark") {
      const text = String(node.config.text ?? "CONFIDENTIAL");
      const fontSize = Number(node.config.fontSize ?? 46);
      const opacity = Number(node.config.opacity ?? 0.14);
      const angle = Number(node.config.angle ?? -38);
      const color = hexToRgb(String(node.config.color ?? "#dc2626"));

      let marked = 0;
      for (const item of working) {
        const font = await item.doc.embedFont(StandardFonts.HelveticaBold);
        item.doc.getPages().forEach((page) => {
          const { width, height } = page.getSize();
          const textWidth = font.widthOfTextAtSize(text, fontSize);
          page.drawText(text, {
            x: width / 2 - textWidth * 0.35,
            y: height / 2 + fontSize * 0.5,
            size: fontSize,
            font,
            color,
            opacity,
            rotate: degrees(angle),
          });
          marked++;
        });
      }
      detail = `Watermarked ${marked} page(s)`;
    } else if (node.type === "pageNumbers") {
      const fmt = String(node.config.format ?? "Page {{page}} of {{total}}");
      const position = String(node.config.position ?? "bottom-center");
      const fontSize = Number(node.config.fontSize ?? 9);
      const marginMm = Number(node.config.marginMm ?? 11);

      let numbered = 0;
      for (const item of working) {
        const font = await item.doc.embedFont(StandardFonts.Helvetica);
        const pages = item.doc.getPages();
        const total = pages.length;
        pages.forEach((page, idx) => {
          const label = fmt
            .replaceAll("{{page}}", String(idx + 1))
            .replaceAll("{{total}}", String(total));
          const { width } = page.getSize();
          const tw = font.widthOfTextAtSize(label, fontSize);
          const marginPt = marginMm * MM_TO_PT;
          const x =
            position === "bottom-left"
              ? marginPt
              : position === "bottom-right"
              ? width - tw - marginPt
              : (width - tw) / 2;
          page.drawText(label, {
            x,
            y: marginPt,
            size: fontSize,
            font,
            color: rgb(0.35, 0.4, 0.48),
          });
          numbered++;
        });
      }
      detail = `Numbered ${numbered} page(s) (${position})`;
    } else if (node.type === "metadata") {
      const stripAll = Boolean(node.config.stripAll ?? true);
      const title = String(node.config.title ?? "").trim();
      for (const item of working) {
        if (stripAll) {
          item.doc.setAuthor("");
          item.doc.setCreator("Inkpipe Local Studio");
          item.doc.setProducer("Inkpipe Local Studio");
          item.doc.setSubject("");
          item.doc.setKeywords([]);
        }
        if (title) item.doc.setTitle(title);
      }
      detail = `Cleaned metadata on ${working.length} file(s)`;
    } else if (node.type === "rename") {
      const tpl = String(node.config.template ?? "{{date}}_{{name}}");
      working = working.map((item, idx) => {
        const renamed = applyTemplate(tpl, {
          name: item.name,
          index: idx,
          pages: item.doc.getPageCount(),
        });
        return { ...item, name: renamed.endsWith(".pdf") ? renamed : `${renamed}.pdf` };
      });
      detail = `Renamed ${working.length} file(s)`;
    } else if (node.type === "compress") {
      const mode = String(node.config.mode ?? "recompress");
      const quality = Math.min(0.95, Math.max(0.3, Number(node.config.quality ?? 0.72)));
      const next: { name: string; doc: PDFDocument }[] = [];
      let recompressedImages = 0;

      for (const item of working) {
        const beforeBytes = await item.doc.save({ useObjectStreams: true });

        if (mode === "raster" && typeof document !== "undefined") {
          const scale = quality >= 0.8 ? 1.4 : quality >= 0.65 ? 1.15 : 0.95;
          const rendered = await pdfToImages(beforeBytes, "jpg", item.name, scale);
          const rasterDoc = await PDFDocument.create();
          const origPages = item.doc.getPages();
          for (let p = 0; p < rendered.length; p++) {
            const emb = await rasterDoc.embedJpg(rendered[p].bytes);
            const w = origPages[p]?.getWidth() ?? 595.28;
            const h = origPages[p]?.getHeight() ?? 841.89;
            const page = rasterDoc.addPage([w, h]);
            page.drawImage(emb, { x: 0, y: 0, width: w, height: h });
          }
          const rasterBytes = await rasterDoc.save({ useObjectStreams: true });
          if (rasterBytes.byteLength < beforeBytes.byteLength) {
            next.push({ name: item.name, doc: rasterDoc });
          } else {
            next.push({ name: item.name, doc: await PDFDocument.load(beforeBytes) });
          }
          continue;
        }

        // Lossless rebuild + optional browser embedded JPEG recompression (preserves all vector text!)
        const rebuilt = await PDFDocument.create();
        const copied = await rebuilt.copyPages(item.doc, item.doc.getPageIndices());
        copied.forEach((p) => rebuilt.addPage(p));

        if (mode === "recompress" && typeof document !== "undefined") {
          const indirects = rebuilt.context.enumerateIndirectObjects();
          for (const [, obj] of indirects) {
            if (!(obj instanceof PDFRawStream)) continue;
            if (obj.dict.get(PDFName.of("Subtype")) !== PDFName.of("Image")) continue;
            const filter = obj.dict.get(PDFName.of("Filter"))?.toString() ?? "";
            if (!filter.includes("DCTDecode")) continue;
            try {
              const origImgBytes = obj.contents;
              const blob = new Blob([origImgBytes.slice().buffer], { type: "image/jpeg" });
              const bmp = await createImageBitmap(blob);
              const maxDim = quality >= 0.8 ? 1600 : quality >= 0.65 ? 1200 : 900;
              const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
              const w = Math.max(1, Math.round(bmp.width * scale));
              const h = Math.max(1, Math.round(bmp.height * scale));
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d");
              if (!ctx) continue;
              ctx.drawImage(bmp, 0, 0, w, h);
              bmp.close();
              const newBlob = await new Promise<Blob | null>((res) =>
                canvas.toBlob((b) => res(b), "image/jpeg", quality)
              );
              if (newBlob && newBlob.size < origImgBytes.byteLength) {
                const newArr = new Uint8Array(await newBlob.arrayBuffer());
                (obj as unknown as { contents: Uint8Array }).contents = newArr;
                obj.dict.set(PDFName.of("Width"), rebuilt.context.obj(w));
                obj.dict.set(PDFName.of("Height"), rebuilt.context.obj(h));
                obj.dict.set(PDFName.of("Length"), rebuilt.context.obj(newArr.byteLength));
                recompressedImages++;
              }
            } catch {
              // Keep original image stream if browser cannot decode
            }
          }
        }

        const afterBytes = await rebuilt.save({ useObjectStreams: true });
        if (afterBytes.byteLength <= beforeBytes.byteLength) {
          next.push({ name: item.name, doc: rebuilt });
        } else {
          // Never return a larger file from compression step
          next.push({ name: item.name, doc: await PDFDocument.load(beforeBytes) });
        }
      }
      working = next;
      detail =
        mode === "raster"
          ? `Raster-compressed ${working.length} file(s) at ${Math.round(quality * 100)}% quality`
          : recompressedImages > 0
          ? `Recompressed ${recompressedImages} embedded image(s) + rebuilt streams`
          : `Lossless stream optimization on ${working.length} file(s)`;
    } else if (node.type === "crop") {
      const topPt = Math.max(0, Number(node.config.topMm ?? 10)) * MM_TO_PT;
      const rightPt = Math.max(0, Number(node.config.rightMm ?? 10)) * MM_TO_PT;
      const bottomPt = Math.max(0, Number(node.config.bottomMm ?? 10)) * MM_TO_PT;
      const leftPt = Math.max(0, Number(node.config.leftMm ?? 10)) * MM_TO_PT;
      let cropped = 0;
      for (const item of working) {
        item.doc.getPages().forEach((page) => {
          const { width, height } = page.getSize();
          const newW = Math.max(72, width - leftPt - rightPt);
          const newH = Math.max(72, height - topPt - bottomPt);
          page.setCropBox(leftPt, bottomPt, newW, newH);
          cropped++;
        });
      }
      detail = `Cropped margins on ${cropped} page(s)`;
    } else if (node.type === "deletePages") {
      const spec = String(node.config.pages ?? "1");
      const next: { name: string; doc: PDFDocument }[] = [];
      let removed = 0;
      for (const item of working) {
        const total = item.doc.getPageCount();
        const toDelete = new Set(parsePageRange(spec, total, "range"));
        const keep = item.doc.getPageIndices().filter((i) => !toDelete.has(i));
        if (keep.length === 0) {
          throw new Error(`Delete Pages ("${spec}") would remove all pages from ${item.name}.`);
        }
        removed += total - keep.length;
        const out = await PDFDocument.create();
        const copied = await out.copyPages(item.doc, keep);
        copied.forEach((p) => out.addPage(p));
        next.push({ name: item.name, doc: out });
      }
      working = next;
      detail = `Deleted ${removed} page(s) matching "${spec}"`;
    } else if (node.type === "extractPages") {
      const spec = String(node.config.pages ?? "1");
      const next: { name: string; doc: PDFDocument }[] = [];
      let kept = 0;
      for (const item of working) {
        const keep = parsePageRange(spec, item.doc.getPageCount(), "range");
        kept += keep.length;
        const out = await PDFDocument.create();
        const copied = await out.copyPages(item.doc, keep);
        copied.forEach((p) => out.addPage(p));
        next.push({ name: item.name, doc: out });
      }
      working = next;
      detail = `Extracted ${kept} page(s) matching "${spec}"`;
    } else if (node.type === "flatten") {
      let flattened = 0;
      for (const item of working) {
        try {
          const form = item.doc.getForm();
          form.flatten();
          flattened++;
        } catch {
          // Document has no AcroForm fields; safe no-op
        }
      }
      detail = `Flattened interactive form fields on ${flattened} file(s)`;
    } else if (node.type === "ocr") {
      const lang = String(node.config.lang ?? "eng");
      const next: { name: string; doc: PDFDocument }[] = [];
      for (const item of working) {
        const rawBytes = await item.doc.save();
        const ocrRes = await runLocalOcrOnPdf(rawBytes, lang);
        const searchableDoc = await PDFDocument.load(ocrRes.searchablePdfBytes);
        next.push({ name: item.name, doc: searchableDoc });
      }
      working = next;
      detail = `Completed local browser OCR (${lang}) on ${working.length} file(s)`;
    }

    const ms = Math.round(performance.now() - t0);
    logs.push({ nodeId: node.id, label: node.label, ms, detail });
    onStep?.(node.id, "done");
  }

  const outputs: OutputPdfFile[] = [];
  for (const item of working) {
    const bytes = await item.doc.save({ useObjectStreams: true });
    outputs.push({ name: item.name, bytes, pageCount: item.doc.getPageCount() });
  }

  let zipBytes: Uint8Array | null = null;
  if (outputs.length > 1) {
    const zipMap: Record<string, Uint8Array> = {};
    outputs.forEach((o, idx) => {
      const uniqueName = zipMap[o.name] ? `${idx + 1}_${o.name}` : o.name;
      zipMap[uniqueName] = o.bytes;
    });
    zipBytes = zipSync(zipMap, { level: 6 });
  }

  return {
    outputs,
    logs,
    totalMs: Math.round(performance.now() - startAll),
    bytesProcessed,
    zipBytes,
  };
}

/**
 * Verify an output PDF buffer genuinely opens, accounts for pages, and applied requested checks.
 */
export async function verifyOutputPdf(params: {
  originalName: string;
  originalSize: number;
  inputPages: number;
  output: OutputPdfFile;
  nodes: PipelineNode[];
  logs: RunLogEntry[];
  durationMs: number;
}): Promise<QualityReportItem> {
  const { originalName, originalSize, inputPages, output, nodes, logs, durationMs } = params;
  const active = nodes.filter((n) => n.enabled);
  const errors: string[] = [];
  const warnings: string[] = [];
  const operationChecks: OperationQcCheck[] = [];

  const headerStr = new TextDecoder().decode(output.bytes.slice(0, 5));
  const notCorrupted = output.bytes.byteLength > 0 && headerStr === "%PDF-";
  let opensSuccessfully = false;
  let pagesAccountedFor = false;
  let metadataStripped: boolean | null = null;
  let actualPages = 0;

  try {
    const reloaded = await PDFDocument.load(output.bytes);
    opensSuccessfully = true;
    actualPages = reloaded.getPageCount();
    pagesAccountedFor = actualPages === output.pageCount && actualPages > 0;

    for (const step of active) {
      if (step.type === "metadata" && Boolean(step.config.stripAll ?? true)) {
        const author = (reloaded.getAuthor() ?? "").trim();
        const subject = (reloaded.getSubject() ?? "").trim();
        metadataStripped = author === "" && subject === "";
        operationChecks.push({
          operation: step.label,
          status: metadataStripped ? "PASS" : "WARNING",
          detail: metadataStripped
            ? "Verified Author & Subject fields are empty."
            : "Author/Subject fields not completely empty.",
        });
        if (!metadataStripped) warnings.push("Author/Subject metadata fields were not empty.");
      } else if (step.type === "merge") {
        const ok = actualPages > 0;
        operationChecks.push({
          operation: step.label,
          status: ok ? "PASS" : "FAIL",
          detail: `Merged output contains ${actualPages} page(s) (from ${inputPages} input page(s)).`,
        });
      } else if (step.type === "deletePages") {
        const reduced = actualPages < inputPages;
        operationChecks.push({
          operation: step.label,
          status: reduced ? "PASS" : "WARNING",
          detail: reduced
            ? `Verified page count reduced (${inputPages}p → ${actualPages}p).`
            : `Page count stayed ${actualPages}p (specified pages may be out of range).`,
        });
        if (!reduced) warnings.push(`Delete Pages did not reduce page count (${actualPages}p).`);
      } else if (step.type === "extractPages") {
        const ok = actualPages > 0 && actualPages <= inputPages;
        operationChecks.push({
          operation: step.label,
          status: ok ? "PASS" : "FAIL",
          detail: `Extracted ${actualPages} page(s) from ${inputPages} input page(s).`,
        });
      } else if (step.type === "rotate") {
        const expectedDeg = Number(step.config.degrees ?? 90) % 360;
        const actualDeg = reloaded.getPages()[0]?.getRotation().angle ?? 0;
        operationChecks.push({
          operation: step.label,
          status: actualDeg !== 0 || expectedDeg === 0 ? "PASS" : "NOT VERIFIED",
          detail: `Page 1 rotation angle is ${actualDeg}°.`,
        });
      } else if (step.type === "compress") {
        const saved = originalSize - output.bytes.byteLength;
        const pct = originalSize > 0 ? Math.round((saved / originalSize) * 100) : 0;
        if (saved > 0) {
          operationChecks.push({
            operation: step.label,
            status: "PASS",
            detail: `Reduced size by ${pct}% (${saved} bytes saved).`,
          });
        } else {
          operationChecks.push({
            operation: step.label,
            status: "WARNING",
            detail: "No size reduction achieved (file was already tightly compressed).",
          });
          warnings.push("Compression achieved 0% savings — file was already optimized.");
        }
      } else if (step.type === "redact") {
        const rMode = String(step.config.mode ?? "mask");
        if (rMode === "raster") {
          operationChecks.push({
            operation: step.label,
            status: "PASS",
            detail: "Raster burn-in mode flattened page to image (underlying vector text removed).",
          });
        } else {
          operationChecks.push({
            operation: step.label,
            status: "WARNING",
            detail: "Visual mask only — underlying selectable text is NOT permanently removed.",
          });
          warnings.push("Visual Mask mode only covers text visually; use Raster Burn-In for permanent redaction.");
        }
      } else if (step.type === "ocr") {
        const creator = reloaded.getCreator() ?? "";
        const ok = creator.includes("OCR");
        operationChecks.push({
          operation: step.label,
          status: ok ? "PASS" : "NOT VERIFIED",
          detail: ok ? "Searchable OCR PDF layer generated." : "Could not independently verify OCR text layer.",
        });
      } else {
        operationChecks.push({
          operation: step.label,
          status: "NOT VERIFIED",
          detail: "Executed in pipeline; visual/semantic effect requires user preview.",
        });
      }
    }
  } catch (err) {
    errors.push(`Output PDF failed integrity reload: ${(err as Error).message}`);
  }

  const operationsApplied = logs.length === active.length;
  const downloadable = output.bytes instanceof Uint8Array && output.bytes.byteLength > 0;
  const savedBytes = originalSize - output.bytes.byteLength;
  const savedPercent = originalSize > 0 ? Math.round((savedBytes / originalSize) * 100) : 0;

  const hasFail = !opensSuccessfully || !notCorrupted || !pagesAccountedFor || errors.length > 0 || operationChecks.some((c) => c.status === "FAIL");
  const hasWarn = warnings.length > 0 || operationChecks.some((c) => c.status === "WARNING");
  const allNotVerified = operationChecks.length > 0 && operationChecks.every((c) => c.status === "NOT VERIFIED");

  const status: QcVerificationStatus = hasFail
    ? "FAIL"
    : hasWarn
    ? "WARNING"
    : allNotVerified
    ? "NOT VERIFIED"
    : "PASS";

  return {
    originalName,
    outputName: output.name,
    originalSize,
    finalSize: output.bytes.byteLength,
    savedBytes,
    savedPercent,
    inputPages,
    outputPages: actualPages || output.pageCount,
    operationsExecuted: active.map((n) => n.label),
    status,
    errors,
    warnings,
    durationMs,
    checks: {
      opensSuccessfully,
      pagesAccountedFor,
      notCorrupted,
      metadataStripped,
      operationsApplied,
      downloadable,
      operationChecks,
    },
  };
}

/**
 * Smart Batch Processing across 4 modes:
 * - individual: runs pipeline separately per file (fault-isolated, supports retry)
 * - combined: runs pipeline across all files together
 * - grouped: processes paired/grouped chunks of files independently
 * - zip: runs per-file and always packages a ZIP archive
 */
export async function runBatchPipeline(
  files: InputPdfFile[],
  nodes: PipelineNode[],
  options: {
    mode: BatchMode;
    groupSize?: number;
    onStep?: (nodeId: string, state: "running" | "done") => void;
    onFileProgress?: (done: number, total: number, currentName: string) => void;
  }
): Promise<PipelineRunResult> {
  const startAll = performance.now();
  const { mode, groupSize = 2, onStep, onFileProgress } = options;

  if (mode === "combined") {
    onFileProgress?.(0, files.length, files.map((f) => f.name).join(", "));
    const res = await runPipeline(files, nodes, onStep);
    const totalInputPages = files.reduce((a, f) => a + f.pageCount, 0);
    const totalInputBytes = files.reduce((a, f) => a + f.size, 0);
    const qcReports: QualityReportItem[] = [];
    for (const out of res.outputs) {
      qcReports.push(
        await verifyOutputPdf({
          originalName: files.length === 1 ? files[0].name : `${files.length} combined files`,
          originalSize: totalInputBytes,
          inputPages: totalInputPages,
          output: out,
          nodes,
          logs: res.logs,
          durationMs: res.totalMs,
        })
      );
    }
    onFileProgress?.(files.length, files.length, "Complete");
    return { ...res, qcReports, failedFiles: [] };
  }

  // Individual, Grouped, or Batch ZIP
  const batches: InputPdfFile[][] =
    mode === "grouped"
      ? Array.from({ length: Math.ceil(files.length / Math.max(1, groupSize)) }, (_, i) =>
          files.slice(i * Math.max(1, groupSize), (i + 1) * Math.max(1, groupSize))
        )
      : files.map((f) => [f]);

  const allOutputs: OutputPdfFile[] = [];
  const allLogs: RunLogEntry[] = [];
  const qcReports: QualityReportItem[] = [];
  const failedFiles: FailedFileEntry[] = [];
  let bytesProcessed = 0;

  for (let b = 0; b < batches.length; b++) {
    const batch = batches[b];
    const batchLabel = batch.map((f) => f.name).join(" + ");
    onFileProgress?.(b, batches.length, batchLabel);
    const tFile = performance.now();
    try {
      const res = await runPipeline(batch, nodes, onStep);
      const fileMs = Math.round(performance.now() - tFile);
      bytesProcessed += res.bytesProcessed;
      allOutputs.push(...res.outputs);
      if (b === 0) allLogs.push(...res.logs);

      const inSize = batch.reduce((a, f) => a + f.size, 0);
      const inPages = batch.reduce((a, f) => a + f.pageCount, 0);
      for (const out of res.outputs) {
        qcReports.push(
          await verifyOutputPdf({
            originalName: batch.length === 1 ? batch[0].name : `Group ${b + 1} (${batch.length} files)`,
            originalSize: inSize,
            inputPages: inPages,
            output: out,
            nodes,
            logs: res.logs,
            durationMs: fileMs,
          })
        );
      }
    } catch (err) {
      const msg = (err as Error).message || "Failed to process PDF";
      batch.forEach((f) => {
        failedFiles.push({ id: f.id, name: f.name, error: msg });
        qcReports.push({
          originalName: f.name,
          outputName: "—",
          originalSize: f.size,
          finalSize: 0,
          savedBytes: 0,
          savedPercent: 0,
          inputPages: f.pageCount,
          outputPages: 0,
          operationsExecuted: [],
          status: "FAIL",
          errors: [msg],
          warnings: [],
          durationMs: Math.round(performance.now() - tFile),
          checks: {
            opensSuccessfully: false,
            pagesAccountedFor: false,
            notCorrupted: false,
            metadataStripped: null,
            operationsApplied: false,
            downloadable: false,
            operationChecks: [],
          },
        });
      });
    }
  }
  onFileProgress?.(batches.length, batches.length, "Complete");

  let zipBytes: Uint8Array | null = null;
  if (allOutputs.length > 1 || (mode === "zip" && allOutputs.length >= 1)) {
    const zipMap: Record<string, Uint8Array> = {};
    allOutputs.forEach((o, idx) => {
      const uniqueName = zipMap[o.name] ? `${idx + 1}_${o.name}` : o.name;
      zipMap[uniqueName] = o.bytes;
    });
    zipBytes = zipSync(zipMap, { level: 6 });
  }

  return {
    outputs: allOutputs,
    logs: allLogs,
    totalMs: Math.round(performance.now() - startAll),
    bytesProcessed,
    zipBytes,
    qcReports,
    failedFiles,
  };
}
