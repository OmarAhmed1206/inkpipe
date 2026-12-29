# Inkpipe Engineering Corrections Report

**Branch:** `inkpipe-engineering-corrections`  
**Date:** December 29, 2026  

---

## 1. Feature-by-Feature Verification Table

| Feature | Previous problem | Correction | Test performed | Result |
| --- | --- | --- | --- | --- |
| **Real PDF Compression** | Only rebuilt PDF with `pdf-lib` object streams; no image recompression, quality settings, or negative-savings guard. | Added 3 modes (`lossless`, `recompress` embedded JPEGs via browser canvas while preserving vector text, `raster`) + quality selector + never-larger-file guard. | `pdfEngine.test.ts` (`compress` pipeline) + `tsc` + `next build` | IMPLEMENTED BUT NOT FULLY VERIFIED (canvas image recompression verified by build/types; tested lossless stream path in Node Vitest) |
| **HTML & Markdown to PDF** | Stripped HTML tags and rendered plain text; WinAnsi font crashed on Unicode/Arabic. | Built structured block parser preserving headings (H1–H4), lists, tables, blockquotes, links, CSS `page-break-before`, and bundled local `NotoSans.ttf` + `NotoSansArabic.ttf` via `@pdf-lib/fontkit`. | `pdfEngine.test.ts` (Markdown tables, lists, Arabic Unicode PDF output) | FULLY IMPLEMENTED AND VERIFIED |
| **Embedded Image Extraction** | Missing; only full-page rendering existed. | Implemented `extractEmbeddedImages()` inspecting PDF `XObject` `/Subtype /Image` resources, extracting `DCTDecode` JPEGs & `FlateDecode` raw pixels to PNG, deduplicating repeated refs, reporting pages without images, with previews & ZIP export. | Vitest (`image_heavy.pdf` & `normal_text.pdf`) + Playwright E2E browser download/preview check | FULLY IMPLEMENTED AND VERIFIED |
| **3-Level PDF Comparison** | Only compared extracted text strings and page counts. | Implemented Level A (Structural: count, dimensions, orientation, metadata), Level B (Text token diff), and Level C (PDF.js pixel-by-pixel canvas diff overlay + side-by-side preview + changed-page navigation). | Vitest (`normal_text.pdf` vs `unusual_dims.pdf`) + Playwright E2E browser Visual Diff Overlay check | FULLY IMPLEMENTED AND VERIFIED |
| **OCR & Arabic Support** | Stripped non-ASCII characters, ignored bounding boxes, lacked cancelation, used unpkg CDN worker. | Preserved Unicode & Arabic (`eng`, `ara`, `eng+ara`, `fra`, `deu`), bundled `NotoSansArabic.ttf` + local `/pdf.worker.min.mjs`, added Tesseract line bounding-box placement, native-text pre-check, and `AbortController` cancelation. | `tsc --noEmit` + `next build` + `ConversionsPanel` UI build | IMPLEMENTED BUT NOT FULLY VERIFIED (requires live `.traineddata` download in browser) |
| **Operation-Specific QC** | Only checked `%PDF-` openability and author/subject metadata. | Added per-operation verification (`PASS`, `WARNING`, `FAIL`, `NOT VERIFIED`) for Merge, Delete, Extract, Rotate, Compress byte delta, Metadata strip, OCR, and Redaction warning. | Vitest (`verifyOutputPdf` & batch isolation) + Playwright E2E QC panel check | FULLY IMPLEMENTED AND VERIFIED |
| **Privacy, Bundled Worker & Redaction** | `pdfjs-dist` loaded worker from `unpkg.com`; `redact` drew opaque boxes without warning or raster option. | Bundled `/pdf.worker.min.mjs` + local Noto fonts; added Visual Mask vs. Permanent Raster Burn-In redaction modes; updated `/privacy` page. | Playwright E2E network listener asserting zero `unpkg.com`/`jsdelivr.net` requests | FULLY IMPLEMENTED AND VERIFIED |
| **Local Keyword Workflow Planner** | Labeled `"Optional AI Workflow Suggester"`, risking confusion with an LLM. | Renamed honestly to `"Local Keyword Workflow Planner (rule-based · no LLM · 0 PDF bytes sent)"`; rejects unsupported/empty inputs and requires user approval. | Vitest (`suggestPipelineFromPrompt`) | FULLY IMPLEMENTED AND VERIFIED |
| **Browser E2E & Fixtures** | Only Node Vitest tests existed; no browser tests or fixture files. | Installed `@playwright/test` + Chromium, generated 5 real PDF fixtures, added `tests/e2e/studio.spec.ts` covering Studio, Batch Retry, Embedded Images, 3-Level Compare, and mobile. | `npx.cmd playwright test --reporter=list` | FULLY IMPLEMENTED AND VERIFIED |
| **Office Conversions (DOCX/XLSX/PPTX)** | Not available locally in browser JS. | Documented honestly as requiring desktop LibreOffice; never silently uploaded to remote servers. | Audited UI badges & blueprint | NOT IMPLEMENTED (by design for local-only privacy) |
| **Password-Protected Output** | `pdf-lib` 1.17.1 does not support writing PDF encryption. | Documented honestly; not advertised as available. | Audited `recipes.ts` & blueprint | NOT IMPLEMENTED |

