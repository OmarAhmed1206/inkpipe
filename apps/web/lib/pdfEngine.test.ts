import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";
import { generateDemoPdfs, runPipeline } from "./pdfEngine";
import { makeNode } from "./recipes";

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
});
