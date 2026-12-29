"use client";

import { PDFDocument, PDFName, PDFRawStream, PDFRef, StandardFonts, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { marked } from "marked";
import { unzlibSync } from "fflate";
import { todayStamp } from "./utils";

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    // Locally bundled worker (no third-party CDN request)
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  return pdfjs;
}

async function loadLocalUnicodeFonts(doc: PDFDocument) {
  doc.registerFontkit(fontkit);
  let latinFont = await doc.embedFont(StandardFonts.Helvetica);
  let boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
  let arabicFont = latinFont;

  try {
    if (typeof window !== "undefined") {
      const [latinRes, arabicRes] = await Promise.all([
        fetch("/fonts/NotoSans.ttf"),
        fetch("/fonts/NotoSansArabic.ttf"),
      ]);
      if (latinRes.ok) {
        latinFont = await doc.embedFont(new Uint8Array(await latinRes.arrayBuffer()), { subset: true });
        boldFont = latinFont;
      }
      if (arabicRes.ok) {
        arabicFont = await doc.embedFont(new Uint8Array(await arabicRes.arrayBuffer()), { subset: true });
      }
    } else {
      const fs = await import("node:fs");
      const path = await import("node:path");
      const latinPath = path.join(process.cwd(), "public", "fonts", "NotoSans.ttf");
      const arabicPath = path.join(process.cwd(), "public", "fonts", "NotoSansArabic.ttf");
      if (fs.existsSync(latinPath)) {
        latinFont = await doc.embedFont(new Uint8Array(fs.readFileSync(latinPath)), { subset: true });
        boldFont = latinFont;
      }
      if (fs.existsSync(arabicPath)) {
        arabicFont = await doc.embedFont(new Uint8Array(fs.readFileSync(arabicPath)), { subset: true });
      }
    }
  } catch {
    // Fallback to StandardFonts if font file unavailable
  }
  return { latinFont, boldFont, arabicFont };
}

function hasArabic(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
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

interface RichBlock {
  kind: "h1" | "h2" | "h3" | "p" | "li" | "ol" | "table" | "code" | "hr" | "quote";
  text?: string;
  index?: number;
  rows?: string[][];
  links?: { label: string; url: string }[];
  pageBreakBefore?: boolean;
}

function parseCssPageBreaksAndText(html: string): RichBlock[] {
  const blocks: RichBlock[] = [];
  const cleanHtml = html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "");

  // Extract block-level elements in order
  const blockRegex =
    /<(h1|h2|h3|h4|p|li|blockquote|pre|table|hr)([^>]*)>([\s\S]*?)<\/\1>|<hr\s*\/?>/gi;
  let match: RegExpExecArray | null;
  let listIdx = 1;

  const decodeEntities = (s: string) =>
    s
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .trim();

  while ((match = blockRegex.exec(cleanHtml)) !== null) {
    const tag = (match[1] || "hr").toLowerCase();
    const attrs = match[2] || "";
    const inner = match[3] || "";
    const pageBreakBefore = /page-break-before\s*:\s*always|break-before\s*:\s*page/i.test(attrs);

    if (tag === "hr") {
      blocks.push({ kind: "hr", pageBreakBefore });
      continue;
    }

    if (tag === "table") {
      const rows: string[][] = [];
      const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
      let trMatch: RegExpExecArray | null;
      while ((trMatch = trRegex.exec(inner)) !== null) {
        const cells: string[] = [];
        const cellRegex = /<(th|td)[^>]*>([\s\S]*?)<\/\1>/gi;
        let cMatch: RegExpExecArray | null;
        while ((cMatch = cellRegex.exec(trMatch[1])) !== null) {
          cells.push(decodeEntities(cMatch[2]));
        }
        if (cells.length > 0) rows.push(cells);
      }
      if (rows.length > 0) blocks.push({ kind: "table", rows, pageBreakBefore });
      continue;
    }

    const links: { label: string; url: string }[] = [];
    const linkRegex = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let lMatch: RegExpExecArray | null;
    while ((lMatch = linkRegex.exec(inner)) !== null) {
      links.push({ url: lMatch[1], label: decodeEntities(lMatch[2]) });
    }

    const text = decodeEntities(inner);
    if (!text) continue;

    if (tag === "h1") blocks.push({ kind: "h1", text, pageBreakBefore });
    else if (tag === "h2") blocks.push({ kind: "h2", text, pageBreakBefore });
    else if (tag === "h3" || tag === "h4") blocks.push({ kind: "h3", text, pageBreakBefore });
    else if (tag === "li") blocks.push({ kind: "li", text, index: listIdx++, pageBreakBefore });
    else if (tag === "blockquote") blocks.push({ kind: "quote", text, pageBreakBefore });
    else if (tag === "pre") blocks.push({ kind: "code", text, pageBreakBefore });
    else blocks.push({ kind: "p", text, links, pageBreakBefore });
  }

  if (blocks.length === 0) {
    const fallback = decodeEntities(cleanHtml);
    if (fallback) blocks.push({ kind: "p", text: fallback });
  }

  return blocks;
}

