import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const require = createRequire(path.join(rootDir, "apps", "web", "package.json"));
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const SECTIONS = [
  {
    title: "1. PRODUCT VISION & POSITIONING",
    body: [
      "Product Identity: Inkpipe — A Local-First Document Automation Studio.",
      "Core Message: Your documents. Your workflow. Your control.",
      "Homepage Positioning: Stop processing documents. Start automating them. Build reusable document workflows, process files in batches, and verify your results—all while keeping documents under your control.",
      "Three Pillars: (1) Automation — chain multi-step pipelines once and reuse them anywhere; (2) Privacy — 0 KB of user PDFs uploaded to Inkpipe servers; all core PDF processing executes locally in browser memory; (3) Reliability — pre-execution pipeline validation, per-file Quality Control reports, and automated post-run verification.",
      "Differentiation: Traditional PDF sites force users to upload confidential files to remote servers and click single-purpose buttons one at a time. Inkpipe replaces repetitive manual labor with inspectable, shareable, local-first workflows."
    ]
  },
  {
    title: "2. EXISTING PROJECT AUDIT (ACTUAL CODEBASE)",
    body: [
      "Frontend (apps/web): Next.js 15.5.31 App Router, React 19, TypeScript 5.7, Tailwind CSS 3.4, Framer Motion 11.15, Lucide icons. Pages: /, /studio, /features, /recipes, /tools/[slug], /pricing, /account, /privacy, /terms, /licenses.",
      "Backend (apps/api): FastAPI + SQLAlchemy (Neon Postgres in prod, SQLite dev fallback), PyJWT + bcrypt auth, dnspython MX validation, Brevo HTTPS / Resend / SMTP email, PayPal + Paymob webhooks, 5-seat teams, cloud recipe sync, daily usage quotas. Zero user PDFs ever touch apps/api (pdfs_stored: 0).",
      "Existing PDF Engine (apps/web/lib/pdfEngine.ts): Built on pdf-lib 1.17.1 and fflate 0.8.2. Currently implements 16 operations: filter, split, reorder, twoUp, booklet, coverPage, toc, stamp, redact, watermark, pageNumbers, batesNumber, rotate, metadata, merge (append/interleave/reverseSecond/oddEven/oddOnly/evenOnly), rename.",
      "Verified Tests: 9/9 Vitest tests in apps/web/lib/pdfEngine.test.ts and 5/5 pytest tests in apps/api/tests/test_api.py pass.",
      "Audit Gaps Found: (1) Pipeline builder lacks duplicate step, undo/redo, clear step config, JSON import/export, pre-run validation, step/output previews; (2) Missing compress, crop, deletePages, extractPages, extractImages, flatten, compare, images<->PDF, TXT/HTML/MD conversions, and local OCR; (3) Batch engine lacks explicit Individual / Combined / Grouped / Batch ZIP modes and failed-file retry; (4) No post-run per-file Quality Control verification report; (5) No optional AI workflow suggester."
    ]
  },
  {
    title: "3. FEATURE INVENTORY & ROADMAP (PHASES 2-9)",
    body: [
      "Phase 2 (Identity & UI): Update homepage headline/copy to 'Stop processing documents. Start automating them.' & 'Your documents. Your workflow. Your control.' Keep clean responsive UI.",
      "Phase 3 (Pipeline Builder): Add Undo/Redo history stack, Duplicate Step, Clear Step Config, JSON Pipeline Import/Export, Pre-Execution Pipeline Validator, Step-level & Final Output Preview drawer, and detailed error messages.",
      "Phase 4 (Document Operations & Conversions): Add compress, crop, deletePages, extractPages, extractImages, flatten, compare (2 PDFs), imagesToPdf, pdfToPng, pdfToJpg, pdfToTxt, pdfToHtml, htmlToPdf, markdownToPdf, and browser-based Tesseract.js OCR (searchable PDF + text extraction). Document Office (DOCX/XLSX/PPTX) & PDF encryption limitations transparently.",
      "Phase 5 (Smart Batch Processing): Implement 4 processing modes — Individual, Combined, Grouped, and Batch ZIP Export — with file reordering, per-file status, failed-file reporting, retry failed files, and individual vs ZIP download.",
      "Phase 6 (Document Quality Control): Build post-run QC Report per file (original/output filename, sizes, input/output page counts, operations executed, duration, errors) with real verification checks (re-parse output PDF, verify page count, verify metadata stripped, verify downloadable).",
      "Phase 7 (Recipes Library): Add 8+ practical presets (University Assignment Submission, Lecture Printing Pack, Scanned Notes Cleaner, Research Paper Organizer, Monthly Invoice Organizer, Receipt Archive, Professional Document Pack, Searchable Document Archive) with intendedUse, requiredInput, expectedOutput, estimatedProcessing, plus duplicate/edit/import/export/search/filter.",
      "Phase 8 (Optional AI Assistant): Natural-language workflow builder in Studio that maps user intent strictly to supported Inkpipe operations, explains each step, requires explicit user review & approval, and NEVER uploads PDF bytes.",
      "Phase 9 (Testing & Polish): Expand Vitest unit/edge-case tests (normal, large, corrupted, unusual dimensions, invalid inputs, batch modes, QC checks), run tsc, vitest, next build, and update this blueprint with final status."
    ]
  },
  {
    title: "4. FEATURE SPECIFICATIONS (WHAT / WHY / HOW / ACCEPTANCE)",
    body: [
      "Pipeline Validation & Undo/Redo: Prevents wasted runs on conflicting configs (e.g., empty page range, merge with 1 file warning) and lets users safely experiment with step order and settings. Acceptance: invalid steps block execution with actionable message; Ctrl+Z/Undo restores previous state.",
      "Compress & Flatten & Crop: Compress re-saves with pdf-lib object streams (and optional raster downscale via PDF.js); Flatten flattens AcroForm fields via form.flatten(); Crop updates page CropBox/MediaBox in mm. Acceptance: valid PDF output with reduced size / flattened form / adjusted box.",
      "Delete & Extract Pages / Extract Images: Delete removes specified page indices; Extract outputs only selected pages; Extract Images renders/extracts page raster assets cleanly. Acceptance: exact output page count verified by PDFDocument.load.",
      "Compare Two PDFs: Uses pdfjs-dist text & dimension extraction to compare Page Counts, Dimensions, and per-page text diffs locally between PDF A and PDF B. Acceptance: produces structured diff summary without uploading files.",
      "Conversions (Images/TXT/HTML/MD <-> PDF): Images->PDF embeds PNG/JPG into A4 pages; PDF->PNG/JPG renders pages via pdfjs-dist canvas; PDF->TXT/HTML extracts text via pdfjs-dist; HTML/Markdown->PDF renders formatted text/headings into PDF pages via marked + pdf-lib. Acceptance: valid downloadable artifacts.",
      "Browser OCR (Tesseract.js): Distinguishes native text extraction (PDF.js) from scanned image-only pages, runs Tesseract.js worker locally in browser, outputs searchable PDF (invisible text layer + page image) or TXT. Acceptance: searchable text embedded locally.",
      "Smart Batch Modes: Individual (N inputs -> N outputs), Combined (N inputs -> 1 merged output), Grouped (selected groups processed independently), Batch ZIP (fflate zipSync). Acceptance: failed file does not crash healthy files; retry re-runs only failed items.",
      "Quality Control Engine: Re-loads every output Uint8Array with PDFDocument.load() to verify integrity, checks page counts, inspects Title/Author/Producer metadata when metadata-strip was requested, and confirms byteLength > 0. Never fakes passed checks."
    ]
  },
  {
    title: "5. TECHNICAL ARCHITECTURE & DEPENDENCIES",
    body: [
      "Frontend Stack: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion, Lucide React.",
      "Document Processing Libraries: pdf-lib 1.17.1 (PDF creation, manipulation, AcroForm flatten, metadata, boxes, imposition); pdfjs-dist (PDF rendering to canvas, text extraction, PDF->PNG/JPG, comparison); tesseract.js (local WebAssembly OCR); marked (Markdown parsing); fflate 0.8.2 (fast client-side ZIP packaging).",
      "Storage & State: Browser RAM + localStorage/IndexedDB for local recipes & quota; Neon Postgres via FastAPI + SQLAlchemy for account auth, plan tier, cloud-synced recipes, and 5-seat teams.",
      "Testing Stack: Vitest 5.1.2 for frontend PDF engine, batch, validation, and QC unit tests; pytest for FastAPI backend."
    ]
  },
  {
    title: "6. PRIVACY, SECURITY & KNOWN TECHNICAL LIMITATIONS",
    body: [
      "Privacy Guarantee: All PDF bytes remain inside browser memory. Network requests to inkpipe-api.onrender.com only carry auth tokens, recipe JSON metadata, billing webhooks, and anonymous run counters.",
      "Malicious/Malformed Input Handling: PDFDocument.load wrapped in try/catch with explicit per-file error reporting; file extension and magic-header (%PDF-) validation.",
      "Honest Technical Limitations: (1) pdf-lib 1.17.1 does NOT support writing RC4/AES PDF encryption natively — password protection cannot be performed purely in pdf-lib without a WASM qpdf binary; (2) Full-fidelity Office conversions (DOCX/XLSX/PPTX <-> PDF) require LibreOffice or native Office engines and cannot be faithfully reproduced in pure browser JS without layout loss — Inkpipe will never silently upload files to a remote converter; (3) Black-Out Redact draws opaque vector rectangles unless pages are rasterized; users are warned clearly when underlying text may remain selectable unless rasterized."
    ]
  }
];

