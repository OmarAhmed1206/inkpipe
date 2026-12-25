# Inkpipe

**Local-first visual PDF pipeline studio.** Snap document processing blocks together, run them 100% in your browser via `pdf-lib` & Web Workers, and keep your files completely on your device.

> **0 KB uploaded. Ever.** Save reusable recipes, share them by link, and batch-process PDFs in seconds.

## Monorepo Structure

```text
inkpipe/
├── .github/workflows/       # CI checks & deploy pipelines
├── apps/
│   ├── web/                 # Next.js 15 App Router frontend (Studio, Gallery, Micro-tools)
│   └── api/                 # Lightweight recipe/auth/billing API (Phase 2)
├── packages/
│   └── engine/              # Shared TypeScript PDF pipeline schemas & execution engine
├── docker-compose.yml       # Local development stack
└── .env.example             # Environment variable template
```

## Quick Start (Frontend Studio)

```bash
cd apps/web
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to launch **Inkpipe**.

### Built-in Frontend Features
- **Visual Pipeline Studio (`/studio`)** — Add, toggle, reorder, configure, and execute real PDF nodes in sequence.
- **Interactive Coordinate Stamper** — Click/drag directly on a live A4 preview to place stamps/text at exact millimeter positions.
- **1-Click Demo PDFs** — Generate real sample PDFs in memory and test any pipeline immediately.
- **Dynamic Rename & ZIP Export** — Template variables (`{{name}}`, `{{index}}`, `{{date}}`, `{{pages}}`) + real browser ZIP streaming with `fflate`.
- **Shareable Recipe Links** — Export/import recipe JSON or share via encoded URL hash (zero backend required!).
- **Recipe Gallery (`/recipes`) & SEO Micro-Tools (`/tools/[slug]`)** — Pre-built workflows and focused 1-node tools.
- **Command Palette (`Ctrl+K`)** — Instant keyboard navigation and actions.

## Roadmap
- **Phase 1 (Complete):** Full monorepo scaffold + dynamic local-first frontend & real browser PDF engine.
- **Phase 2 (Next):** Connect `apps/api` (Postgres + R2 + Stripe/LemonSqueezy) for cloud-synced recipes, team libraries, and Pro billing.
