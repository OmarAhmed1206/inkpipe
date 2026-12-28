export type NodeType =
  | "filter"
  | "split"
  | "reorder"
  | "twoUp"
  | "booklet"
  | "coverPage"
  | "toc"
  | "stamp"
  | "redact"
  | "watermark"
  | "pageNumbers"
  | "batesNumber"
  | "rotate"
  | "metadata"
  | "merge"
  | "rename";

export interface PipelineNode {
  id: string;
  type: NodeType;
  label: string;
  enabled: boolean;
  config: Record<string, string | number | boolean>;
}

export interface NodeMeta {
  type: NodeType;
  label: string;
  shortDesc: string;
  friendlyExplanation: string;
  allowMultiple: boolean;
  tier: "free" | "pro";
  category: "transform" | "annotate" | "organize" | "export";
  accent: string;
  defaultConfig: Record<string, string | number | boolean>;
}

export const NODE_CATALOG: NodeMeta[] = [
  {
    type: "split",
    label: "Split Into Files",
    shortDesc: "Break a big PDF into separate files every 1 or N pages",
    friendlyExplanation:
      "Saves huge manual work when you scan 20 forms into one giant PDF: splits every page (or every 2 pages) into clean separate files automatically.",
    allowMultiple: false,
    tier: "pro",
    category: "organize",
    accent: "#0ea5e9",
    defaultConfig: { everyNPages: 1 },
  },
  {
    type: "booklet",
    label: "Foldable Booklet",
    shortDesc: "Reorder & pair pages so you can print, fold in half & staple",
    friendlyExplanation:
      "Turns any multi-page PDF into a ready-to-print saddle-stitch booklet (pairing last + first pages side-by-side). Print double-sided, fold in half, and you have a neat booklet!",
    allowMultiple: false,
    tier: "free",
    category: "organize",
    accent: "#06b6d4",
    defaultConfig: { dividerLine: false },
  },
  {
    type: "toc",
    label: "Auto Table of Contents",
    shortDesc: "Generate an index page listing every file & starting page",
    friendlyExplanation:
      "When combining multiple reports, lectures, or contracts, automatically builds a crisp Table of Contents page at the front showing each section's exact starting page.",
    allowMultiple: false,
    tier: "pro",
    category: "organize",
    accent: "#7c3aed",
    defaultConfig: {
      heading: "TABLE OF CONTENTS",
      accentColor: "#0d9488",
    },
  },
  {
    type: "redact",
    label: "Black-Out Redact",
    shortDesc: "Permanently cover sensitive IDs, prices, or phone numbers",
    friendlyExplanation:
      "Place solid black-out boxes directly on the live page preview to hide confidential text, signatures, or national IDs before sharing—and add multiple boxes if needed.",
    allowMultiple: true,
    tier: "pro",
    category: "annotate",
    accent: "#111827",
    defaultConfig: {
      xMm: 105,
      yMm: 80,
      widthMm: 60,
      heightMm: 12,
      applyTo: "first",
    },
  },
  {
    type: "coverPage",
    label: "Add Cover Sheet",
    shortDesc: "Generate and attach a clean title page to the front",
    friendlyExplanation:
      "Skip opening Word to design a title page—automatically generates a crisp cover sheet with your title, author/ID, and date at Page 1.",
    allowMultiple: false,
    tier: "pro",
    category: "organize",
    accent: "#14b8a6",
    defaultConfig: {
      title: "SUBMISSION REPORT",
      subtitle: "Prepared with Inkpipe",
      author: "Your Name · ID",
      accentColor: "#0d9488",
    },
  },
  {
    type: "batesNumber",
    label: "Sequential Bates IDs",
    shortDesc: "Auto-stamp EXH-0001, EXH-0002 across every page & file",
    friendlyExplanation:
      "Built for lawyers, accountants, and researchers: stamps sequential tracking numbers across an entire batch without typing them one by one.",
    allowMultiple: false,
    tier: "pro",
    category: "annotate",
    accent: "#eab308",
    defaultConfig: {
      prefix: "EXH-",
      startAt: 1,
      digits: 4,
      position: "top-right",
    },
  },
  {
    type: "reorder",
    label: "Fix Scan Order",
    shortDesc: "Reverse backwards scans or drop an extra blank last page",
    friendlyExplanation:
      "Loaded a stack upside-down or backwards in a scanner? Flip the entire page order in one step or trim trailing blank pages.",
    allowMultiple: false,
    tier: "free",
    category: "transform",
    accent: "#f97316",
    defaultConfig: { action: "reverse" },
  },
  {
    type: "twoUp",
    label: "2 Pages Per Sheet",
    shortDesc: "Place 2 slides or pages side-by-side to cut printing in half",
    friendlyExplanation:
      "Perfect for printing lecture slides or big handbooks: automatically arranges 2 pages side-by-side onto a wide landscape A4 sheet so you save 50% paper and ink.",
    allowMultiple: false,
    tier: "free",
    category: "organize",
    accent: "#10b981",
    defaultConfig: { dividerLine: true },
  },
  {
    type: "filter",
    label: "Select Pages",
    shortDesc: "Keep specific pages (like 1–2, odd, or even)",
    friendlyExplanation:
      "Only keep the pages you actually need from each PDF—for example page 1 only, or odd/even pages.",
    allowMultiple: false,
    tier: "free",
    category: "organize",
    accent: "#0d9488",
    defaultConfig: { range: "all", mode: "all" },
  },
  {
    type: "stamp",
    label: "Stamp Text",
    shortDesc: "Place an approval stamp, date, or ID anywhere on the page",
    friendlyExplanation:
      "Draws clean text right onto your PDF—like 'APPROVED', a student ID, or today's date. Drag directly on the live page to position it.",
    allowMultiple: true,
    tier: "free",
    category: "annotate",
    accent: "#f59e0b",
    defaultConfig: {
      text: "APPROVED · {{date}}",
      xMm: 105,
      yMm: 22,
      fontSize: 13,
      color: "#0f766e",
      opacity: 0.92,
      applyTo: "first",
    },
  },
  {
    type: "watermark",
    label: "Watermark",
    shortDesc: "Add a faint diagonal label like DRAFT or CONFIDENTIAL",
    friendlyExplanation:
      "Places a see-through label across the center of every page so people know a file is a draft or private copy.",
    allowMultiple: true,
    tier: "free",
    category: "annotate",
    accent: "#6366f1",
    defaultConfig: {
      text: "CONFIDENTIAL",
      fontSize: 46,
      opacity: 0.14,
      angle: -38,
      color: "#dc2626",
    },
  },
  {
    type: "pageNumbers",
    label: "Page Numbers",
    shortDesc: "Add 'Page 1 of 4' at the bottom of each page",
    friendlyExplanation:
      "Cleanly numbers every page in the bottom-left, center, or right corner.",
    allowMultiple: false,
    tier: "free",
    category: "annotate",
    accent: "#0284c7",
    defaultConfig: {
      format: "Page {{page}} of {{total}}",
      position: "bottom-center",
      fontSize: 9,
      marginMm: 11,
    },
  },
  {
    type: "rotate",
    label: "Rotate Pages",
    shortDesc: "Turn sideways or upside-down pages upright",
    friendlyExplanation:
      "Fixes scanned pages that came out sideways or upside down by turning them 90°, 180°, or 270°.",
    allowMultiple: true,
    tier: "free",
    category: "transform",
    accent: "#ea580c",
    defaultConfig: { degrees: 90, applyTo: "all" },
  },
  {
    type: "metadata",
    label: "Clean Metadata",
    shortDesc: "Erase hidden author name and software info from your PDF",
    friendlyExplanation:
      "Wipes hidden creator details for better privacy and lets you set a clean document title.",
    allowMultiple: false,
    tier: "free",
    category: "transform",
    accent: "#10b981",
    defaultConfig: { stripAll: true, title: "" },
  },
  {
    type: "merge",
    label: "Merge PDFs",
    shortDesc: "Combine PDFs normally, 1-by-1 alternating, or odd/even pages",
    friendlyExplanation:
      "Join PDFs your way: normal back-to-back merge, 1-page-from-each alternating (great for double-sided scans), odd pages from PDF 1 + even from PDF 2, or odd/even filters.",
    allowMultiple: false,
    tier: "free",
    category: "organize",
    accent: "#8b5cf6",
    defaultConfig: {
      mergeMode: "append",
      outputName: "inkpipe_merged_{{date}}",
    },
  },
  {
    type: "rename",
    label: "Dynamic Rename",
    shortDesc: "Auto-rename files with date, number, and page count",
    friendlyExplanation:
      "Gives every output file a clean, organized name automatically using clickable smart tokens.",
    allowMultiple: false,
    tier: "free",
    category: "export",
    accent: "#ec4899",
    defaultConfig: { template: "{{date}}_{{index}}_{{name}}_clean" },
  },
];

