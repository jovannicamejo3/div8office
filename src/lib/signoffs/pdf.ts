import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createElement } from "react";
import { PAPER_WIDTH, SheetPaper } from "@/components/signoffs/sheet-paper";
import type { PaperModel } from "./view";

// PDF = headless Chromium printing the same <SheetPaper> the screen shows, so
// pen marks and signatures (vector SVG) land exactly where they were drawn.
// One continuous page, US-letter wide, as tall as the sheet: page breaks would
// cut through marks drawn across sections.
//   Local:  CHROMIUM_PATH=/path/to/chrome
//   Vercel: @sparticuz/chromium

const FONT_FILES = [
  ["Cremona", 400, "cremona-regular.ttf"],
  ["Spline Sans", 400, "spline-sans-400.ttf"],
  ["Spline Sans", 600, "spline-sans-600.ttf"],
  ["Spline Sans", 700, "spline-sans-700.ttf"],
] as const;

async function dataUrl(file: string, type: string) {
  const buf = await readFile(path.join(process.cwd(), "public", file));
  return `data:${type};base64,${buf.toString("base64")}`;
}

export async function sheetHtml(model: PaperModel): Promise<string> {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const fonts = await Promise.all(
    FONT_FILES.map(async ([family, weight, file]) => `@font-face{font-family:"${family}";font-weight:${weight};src:url(${await dataUrl(`fonts/${file}`, "font/ttf")}) format("truetype")}`),
  );
  const logo = await dataUrl("brand/logo-horizontal-orange.png", "image/png");
  const body = renderToStaticMarkup(createElement(SheetPaper, { model, logoSrc: logo }));
  return `<!doctype html><html><head><meta charset="utf-8"><title>${model.number}</title><style>${fonts.join("")}html,body{margin:0;background:#fff}</style></head><body>${body}</body></html>`;
}

async function launch() {
  const puppeteer = (await import("puppeteer-core")).default;
  if (process.env.CHROMIUM_PATH) {
    return puppeteer.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  }
  const chromium = (await import("@sparticuz/chromium")).default;
  return puppeteer.launch({ executablePath: await chromium.executablePath(), headless: true, args: chromium.args });
}

export async function renderSheetPdf(model: PaperModel): Promise<Buffer> {
  const html = await sheetHtml(model);
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: PAPER_WIDTH, height: 1056, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "load", timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    const height = await page.evaluate(() => Math.ceil(document.querySelector("[data-sheet-paper]")!.getBoundingClientRect().height));
    const pdf = await page.pdf({
      width: `${PAPER_WIDTH}px`,
      height: `${height + 2}px`,
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      pageRanges: "1",
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
