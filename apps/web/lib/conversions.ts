"use client";

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { marked } from "marked";
import { todayStamp } from "./utils";

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }
  return pdfjs;
}

export interface ImageInput {
  name: string;
  bytes: Uint8Array;
  mime: string;
}

/**
 * Convert PNG/JPG images into an A4 PDF completely locally via pdf-lib.
 */
export async function imagesToPdf(images: ImageInput[]): Promise<Uint8Array> {
  if (images.length === 0) throw new Error("Select at least one PNG or JPG image.");
  const doc = await PDFDocument.create();
  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 24;

  for (const img of images) {
    const isPng = img.mime.includes("png") || img.name.toLowerCase().endsWith(".png");
    const embedded = isPng ? await doc.embedPng(img.bytes) : await doc.embedJpg(img.bytes);
    const page = doc.addPage([pageW, pageH]);
    const availW = pageW - margin * 2;
    const availH = pageH - margin * 2;
    const scale = Math.min(availW / embedded.width, availH / embedded.height, 1);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;
    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  doc.setCreator("Inkpipe Local Studio");
  doc.setProducer("Inkpipe Local Studio");
  return doc.save();
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<\/(h1|h2|h3|h4|p|div|li|tr|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

/**
 * Convert Markdown or HTML into a clean multi-page A4 PDF locally.
 */
export async function markdownOrHtmlToPdf(
  content: string,
  mode: "markdown" | "html",
  title = "Converted Document"
): Promise<Uint8Array> {
  const html = mode === "markdown" ? String(await marked.parse(content)) : content;
  const plain = stripHtmlTags(html);
  const rawLines = plain.split(/\r?\n/);

  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setCreator("Inkpipe Local Studio");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 48;
  const maxW = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  page.drawText(title, { x: margin, y, size: 18, font: bold, color: rgb(0.06, 0.1, 0.16) });
  y -= 18;
  page.drawText(`Converted locally from ${mode.toUpperCase()} · ${todayStamp()}`, {
    x: margin,
    y,
    size: 9,
    font,
    color: rgb(0.45, 0.5, 0.58),
  });
  y -= 24;

  for (const raw of rawLines) {
    const trimmed = raw.trimEnd();
    if (!trimmed) {
      y -= 10;
      continue;
    }
    const words = trimmed.split(/\s+/);
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(test, 10.5) <= maxW) {
        line = test;
      } else {
        if (y < margin + 16) {
          page = doc.addPage([pageW, pageH]);
          y = pageH - margin;
        }
        page.drawText(line, { x: margin, y, size: 10.5, font, color: rgb(0.14, 0.19, 0.27) });
        y -= 15;
        line = w;
      }
    }
    if (line) {
      if (y < margin + 16) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - margin;
      }
      page.drawText(line, { x: margin, y, size: 10.5, font, color: rgb(0.14, 0.19, 0.27) });
      y -= 15;
    }
  }

  return doc.save();
}

export interface ExtractedPdfText {
  pages: string[];
  fullText: string;
  isLikelyScanned: boolean;
  htmlOutput: string;
}

/**
 * Extract native text from a PDF using pdfjs-dist locally, and flag scanned PDFs that need OCR.
 */
export async function pdfToTextOrHtml(bytes: Uint8Array): Promise<ExtractedPdfText> {
  const pdfjs = await loadPdfJs();
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    const strings = tc.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean);
    pages.push(strings.join(" ").replace(/\s+/g, " ").trim());
  }

  const totalChars = pages.reduce((acc, p) => acc + p.length, 0);
  const isLikelyScanned = pdf.numPages > 0 && totalChars / pdf.numPages < 25;
  const fullText = pages
    .map((p, idx) => `--- Page ${idx + 1} ---\n${p || "[No embedded text detected — may require OCR]"}`)
    .join("\n\n");

  const htmlPages = pages
    .map(
      (p, idx) =>
        `<section style="margin-bottom:24px;padding:16px;border:1px solid #e2e8f0;border-radius:10px;">
          <h2 style="font-size:14px;color:#0f766e;margin:0 0 8px 0;">Page ${idx + 1}</h2>
          <p style="font-size:14px;line-height:1.6;color:#1e293b;white-space:pre-wrap;">${
            (p || "[Scanned/empty page — run Local OCR]").replace(/</g, "&lt;")
          }</p>
        </section>`
    )
    .join("\n");

  const htmlOutput = `<!doctype html><html><head><meta charset="utf-8"><title>Inkpipe PDF Export</title></head><body style="font-family:system-ui,sans-serif;max-width:820px;margin:40px auto;padding:0 20px;"><h1>Extracted PDF Content</h1>${htmlPages}</body></html>`;

  return { pages, fullText, isLikelyScanned, htmlOutput };
}

export interface RenderedPageImage {
  name: string;
  bytes: Uint8Array;
  width: number;
  height: number;
}

/**
 * Render every page of a PDF to PNG or JPG locally in browser canvas via pdfjs-dist.
 */
