# Inkpipe — Local-First Document Automation Studio

**Your documents. Your workflow. Your control.**

Inkpipe lets you build reusable, multi-step PDF automation workflows, process files in batches, extract embedded images, compare documents across 3 levels, convert Markdown/HTML/Images locally, and run browser-based English & Arabic OCR—while keeping your PDFs inside browser memory (**0 KB uploaded**).

---

## Monorepo Structure

```text
inkpipe/
├── apps/
│   ├── web/                 # Next.js 15 App Router frontend (Studio, Conversions, Recipes, Account)
│   └── api/                 # FastAPI + SQLAlchemy backend (Auth, Cloud Recipes, 5-Seat Teams, PayPal & Paymob)
├── docs/                    # Engineering Audit, Corrections Report & Implementation Blueprint PDF
├── scripts/                 # Blueprint PDF generator
└── docker-compose.yml       # Local development stack
```

---

## Core Capabilities
- **22 Pipeline Operations (`/studio`)**: Split, Merge (Normal, 1-by-1 Interleave, Duplex Reverse, Odd/Even), Booklet Imposition, 2-Up, Cover Sheet, Auto TOC, Stamp Text, Visual Mask / Raster Burn-In Redact, Watermark, Page Numbers, Bates IDs, Rotate, Clean Metadata, Compress (Lossless / Recompress / Raster), Crop Margins, Delete Pages, Extract Pages, Flatten Forms, Dynamic Rename, Local OCR.
- **4 Smart Batch Modes**: Individual (`1→1` with fault isolation & retry failed), Combined, Grouped, and Batch ZIP (`fflate`).
- **Operation-Specific Quality Control**: Every output PDF is reloaded and verified (`PASS`, `WARNING`, `FAIL`, `NOT VERIFIED`) for integrity, page counts, compression savings, metadata stripping, and redaction warnings.
- **Local Conversions, Image Extraction & 3-Level Compare**: Images → PDF, formatted Markdown/HTML → PDF (Unicode/Arabic via bundled Noto fonts), PDF → PNG/JPG/TXT/HTML, real XObject Embedded Image Extraction, 3-Level PDF Comparison (Structural + Text + Visual Pixel Diff), and cancelable Tesseract.js OCR (`eng`, `ara`, `eng+ara`, `fra`, `deu`).
- **Local Keyword Workflow Planner**: Rule-based natural-language workflow mapper (no LLM, zero PDF bytes sent externally) requiring explicit user approval.

---

## Running Locally

### Frontend (`apps/web`)
```powershell
cd apps/web
npm.cmd install
npm.cmd run dev          # http://localhost:3000
npx.cmd tsc --noEmit     # TypeScript check
npx.cmd vitest run       # Unit & PDF integration tests
npm.cmd run build        # Production Next.js build
npx.cmd playwright test  # Browser E2E tests
```

### Backend (`apps/api`)
```powershell
cd apps/api
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
.\.venv\Scripts\python.exe -m pytest -q
```
