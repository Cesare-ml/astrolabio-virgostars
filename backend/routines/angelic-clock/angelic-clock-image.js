"use strict";

const path = require("path");
const { renderTemplateToImage } = require("../render/browser-image-renderer");
const { buildAngelicClockPayload } = require("./build-angelic-clock-payload");
const { createAngelicClockSignature } = require("./angelic-clock-signature");

let lastSignature = null;

async function renderAngelicClockImage({
  state,
  EINK_CONFIG = {},
  SETTAGGI_CONFIG = {},
  CUSTOM_CONFIG = {},
}) {
  const payload = buildAngelicClockPayload(state);
  const signature = createAngelicClockSignature(payload);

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
    "../render/templates/angelic-clock-minimal.html"
  );

  const outputDir = path.join(__dirname, "../exports");

  const result = await renderTemplateToImage({
    templatePath,
    payload,
    outputBaseName: "angelic-clock",
    outputDir,
    EINK_CONFIG,
    SETTAGGI_CONFIG,
    CUSTOM_CONFIG,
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
  renderAngelicClockImage,
};