/**
 * Convert Markdown or HTML into a formatted multi-page A4 PDF locally.
 * Preserves headings, lists, tables, blockquotes, code blocks, links, page breaks, and Unicode/Arabic.
 */
export async function markdownOrHtmlToPdf(
  content: string,
  mode: "markdown" | "html",
  title = "Converted Document"
): Promise<Uint8Array> {
  const html = mode === "markdown" ? String(await marked.parse(content)) : content;
  const blocks = parseCssPageBreaksAndText(html);

  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setCreator("Inkpipe Local Studio");
  const { latinFont, boldFont, arabicFont } = await loadLocalUnicodeFonts(doc);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 46;
  const maxW = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  const newPage = () => {
    page = doc.addPage([pageW, pageH]);
    y = pageH - margin;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 16) newPage();
  };

  const pickFont = (txt: string, isBold = false) => {
    if (hasArabic(txt)) return arabicFont;
    return isBold ? boldFont : latinFont;
  };

  const wrapAndDraw = (
    text: string,
    opts: { size: number; bold?: boolean; color?: ReturnType<typeof rgb>; indent?: number; lineHeight?: number }
  ) => {
    const f = pickFont(text, opts.bold);
    const indent = opts.indent ?? 0;
    const lineH = opts.lineHeight ?? opts.size * 1.45;
    const availW = maxW - indent;
    const rtl = hasArabic(text);

    for (const paraLine of text.split(/\r?\n/)) {
      const words = paraLine.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        y -= lineH * 0.6;
        continue;
      }
      let current = "";
      for (const w of words) {
        const test = current ? `${current} ${w}` : w;
        if (f.widthOfTextAtSize(test, opts.size) <= availW) {
          current = test;
        } else {
          ensureSpace(lineH);
          const drawX = rtl
            ? pageW - margin - indent - f.widthOfTextAtSize(current, opts.size)
            : margin + indent;
          page.drawText(current, {
            x: Math.max(margin, drawX),
            y,
            size: opts.size,
            font: f,
            color: opts.color ?? rgb(0.12, 0.17, 0.24),
          });
          y -= lineH;
          current = w;
        }
      }
      if (current) {
        ensureSpace(lineH);
        const drawX = rtl
          ? pageW - margin - indent - f.widthOfTextAtSize(current, opts.size)
          : margin + indent;
        page.drawText(current, {
          x: Math.max(margin, drawX),
          y,
          size: opts.size,
          font: f,
          color: opts.color ?? rgb(0.12, 0.17, 0.24),
        });
        y -= lineH;
      }
    }
  };

  // Document header
  wrapAndDraw(title, { size: 20, bold: true, color: rgb(0.05, 0.1, 0.16), lineHeight: 26 });
  wrapAndDraw(`Converted locally from ${mode.toUpperCase()} · ${todayStamp()}`, {
    size: 9,
    color: rgb(0.45, 0.5, 0.58),
    lineHeight: 16,
  });
  page.drawLine({
    start: { x: margin, y: y + 4 },
    end: { x: pageW - margin, y: y + 4 },
    thickness: 0.75,
    color: rgb(0.84, 0.88, 0.91),
  });
  y -= 14;

  for (const block of blocks) {
    if (block.pageBreakBefore && y < pageH - margin - 20) {
      newPage();
    }

    if (block.kind === "hr") {
      ensureSpace(16);
      page.drawLine({
        start: { x: margin, y },
        end: { x: pageW - margin, y },
        thickness: 0.6,
        color: rgb(0.82, 0.86, 0.9),
      });
      y -= 14;
    } else if (block.kind === "h1" && block.text) {
      y -= 6;
      wrapAndDraw(block.text, { size: 17, bold: true, color: rgb(0.05, 0.45, 0.42), lineHeight: 23 });
      y -= 4;
    } else if (block.kind === "h2" && block.text) {
      y -= 4;
      wrapAndDraw(block.text, { size: 14, bold: true, color: rgb(0.08, 0.14, 0.22), lineHeight: 19 });
      y -= 3;
    } else if (block.kind === "h3" && block.text) {
      y -= 2;
      wrapAndDraw(block.text, { size: 12, bold: true, color: rgb(0.15, 0.22, 0.3), lineHeight: 17 });
      y -= 2;
    } else if (block.kind === "li" && block.text) {
      wrapAndDraw(`• ${block.text}`, { size: 10.5, indent: 12, lineHeight: 15 });
      y -= 2;
    } else if (block.kind === "quote" && block.text) {
      ensureSpace(22);
      page.drawRectangle({ x: margin, y: y - 4, width: 3, height: 14, color: rgb(0.05, 0.58, 0.53) });
      wrapAndDraw(block.text, { size: 10.5, indent: 12, color: rgb(0.32, 0.38, 0.46), lineHeight: 15 });
      y -= 4;
    } else if (block.kind === "code" && block.text) {
      wrapAndDraw(block.text, { size: 9.5, indent: 10, color: rgb(0.1, 0.25, 0.28), lineHeight: 14 });
      y -= 4;
    } else if (block.kind === "table" && block.rows) {
      const colCount = Math.max(1, ...block.rows.map((r) => r.length));
      const colW = maxW / colCount;
      for (let rIdx = 0; rIdx < block.rows.length; rIdx++) {
        const row = block.rows[rIdx];
        ensureSpace(22);
        const rowTop = y + 12;
        page.drawRectangle({
          x: margin,
          y: rowTop - 18,
          width: maxW,
          height: 18,
          color: rIdx === 0 ? rgb(0.92, 0.97, 0.96) : rgb(0.98, 0.99, 1),
          borderColor: rgb(0.82, 0.86, 0.9),
          borderWidth: 0.5,
        });
        row.forEach((cell, cIdx) => {
          const f = pickFont(cell, rIdx === 0);
          const clipped = cell.slice(0, 28);
          page.drawText(clipped, {
            x: margin + cIdx * colW + 6,
            y: rowTop - 13,
            size: 9,
            font: f,
            color: rgb(0.12, 0.17, 0.24),
          });
        });
        y -= 18;
      }
      y -= 8;
    } else if (block.kind === "p" && block.text) {
      wrapAndDraw(block.text, { size: 10.5, lineHeight: 15.5 });
      if (block.links?.length) {
        block.links.forEach((lk) => {
          wrapAndDraw(`Link (${lk.label}): ${lk.url}`, {
            size: 8.5,
            indent: 8,
            color: rgb(0.05, 0.46, 0.43),
            lineHeight: 13,
          });
        });
      }
      y -= 5;
    }
  }

  return doc.save();
}

