import { makeNode, type NodeType, type PipelineNode } from "./recipes";

export interface SuggestedWorkflow {
  nodes: PipelineNode[];
  explanations: { type: NodeType; label: string; reason: string }[];
  unsupportedNotes: string[];
}

const RULES: {
  keywords: RegExp;
  type: NodeType;
  reason: string;
  configure?: (prompt: string, node: PipelineNode) => void;
}[] = [
  {
    keywords: /\b(reverse|backwards|upside down|upside-down)\b/i,
    type: "reorder",
    reason: "Fixes backwards or upside-down scanned page ordering.",
  },
  {
    keywords: /\b(merge|combine|join|binder|together)\b/i,
    type: "merge",
    reason: "Combines your uploaded PDFs into one unified document.",
  },
  {
    keywords: /\b(table of contents|toc|index)\b/i,
    type: "toc",
    reason: "Generates a clickable/indexed Table of Contents page at Page 1.",
  },
  {
    keywords: /\b(cover|title page|cover sheet)\b/i,
    type: "coverPage",
    reason: "Prepends a clean cover page before your content.",
  },
  {
    keywords: /\b(split|separate|break apart)\b/i,
    type: "split",
    reason: "Splits the PDF into smaller separate files every 1 or N pages.",
  },
  {
    keywords: /\b(delete|remove page|drop page)\b/i,
    type: "deletePages",
    reason: "Removes unwanted pages by page number.",
  },
  {
    keywords: /\b(extract|keep only|pull out)\b/i,
    type: "extractPages",
    reason: "Extracts only the specified pages into a clean PDF.",
  },
  {
    keywords: /\b(crop|trim|margin|border)\b/i,
    type: "crop",
    reason: "Trims excess margins or scanner borders in millimeters.",
  },
  {
    keywords: /\b(rotate|turn|landscape|portrait|90|180)\b/i,
    type: "rotate",
    reason: "Rotates sideways or upside-down pages upright.",
  },
  {
    keywords: /\b(2-up|2 up|two pages per sheet|2 pages per sheet|slides|handout)\b/i,
    type: "twoUp",
    reason: "Places 2 pages side-by-side per landscape sheet to cut printing in half.",
  },
  {
    keywords: /\b(booklet|fold|staple|saddle)\b/i,
    type: "booklet",
    reason: "Imposes pages into foldable saddle-stitch booklet spreads.",
  },
  {
    keywords: /\b(ocr|scan|searchable|recognize text)\b/i,
    type: "ocr",
    reason: "Runs local Tesseract.js OCR in browser memory to embed searchable text.",
  },
  {
    keywords: /\b(flatten|lock form|form field)\b/i,
    type: "flatten",
    reason: "Flattens interactive form fields so entries cannot be altered.",
  },
  {
    keywords: /\b(redact|black out|black-out|censor|hide)\b/i,
    type: "redact",
    reason: "Places solid black-out redaction boxes on the live preview.",
  },
  {
    keywords: /\b(stamp|approved|paid|confidential stamp)\b/i,
    type: "stamp",
    reason: "Places an approval or status stamp directly on the page.",
  },
  {
    keywords: /\b(watermark|draft)\b/i,
    type: "watermark",
    reason: "Adds a diagonal semi-transparent watermark across pages.",
  },
  {
    keywords: /\b(bates|exhibit|exh-)\b/i,
    type: "batesNumber",
    reason: "Stamps sequential Bates tracking IDs across every page.",
  },
  {
    keywords: /\b(page number|number pages|numbering)\b/i,
    type: "pageNumbers",
    reason: "Adds clean 'Page X of Y' numbering to every page.",
  },
  {
    keywords: /\b(compress|shrink|smaller|optimize|reduce size)\b/i,
    type: "compress",
    reason: "Rebuilds PDF streams cleanly to reduce file size locally.",
  },
  {
    keywords: /\b(metadata|strip|author|privacy|clean)\b/i,
    type: "metadata",
    reason: "Strips hidden author, creator, and subject metadata.",
  },
  {
    keywords: /\b(rename|filename|naming)\b/i,
    type: "rename",
    reason: "Auto-renames output files using date, index, and original filename tokens.",
  },
];

/**
 * Translates a natural-language workflow request into an editable pipeline
 * using ONLY supported local Inkpipe operations. Runs 100% locally in browser.
 */
export function suggestPipelineFromPrompt(prompt: string): SuggestedWorkflow {
  const clean = prompt.trim();
  const nodes: PipelineNode[] = [];
  const explanations: SuggestedWorkflow["explanations"] = [];
  const unsupportedNotes: string[] = [];

  if (!clean) {
    return { nodes, explanations, unsupportedNotes };
  }

  for (const rule of RULES) {
    if (rule.keywords.test(clean)) {
      const node = makeNode(rule.type);
      rule.configure?.(clean, node);
      nodes.push(node);
      explanations.push({
        type: rule.type,
        label: node.label,
        reason: rule.reason,
      });
    }
  }

  if (/\b(grayscale|black and white|monochrome)\b/i.test(clean)) {
    unsupportedNotes.push(
      "True grayscale color-space conversion is not yet a standalone step; 2-up + Compress are included to save ink and size."
    );
  }
  if (/\b(password|encrypt|lock pdf)\b/i.test(clean)) {
    unsupportedNotes.push(
      "PDF password encryption is not supported by pdf-lib locally; use Flatten Forms or Metadata Clean for sharing hygiene."
    );
  }
  if (/\b(docx|word|xlsx|excel|pptx|powerpoint)\b/i.test(clean)) {
    unsupportedNotes.push(
      "Office format conversions (DOCX/XLSX/PPTX) require the dedicated Conversions tab or LibreOffice."
    );
  }

  return { nodes, explanations, unsupportedNotes };
}
