"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), "astrolabio-loop-health-test-"));
process.env.ASTROLABIO_RUNTIME_DIR = runtimeDir;

const {
  LOOP_HEALTH_FILE,
  writeLoopHealth,
  getLoopHealthStatus,
} = require("../services/loop-health.service.js");

test.after(() => {
  fs.rmSync(runtimeDir, { recursive: true, force: true });
});

test("heartbeat assente è unhealthy e unavailable", () => {
  fs.rmSync(LOOP_HEALTH_FILE, { force: true });
  const status = getLoopHealthStatus();

  assert.equal(status.available, false);
  assert.equal(status.healthy, false);
  assert.equal(status.stale, true);
});

test("ultimo ciclo riuscito recente è healthy", () => {
  fs.rmSync(LOOP_HEALTH_FILE, { force: true });
  const nowMs = Date.now();

  writeLoopHealth({
    processStartedAt: new Date(nowMs - 30_000).toISOString(),
    lastSuccessAt: new Date(nowMs - 5_000).toISOString(),
    lastFailureAt: null,
    intervalSec: 60,
    mode: "orologio-portali",
    display: "6p",
  });

  const status = getLoopHealthStatus({ nowMs });
  assert.equal(status.available, true);
  assert.equal(status.healthy, true);
  assert.equal(status.stale, false);
  assert.equal(status.data.mode, "orologio-portali");
});

test("failure più recente del success rende heartbeat unhealthy", () => {
  fs.rmSync(LOOP_HEALTH_FILE, { force: true });
  const nowMs = Date.now();

  writeLoopHealth({
    lastSuccessAt: new Date(nowMs - 20_000).toISOString(),
    lastFailureAt: new Date(nowMs - 5_000).toISOString(),
    lastError: "renderer failed\nwith details",
    intervalSec: 60,
  });

  const status = getLoopHealthStatus({ nowMs });
  assert.equal(status.healthy, false);
  assert.equal(status.stale, false);
  assert.equal(status.data.lastError.includes("\n"), false);
});

test("success troppo vecchio diventa stale", () => {
  fs.rmSync(LOOP_HEALTH_FILE, { force: true });
  const nowMs = Date.now();

  writeLoopHealth({
    lastSuccessAt: new Date(nowMs - 10 * 60_000).toISOString(),
    lastFailureAt: null,
    intervalSec: 60,
  });

  const status = getLoopHealthStatus({ nowMs });
  assert.equal(status.healthy, false);
  assert.equal(status.stale, true);
  assert.ok(status.ageMs >= 10 * 60_000);
});