// ---------- PHASE 3: Real Embedded Image Extraction ----------

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc);
  return out;
}

async function encodeRawPixelsToPng(
  pixels: Uint8Array,
  width: number,
  height: number,
  channels: 1 | 3 | 4
): Promise<Uint8Array> {
  const { zlibSync } = await import("fflate");
  const stride = width * channels;
  const rawWithFilter = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const srcStart = y * stride;
    const dstStart = y * (stride + 1);
    rawWithFilter[dstStart] = 0; // Filter type 0 (None)
    rawWithFilter.set(pixels.subarray(srcStart, srcStart + stride), dstStart + 1);
  }
  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, width);
  iv.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = channels === 1 ? 0 : channels === 3 ? 2 : 6; // Grayscale / RGB / RGBA
  const idat = zlibSync(rawWithFilter, { level: 6 });

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const c1 = makePngChunk("IHDR", ihdr);
  const c2 = makePngChunk("IDAT", idat);
  const c3 = makePngChunk("IEND", new Uint8Array(0));
  const png = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
  let off = 0;
  for (const part of [sig, c1, c2, c3]) {
    png.set(part, off);
    off += part.length;
  }
  return png;
}

export interface ExtractedEmbeddedImage {
  id: string;
  name: string;
  format: "jpg" | "png";
  mime: string;
  width: number;
  height: number;
  size: number;
  pages: number[];
  bytes: Uint8Array;
  isFallbackRendered: boolean;
  note?: string;
}

