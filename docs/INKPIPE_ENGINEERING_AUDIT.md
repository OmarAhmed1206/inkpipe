# Inkpipe Engineering Audit & Correction Plan

**Branch:** `inkpipe-engineering-corrections` (branched from `main` @ `c43ae70`)  
**Date:** December 29, 2026  

---

## 1. Existing Functionality (Verified Working)
- **Frontend (`apps/web`)**: Next.js 15.5.31 App Router, React 19, TypeScript, Tailwind CSS, Framer Motion, Lucide React, `pdf-lib` 1.17.1, `fflate` 0.8.2, `pdfjs-dist`, `tesseract.js`, `marked`.
- **Core PDF Pipeline (`apps/web/lib/pdfEngine.ts`)**: `filter`, `split`, `reorder`, `twoUp`, `booklet`, `coverPage`, `toc`, `stamp`, `watermark`, `pageNumbers`, `batesNumber`, `rotate`, `metadata`, `merge`, `rename`, `deletePages`, `extractPages`, `crop`, `flatten`.
- **Batch & Studio UI (`apps/web/components/StudioWorkspace.tsx`)**: Drag-and-drop reordering, undo/redo, duplicate step, reset config, JSON import/export, 4 batch modes (`individual`, `combined`, `grouped`, `zip`), retry failed files, shareable URL hash.
- **Backend (`apps/api`)**: FastAPI + SQLAlchemy (Neon Postgres / SQLite dev), JWT auth, email verification/reset (Brevo HTTPS / Resend / SMTP), PayPal + Paymob webhooks, 5-seat teams, cloud recipe sync, usage limits (`5/5` pytest tests passing).

---

## 2. Confirmed Implementation Problems & Missing Functionality
1. **PDF Compression (`compress` in `pdfEngine.ts`)**:
   - *Problem:* Only re-saves with `useObjectStreams: true` via `pdf-lib`. Does not downscale or recompress embedded images, has no quality setting, does not warn about rasterization, and can output a larger file without reporting actual savings or negative savings.
2. **HTML & Markdown to PDF (`markdownOrHtmlToPdf` in `conversions.ts`)**:
   - *Problem:* Converts Markdown via `marked` and then strips all HTML tags (`stripHtmlTags`), losing headings hierarchy, bold/italic, lists, tables, links, CSS styling, and Unicode support (WinAnsi Helvetica crashes on non-Latin characters like Arabic!).
3. **Embedded Image Extraction**:
   - *Problem:* Completely missing. `pdfToImages` renders entire pages, which is not embedded-image extraction. Need real PDF XObject image resource inspection (`PDFName.of("XObject")`, `Subtype === Image`), preserving JPEG (`DCTDecode`) directly and decoding raw/Flate RGB/Gray/RGBA streams to PNG, deduplicating shared XObjects, reporting dimensions/sizes, and flagging pages without embedded images.
4. **PDF Comparison (`compareTwoPdfs` in `conversions.ts`)**:
   - *Problem:* Only compares extracted text strings and page counts. Cannot detect visual/image/layout changes when text is unchanged. Need 3 levels: (A) Structural (page count, dimensions, orientation, metadata), (B) Text (added/removed/modified text), and (C) Visual (PDF.js pixel-level canvas diff, side-by-side preview, diff overlay, changed-page navigation).
5. **OCR & Arabic Support (`runLocalOcrOnPdf` in `conversions.ts`)**:
   - *Problem:* Strips non-ASCII characters (`replace(/[^\x20-\x7E]/g, " ")`), destroying Arabic & Unicode! Uses hardcoded `y -= 12` instead of Tesseract word/line bounding boxes, has no cancel/abort support, no native-text pre-check, and loads `pdf.worker.min.mjs` from `unpkg.com` instead of bundling locally.