export async function pdfToImages(
  bytes: Uint8Array,
  format: "png" | "jpg",
  baseName = "page",
  scale = 1.6
): Promise<RenderedPageImage[]> {
  if (typeof document === "undefined") {
    throw new Error("PDF to image rendering requires a browser canvas.");
  }
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const out: RenderedPageImage[] = [];
  const mime = format === "png" ? "image/png" : "image/jpeg";
  const ext = format === "png" ? "png" : "jpg";
  const cleanBase = baseName.replace(/\.pdf$/i, "");

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not acquire 2D canvas context.");
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Canvas export failed"))),
        mime,
        0.92
      );
    });
    out.push({
      name: `${cleanBase}_p${String(i).padStart(2, "0")}.${ext}`,
      bytes: new Uint8Array(await blob.arrayBuffer()),
      width: canvas.width,
      height: canvas.height,
    });
  }

  return out;
}

export interface PdfCompareReport {
  fileA: string;
  fileB: string;
  pagesA: number;
  pagesB: number;
  identicalPageCount: boolean;
  pageDiffs: {
    page: number;
    status: "match" | "changed" | "missing_in_a" | "missing_in_b";
    summary: string;
  }[];
}

/**
 * Compare two PDFs locally by page count and extracted text per page.
 */
export async function compareTwoPdfs(
  bytesA: Uint8Array,
  bytesB: Uint8Array,
  fileA = "Document_A.pdf",
  fileB = "Document_B.pdf"
): Promise<PdfCompareReport> {
  const [extA, extB] = await Promise.all([pdfToTextOrHtml(bytesA), pdfToTextOrHtml(bytesB)]);
  const maxPages = Math.max(extA.pages.length, extB.pages.length);
  const pageDiffs: PdfCompareReport["pageDiffs"] = [];

  for (let i = 0; i < maxPages; i++) {
    const a = extA.pages[i];
    const b = extB.pages[i];
    if (a === undefined) {
      pageDiffs.push({ page: i + 1, status: "missing_in_a", summary: `Added page in ${fileB}` });
    } else if (b === undefined) {
      pageDiffs.push({ page: i + 1, status: "missing_in_b", summary: `Removed page from ${fileA}` });
    } else if (a === b) {
      pageDiffs.push({ page: i + 1, status: "match", summary: "Identical extracted text" });
    } else {
      const wordsA = new Set(a.split(/\s+/).filter(Boolean));
      const wordsB = new Set(b.split(/\s+/).filter(Boolean));
      let delta = 0;
      wordsA.forEach((w) => {
        if (!wordsB.has(w)) delta++;
      });
      wordsB.forEach((w) => {
        if (!wordsA.has(w)) delta++;
      });
      pageDiffs.push({
        page: i + 1,
        status: "changed",
        summary: `Text differs (~${delta} word difference${delta === 1 ? "" : "s"})`,
      });
    }
  }

  return {
    fileA,
    fileB,
    pagesA: extA.pages.length,
    pagesB: extB.pages.length,
    identicalPageCount: extA.pages.length === extB.pages.length,
    pageDiffs,
  };
}

/**
 * Browser-based OCR using Tesseract.js + PDF.js.
 * Renders each page locally, recognizes text, and embeds an invisible searchable text layer.
 */
export async function runLocalOcrOnPdf(
  bytes: Uint8Array,
  lang = "eng",
  onProgress?: (page: number, total: number) => void
): Promise<{ text: string; searchablePdfBytes: Uint8Array }> {
  const rendered = await pdfToImages(bytes, "png", "ocr_page", 1.5);
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(lang);

  const outDoc = await PDFDocument.create();
  const font = await outDoc.embedFont(StandardFonts.Helvetica);
  const pageTexts: string[] = [];

  try {
    for (let i = 0; i < rendered.length; i++) {
      onProgress?.(i + 1, rendered.length);
      const img = rendered[i];
      const blob = new Blob([img.bytes.slice().buffer], { type: "image/png" });
      const { data } = await worker.recognize(blob);
      const recognized = (data.text || "").trim();
      pageTexts.push(`--- Page ${i + 1} ---\n${recognized}`);

      const embedded = await outDoc.embedPng(img.bytes);
      const page = outDoc.addPage([img.width * 0.75, img.height * 0.75]);
      const { width, height } = page.getSize();
      page.drawImage(embedded, { x: 0, y: 0, width, height });

      // Embed invisible searchable text layer
      if (recognized) {
        const cleanLines = recognized
          .split(/\r?\n/)
          .map((l) => l.replace(/[^\x20-\x7E]/g, " ").trim())
          .filter(Boolean)
          .slice(0, 60);
        let y = height - 24;
        for (const line of cleanLines) {
          page.drawText(line.slice(0, 110), {
            x: 18,
            y: Math.max(12, y),
            size: 8,
            font,
            color: rgb(0, 0, 0),
            opacity: 0.01,
          });
          y -= 12;
        }
      }
    }
  } finally {
    await worker.terminate();
  }

  outDoc.setCreator("Inkpipe Local OCR (Tesseract.js)");
  return {
    text: pageTexts.join("\n\n"),
    searchablePdfBytes: await outDoc.save(),
  };
}