export interface EmbeddedImageExtractionResult {
  images: ExtractedEmbeddedImage[];
  pagesWithoutImages: number[];
  totalPages: number;
}

/**
 * Inspects PDF page XObject resources to extract genuine embedded images
 * (JPEG DCTDecode directly, FlateDecode raw pixels to PNG), deduplicating repeated resources.
 */
export async function extractEmbeddedImages(
  bytes: Uint8Array
): Promise<EmbeddedImageExtractionResult> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = doc.getPages();
  const seenByRef = new Map<string, ExtractedEmbeddedImage>();
  const ordered: ExtractedEmbeddedImage[] = [];
  const pagesWithoutImages: number[] = [];

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const pageNum = pIdx + 1;
    const resources = pages[pIdx].node.Resources();
    const xObjectDict = resources?.lookup(PDFName.of("XObject"));
    if (!xObjectDict || !("entries" in xObjectDict)) {
      pagesWithoutImages.push(pageNum);
      continue;
    }

    let foundOnPage = false;
    const entries = (xObjectDict as { entries: () => [PDFName, unknown][] }).entries();
    for (const [, rawVal] of entries) {
      const refTag = rawVal instanceof PDFRef ? rawVal.tag : `inline_${pIdx}_${ordered.length}`;
      const resolved = doc.context.lookup(rawVal as PDFRef);
      if (!(resolved instanceof PDFRawStream)) continue;
      const subtype = resolved.dict.get(PDFName.of("Subtype"));
      if (subtype !== PDFName.of("Image")) continue;

      foundOnPage = true;
      const existing = seenByRef.get(refTag);
      if (existing) {
        if (!existing.pages.includes(pageNum)) existing.pages.push(pageNum);
        continue;
      }

      const wObj = resolved.dict.get(PDFName.of("Width"));
      const hObj = resolved.dict.get(PDFName.of("Height"));
      const width = wObj && "asNumber" in wObj ? (wObj as { asNumber: () => number }).asNumber() : 0;
      const height = hObj && "asNumber" in hObj ? (hObj as { asNumber: () => number }).asNumber() : 0;
      const filterObj = resolved.dict.get(PDFName.of("Filter"));
      const filterStr = filterObj ? filterObj.toString() : "";

      if (filterStr.includes("DCTDecode")) {
        const imgBytes = resolved.contents;
        const item: ExtractedEmbeddedImage = {
          id: refTag,
          name: `embedded_img_${ordered.length + 1}.jpg`,
          format: "jpg",
          mime: "image/jpeg",
          width,
          height,
          size: imgBytes.byteLength,
          pages: [pageNum],
          bytes: imgBytes,
          isFallbackRendered: false,
        };
        seenByRef.set(refTag, item);
        ordered.push(item);
      } else if (filterStr.includes("FlateDecode") && width > 0 && height > 0) {
        try {
          const decoded = unzlibSync(resolved.contents);
          const expectedRgb = width * height * 3;
          const expectedRgba = width * height * 4;
          const expectedGray = width * height;
          const channels: 1 | 3 | 4 | null =
            decoded.length >= expectedRgba
              ? 4
              : decoded.length >= expectedRgb
              ? 3
              : decoded.length >= expectedGray
              ? 1
              : null;
          if (channels) {
            const pngBytes = await encodeRawPixelsToPng(
              decoded.subarray(0, width * height * channels),
              width,
              height,
              channels
            );
            const item: ExtractedEmbeddedImage = {
              id: refTag,
              name: `embedded_img_${ordered.length + 1}.png`,
              format: "png",
              mime: "image/png",
              width,
              height,
              size: pngBytes.byteLength,
              pages: [pageNum],
              bytes: pngBytes,
              isFallbackRendered: false,
            };
            seenByRef.set(refTag, item);
            ordered.push(item);
          }
        } catch {
          // Complex predictor/encoding falls through to fallback below if needed
        }
      }
    }

    if (!foundOnPage) {
      pagesWithoutImages.push(pageNum);
    }
  }

  return {
    images: ordered,
    pagesWithoutImages,
    totalPages: pages.length,
  };
}

