"use strict";

const fs = require("fs");
const path = require("path");
const { createRequire } = require("module");
const requireCjs = createRequire(__filename);
const { firefox } = requireCjs("playwright");

const { pngToBmp24bit } = require("./render-utils");

function toFileUrl(p) {
  return "file://" + p.replace(/\\/g, "/");
}

function getViewportByDisplay(EINK_CONFIG = {}) {
  let canvasWidth = 1072;
  let canvasHeight = 1072;
  let pageWidth = 1448;
  let pageHeight = 1072;

  if (EINK_CONFIG.display === "13.3p") {
    canvasWidth = 1200;
    canvasHeight = 1200;
    pageWidth = 1600;
    pageHeight = 1200;
  }

  if (EINK_CONFIG.display === "7.8p") {
    canvasWidth = 1404;
    canvasHeight = 1404;
    pageWidth = 1872;
    pageHeight = 1404;
  }

  return {
    canvasWidth,
    canvasHeight,
    pageWidth,
    pageHeight,
  };
}

async function launchBrowserContext() {
  const IS_BUNDLE_PROD = process.env.IS_BUNDLE_PROD === "true";
  const TMP_FIREFOX_DIR = process.env.PLAYWRIGHT_TEMP;

  if (IS_BUNDLE_PROD) {
    const firefoxExecutable = path.join(TMP_FIREFOX_DIR, "firefox");
    return firefox.launchPersistentContext(TMP_FIREFOX_DIR, {
      headless: true,
      executablePath: firefoxExecutable,
      args: [
        "--use-gl=egl",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--disable-software-rasterizer",
      ],
    });
  }

  return firefox.launch({
    headless: true,
    args: [
      "--use-gl=egl",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--disable-software-rasterizer",
    ],
  });
}

async function renderTemplateToImage({
  templatePath,
  payload,
  outputBaseName = "portal-clock",
  outputDir,
  EINK_CONFIG = {},
  SETTAGGI_CONFIG = {},
  waitForSelector = "#app",
}) {
  const {
    canvasWidth,
    canvasHeight,
    pageWidth,
    pageHeight,
  } = getViewportByDisplay(EINK_CONFIG);

  //console.log("planetaryHourAsset", payload.planetaryHourAsset);
  //console.log("dayRulerAsset", payload.dayRulerAsset);

  const browser = await launchBrowserContext();
  const assetsBase = "file://" + path.resolve(__dirname, "../../views/assets").replace(/\\/g, "/") + "/";

  try {
    const page = await browser.newPage();
    await page.setViewportSize({ width: pageWidth, height: pageHeight });

    await page.goto(toFileUrl(path.resolve(templatePath)));
    await page.waitForSelector(waitForSelector);

    const renderResult = await page.evaluate(
    async ({ payload, pageWidth, pageHeight, canvasWidth, canvasHeight, EINK_CONFIG, SETTAGGI_CONFIG, assetsBase }) => {
      try {
        document.body.style.width = pageWidth + "px";
        document.body.style.height = pageHeight + "px";

        window.__PAYLOAD__ = payload;
        window.__RENDER_CONTEXT__ = {
          pageWidth,
          pageHeight,
          canvasWidth,
          canvasHeight,
          EINK_CONFIG,
          SETTAGGI_CONFIG,
          assetsBase,
        };

        if (typeof window.renderTemplate !== "function") {
          throw new Error("window.renderTemplate non definita nel template");
        }

        await window.renderTemplate(window.__PAYLOAD__, window.__RENDER_CONTEXT__);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          message: err?.message || String(err),
        };
      }
    },
    { payload, pageWidth, pageHeight, canvasWidth, canvasHeight, EINK_CONFIG, SETTAGGI_CONFIG, assetsBase }
  );

    if (!renderResult?.ok) {
      throw new Error(`Render template fallito: ${renderResult?.message || "errore sconosciuto"}`);
    }

    fs.mkdirSync(outputDir, { recursive: true });

    const pngPath = path.join(outputDir, `${outputBaseName}.png`);
    await page.screenshot({ path: pngPath });

    let outPath = pngPath;

    if (EINK_CONFIG["b/n"]) {
      const bmpPath = path.join(outputDir, `${outputBaseName}.bmp`);
      await pngToBmp24bit(pngPath, bmpPath);
      outPath = bmpPath;
    }

    return {
      outPath,
      pngPath,
      width: pageWidth,
      height: pageHeight,
    };
  } finally {
    await browser.close();
  }
}

module.exports = {
  renderTemplateToImage,
  getViewportByDisplay,
};