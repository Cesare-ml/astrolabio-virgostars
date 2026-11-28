"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  atomicWriteJson,
  readConfigWithRecovery,
} = require("../helpers/configs.helper.js");

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "astrolabio-config-test-"));
}

test("atomicWriteJson scrive JSON valido sul file finale", (t) => {
  const dir = makeTempDir();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const filePath = path.join(dir, "config.json");
  const value = { modalita: "orologio", interval_sec: 60 };

  atomicWriteJson(filePath, value, { keepBackup: false });

  assert.deepEqual(JSON.parse(fs.readFileSync(filePath, "utf8")), value);
  assert.equal(
    fs.readdirSync(dir).some((name) => name.endsWith(".tmp")),
    false,
    "non devono restare file temporanei"
  );
});

test("una seconda scrittura conserva il last-known-good in .bak", (t) => {
  const dir = makeTempDir();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const filePath = path.join(dir, "config.json");
  const first = { value: 1 };
  const second = { value: 2 };

  atomicWriteJson(filePath, first, { keepBackup: false });
  atomicWriteJson(filePath, second, { keepBackup: true });

  assert.deepEqual(JSON.parse(fs.readFileSync(filePath, "utf8")), second);
  assert.deepEqual(JSON.parse(fs.readFileSync(`${filePath}.bak`, "utf8")), first);
});

test("readConfigWithRecovery ripristina automaticamente un file corrotto dal backup", (t) => {
  const dir = makeTempDir();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const filePath = path.join(dir, "config.json");
  const knownGood = { display: "6p", VCOM_display: -2.96 };

  fs.writeFileSync(`${filePath}.bak`, JSON.stringify(knownGood), "utf8");
  fs.writeFileSync(filePath, "{\"display\":", "utf8");

  const result = readConfigWithRecovery(filePath);

  assert.deepEqual(result, knownGood);
  assert.deepEqual(JSON.parse(fs.readFileSync(filePath, "utf8")), knownGood);
});

test("un file corrotto non sovrascrive un backup valido durante la scrittura", (t) => {
  const dir = makeTempDir();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const filePath = path.join(dir, "config.json");
  const backup = { stable: true };

  fs.writeFileSync(`${filePath}.bak`, JSON.stringify(backup), "utf8");
  fs.writeFileSync(filePath, "not-json", "utf8");

  atomicWriteJson(filePath, { stable: false }, { keepBackup: true });

  assert.deepEqual(JSON.parse(fs.readFileSync(`${filePath}.bak`, "utf8")), backup);
  assert.deepEqual(JSON.parse(fs.readFileSync(filePath, "utf8")), { stable: false });
});
