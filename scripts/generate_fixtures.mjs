import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, "..", "apps", "web");
const require = createRequire(path.join(webDir, "package.json"));
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");
const fontkit = require("@pdf-lib/fontkit");

const outDir = path.join(webDir, "tests", "fixtures");
fs.mkdirSync(outDir, { recursive: true });

async function main() {
  // 1. normal_text.pdf (2-page English text PDF)
  {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    for (let p = 1; p <= 2; p++) {
      const page = doc.addPage([595.28, 841.89]);
      page.drawText(`Inkpipe Fixture — Page ${p}`, { x: 48, y: 780, size: 18, font: bold, color: rgb(0.05, 0.45, 0.42) });
      page.drawText(`This is genuine vector text on page ${p} for local pipeline and comparison testing.`, { x: 48, y: 745, size: 11, font });
    }
    fs.writeFileSync(path.join(outDir, "normal_text.pdf"), await doc.save());
  }

  // 2. image_heavy.pdf (2 pages sharing an embedded PNG XObject)
  {
    const doc = await PDFDocument.create();
    const pngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAFklEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC";
    const pngBytes = Buffer.from(pngBase64, "base64");
    const img = await doc.embedPng(pngBytes);
    for (let p = 0; p < 2; p++) {
      const page = doc.addPage([595.28, 841.89]);
      page.drawImage(img, { x: 100, y: 500, width: 160, height: 160 });
    }
    fs.writeFileSync(path.join(outDir, "image_heavy.pdf"), await doc.save());
  }

  // 3. arabic_text.pdf (real Arabic Unicode text)
  {
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    const arabicFontBytes = fs.readFileSync(path.join(webDir, "public", "fonts", "NotoSansArabic.ttf"));
    const arabicFont = await doc.embedFont(arabicFontBytes, { subset: true });
    const page = doc.addPage([595.28, 841.89]);
    page.drawText("تقرير اختبار اللغة العربية", { x: 320, y: 760, size: 18, font: arabicFont });
    fs.writeFileSync(path.join(outDir, "arabic_text.pdf"), await doc.save());
  }

  // 4. unusual_dims.pdf (wide landscape 900x400pt)
  {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([900, 400]);
    page.drawText("Wide Banner Dimension PDF (900x400pt)", { x: 40, y: 200, size: 16, font });
    fs.writeFileSync(path.join(outDir, "unusual_dims.pdf"), await doc.save());
  }

  // 5. corrupted.pdf
  fs.writeFileSync(path.join(outDir, "corrupted.pdf"), Buffer.from("CORRUPTED_NON_PDF_BYTES"));

  console.log(`Created 5 PDF fixtures in ${outDir}`);
}

main();
