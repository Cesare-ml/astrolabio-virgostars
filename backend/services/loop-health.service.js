"use strict";

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const RUNTIME_DIR = process.env.ASTROLABIO_RUNTIME_DIR
  ? path.resolve(process.env.ASTROLABIO_RUNTIME_DIR)
  : path.join(os.homedir(), ".vs-astrolabio", "runtime");
const LOOP_HEALTH_FILE = path.join(RUNTIME_DIR, "loop-health.json");

function ensureRuntimeDir() {
  fs.mkdirSync(RUNTIME_DIR, { recursive: true, mode: 0o700 });
}

function sanitizeText(value, maxLength = 240) {
  if (value == null) return null;
  return String(value)
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength) || null;
}

function atomicWriteJson(filePath, data) {
  ensureRuntimeDir();
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  let fd = null;

  try {
    fd = fs.openSync(tmp, "w", 0o600);
    fs.writeFileSync(fd, JSON.stringify(data, null, 2), "utf8");
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmp, filePath);
  } catch (error) {
    if (fd != null) {
      try { fs.closeSync(fd); } catch {}
    }
    try { fs.rmSync(tmp, { force: true }); } catch {}
    throw error;
  }
}

function readLoopHealth() {
  try {
    if (!fs.existsSync(LOOP_HEALTH_FILE)) return null;
    return JSON.parse(fs.readFileSync(LOOP_HEALTH_FILE, "utf8"));
  } catch {
    return null;
  }
}

function writeLoopHealth(patch) {
  const previous = readLoopHealth() || {};
  const now = new Date().toISOString();

  const next = {
    schemaVersion: 1,
    processStartedAt: previous.processStartedAt || now,
    pid: process.pid,
    cycleStartedAt: previous.cycleStartedAt || null,
    lastSuccessAt: previous.lastSuccessAt || null,
    lastFailureAt: previous.lastFailureAt || null,
    lastDisplayUpdateAt: previous.lastDisplayUpdateAt || null,
    mode: previous.mode || null,
    display: previous.display || null,
    intervalSec: previous.intervalSec ?? null,
    changed: previous.changed ?? null,
    lastError: previous.lastError || null,
    updatedAt: now,
    ...patch,
  };

  next.mode = sanitizeText(next.mode, 80);
  next.display = sanitizeText(next.display, 40);
  next.lastError = sanitizeText(next.lastError, 240);
  next.updatedAt = now;
  next.pid = process.pid;

  atomicWriteJson(LOOP_HEALTH_FILE, next);
  return next;
}

function getLoopHealthStatus({ nowMs = Date.now() } = {}) {
  const data = readLoopHealth();
  if (!data) {
    return {
      available: false,
      healthy: false,
      stale: true,
      ageMs: null,
      staleAfterMs: null,
      data: null,
    };
  }

  const referenceIso = data.lastSuccessAt || data.cycleStartedAt || data.updatedAt;
  const referenceMs = Date.parse(referenceIso || "");
  const ageMs = Number.isFinite(referenceMs) ? Math.max(0, nowMs - referenceMs) : null;
  const intervalMs = Number(data.intervalSec) > 0 ? Number(data.intervalSec) * 1000 : 60000;

  const staleAfterMs = Math.max(5 * 60 * 1000, intervalMs * 3);
  const stale = ageMs == null ? true : ageMs > staleAfterMs;

  const successMs = Date.parse(data.lastSuccessAt || "");
  const failureMs = Date.parse(data.lastFailureAt || "");
  const latestResultIsSuccess =
    Number.isFinite(successMs) && (!Number.isFinite(failureMs) || successMs >= failureMs);

  return {
    available: true,
    healthy: !stale && latestResultIsSuccess,
    stale,
    ageMs,
    staleAfterMs,
    data,
  };
}

module.exports = {
  RUNTIME_DIR,
  LOOP_HEALTH_FILE,
  readLoopHealth,
  writeLoopHealth,
  getLoopHealthStatus,
};
