"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const {
  validateAndExtractUpdatePackage,
} = require("../services/update-package.service.js");

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function makePackage({ model = "6p", version = "1.1.0", minSupportedVersion = "1.0.0", payloadFile = "payload.tar.gz" } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astrolabio-update-test-"));
  const payloadRoot = path.join(root, "payload-root");
  const outerRoot = path.join(root, "outer-root");
  const extractDir = path.join(root, "extract");
  fs.mkdirSync(payloadRoot, { recursive: true });
  fs.mkdirSync(outerRoot, { recursive: true });

  fs.writeFileSync(path.join(payloadRoot, "start.sh"), "#!/bin/sh\necho ok\n", "utf8");
  fs.mkdirSync(path.join(payloadRoot, "bundle"));
  fs.writeFileSync(path.join(payloadRoot, "bundle", "package.json"), JSON.stringify({ version }), "utf8");

  const payloadPath = path.join(outerRoot, "payload.tar.gz");
  execFileSync("tar", ["-czf", payloadPath, "-C", payloadRoot, "."]);

  const manifest = {
    version,
    model,
    minSupportedVersion,
    payloadFile,
    sha256: sha256File(payloadPath),
    sizeBytes: fs.statSync(payloadPath).size,
    channel: "stable",
    title: "Test update",
    notes: ["test"],
  };

  fs.writeFileSync(
    path.join(outerRoot, "update-manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8"
  );

  const outerPath = path.join(root, "astrolabio-update.tar.gz");
  execFileSync("tar", [
    "-czf", outerPath,
    "-C", outerRoot,
    "update-manifest.json",
    "payload.tar.gz",
  ]);

  return { root, outerPath, extractDir };
}

test("valida ed estrae il payload interno di un pacchetto remoto", async (t) => {
  const fixture = makePackage();
  t.after(() => fs.rmSync(fixture.root, { recursive: true, force: true }));

  const result = await validateAndExtractUpdatePackage({
    outerPath: fixture.outerPath,
    extractDir: fixture.extractDir,
    deviceModel: "6p",
    currentVersion: "1.0.26",
    expectedVersion: "1.1.0",
  });

  assert.equal(result.package.version, "1.1.0");
  assert.equal(result.package.model, "6p");
  assert.equal(path.basename(result.payloadPath), "payload.tar.gz");
  assert.ok(fs.existsSync(result.payloadPath));
  assert.match(result.payloadSha256, /^[a-f0-9]{64}$/);
});

test("normalizza 7_8p e 7.8p come lo stesso display", async (t) => {
  const fixture = makePackage({ model: "7_8p" });
  t.after(() => fs.rmSync(fixture.root, { recursive: true, force: true }));

  const result = await validateAndExtractUpdatePackage({
    outerPath: fixture.outerPath,
    extractDir: fixture.extractDir,
    deviceModel: "7.8p",
    currentVersion: "1.0.26",
    expectedVersion: "1.1.0",
  });

  assert.equal(result.package.model, "7.8p");
});

test("rifiuta un pacchetto destinato a un altro display", async (t) => {
  const fixture = makePackage({ model: "7_8p" });
  t.after(() => fs.rmSync(fixture.root, { recursive: true, force: true }));

  await assert.rejects(
    () => validateAndExtractUpdatePackage({
      outerPath: fixture.outerPath,
      extractDir: fixture.extractDir,
      deviceModel: "6p",
      currentVersion: "1.0.26",
      expectedVersion: "1.1.0",
    }),
    /Pacchetto incompatibile/
  );
});

test("rifiuta una release che richiede una versione ponte", async (t) => {
  const fixture = makePackage({ minSupportedVersion: "1.5.0" });
  t.after(() => fs.rmSync(fixture.root, { recursive: true, force: true }));

  await assert.rejects(
    () => validateAndExtractUpdatePackage({
      outerPath: fixture.outerPath,
      extractDir: fixture.extractDir,
      deviceModel: "6p",
      currentVersion: "1.0.26",
      expectedVersion: "1.1.0",
    }),
    /Versione corrente troppo vecchia/
  );
});
