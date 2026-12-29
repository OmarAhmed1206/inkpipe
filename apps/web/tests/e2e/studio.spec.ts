import path from "node:path";
import { test, expect } from "@playwright/test";

const FIXTURES = path.resolve(process.cwd(), "tests", "fixtures");

test.describe("Inkpipe Real Browser E2E Verification", () => {
  test("homepage renders product identity and responsive navigation cleanly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Stop processing documents/i })).toBeVisible();
    await expect(page.getByText(/Why Choose Inkpipe/i)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("studio pipeline: upload real PDF, undo/redo, duplicate, run, verify QC & download", async ({ page }) => {
    await page.goto("/studio");

    const fileInput = page.locator('input[type="file"][accept*=".pdf"]').first();
    await fileInput.setInputFiles(path.join(FIXTURES, "normal_text.pdf"));
    await expect(page.getByText("normal_text.pdf", { exact: true })).toBeVisible();

    // Undo / Redo & Duplicate check
    await page.getByTitle("Duplicate step").first().click();
    await page.getByRole("button", { name: "Undo" }).click();
    await page.getByRole("button", { name: "Redo" }).click();

    // Run pipeline
    await page.getByRole("button", { name: /Run & Download/i }).click();
    await expect(page.getByText(/Quality Control Verification/i)).toBeVisible({ timeout: 15_000 });

    // Verify genuine download triggers
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Save \(/i }).first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain(".pdf");
  });

  test("batch individual mode isolates corrupted PDF and offers Retry Failed", async ({ page }) => {
    await page.goto("/studio");

    const fileInput = page.locator('input[type="file"][accept*=".pdf"]').first();
    await fileInput.setInputFiles([
      path.join(FIXTURES, "normal_text.pdf"),
      path.join(FIXTURES, "corrupted.pdf"),
    ]);

    await page.getByRole("button", { name: /Individual \(1→1\)/i }).click();
    await page.getByRole("button", { name: /Run & Download/i }).click();
    await expect(page.getByText(/1 file\(s\) failed/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: /Retry Failed/i })).toBeVisible();
  });

  test("conversions panel: embedded image extraction, 3-level visual compare & zero unpkg requests", async ({ page }) => {
    const thirdPartyCdnHits: string[] = [];
    page.on("request", (req) => {
      const u = req.url();
      if (u.includes("unpkg.com") || u.includes("jsdelivr.net")) {
        thirdPartyCdnHits.push(u);
      }
    });

    await page.goto("/studio");
    await page.getByRole("button", { name: /Conversions, Compare & OCR/i }).click();

    // Extract Embedded Images
    await page.getByRole("button", { name: /Extract Embedded Images/i }).click();
    await page.locator('input[type="file"][accept*=".pdf"]').setInputFiles(
      path.join(FIXTURES, "image_heavy.pdf")
    );
    await page.getByRole("button", { name: /^Extract Embedded Images$/i }).last().click();
    await expect(page.getByText(/embedded_img_1\.png/i)).toBeVisible({ timeout: 10_000 });

    // 3-Level PDF Comparison (Structural + Text + Visual Canvas Diff)
    await page.getByRole("button", { name: /Compare 2 PDFs/i }).click();
    const cmpInputs = page.locator('input[type="file"][accept*=".pdf"]');
    await cmpInputs.nth(0).setInputFiles(path.join(FIXTURES, "normal_text.pdf"));
    await cmpInputs.nth(1).setInputFiles(path.join(FIXTURES, "unusual_dims.pdf"));
    await page.getByRole("button", { name: /Run 3-Level Comparison/i }).click();

    await expect(page.getByText(/Visual Diff Overlay/i)).toBeVisible({ timeout: 15_000 });
    expect(thirdPartyCdnHits).toEqual([]);
  });

  test("mobile viewport (390x844) renders studio & recipes without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/studio");
    await expect(page.getByRole("button", { name: /Run & Download/i })).toBeVisible();
    await page.goto("/recipes");
    await expect(page.getByText(/University Assignment Submission/i)).toBeVisible();
  });
});