---

## 2. Files Changed & Dependencies
- **Modified:** `apps/web/lib/conversions.ts`, `apps/web/lib/pdfEngine.ts`, `apps/web/lib/recipes.ts`, `apps/web/lib/pdfEngine.test.ts`, `apps/web/components/ConversionsPanel.tsx`, `apps/web/components/StudioWorkspace.tsx`, `apps/web/app/privacy/page.tsx`, `apps/web/package.json`, `apps/web/package-lock.json`, `README.md`, `scripts/generate_blueprint.mjs`, `docs/INKPIPE_COMPLETE_IMPLEMENTATION_BLUEPRINT.pdf`.
- **Created:** `docs/INKPIPE_ENGINEERING_AUDIT.md`, `docs/INKPIPE_ENGINEERING_CORRECTIONS_REPORT.md`, `apps/web/public/pdf.worker.min.mjs`, `apps/web/public/fonts/NotoSans.ttf`, `apps/web/public/fonts/NotoSansArabic.ttf`, `apps/web/playwright.config.ts`, `apps/web/tests/e2e/studio.spec.ts`, `apps/web/tests/fixtures/*.pdf`, `scripts/generate_fixtures.mjs`.
- **Dependencies Added:** `@pdf-lib/fontkit` (Unicode/Arabic TTF embedding), `@playwright/test` (browser E2E).

---

## 3. Commands Executed & Actual Results
1. `npx.cmd tsc --noEmit` → **Passed** (`0` errors)
2. `npx.cmd vitest run` → **18/18 passed** (`lib/pdfEngine.test.ts`)
3. `.\.venv\Scripts\python.exe -m pytest -q` → **5/5 passed** (`apps/api/tests/test_api.py`)
4. `npm.cmd run build` → **Passed** (`18/18` static/SSG routes compiled)
5. `npx.cmd playwright test --reporter=list` → **5/5 passed** (`6.5s`, Chromium against `next start -p 3005`)

---

## 4. Known Limitations & Remaining Work
- **Browser OCR Language Assets:** Tesseract.js downloads `.traineddata` language files on first OCR run unless self-hosted in `public/tessdata/`; PDF bytes still never leave the browser.
- **Image Recompression & Live OCR E2E:** Browser canvas JPEG recompression and live Tesseract.js OCR recognition on a scanned fixture should be added to an extended Playwright spec when `.traineddata` fixtures are cached locally.
- **HTML/CSS Support Scope:** Supports structural tags (`h1`–`h4`, `p`, `ul`/`ol`/`li`, `table`, `blockquote`, `pre`, `hr`, `a`) and `page-break-before: always`; complex CSS Flexbox/Grid/float layouts and external images are not rendered.
