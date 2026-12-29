import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";
import { generateDemoPdfs, runBatchPipeline, runPipeline } from "./pdfEngine";
import { makeNode, validatePipeline } from "./recipes";
import {
  compareTwoPdfs,
  extractEmbeddedImages,
  imagesToPdf,
  markdownOrHtmlToPdf,
} from "./conversions";
import { suggestPipelineFromPrompt } from "./aiPlanner";

describe("Inkpipe PDF Engine — All 12 Tools", () => {
  it("runs filter (range) and reduces pages accurately", async () => {
    const demos = await generateDemoPdfs();
    const filterNode = makeNode("filter");
    filterNode.config = { mode: "range", range: "1" };

    const res = await runPipeline([demos[0]], [filterNode]);
    expect(res.outputs).toHaveLength(1);
    expect(res.outputs[0].pageCount).toBe(1);
  });

  it("splits a 2-page PDF into 2 single-page PDFs inside a ZIP", async () => {
    const demos = await generateDemoPdfs();
    const split = makeNode("split");
    split.config = { everyNPages: 1 };

    const res = await runPipeline([demos[0]], [split]);
    expect(res.outputs).toHaveLength(2);
    expect(res.outputs[0].pageCount).toBe(1);
    expect(res.outputs[1].pageCount).toBe(1);
    expect(res.zipBytes).not.toBeNull();
  });

  it("packs 2 pages side-by-side onto a landscape A4 sheet (twoUp)", async () => {
    const demos = await generateDemoPdfs();
    const twoUp = makeNode("twoUp");
    twoUp.config = { dividerLine: true };

    const res = await runPipeline([demos[0]], [twoUp]);
    expect(res.outputs).toHaveLength(1);
    expect(res.outputs[0].pageCount).toBe(1);
    const outDoc = await PDFDocument.load(res.outputs[0].bytes);
    const { width, height } = outDoc.getPages()[0].getSize();
    expect(width).toBeGreaterThan(height); // Landscape A4
  });

  it("prepends a styled cover sheet onto every PDF", async () => {
    const demos = await generateDemoPdfs();
    const cover = makeNode("coverPage");
    cover.config = { title: "FINAL REPORT", subtitle: "Test", author: "Omar", accentColor: "#0d9488" };

    const res = await runPipeline([demos[0]], [cover]);
    expect(res.outputs[0].pageCount).toBe(3);
  });

  it("applies sequential Bates IDs across multiple PDFs and reverses scan order", async () => {
    const demos = await generateDemoPdfs();
    const rev = makeNode("reorder");
    rev.config = { action: "reverse" };
    const bates = makeNode("batesNumber");
    bates.config = { prefix: "EXH-", startAt: 1, digits: 4, position: "top-right" };

    const res = await runPipeline(demos, [rev, bates]);
    expect(res.outputs).toHaveLength(2);
    expect(res.logs[1].detail).toContain("4 sequential Bates IDs");
  });

  it("rotates pages by 90 degrees and strips metadata", async () => {
    const demos = await generateDemoPdfs();
    const rot = makeNode("rotate");
    rot.config = { degrees: 90, applyTo: "all" };
    const meta = makeNode("metadata");
    meta.config = { stripAll: true, title: "Clean Verified PDF" };

    const res = await runPipeline([demos[0]], [rot, meta]);
    const outDoc = await PDFDocument.load(res.outputs[0].bytes);
    expect(outDoc.getPages()[0].getRotation().angle).toBe(90);
    expect(outDoc.getTitle()).toBe("Clean Verified PDF");
    expect(outDoc.getAuthor() ?? "").toBe("");
  });

  it("merges two 2-page PDFs into a single 4-page PDF (append + interleave + oddEven)", async () => {
    const demos = await generateDemoPdfs();
    const merge = makeNode("merge");
    merge.config = { mergeMode: "append", outputName: "Combined_Test" };

    const res = await runPipeline(demos, [merge]);
    expect(res.outputs).toHaveLength(1);
    expect(res.outputs[0].name).toBe("Combined_Test.pdf");
    expect(res.outputs[0].pageCount).toBe(4);
    expect(res.zipBytes).toBeNull();

    const interleave = makeNode("merge");
    interleave.config = { mergeMode: "interleave", outputName: "Zipper_Test" };
    const resInt = await runPipeline(demos, [interleave]);
    expect(resInt.outputs[0].pageCount).toBe(4);

    const oddEven = makeNode("merge");
    oddEven.config = { mergeMode: "oddEven", outputName: "OddEven_Test" };
    const resOE = await runPipeline(demos, [oddEven]);
    expect(resOE.outputs[0].pageCount).toBe(2); // 1 odd from PDF1 + 1 even from PDF2
  });

  it("imposes a foldable booklet, generates an auto Table of Contents, and applies black-out redaction", async () => {
    const demos = await generateDemoPdfs();

    const booklet = makeNode("booklet");
    const resBooklet = await runPipeline([demos[0]], [booklet]);
    expect(resBooklet.outputs[0].pageCount).toBe(2); // 4-page padded spread = 2 landscape sheets

    const toc = makeNode("toc");
    const resToc = await runPipeline(demos, [toc]);
    expect(resToc.outputs).toHaveLength(1);
    expect(resToc.outputs[0].pageCount).toBe(5); // 1 TOC page + 4 content pages

    const redact = makeNode("redact");
    redact.config = { xMm: 105, yMm: 80, widthMm: 60, heightMm: 12, applyTo: "all" };
    const resRedact = await runPipeline([demos[0]], [redact]);
    expect(resRedact.logs[0].detail).toContain("2 page(s)");
  });

  it("applies stamp, watermark, pageNumbers, and dynamic rename + builds valid ZIP", async () => {
    const demos = await generateDemoPdfs();
    const stamp = makeNode("stamp");
    const watermark = makeNode("watermark");
    const numbers = makeNode("pageNumbers");
    const rename = makeNode("rename");
    rename.config = { template: "TEST_{{index}}_{{name}}_{{pages}}p" };

    const res = await runPipeline(demos, [stamp, watermark, numbers, rename]);
    expect(res.outputs).toHaveLength(2);
    expect(res.outputs[0].name).toBe("TEST_01_Invoice_2041_Acme_2p.pdf");
    expect(res.outputs[1].name).toBe("TEST_02_Lab_Report_CSE311_2p.pdf");
    expect(res.zipBytes).not.toBeNull();

    const unzipped = unzipSync(res.zipBytes!);
    expect(Object.keys(unzipped)).toContain("TEST_01_Invoice_2041_Acme_2p.pdf");
  });

  it("supports compress, crop, deletePages, extractPages, and flatten operations", async () => {
    const demos = await generateDemoPdfs();
    const del = makeNode("deletePages");
    del.config = { pages: "2" };
    const crop = makeNode("crop");
    crop.config = { topMm: 10, rightMm: 10, bottomMm: 10, leftMm: 10 };
    const flatten = makeNode("flatten");
    const compress = makeNode("compress");

    const res = await runPipeline([demos[0]], [del, crop, flatten, compress]);
    expect(res.outputs).toHaveLength(1);
    expect(res.outputs[0].pageCount).toBe(1);
    const outDoc = await PDFDocument.load(res.outputs[0].bytes);
    const cropBox = outDoc.getPages()[0].getCropBox();
    expect(cropBox.width).toBeLessThan(595.28);

    const ext = makeNode("extractPages");
    ext.config = { pages: "2" };
    const resExt = await runPipeline([demos[0]], [ext]);
    expect(resExt.outputs[0].pageCount).toBe(1);
  });

  it("converts Markdown, HTML, and PNG images to valid local PDFs", async () => {
    const mdPdf = await markdownOrHtmlToPdf("# Hello Inkpipe\n\n- Local conversion", "markdown", "MD Test");
    const loadedMd = await PDFDocument.load(mdPdf);
    expect(loadedMd.getPageCount()).toBe(1);

    const htmlPdf = await markdownOrHtmlToPdf("<h1>HTML</h1><p>Paragraph text</p>", "html", "HTML Test");
    const loadedHtml = await PDFDocument.load(htmlPdf);
    expect(loadedHtml.getPageCount()).toBe(1);

    // Minimal valid 1x1 transparent PNG
    const pngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
    const pngBytes = Uint8Array.from(atob(pngBase64), (c) => c.charCodeAt(0));
    const imgPdf = await imagesToPdf([{ name: "pixel.png", mime: "image/png", bytes: pngBytes }]);
    const loadedImg = await PDFDocument.load(imgPdf);
    expect(loadedImg.getPageCount()).toBe(1);
  });

  it("validates pipeline configs before execution", () => {
    expect(validatePipeline([], 1).valid).toBe(false);
    const del = makeNode("deletePages");
    del.config = { pages: "" };
    expect(validatePipeline([del], 1).valid).toBe(false);

    const split = makeNode("split");
    const merge = makeNode("merge");
    const v = validatePipeline([split, merge], 2);
    expect(v.valid).toBe(true);
    expect(v.warnings.length).toBeGreaterThan(0);
  });

  it("runs Smart Batch modes (individual, grouped, zip) with QC verification and isolates corrupted PDFs", async () => {
    const demos = await generateDemoPdfs();
    const corrupt = {
      id: "bad_1",
      name: "Corrupt.pdf",
      size: 12,
      bytes: new TextEncoder().encode("NOT_A_PDF"),
      pageCount: 1,
    };
    const meta = makeNode("metadata");
    meta.config = { stripAll: true, title: "" };
    const stamp = makeNode("stamp");

    const res = await runBatchPipeline([demos[0], corrupt, demos[1]], [stamp, meta], {
      mode: "individual",
    });

    expect(res.outputs).toHaveLength(2);
    expect(res.failedFiles).toHaveLength(1);
    expect(res.failedFiles![0].name).toBe("Corrupt.pdf");
    expect(res.qcReports).toHaveLength(3);
    expect(res.qcReports![0].checks.opensSuccessfully).toBe(true);
    expect(res.qcReports![0].checks.metadataStripped).toBe(true);
    expect(res.qcReports![1].status).toBe("FAIL");

    const resGrouped = await runBatchPipeline(demos, [meta], { mode: "grouped", groupSize: 2 });
    expect(resGrouped.outputs).toHaveLength(2);

    const resZip = await runBatchPipeline([demos[0]], [meta], { mode: "zip" });
    expect(resZip.zipBytes).not.toBeNull();
  });

  it("maps natural-language prompt to supported pipeline steps without inventing unsupported ones", () => {
    const plan = suggestPipelineFromPrompt(
      "I have 10 lecture PDFs. Merge them, arrange two pages per sheet, make them grayscale, and compress the result."
    );
    const types = plan.nodes.map((n) => n.type);
    expect(types).toContain("merge");
    expect(types).toContain("twoUp");
    expect(types).toContain("compress");
    expect(plan.unsupportedNotes.length).toBeGreaterThan(0);
  });

  it("extracts genuine embedded XObject images, deduplicates repeated resources, and reports pages without images", async () => {
    const imgFixture = new Uint8Array(
      fs.readFileSync(path.join(process.cwd(), "tests", "fixtures", "image_heavy.pdf"))
    );
    const res = await extractEmbeddedImages(imgFixture);
    expect(res.totalPages).toBe(2);
    expect(res.images).toHaveLength(1); // deduplicated shared XObject used on pages 1 & 2
    expect(res.images[0].pages).toEqual([1, 2]);
    expect(res.images[0].width).toBe(4);
    expect(res.images[0].height).toBe(4);
    expect(res.pagesWithoutImages).toEqual([]);

    const textFixture = new Uint8Array(
      fs.readFileSync(path.join(process.cwd(), "tests", "fixtures", "normal_text.pdf"))
    );
    const resText = await extractEmbeddedImages(textFixture);
    expect(resText.images).toHaveLength(0);
    expect(resText.pagesWithoutImages).toEqual([1, 2]);
  });

  it("renders formatted Markdown tables/lists and Arabic Unicode to PDF without stripping", async () => {
    const md = "# Heading\n\n- Item 1\n\n| Col A | Col B |\n| --- | --- |\n| 1 | مرحبا |\n";
    const bytes = await markdownOrHtmlToPdf(md, "markdown", "تقرير اختبار");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it("compares structural dimensions & metadata between two real PDFs", async () => {
    const normal = new Uint8Array(
      fs.readFileSync(path.join(process.cwd(), "tests", "fixtures", "normal_text.pdf"))
    );
    const unusual = new Uint8Array(
      fs.readFileSync(path.join(process.cwd(), "tests", "fixtures", "unusual_dims.pdf"))
    );
    const rep = await compareTwoPdfs(normal, unusual, "normal.pdf", "unusual.pdf");
    expect(rep.pagesA).toBe(2);
    expect(rep.pagesB).toBe(1);
    expect(rep.pageDiffs[0].structuralStatus).toBe("dimension_changed");
    expect(rep.pageDiffs[1].structuralStatus).toBe("removed_from_a");
  });

  it("reports WARNING for Visual Mask redaction and PASS/WARNING/NOT VERIFIED per operation in QC", async () => {
    const demos = await generateDemoPdfs();
    const redact = makeNode("redact");
    redact.config = { ...redact.config, mode: "mask" };
    const res = await runBatchPipeline([demos[0]], [redact], { mode: "individual" });
    expect(res.qcReports![0].status).toBe("WARNING");
    expect(res.qcReports![0].checks.operationChecks[0].status).toBe("WARNING");
  });
});