export interface Recipe {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: "Finance" | "University" | "Legal" | "Freelance" | "Personal";
  tier: "free" | "pro" | "team";
  timeSaved: string;
  badge: string;
  runs: string;
  nodes: Omit<PipelineNode, "id">[];
}

export const PRESET_RECIPES: Recipe[] = [
  {
    id: "invoice-pack",
    slug: "invoice-pack-cleaner",
    title: "Invoice Pack Cleaner",
    description: "Stamp approval date, number pages, erase hidden metadata, and auto-rename every invoice in one drop.",
    category: "Finance",
    tier: "free",
    timeSaved: "Saves ~15 min",
    badge: "Free · Popular",
    runs: "14.2k",
    nodes: [
      {
        type: "stamp",
        label: "Stamp Text",
        enabled: true,
        config: {
          text: "APPROVED · {{date}}",
          xMm: 105,
          yMm: 18,
          fontSize: 12,
          color: "#0d9488",
          opacity: 0.95,
          applyTo: "first",
        },
      },
      {
        type: "pageNumbers",
        label: "Page Numbers",
        enabled: true,
        config: {
          format: "Page {{page}} of {{total}}",
          position: "bottom-right",
          fontSize: 9,
          marginMm: 10,
        },
      },
      {
        type: "metadata",
        label: "Clean Metadata",
        enabled: true,
        config: { stripAll: true, title: "Approved Invoice Packet" },
      },
      {
        type: "rename",
        label: "Dynamic Rename",
        enabled: true,
        config: { template: "INV_{{date}}_{{index}}_{{name}}" },
      },
    ],
  },
  {
    id: "reverse-backwards-scan",
    slug: "fix-backwards-scan",
    title: "Fix Backwards & Upside-Down Scans",
    description: "Scanned a 30-page stack backwards? Reverses page order, turns pages upright, and cleans hidden scanner tags.",
    category: "Personal",
    tier: "free",
    timeSaved: "Saves ~20 min",
    badge: "Free · Time Saver",
    runs: "8.3k",
    nodes: [
      {
        type: "reorder",
        label: "Fix Scan Order",
        enabled: true,
        config: { action: "reverse" },
      },
      {
        type: "rotate",
        label: "Rotate Pages",
        enabled: true,
        config: { degrees: 180, applyTo: "all" },
      },
      {
        type: "metadata",
        label: "Clean Metadata",
        enabled: true,
        config: { stripAll: true, title: "Fixed Scan" },
      },
    ],
  },
  {
    id: "lab-report",
    slug: "university-lab-report",
    title: "Uni Lab Submission Pack",
    description: "Merge separate lab sections into one clean PDF, stamp your course ID header, and add page numbers.",
    category: "University",
    tier: "free",
    timeSaved: "Saves ~12 min",
    badge: "Free · Student Fav",
    runs: "9.8k",
    nodes: [
      {
        type: "merge",
        label: "Merge All",
        enabled: true,
        config: { outputName: "Lab_Submission_{{date}}" },
      },
      {
        type: "stamp",
        label: "Stamp Text",
        enabled: true,
        config: {
          text: "CSE311 · FALL 2026 · {{date}}",
          xMm: 105,
          yMm: 14,
          fontSize: 10,
          color: "#1e293b",
          opacity: 0.85,
          applyTo: "all",
        },
      },
      {
        type: "pageNumbers",
        label: "Page Numbers",
        enabled: true,
        config: {
          format: "{{page}} / {{total}}",
          position: "bottom-center",
          fontSize: 9,
          marginMm: 10,
        },
      },
    ],
  },
  {
    id: "lecture-2up-printer",
    slug: "lecture-slides-2-per-page",
    title: "Lecture Slides 2-Per-Page Printer",
    description: "Put 2 lecture slides side-by-side on each sheet, number them, and rename cleanly—saves half your paper when printing.",
    category: "University",
    tier: "free",
    timeSaved: "Saves 50% paper",
    badge: "Free · Study Saver",
    runs: "10.6k",
    nodes: [
      {
        type: "twoUp",
        label: "2 Pages Per Sheet",
        enabled: true,
        config: { dividerLine: true },
      },
      {
        type: "pageNumbers",
        label: "Page Numbers",
        enabled: true,
        config: {
          format: "Sheet {{page}} of {{total}}",
          position: "bottom-center",
          fontSize: 8.5,
          marginMm: 8,
        },
      },
      {
        type: "rename",
        label: "Dynamic Rename",
        enabled: true,
        config: { template: "PRINT_2UP_{{name}}" },
      },
    ],
  },
  {
    id: "duplex-interleave-merge",
    slug: "duplex-alternate-merge",
    title: "Double-Sided Scan Zipper Merge",
    description: "Scanned front pages in PDF 1 and back pages in PDF 2? Interleaves 1 page from each (reversing PDF 2) into one perfect document.",
    category: "Personal",
    tier: "free",
    timeSaved: "Saves ~25 min",
    badge: "Free · Scan Saver",
    runs: "9.4k",
    nodes: [
      {
        type: "merge",
        label: "Merge PDFs",
        enabled: true,
        config: { mergeMode: "reverseSecond", outputName: "Duplex_Fixed_{{date}}" },
      },
      {
        type: "metadata",
        label: "Clean Metadata",
        enabled: true,
        config: { stripAll: true, title: "Combined Duplex Scan" },
      },
    ],
  },
  {
    id: "printable-booklet",
    slug: "foldable-study-booklet",
    title: "Printable Foldable Study Booklet",
    description: "Automatically arranges pages for folding in half and stapling—turn messy lecture notes into a pocket booklet.",
    category: "University",
    tier: "free",
    timeSaved: "Saves ~30 min",
    badge: "Free · Print Magic",
    runs: "7.8k",
    nodes: [
      {
        type: "booklet",
        label: "Foldable Booklet",
        enabled: true,
        config: { dividerLine: true },
      },
      {
        type: "rename",
        label: "Dynamic Rename",
        enabled: true,
        config: { template: "BOOKLET_{{name}}" },
      },
    ],
  },
  {
    id: "pro-binder-toc",
    slug: "executive-binder-auto-toc",
    title: "Executive Binder + Auto Table of Contents",
    description: "Combines multiple reports, builds an automatic Table of Contents page with exact page numbers, and numbers every sheet.",
    category: "Freelance",
    tier: "pro",
    timeSaved: "Saves ~40 min",
    badge: "Pro · Executive",
    runs: "6.7k",
    nodes: [
      {
        type: "toc",
        label: "Auto Table of Contents",
        enabled: true,
        config: { heading: "TABLE OF CONTENTS", accentColor: "#0d9488" },
      },
      {
        type: "pageNumbers",
        label: "Page Numbers",
        enabled: true,
        config: {
          format: "Page {{page}} of {{total}}",
          position: "bottom-center",
          fontSize: 9,
          marginMm: 10,
        },
      },
    ],
  },
  {
    id: "pro-safe-contract-share",
    slug: "redact-and-clean-contract",
    title: "Contract Black-Out & Safe Share",
    description: "Blacks out sensitive pricing or IDs, stamps REVIEWED on every page, and strips hidden author metadata.",
    category: "Legal",
    tier: "pro",
    timeSaved: "Saves ~20 min",
    badge: "Pro · Privacy Guard",
    runs: "8.9k",
    nodes: [
      {
        type: "redact",
        label: "Black-Out Redact",
        enabled: true,
        config: { xMm: 105, yMm: 80, widthMm: 64, heightMm: 12, applyTo: "first" },
      },
      {
        type: "stamp",
        label: "Stamp Text",
        enabled: true,
        config: {
          text: "REDACTED COPY · {{date}}",
          xMm: 105,
          yMm: 18,
          fontSize: 11,
          color: "#0f766e",
          opacity: 0.9,
          applyTo: "all",
        },
      },
      {
        type: "metadata",
        label: "Clean Metadata",
        enabled: true,
        config: { stripAll: true, title: "Redacted Copy" },
      },
    ],
  },
  {
    id: "split-2up-forms",
    slug: "split-scanned-forms",
    title: "Split Scanned Stack Every 2 Pages",
    description: "Turn one giant 40-page scan of 2-page contracts or IDs into 20 separate named PDFs in a ZIP.",
    category: "Finance",
    tier: "pro",
    timeSaved: "Saves ~35 min",
    badge: "Pro · Automation",
    runs: "11.4k",
    nodes: [
      {
        type: "split",
        label: "Split Into Files",
        enabled: true,
        config: { everyNPages: 2 },
      },
      {
        type: "metadata",
        label: "Clean Metadata",
        enabled: true,
        config: { stripAll: true, title: "" },
      },
      {
        type: "rename",
        label: "Dynamic Rename",
        enabled: true,
        config: { template: "Form_{{index}}_{{date}}" },
      },
    ],
  },
  {
    id: "bates-legal-pack",
    slug: "legal-bates-exhibit-pack",
    title: "Legal & Audit Bates Exhibit Pack",
    description: "Sequential EXH-0001 tracking numbers across every page of every PDF, confidential watermark, and metadata scrub.",
    category: "Legal",
    tier: "pro",
    timeSaved: "Saves ~45 min",
    badge: "Pro · Legal Grade",
    runs: "6.9k",
    nodes: [
      {
        type: "batesNumber",
        label: "Sequential Bates IDs",
        enabled: true,
        config: { prefix: "EXH-", startAt: 1, digits: 4, position: "top-right" },
      },
      {
        type: "watermark",
        label: "Watermark",
        enabled: true,
        config: {
          text: "CONFIDENTIAL",
          fontSize: 48,
          opacity: 0.14,
          angle: -38,
          color: "#dc2626",
        },
      },
      {
        type: "metadata",
        label: "Clean Metadata",
        enabled: true,
        config: { stripAll: true, title: "Exhibit Packet" },
      },
    ],
  },
  {
    id: "auto-cover-proposal",
    slug: "auto-cover-sheet-proposal",
    title: "Auto Cover Sheet + Merged Deliverable",
    description: "Stop opening Word to make cover pages—prepends a clean styled title sheet, merges PDFs, and numbers all pages.",
    category: "Freelance",
    tier: "pro",
    timeSaved: "Saves ~20 min",
    badge: "Pro · Creator",
    runs: "8.1k",
    nodes: [
      {
        type: "merge",
        label: "Merge All",
        enabled: true,
        config: { outputName: "Client_Deliverable_{{date}}" },
      },
      {
        type: "coverPage",
        label: "Add Cover Sheet",
        enabled: true,
        config: {
          title: "PROJECT DELIVERABLE",
          subtitle: "Final Client Package",
          author: "Prepared {{date}}",
          accentColor: "#0d9488",
        },
      },
      {
        type: "pageNumbers",
        label: "Page Numbers",
        enabled: true,
        config: {
          format: "Page {{page}} of {{total}}",
          position: "bottom-center",
          fontSize: 9,
          marginMm: 10,
        },
      },
    ],
  },
  {
    id: "team-client-packet",
    slug: "team-branded-client-packet",
    title: "Team Standard Client Packet",
    description: "Ensures all 5 teammates send identical deliverables: cover sheet, approval stamp, clean metadata, and standard naming.",
    category: "Freelance",
    tier: "team",
    timeSaved: "Saves ~40 min/team",
    badge: "Team · 5 Seats",
    runs: "5.2k",
    nodes: [
      {
        type: "coverPage",
        label: "Add Cover Sheet",
        enabled: true,
        config: {
          title: "CLIENT HANDOFF PACKET",
          subtitle: "Standardized Team Release",
          author: "Approved Team Copy",
          accentColor: "#0f766e",
        },
      },
      {
        type: "stamp",
        label: "Stamp Text",
        enabled: true,
        config: {
          text: "APPROVED · {{date}}",
          xMm: 155,
          yMm: 22,
          fontSize: 11,
          color: "#0d9488",
          opacity: 0.9,
          applyTo: "first",
        },
      },
      {
        type: "metadata",
        label: "Clean Metadata",
        enabled: true,
        config: { stripAll: true, title: "Client Handoff Packet" },
      },
      {
        type: "rename",
        label: "Dynamic Rename",
        enabled: true,
        config: { template: "TEAM_RELEASE_{{date}}_{{index}}" },
      },
    ],
  },
  {
    id: "team-hr-onboarding",
    slug: "team-hr-onboarding-pack",
    title: "HR Onboarding & NDA Guard",
    description: "Split multi-candidate packets, add Bates tracking IDs, watermark CONFIDENTIAL, and strip author traces.",
    category: "Legal",
    tier: "team",
    timeSaved: "Saves ~50 min/team",
    badge: "Team · HR Ops",
    runs: "4.6k",
    nodes: [
      {
        type: "batesNumber",
        label: "Sequential Bates IDs",
        enabled: true,
        config: { prefix: "HR-", startAt: 100, digits: 4, position: "top-right" },
      },
      {
        type: "watermark",
        label: "Watermark",
        enabled: true,
        config: {
          text: "INTERNAL HR",
          fontSize: 44,
          opacity: 0.13,
          angle: -36,
          color: "#6366f1",
        },
      },
      {
        type: "metadata",
        label: "Clean Metadata",
        enabled: true,
        config: { stripAll: true, title: "HR Onboarding Record" },
      },
      {
        type: "rename",
        label: "Dynamic Rename",
        enabled: true,
        config: { template: "HR_{{date}}_{{index}}_{{name}}" },
      },
    ],
  },
];