async function buildBlueprint(statusNote = "Status: Phase 1 Audit Complete — Phases 2-9 Scheduled") {
  const doc = await PDFDocument.create();
  doc.setTitle("INKPIPE Complete Implementation Blueprint");
  doc.setAuthor("Inkpipe Engineering");
  doc.setCreator("Inkpipe Local Studio");

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 48;
  const maxWidth = pageW - margin * 2;

  const wrapText = (text, f, size, width) => {
    const words = text.split(/\s+/);
    const lines = [];
    let current = "";
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (f.widthOfTextAtSize(test, size) <= width) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  // Cover Page
  const cover = doc.addPage([pageW, pageH]);
  cover.drawRectangle({ x: 0, y: 0, width: 18, height: pageH, color: rgb(0.05, 0.58, 0.53) });
  cover.drawRectangle({ x: margin, y: pageH - 180, width: 80, height: 5, color: rgb(0.05, 0.58, 0.53) });
  cover.drawText("INKPIPE", { x: margin, y: pageH - 225, size: 34, font: bold, color: rgb(0.06, 0.09, 0.16) });
  cover.drawText("Complete Product Transformation & Implementation Blueprint", {
    x: margin,
    y: pageH - 258,
    size: 15,
    font: bold,
    color: rgb(0.05, 0.58, 0.53),
  });
  cover.drawText("A Local-First Document Automation Studio", {
    x: margin,
    y: pageH - 285,
    size: 12,
    font,
    color: rgb(0.32, 0.38, 0.45),
  });
  cover.drawText("Your documents. Your workflow. Your control.", {
    x: margin,
    y: pageH - 315,
    size: 11,
    font: bold,
    color: rgb(0.2, 0.25, 0.33),
  });

  cover.drawRectangle({
    x: margin,
    y: 120,
    width: maxWidth,
    height: 95,
    color: rgb(0.95, 0.98, 0.97),
    borderColor: rgb(0.75, 0.88, 0.85),
    borderWidth: 1,
  });
  cover.drawText("DOCUMENT METADATA & BUILD STATUS", {
    x: margin + 16,
    y: 192,
    size: 9,
    font: bold,
    color: rgb(0.05, 0.46, 0.43),
  });
  cover.drawText(`Live Site: https://inkpipe-two.vercel.app/   |   Generated: ${new Date().toISOString().slice(0, 10)}`, {
    x: margin + 16,
    y: 170,
    size: 9.5,
    font: mono,
    color: rgb(0.2, 0.26, 0.33),
  });
  const statusLines = wrapText(statusNote, font, 9.5, maxWidth - 32);
  statusLines.forEach((line, idx) => {
    cover.drawText(line, {
      x: margin + 16,
      y: 148 - idx * 14,
      size: 9.5,
      font,
      color: rgb(0.15, 0.2, 0.28),
    });
  });

  // Content Pages
  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  const ensureSpace = (needed) => {
    if (y - needed < margin + 20) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - margin;
    }
  };

  for (const sec of SECTIONS) {
    ensureSpace(48);
    page.drawText(sec.title, {
      x: margin,
      y,
      size: 13,
      font: bold,
      color: rgb(0.05, 0.48, 0.44),
    });
    y -= 6;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageW - margin, y },
      thickness: 0.75,
      color: rgb(0.84, 0.88, 0.91),
    });
    y -= 16;

    for (const para of sec.body) {
      const lines = wrapText(para, font, 9.8, maxWidth - 10);
      ensureSpace(lines.length * 14 + 8);
      page.drawText("-", { x: margin, y, size: 10, font: bold, color: rgb(0.05, 0.58, 0.53) });
      for (const line of lines) {
        page.drawText(line, { x: margin + 12, y, size: 9.8, font, color: rgb(0.15, 0.2, 0.28) });
        y -= 14;
      }
      y -= 4;
    }
    y -= 10;
  }

  // Page numbers
  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    if (idx === 0) return;
    p.drawText(`Inkpipe Master Implementation Blueprint · Page ${idx} of ${pages.length - 1}`, {
      x: margin,
      y: 26,
      size: 8.5,
      font,
      color: rgb(0.5, 0.55, 0.62),
    });
  });

  const outDir = path.join(rootDir, "docs");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "INKPIPE_COMPLETE_IMPLEMENTATION_BLUEPRINT.pdf");
  fs.writeFileSync(outPath, await doc.save());
  console.log(`Generated ${outPath} (${pages.length} pages)`);
}

const noteArg = process.argv.slice(2).join(" ");
buildBlueprint(noteArg || undefined);