6. **Document Quality Control (`verifyOutputPdf` in `pdfEngine.ts`)**:
   - *Problem:* Only checks `%PDF-`, `PDFDocument.load`, page count, and author/subject metadata. Does not verify operation-specific outcomes (Merge page sum, Delete/Extract page count, Rotate angle, Compress byte delta, OCR embedded text, Redaction warning) and lacks `PASS / WARNING / FAIL / NOT VERIFIED` statuses.
7. **Redaction & Privacy (`redact` in `pdfEngine.ts`, `privacy/page.tsx`)**:
   - *Problem:* `redact` draws opaque black rectangles over vector text, leaving underlying text selectable/extractable. Must either rasterize pages to permanently destroy underlying content or clearly label as **Visual Masking (Not Irreversible Redaction)** with optional raster-burn-in mode, and verify via text extraction test. Also bundle `pdfjs-dist` worker locally instead of CDN `unpkg.com` where practical, and clarify external CDN asset loading (Tesseract traineddata) in Privacy Policy.
8. **AI Workflow Assistant (`aiPlanner.ts`)**:
   - *Problem:* Uses keyword regex matching (`RULES`), which is good and local, but UI label `"Optional AI Workflow Suggester"` should transparently describe it as **Local Keyword Workflow Planner** (no LLM, no external API calls) and reject ambiguous/empty/unsupported requests clearly.
9. **Browser End-to-End Testing**:
   - *Problem:* Only Node Vitest (`pdfEngine.test.ts`) exists; browser-dependent features (Canvas, PDF.js, Studio UI, Downloads, Mobile layout, OCR) have no automated Playwright E2E suite or reusable real PDF fixtures.
10. **Documentation (`README.md`, `privacy/page.tsx`, `INKPIPE_COMPLETE_IMPLEMENTATION_BLUEPRINT.pdf`)**:
    - *Problem:* `README.md` still references `packages/engine` and `Stripe/LemonSqueezy`.

---

## 3. Files Requiring Changes
- `apps/web/lib/pdfEngine.ts` (Compression, Redaction raster option + honest labeling, Operation-specific QC checks)
- `apps/web/lib/conversions.ts` (Rich HTML/MD pagination & Unicode, Real Embedded XObject Image Extraction, 3-level PDF Compare with visual pixel diff, Unicode/Arabic bounding-box OCR with AbortSignal & local worker)
- `apps/web/lib/recipes.ts` (Updated labels/descriptions for Visual Masking vs Raster Redact, Compression quality config)
- `apps/web/lib/aiPlanner.ts` (Transparent naming, ambiguity/invalid config handling)
- `apps/web/components/StudioWorkspace.tsx` (QC statuses `PASS/WARNING/FAIL/NOT VERIFIED`, Compression quality selector, Visual Masking vs Permanent Raster Redaction warning, Planner wording)
- `apps/web/components/ConversionsPanel.tsx` (Rich HTML/MD preview & print-to-PDF/Unicode canvas renderer, Embedded Image Extractor UI + previews + ZIP, 3-level Compare UI with side-by-side & visual diff canvas, Arabic/Multi-lang OCR with cancel button & progress)
- `apps/web/app/privacy/page.tsx`, `README.md`, `docs/INKPIPE_ENGINEERING_CORRECTIONS_REPORT.md`, `docs/INKPIPE_COMPLETE_IMPLEMENTATION_BLUEPRINT.pdf`
- `apps/web/tests/e2e/` + `apps/web/tests/fixtures/` (Playwright E2E + real PDF fixtures)

---

## 4. Testing Strategy
1. `npx.cmd tsc --noEmit`
2. `npx.cmd vitest run` (expanded real PDF integration tests: compression byte savings, embedded image extraction, HTML/MD formatting & Unicode, 3-level comparison, operation-specific QC, redaction text-extraction check, AI planner)
3. `.\.venv\Scripts\python.exe -m pytest -q` (backend)
4. `npm.cmd run build` (Next.js production build)
5. Playwright E2E suite against live Next.js server with real PDF fixtures.