export interface MicroTool {
  slug: string;
  title: string;
  subtitle: string;
  nodeType: NodeType;
  keyword: string;
}

export const MICRO_TOOLS: MicroTool[] = [
  {
    slug: "split-pdf",
    title: "Split PDF Every 1 or N Pages — Locally",
    subtitle: "Break huge scanned PDF stacks into separate tidy files in milliseconds without uploading.",
    nodeType: "split",
    keyword: "Split PDF",
  },
  {
    slug: "bates-number",
    title: "Sequential Bates Stamping — Offline",
    subtitle: "Stamp EXH-0001, EXH-0002 across every page of every document automatically.",
    nodeType: "batesNumber",
    keyword: "Bates IDs",
  },
  {
    slug: "cover-sheet",
    title: "Auto-Generate PDF Cover Sheet",
    subtitle: "Attach a crisp custom title page to the front of your PDFs without opening Word.",
    nodeType: "coverPage",
    keyword: "Cover Sheet",
  },
  {
    slug: "reverse-scan",
    title: "Fix Backwards Scanned PDFs",
    subtitle: "Reverse upside-down or backwards scan stacks in one click.",
    nodeType: "reorder",
    keyword: "Fix Scan Order",
  },
  {
    slug: "stamp-pdf",
    title: "Stamp Text on PDF — Offline & Exact mm",
    subtitle: "Click directly on a live A4 preview to place approval stamps or dates.",
    nodeType: "stamp",
    keyword: "Batch Stamp",
  },
  {
    slug: "batch-rename",
    title: "Batch Rename PDFs with Smart Tokens",
    subtitle: "Automatically rename files using date, file index, original name, and page count.",
    nodeType: "rename",
    keyword: "Smart Rename",
  },
];

export function makeNode(type: NodeType): PipelineNode {
  const meta = NODE_CATALOG.find((n) => n.type === type)!;
  return {
    id: `${type}_${Math.random().toString(36).slice(2, 8)}`,
    type: meta.type,
    label: meta.label,
    enabled: true,
    config: { ...meta.defaultConfig },
  };
}
