"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");

function execFileAsync(cmd, args = [], opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, opts, (err, stdout, stderr) => {
      if (err) {
        err.stdout = stdout;
        err.stderr = stderr;
        return reject(err);
      }
      resolve({ stdout, stderr });
    });
  });
}

function parseSemver(value) {
  const s = String(value || "").trim().replace(/^v/i, "");
  const m = s.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), raw: s };
}

function compareSemver(a, b) {
  const A = parseSemver(a);
  const B = parseSemver(b);
  if (!A) throw new Error(`Versione non valida: ${a}`);
  if (!B) throw new Error(`Versione non valida: ${b}`);
  if (A.major !== B.major) return A.major < B.major ? -1 : 1;
  if (A.minor !== B.minor) return A.minor < B.minor ? -1 : 1;
  if (A.patch !== B.patch) return A.patch < B.patch ? -1 : 1;
  return 0;
}

function normalizeDisplayModel(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "6p";

  const normalized = raw
    .replace(/\s+/g, "")
    .replace(/,/g, ".")
    .replace(/_/g, ".");

  if (normalized === "7.8" || normalized === "7.8p") return "7.8p";
  if (normalized === "6" || normalized === "6p") return "6p";
  if (normalized === "13.3" || normalized === "13.3p" || normalized === "13p3") return "13.3p";

  return normalized;
}

function normalizeManifest(manifest = {}) {
  return {
    version: manifest.version ? String(manifest.version) : null,
    title: manifest.title ? String(manifest.title) : null,
    publishedAt: manifest.publishedAt ? String(manifest.publishedAt) : null,
    notes: Array.isArray(manifest.notes) ? manifest.notes.map((x) => String(x)) : [],
    model: manifest.model ? normalizeDisplayModel(manifest.model) : null,
    channel: manifest.channel ? String(manifest.channel) : null,
    mandatory: Boolean(manifest.mandatory),
    minSupportedVersion: manifest.minSupportedVersion ? String(manifest.minSupportedVersion) : null,
    estimatedInstallMinutes: Number.isFinite(Number(manifest.estimatedInstallMinutes))
      ? Number(manifest.estimatedInstallMinutes)
      : null,
    payloadFile: manifest.payloadFile ? String(manifest.payloadFile) : "payload.tar.gz",
    sha256: manifest.sha256 ? String(manifest.sha256).toLowerCase() : null,
    sizeBytes: Number.isFinite(Number(manifest.sizeBytes)) ? Number(manifest.sizeBytes) : null,
  };
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function assertSafeArchiveEntry(entryName, label = "archive entry") {
  const value = String(entryName || "").trim();
  if (!value || !/^[0-9A-Za-z._-]+$/.test(value) || value === "." || value === "..") {
    throw new Error(`${label} non valido`);
  }
  return value;
}

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

async function extractJsonFromTarGz(filePath, entryName) {
  const safeEntry = assertSafeArchiveEntry(entryName, "manifest entry");
  const { stdout } = await execFileAsync("tar", ["-xOzf", filePath, safeEntry], {
    maxBuffer: 1024 * 1024 * 4,
  });
  return JSON.parse(stdout);
}

async function extractFileFromTarGz(filePath, entryName, outDir) {
  const safeEntry = assertSafeArchiveEntry(entryName, "payloadFile");
  ensureDir(outDir);
  await execFileAsync("tar", ["-xzf", filePath, "-C", outDir, safeEntry], {
    maxBuffer: 1024 * 1024 * 8,
  });
  return path.join(outDir, safeEntry);
}

async function validateAndExtractUpdatePackage({
  outerPath,
  extractDir,
  deviceModel,
  currentVersion,
  expectedVersion = null,
}) {
  if (!outerPath || !fs.existsSync(outerPath)) {
    throw new Error("Pacchetto aggiornamento non trovato");
  }

  if (!parseSemver(currentVersion)) {
    throw new Error(`Versione corrente non valida: ${currentVersion}`);
  }

  let rawManifest;
  try {
    rawManifest = await extractJsonFromTarGz(outerPath, "update-manifest.json");
  } catch {
    throw new Error("update-manifest.json non trovato o non valido");
  }

  const manifest = normalizeManifest(rawManifest);
  const normalizedDeviceModel = normalizeDisplayModel(deviceModel);

  if (!manifest.version || !parseSemver(manifest.version)) {
    throw new Error("Manifest non valido: version mancante o non valida");
  }
  if (!manifest.model) {
    throw new Error("Manifest non valido: model mancante");
  }
  if (!manifest.sha256) {
    throw new Error("Manifest non valido: sha256 mancante");
  }
  if (manifest.minSupportedVersion && !parseSemver(manifest.minSupportedVersion)) {
    throw new Error("Manifest non valido: minSupportedVersion non valida");
  }

  if (expectedVersion && manifest.version !== String(expectedVersion)) {
    throw new Error(`Versione feed/manifest non coerente (${expectedVersion} != ${manifest.version})`);
  }

  if (manifest.model !== normalizedDeviceModel) {
    throw new Error(`Pacchetto incompatibile con questo dispositivo (${manifest.model} != ${normalizedDeviceModel})`);
  }

  if (manifest.minSupportedVersion && compareSemver(currentVersion, manifest.minSupportedVersion) < 0) {
    throw new Error(
      `Versione corrente troppo vecchia. Minimo richiesto: ${manifest.minSupportedVersion}, attuale: ${currentVersion}`
    );
  }

  if (compareSemver(currentVersion, manifest.version) >= 0) {
    throw new Error(`La versione ${manifest.version} non è più recente dell'attuale ${currentVersion}`);
  }

  const payloadFile = assertSafeArchiveEntry(manifest.payloadFile, "payloadFile");

  fs.rmSync(extractDir, { recursive: true, force: true });
  ensureDir(extractDir);

  let payloadPath;
  try {
    payloadPath = await extractFileFromTarGz(outerPath, payloadFile, extractDir);
  } catch {
    throw new Error(`Payload non trovato nel pacchetto: ${payloadFile}`);
  }

  if (!fs.existsSync(payloadPath)) {
    throw new Error("Payload estratto non trovato");
  }

  const payloadSha256 = await sha256File(payloadPath);
  if (payloadSha256 !== manifest.sha256) {
    throw new Error("SHA256 del payload non corrispondente al manifest");
  }

  const payloadSizeBytes = fs.statSync(payloadPath).size;
  if (manifest.sizeBytes != null && manifest.sizeBytes !== payloadSizeBytes) {
    throw new Error("Dimensione payload non corrispondente al manifest");
  }

  return {
    payloadPath,
    payloadSha256,
    payloadSizeBytes,
    package: {
      version: manifest.version,
      title: manifest.title,
      publishedAt: manifest.publishedAt,
      notes: manifest.notes,
      model: manifest.model,
      channel: manifest.channel,
      mandatory: manifest.mandatory,
      minSupportedVersion: manifest.minSupportedVersion,
      estimatedInstallMinutes: manifest.estimatedInstallMinutes,
    },
  };
}

module.exports = {
  parseSemver,
  compareSemver,
  normalizeDisplayModel,
  normalizeManifest,
  sha256File,
  validateAndExtractUpdatePackage,
};