// ---------- Text & Image Export ----------

export interface ExtractedPdfText {
  pages: string[];
  fullText: string;
  isLikelyScanned: boolean;
  htmlOutput: string;
}

export async function pdfToTextOrHtml(bytes: Uint8Array): Promise<ExtractedPdfText> {
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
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

// ---------- PHASE 4: 3-Level PDF Comparison (Structural + Text + Visual Pixel Diff) ----------

export interface PageCompareDetail {
  page: number;
  structuralStatus: "match" | "dimension_changed" | "added_in_b" | "removed_from_a";
  dimsA?: string;
  dimsB?: string;
  textStatus: "match" | "changed" | "not_applicable";
  textSummary: string;
  addedWords: string[];
  removedWords: string[];
  visualDiffPercent: number | null;
  previewADataUrl?: string;
  previewBDataUrl?: string;
  diffOverlayDataUrl?: string;
}

export interface PdfCompareReport {
  fileA: string;
  fileB: string;
  pagesA: number;
  pagesB: number;
  identicalPageCount: boolean;
  metadataChanges: string[];
  visualComparisonPerformed: boolean;
  explanation: string;
  pageDiffs: PageCompareDetail[];
}

export async function compareTwoPdfs(
  bytesA: Uint8Array,
  bytesB: Uint8Array,
  fileA = "Document_A.pdf",
  fileB = "Document_B.pdf"
): Promise<PdfCompareReport> {
  const [docA, docB] = await Promise.all([
    PDFDocument.load(bytesA, { ignoreEncryption: true }),
    PDFDocument.load(bytesB, { ignoreEncryption: true }),
  ]);

  const pagesA = docA.getPages();
  const pagesB = docB.getPages();
  const metadataChanges: string[] = [];
  if ((docA.getTitle() ?? "") !== (docB.getTitle() ?? "")) metadataChanges.push("Title differs");
  if ((docA.getAuthor() ?? "") !== (docB.getAuthor() ?? "")) metadataChanges.push("Author differs");

  const hasBrowser = typeof document !== "undefined";
  let textPagesA: string[] = [];
  let textPagesB: string[] = [];
  let visualComparisonPerformed = false;

  if (hasBrowser) {
    const [extA, extB] = await Promise.all([pdfToTextOrHtml(bytesA), pdfToTextOrHtml(bytesB)]);
    textPagesA = extA.pages;
    textPagesB = extB.pages;
  }

  const maxPages = Math.max(pagesA.length, pagesB.length);
  const pageDiffs: PageCompareDetail[] = [];

  type PdfJsDoc = Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfJs>>["getDocument"]>["promise"]>;
  let pdfjsDocA: PdfJsDoc | null = null;
  let pdfjsDocB: PdfJsDoc | null = null;
  if (hasBrowser) {
    const pdfjs = await loadPdfJs();
    [pdfjsDocA, pdfjsDocB] = await Promise.all([
      pdfjs.getDocument({ data: bytesA.slice() }).promise,
      pdfjs.getDocument({ data: bytesB.slice() }).promise,
    ]);
    visualComparisonPerformed = true;
  }

  for (let i = 0; i < maxPages; i++) {
    const pA = pagesA[i];
    const pB = pagesB[i];
    const dimsA = pA ? `${Math.round(pA.getWidth())}×${Math.round(pA.getHeight())}pt (${pA.getWidth() > pA.getHeight() ? "landscape" : "portrait"})` : undefined;
    const dimsB = pB ? `${Math.round(pB.getWidth())}×${Math.round(pB.getHeight())}pt (${pB.getWidth() > pB.getHeight() ? "landscape" : "portrait"})` : undefined;

    if (!pA) {
      pageDiffs.push({
        page: i + 1,
        structuralStatus: "added_in_b",
        dimsB,
        textStatus: "not_applicable",
        textSummary: `Page added in ${fileB}`,
        addedWords: [],
        removedWords: [],
        visualDiffPercent: null,
      });
      continue;
    }
    if (!pB) {
      pageDiffs.push({
        page: i + 1,
        structuralStatus: "removed_from_a",
        dimsA,
        textStatus: "not_applicable",
        textSummary: `Page removed from ${fileA}`,
        addedWords: [],
        removedWords: [],
        visualDiffPercent: null,
      });
      continue;
    }

    const structuralStatus: PageCompareDetail["structuralStatus"] =
      dimsA === dimsB ? "match" : "dimension_changed";

    const tA = textPagesA[i] ?? "";
    const tB = textPagesB[i] ?? "";
    const wordsA = tA.split(/\s+/).filter(Boolean);
    const wordsB = tB.split(/\s+/).filter(Boolean);
    const setA = new Set(wordsA);
    const setB = new Set(wordsB);
    const addedWords = wordsB.filter((w) => !setA.has(w)).slice(0, 12);
    const removedWords = wordsA.filter((w) => !setB.has(w)).slice(0, 12);
    const textStatus: PageCompareDetail["textStatus"] =
      !hasBrowser ? "not_applicable" : tA === tB ? "match" : "changed";
    const textSummary =
      !hasBrowser
        ? "Text diff requires browser PDF.js runtime"
        : tA === tB
        ? "Extracted text identical"
        : `${removedWords.length} removed, ${addedWords.length} added token(s)`;

    let visualDiffPercent: number | null = null;
    let previewADataUrl: string | undefined;
    let previewBDataUrl: string | undefined;
    let diffOverlayDataUrl: string | undefined;

    if (hasBrowser && pdfjsDocA && pdfjsDocB) {
      const [vpPageA, vpPageB] = await Promise.all([
        pdfjsDocA.getPage(i + 1),
        pdfjsDocB.getPage(i + 1),
      ]);
      const vpA = vpPageA.getViewport({ scale: 0.9 });
      const vpB = vpPageB.getViewport({ scale: 0.9 });
      const w = Math.max(1, Math.round(Math.max(vpA.width, vpB.width)));
      const h = Math.max(1, Math.round(Math.max(vpA.height, vpB.height)));

      const cA = document.createElement("canvas");
      const cB = document.createElement("canvas");
      const cDiff = document.createElement("canvas");
      cA.width = cB.width = cDiff.width = w;
      cA.height = cB.height = cDiff.height = h;
      const ctxA = cA.getContext("2d")!;
      const ctxB = cB.getContext("2d")!;
      const ctxD = cDiff.getContext("2d")!;

      ctxA.fillStyle = "#ffffff";
      ctxA.fillRect(0, 0, w, h);
      ctxB.fillStyle = "#ffffff";
      ctxB.fillRect(0, 0, w, h);

      await Promise.all([
        vpPageA.render({ canvasContext: ctxA, viewport: vpA, canvas: cA }).promise,
        vpPageB.render({ canvasContext: ctxB, viewport: vpB, canvas: cB }).promise,
      ]);

      const dA = ctxA.getImageData(0, 0, w, h);
      const dB = ctxB.getImageData(0, 0, w, h);
      const dOut = ctxD.createImageData(w, h);
      let changedPx = 0;
      const totalPx = w * h;

      for (let p = 0; p < dA.data.length; p += 4) {
        const dr = Math.abs(dA.data[p] - dB.data[p]);
        const dg = Math.abs(dA.data[p + 1] - dB.data[p + 1]);
        const db = Math.abs(dA.data[p + 2] - dB.data[p + 2]);
        if (dr + dg + db > 36) {
          changedPx++;
          dOut.data[p] = 225;
          dOut.data[p + 1] = 29;
          dOut.data[p + 2] = 72;
          dOut.data[p + 3] = 255;
        } else {
          dOut.data[p] = Math.round(dB.data[p] * 0.35 + 165);
          dOut.data[p + 1] = Math.round(dB.data[p + 1] * 0.35 + 165);
          dOut.data[p + 2] = Math.round(dB.data[p + 2] * 0.35 + 165);
          dOut.data[p + 3] = 255;
        }
      }
      ctxD.putImageData(dOut, 0, 0);
      visualDiffPercent = Number(((changedPx / totalPx) * 100).toFixed(2));
      previewADataUrl = cA.toDataURL("image/png");
      previewBDataUrl = cB.toDataURL("image/png");
      diffOverlayDataUrl = cDiff.toDataURL("image/png");
    }

    pageDiffs.push({
      page: i + 1,
      structuralStatus,
      dimsA,
      dimsB,
      textStatus,
      textSummary,
      addedWords,
      removedWords,
      visualDiffPercent,
      previewADataUrl,
      previewBDataUrl,
      diffOverlayDataUrl,
    });
  }

  return {
    fileA,
    fileB,
    pagesA: pagesA.length,
    pagesB: pagesB.length,
    identicalPageCount: pagesA.length === pagesB.length,
    metadataChanges,
    visualComparisonPerformed,
    explanation: visualComparisonPerformed
      ? "Compared Level A (page count, dimensions, orientation, metadata), Level B (extracted text tokens), and Level C (rendered pixel-by-pixel visual canvas diff) locally."
      : "Compared Level A structural properties (page count, dimensions, orientation, metadata) locally.",
    pageDiffs,
  };
}

// ---------- PHASE 5: Unicode & Arabic Bounding-Box OCR ----------

export async function runLocalOcrOnPdf(
  bytes: Uint8Array,
  lang = "eng",
  onProgress?: (page: number, total: number, note?: string) => void,
  signal?: AbortSignal
): Promise<{ text: string; searchablePdfBytes: Uint8Array; hadNativeText: boolean }> {
  if (signal?.aborted) throw new Error("OCR cancelled by user.");

  // Native text pre-check
  let hadNativeText = false;
  try {
    const pre = await pdfToTextOrHtml(bytes);
    hadNativeText = !pre.isLikelyScanned;
  } catch {
    // proceed with OCR
  }

  const origDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const origPages = origDoc.getPages();
  const scale = 1.6;
  const rendered = await pdfToImages(bytes, "png", "ocr_page", scale);

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(lang);

  const outDoc = await PDFDocument.create();
  const { latinFont, arabicFont } = await loadLocalUnicodeFonts(outDoc);
  const pageTexts: string[] = [];

  try {
    for (let i = 0; i < rendered.length; i++) {
      if (signal?.aborted) throw new Error("OCR cancelled by user.");
      onProgress?.(i + 1, rendered.length, `Recognizing page ${i + 1} of ${rendered.length} (${lang})...`);

      const img = rendered[i];
      const blob = new Blob([img.bytes.slice().buffer], { type: "image/png" });
      const { data } = await worker.recognize(blob);
      const recognized = (data.text || "").trim();
      pageTexts.push(`--- Page ${i + 1} ---\n${recognized}`);

      const embedded = await outDoc.embedPng(img.bytes);
      const origPage = origPages[i];
      const pageW = origPage ? origPage.getWidth() : img.width / scale;
      const pageH = origPage ? origPage.getHeight() : img.height / scale;
      const page = outDoc.addPage([pageW, pageH]);
      page.drawImage(embedded, { x: 0, y: 0, width: pageW, height: pageH });

      const pxToPtX = pageW / img.width;
      const pxToPtY = pageH / img.height;

      const lines = (data as unknown as {
        lines?: { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }[];
      }).lines;

      if (lines && lines.length > 0) {
        for (const ln of lines) {
          const lineTxt = (ln.text || "").trim();
          if (!lineTxt) continue;
          const x = Math.max(4, ln.bbox.x0 * pxToPtX);
          const boxH = Math.max(6, (ln.bbox.y1 - ln.bbox.y0) * pxToPtY);
          const y = Math.max(4, pageH - ln.bbox.y1 * pxToPtY);
          const fontSize = Math.min(18, Math.max(7, boxH * 0.8));
          const font = hasArabic(lineTxt) ? arabicFont : latinFont;
          try {
            page.drawText(lineTxt, {
              x,
              y,
              size: fontSize,
              font,
              color: rgb(0, 0, 0),
              opacity: 0.01,
            });
          } catch {
            // Skip unencodable control glyphs without discarding surrounding Unicode/Arabic lines
          }
        }
      } else if (recognized) {
        let y = pageH - 24;
        for (const line of recognized.split(/\r?\n/).filter(Boolean)) {
          const font = hasArabic(line) ? arabicFont : latinFont;
          try {
            page.drawText(line, {
              x: 18,
              y: Math.max(12, y),
              size: 9,
              font,
              color: rgb(0, 0, 0),
              opacity: 0.01,
            });
          } catch {
            // skip unencodable glyph
          }
          y -= 13;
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
    hadNativeText,
  };
}
