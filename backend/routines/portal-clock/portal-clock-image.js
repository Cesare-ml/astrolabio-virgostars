"use strict";

const path = require("path");
const { renderTemplateToImage } = require("../render/browser-image-renderer");
const { buildPortalClockPayload } = require("./build-portal-clock-payload");
const { createPortalClockSignature } = require("./portal-clock-signature");

let lastSignature = null;

async function renderPortalClockImage({ state, EINK_CONFIG = {}, SETTAGGI_CONFIG = {} }) {
  const payload = buildPortalClockPayload(state);
  const signature = createPortalClockSignature(payload);

  if (signature === lastSignature) {
    return {
      changed: false,
      outPath: null,
      payload,
      signature,
    };
  }

  const templatePath = path.join(
    __dirname,
    "../render/templates/portal-clock-minimal.html"
  );

  const outputDir = path.join(__dirname, "../exports");

  const result = await renderTemplateToImage({
    templatePath,
    payload,
    outputBaseName: "portal-clock",
    outputDir,
    EINK_CONFIG, 
    SETTAGGI_CONFIG
  });

  lastSignature = signature;

  return {
    changed: true,
    outPath: result.outPath,
    pngPath: result.pngPath,
    payload,
    signature,
  };
}

module.exports = {
  renderPortalClockImage,
};