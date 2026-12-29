"use client";

import React, { useRef, useState } from "react";
import {
  FileImage,
  FileCode2,
  FileText,
  GitCompare,
  ScanText,
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Archive,
  Images,
  XCircle,
} from "lucide-react";
import { zipSync } from "fflate";
import {
  imagesToPdf,
  markdownOrHtmlToPdf,
  pdfToImages,
  pdfToTextOrHtml,
  extractEmbeddedImages,
  compareTwoPdfs,
  runLocalOcrOnPdf,
  type EmbeddedImageExtractionResult,
  type PdfCompareReport,
} from "@/lib/conversions";
import { cn, formatBytes } from "@/lib/utils";

type TabId = "img2pdf" | "text2pdf" | "pdf2out" | "extractImg" | "compare" | "ocr";

function triggerDownload(bytes: Uint8Array | string, filename: string, mime: string) {
  const blob =
    typeof bytes === "string"
      ? new Blob([bytes], { type: mime })
      : new Blob([bytes.slice().buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ConversionsPanel() {
  const [tab, setTab] = useState<TabId>("img2pdf");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Image -> PDF
  const [imgFiles, setImgFiles] = useState<File[]>([]);

  // Markdown/HTML -> PDF
  const [markupMode, setMarkupMode] = useState<"markdown" | "html">("markdown");
  const [markupTitle, setMarkupTitle] = useState("Notes Export");
  const [markupBody, setMarkupBody] = useState(
    "# Lecture Summary\n\n- Key formula: O(n log n)\n- **Bold** & tabular formatting preserved locally.\n\n| Item | Status |\n| --- | --- |\n| Privacy | 100% Local |\n"
  );

  // PDF -> PNG/JPG/TXT/HTML
  const [exportPdf, setExportPdf] = useState<File | null>(null);
  const [exportFormat, setExportFormat] = useState<"png" | "jpg" | "txt" | "html">("png");
  const [extractedPreview, setExtractedPreview] = useState<{ text: string; isScanned: boolean } | null>(
    null
  );

  // Extract Embedded Images
  const [extractPdf, setExtractPdf] = useState<File | null>(null);
  const [extractedImages, setExtractedImages] = useState<EmbeddedImageExtractionResult | null>(null);

  // Compare 2 PDFs
  const [cmpA, setCmpA] = useState<File | null>(null);
  const [cmpB, setCmpB] = useState<File | null>(null);
  const [cmpReport, setCmpReport] = useState<PdfCompareReport | null>(null);
  const [cmpPageIdx, setCmpPageIdx] = useState(0);

  // Local OCR
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [ocrLang, setOcrLang] = useState("eng");
  const [ocrProgress, setOcrProgress] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<{
    text: string;
    pdfBytes: Uint8Array;
    name: string;
    hadNativeText: boolean;
  } | null>(null);
  const ocrAbortRef = useRef<AbortController | null>(null);

  const runAction = async (fn: () => Promise<void>) => {
    setError(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message || "Conversion failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-panel rounded-3xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-white">
            Local Conversions, Image Extraction, 3-Level Compare &amp; OCR
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Runs in browser memory via pdf-lib, locally bundled PDF.js worker, Marked, and Tesseract.js.
          </p>
        </div>
        <span className="rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-[10.5px] font-bold text-teal-700 dark:text-teal-300">
          Office (DOCX/XLSX/PPTX) requires desktop LibreOffice — never uploaded
        </span>
      </div>

      {/* Tabs */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {[
          { id: "img2pdf", label: "Images → PDF", icon: FileImage },
          { id: "text2pdf", label: "Markdown/HTML → PDF", icon: FileCode2 },
          { id: "pdf2out", label: "PDF → PNG/JPG/TXT/HTML", icon: FileText },
          { id: "extractImg", label: "Extract Embedded Images", icon: Images },
          { id: "compare", label: "Compare 2 PDFs", icon: GitCompare },
          { id: "ocr", label: "Local OCR (EN/AR)", icon: ScanText },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id as TabId);
                setError(null);
                setStatusMsg(null);
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition",
                tab === t.id
                  ? "border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300"
                  : "border-slate-200 bg-white text-slate-600 hover:border-teal-500/40 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {statusMsg && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {tab === "img2pdf" && (
        <div className="space-y-3">
          <input
            type="file"
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            multiple
            onChange={(e) => setImgFiles(Array.from(e.target.files ?? []))}
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-teal-500/15 file:px-4 file:py-1.5 file:text-xs file:font-bold file:text-teal-700 dark:text-slate-300 dark:file:text-teal-300"
          />
          {imgFiles.length > 0 && (
            <div className="text-xs text-slate-500">
              Selected {imgFiles.length} image(s): {imgFiles.map((f) => f.name).join(", ")}
            </div>
          )}
          <button
            type="button"
            disabled={busy || imgFiles.length === 0}
            onClick={() =>
              runAction(async () => {
                const inputs = await Promise.all(
                  imgFiles.map(async (f) => ({
                    name: f.name,
                    mime: f.type,
                    bytes: new Uint8Array(await f.arrayBuffer()),
                  }))
                );
                const pdf = await imagesToPdf(inputs);
                triggerDownload(pdf, "Images_Combined.pdf", "application/pdf");
                setStatusMsg(`Created A4 PDF from ${inputs.length} image(s).`);
              })
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Convert Images to PDF
          </button>
        </div>
      )}

      {tab === "text2pdf" && (
        <div className="space-y-3">
          <div className="text-[11px] text-slate-500">
            Preserves headings (H1–H4), lists, tables, blockquotes, links, page breaks (<code>&lt;hr&gt;</code> or <code>page-break-before: always</code>), and Unicode/Arabic via bundled Noto fonts. Complex external CSS/remote images are skipped for privacy.
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              value={markupMode}
              onChange={(e) => setMarkupMode(e.target.value as "markdown" | "html")}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-white/10 dark:bg-slate-950"
            >
              <option value="markdown">Markdown (.md)</option>
              <option value="html">HTML (.html)</option>
            </select>
            <input
              value={markupTitle}
              onChange={(e) => setMarkupTitle(e.target.value)}
              placeholder="Document title"
              className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-white/10 dark:bg-slate-950"
            />
          </div>
          <textarea
            rows={6}
            value={markupBody}
            onChange={(e) => setMarkupBody(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs dark:border-white/10 dark:bg-slate-950"
          />
          <button
            type="button"
            disabled={busy || !markupBody.trim()}
            onClick={() =>
              runAction(async () => {
                const pdf = await markdownOrHtmlToPdf(markupBody, markupMode, markupTitle);
                triggerDownload(
                  pdf,
                  `${markupTitle.replace(/\s+/g, "_") || "converted"}.pdf`,
                  "application/pdf"
                );
                setStatusMsg(`Converted formatted ${markupMode.toUpperCase()} to PDF locally.`);
              })
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Export as Formatted PDF
          </button>
        </div>
      )}

      {tab === "pdf2out" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => {
                setExportPdf(e.target.files?.[0] ?? null);
                setExtractedPreview(null);
              }}
              className="text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-teal-500/15 file:px-4 file:py-1.5 file:text-xs file:font-bold file:text-teal-700 dark:text-slate-300 dark:file:text-teal-300"
            />
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as "png" | "jpg" | "txt" | "html")}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold dark:border-white/10 dark:bg-slate-950"
            >
              <option value="png">PNG Page Renders (ZIP)</option>
              <option value="jpg">JPG Page Renders (ZIP)</option>
              <option value="txt">Native Text (.txt)</option>
              <option value="html">HTML Document (.html)</option>
            </select>
          </div>
          <button
            type="button"
            disabled={busy || !exportPdf}
            onClick={() =>
              runAction(async () => {
                if (!exportPdf) return;
                const bytes = new Uint8Array(await exportPdf.arrayBuffer());
                const base = exportPdf.name.replace(/\.pdf$/i, "");
                if (exportFormat === "png" || exportFormat === "jpg") {
                  const imgs = await pdfToImages(bytes, exportFormat, base);
                  if (imgs.length === 1) {
                    triggerDownload(
                      imgs[0].bytes,
                      imgs[0].name,
                      exportFormat === "png" ? "image/png" : "image/jpeg"
                    );
                  } else {
                    const zipMap: Record<string, Uint8Array> = {};
                    imgs.forEach((im) => (zipMap[im.name] = im.bytes));
                    triggerDownload(zipSync(zipMap, { level: 6 }), `${base}_${exportFormat}.zip`, "application/zip");
                  }
                  setStatusMsg(`Rendered ${imgs.length} page(s) to ${exportFormat.toUpperCase()}.`);
                } else {
                  const ext = await pdfToTextOrHtml(bytes);
                  setExtractedPreview({ text: ext.fullText, isScanned: ext.isLikelyScanned });
                  if (exportFormat === "txt") {
                    triggerDownload(ext.fullText, `${base}.txt`, "text/plain;charset=utf-8");
                  } else {
                    triggerDownload(ext.htmlOutput, `${base}.html`, "text/html;charset=utf-8");
                  }
                  setStatusMsg(
                    ext.isLikelyScanned
                      ? "Exported — very little native text found (likely scanned; use Local OCR tab)."
                      : `Extracted native text from ${ext.pages.length} page(s).`
                  );
                }
              })
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Archive className="h-3.5 w-3.5" />}
            Convert &amp; Download
          </button>
          {extractedPreview && (
            <pre className="max-h-40 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] dark:border-white/10 dark:bg-black/40">
              {extractedPreview.text.slice(0, 1500)}
            </pre>
          )}
        </div>
      )}

      {tab === "extractImg" && (
        <div className="space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Inspects internal PDF XObject image resources directly (JPEG streams &amp; Flate pixel streams) without rendering whole pages. Repeated image resources are deduplicated.
          </p>
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => {
              setExtractPdf(e.target.files?.[0] ?? null);
              setExtractedImages(null);
            }}
            className="text-xs"
          />
          <button
            type="button"
            disabled={busy || !extractPdf}
            onClick={() =>
              runAction(async () => {
                if (!extractPdf) return;
                const bytes = new Uint8Array(await extractPdf.arrayBuffer());
                const res = await extractEmbeddedImages(bytes);
                setExtractedImages(res);
                setStatusMsg(
                  res.images.length > 0
                    ? `Extracted ${res.images.length} embedded image(s) across ${res.totalPages} page(s).`
                    : `No directly extractable embedded images found across ${res.totalPages} page(s).`
                );
              })
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Images className="h-3.5 w-3.5" />}
            Extract Embedded Images
          </button>

          {extractedImages && (
            <div className="space-y-3">
              {extractedImages.pagesWithoutImages.length > 0 && (
                <div className="text-[11px] text-amber-700 dark:text-amber-300">
                  Pages without extractable images: {extractedImages.pagesWithoutImages.join(", ")}
                </div>
              )}
              {extractedImages.images.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const zipMap: Record<string, Uint8Array> = {};
                    extractedImages.images.forEach((im) => (zipMap[im.name] = im.bytes));
                    triggerDownload(zipSync(zipMap, { level: 6 }), "embedded_images.zip", "application/zip");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white"
                >
                  <Archive className="h-3.5 w-3.5" /> Download All as ZIP ({extractedImages.images.length})
                </button>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {extractedImages.images.map((im) => {
                  const previewUrl = URL.createObjectURL(
                    new Blob([im.bytes.slice().buffer], { type: im.mime })
                  );
                  return (
                    <div
                      key={im.id}
                      className="rounded-2xl border border-slate-200 bg-white/80 p-3 text-xs dark:border-white/10 dark:bg-black/30"
                    >
                      <img
                        src={previewUrl}
                        alt={im.name}
                        className="mb-2 h-28 w-full rounded-xl bg-slate-100 object-contain dark:bg-slate-900"
                      />
                      <div className="truncate font-bold">{im.name}</div>
                      <div className="text-[10.5px] text-slate-500">
                        {im.width}×{im.height}px · {formatBytes(im.size)} · Pages: {im.pages.join(", ")}
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerDownload(im.bytes, im.name, im.mime)}
                        className="mt-2 inline-flex items-center gap-1 font-bold text-teal-600 hover:underline dark:text-teal-300"
                      >
                        <Download className="h-3 w-3" /> Download {im.format.toUpperCase()}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "compare" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold">Original PDF (A)</label>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setCmpA(e.target.files?.[0] ?? null)}
                className="text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold">Modified PDF (B)</label>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setCmpB(e.target.files?.[0] ?? null)}
                className="text-xs"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={busy || !cmpA || !cmpB}
            onClick={() =>
              runAction(async () => {
                if (!cmpA || !cmpB) return;
                const [bA, bB] = await Promise.all([
                  cmpA.arrayBuffer().then((b) => new Uint8Array(b)),
                  cmpB.arrayBuffer().then((b) => new Uint8Array(b)),
                ]);
                const rep = await compareTwoPdfs(bA, bB, cmpA.name, cmpB.name);
                setCmpReport(rep);
                setCmpPageIdx(0);
                setStatusMsg(`Compared ${rep.pagesA}p vs ${rep.pagesB}p across 3 levels locally.`);
              })
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitCompare className="h-3.5 w-3.5" />}
            Run 3-Level Comparison
          </button>

          {cmpReport && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white/75 p-4 text-xs dark:border-white/10 dark:bg-black/30">
              <div className="font-bold">
                {cmpReport.fileA} ({cmpReport.pagesA}p) vs {cmpReport.fileB} ({cmpReport.pagesB}p)
              </div>
              <p className="text-[11px] text-slate-500">{cmpReport.explanation}</p>
              {cmpReport.metadataChanges.length > 0 && (
                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Metadata: {cmpReport.metadataChanges.join(", ")}
                </div>
              )}

              {/* Page selector */}
              <div className="flex flex-wrap gap-1.5">
                {cmpReport.pageDiffs.map((d, idx) => {
                  const hasChange =
                    d.structuralStatus !== "match" ||
                    d.textStatus === "changed" ||
                    (d.visualDiffPercent !== null && d.visualDiffPercent > 0.05);
                  return (
                    <button
                      key={d.page}
                      type="button"
                      onClick={() => setCmpPageIdx(idx)}
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        cmpPageIdx === idx
                          ? "bg-teal-600 text-white"
                          : hasChange
                          ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      )}
                    >
                      P{d.page} {hasChange ? "• Changed" : "• Match"}
                    </button>
                  );
                })}
              </div>

              {cmpReport.pageDiffs[cmpPageIdx] && (() => {
                const cur = cmpReport.pageDiffs[cmpPageIdx];
                return (
                  <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-white/10">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-[11px]">
                      <div>
                        <strong>Structural:</strong> {cur.structuralStatus} ({cur.dimsA || "—"} vs {cur.dimsB || "—"})
                      </div>
                      <div>
                        <strong>Text:</strong> {cur.textSummary}
                      </div>
                      <div>
                        <strong>Visual Pixel Diff:</strong>{" "}
                        {cur.visualDiffPercent !== null ? `${cur.visualDiffPercent}% changed` : "N/A"}
                      </div>
                    </div>
                    {(cur.removedWords.length > 0 || cur.addedWords.length > 0) && (
                      <div className="flex flex-wrap gap-2 text-[10.5px]">
                        {cur.removedWords.length > 0 && (
                          <span className="rounded bg-rose-500/15 px-2 py-0.5 text-rose-700 dark:text-rose-300">
                            − {cur.removedWords.join(", ")}
                          </span>
                        )}
                        {cur.addedWords.length > 0 && (
                          <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                            + {cur.addedWords.join(", ")}
                          </span>
                        )}
                      </div>
                    )}
                    {cur.previewADataUrl && cur.previewBDataUrl && cur.diffOverlayDataUrl && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <div className="mb-1 text-[10px] font-bold">PDF A</div>
                          <img src={cur.previewADataUrl} alt="PDF A" className="w-full rounded-lg border" />
                        </div>
                        <div>
                          <div className="mb-1 text-[10px] font-bold">PDF B</div>
                          <img src={cur.previewBDataUrl} alt="PDF B" className="w-full rounded-lg border" />
                        </div>
                        <div>
                          <div className="mb-1 text-[10px] font-bold text-rose-600">Visual Diff Overlay</div>
                          <img src={cur.diffOverlayDataUrl} alt="Visual Diff" className="w-full rounded-lg border" />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {tab === "ocr" && (
        <div className="space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Recognizes English, Arabic, mixed Arabic+English, French, or German locally via Tesseract.js and embeds selectable Unicode text using line bounding boxes.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => {
                setOcrFile(e.target.files?.[0] ?? null);
                setOcrResult(null);
              }}
              className="text-xs"
            />
            <select
              value={ocrLang}
              onChange={(e) => setOcrLang(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold dark:border-white/10 dark:bg-slate-950"
            >
              <option value="eng">English (eng)</option>
              <option value="ara">Arabic (ara)</option>
              <option value="eng+ara">Mixed English + Arabic (eng+ara)</option>
              <option value="fra">French (fra)</option>
              <option value="deu">German (deu)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || !ocrFile}
              onClick={() =>
                runAction(async () => {
                  if (!ocrFile) return;
                  const controller = new AbortController();
                  ocrAbortRef.current = controller;
                  const bytes = new Uint8Array(await ocrFile.arrayBuffer());
                  const res = await runLocalOcrOnPdf(
                    bytes,
                    ocrLang,
                    (_p, _t, note) => setOcrProgress(note || "Running OCR..."),
                    controller.signal
                  );
                  setOcrProgress(null);
                  setOcrResult({
                    text: res.text,
                    pdfBytes: res.searchablePdfBytes,
                    name: ocrFile.name.replace(/\.pdf$/i, ""),
                    hadNativeText: res.hadNativeText,
                  });
                  setStatusMsg("Local OCR complete! Download your searchable PDF or TXT below.");
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-500 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanText className="h-3.5 w-3.5" />}
              {ocrProgress || "Run Local Browser OCR"}
            </button>
            {busy && (
              <button
                type="button"
                onClick={() => ocrAbortRef.current?.abort()}
                className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-600"
              >
                <XCircle className="h-3.5 w-3.5" /> Cancel OCR
              </button>
            )}
          </div>

          {ocrResult && (
            <div className="space-y-2">
              {ocrResult.hadNativeText && (
                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Note: Native selectable text was already detected in this PDF before OCR.
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(ocrResult.pdfBytes, `${ocrResult.name}_searchable.pdf`, "application/pdf")
                  }
                  className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white"
                >
                  Download Searchable PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(ocrResult.text, `${ocrResult.name}_ocr.txt`, "text/plain;charset=utf-8")
                  }
                  className="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-bold dark:border-white/15"
                >
                  Download Extracted TXT
                </button>
              </div>
              <pre dir="auto" className="max-h-36 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] dark:border-white/10 dark:bg-black/40">
                {ocrResult.text.slice(0, 1500)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
