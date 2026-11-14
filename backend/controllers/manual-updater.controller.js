"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const express = require("express");
const multer = require("multer");

const { getConfig } = require("../helpers/configs.helper.js");

// -----------------------------
// Helpers
// -----------------------------
function parseSemver(v) {
  const s = String(v || "").trim().replace(/^v/i, "");
  const m = s.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +m[3], raw: s };
}

function compareSemver(a, b) {
  const A = parseSemver(a);
  const B = parseSemver(b);
  if (!A) {
    throw new Error(`Versione non valida: ${a}`);
  }
  if (!B) {
    throw new Error(`Versione non valida: ${b}`);
  }
  if (A.major !== B.major) return A.major < B.major ? -1 : 1;
  if (A.minor !== B.minor) return A.minor < B.minor ? -1 : 1;
  if (A.patch !== B.patch) return A.patch < B.patch ? -1 : 1;
  return 0;
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function safeFilename(name) {
  return String(name || "update.tar.gz").replace(/[^0-9A-Za-z._-]/g, "_");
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

  return normalized;
}

function randomId(len = 12) {
  return crypto.randomBytes(len).toString("hex");
}

function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

function writeJsonFile(filePath, obj) {
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2), "utf8");
}

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (d) => hash.update(d));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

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

function isSupportedOuterPackageName(name) {
  const n = String(name || "").toLowerCase();
  return n.endsWith(".tar.gz") || n.endsWith(".tgz");
}

function normalizeManifest(manifest = {}) {
  return {
    version: manifest.version ? String(manifest.version) : null,
    title: manifest.title ? String(manifest.title) : null,
    publishedAt: manifest.publishedAt ? String(manifest.publishedAt) : null,
    notes: Array.isArray(manifest.notes) ? manifest.notes.map((x) => String(x)) : [],
    model: manifest.model ? normalizeDisplayModel(manifest.model) : null,
    channel: manifest.channel ? String(manifest.channel) : null,
    mandatory: !!manifest.mandatory,
    minSupportedVersion: manifest.minSupportedVersion ? String(manifest.minSupportedVersion) : null,
    estimatedInstallMinutes: Number.isFinite(Number(manifest.estimatedInstallMinutes))
      ? Number(manifest.estimatedInstallMinutes)
      : null,
    payloadFile: manifest.payloadFile ? String(manifest.payloadFile) : "payload.tar.gz",
    sha256: manifest.sha256 ? String(manifest.sha256).toLowerCase() : null,
    sizeBytes: Number.isFinite(Number(manifest.sizeBytes)) ? Number(manifest.sizeBytes) : null
  };
}

function createUploadsIndex(initial = {}) {
  return {
    uploads: initial.uploads || {}
  };
}

async function extractJsonFromTarGz(filePath, entryName) {
  const { stdout } = await execFileAsync(
    "tar",
    ["-xOzf", filePath, entryName],
    { maxBuffer: 1024 * 1024 * 4 }
  );
  return JSON.parse(stdout);
}

async function extractFileFromTarGz(filePath, entryName, outDir) {
  ensureDir(outDir);
  await execFileAsync("tar", ["-xzf", filePath, "-C", outDir, entryName], {
    maxBuffer: 1024 * 1024 * 8
  });
  return path.join(outDir, entryName);
}

function cleanupLastInstallUploadIfAny() {
  try {
    const meta = readLastInstallMeta();
    const uploadId = String(meta?.upload_id || "").trim();

    if (uploadId) {
      cleanupUploadById(uploadId);
    }

    clearLastInstallMeta();
    return true;
  } catch {
    return false;
  }
}

function finalizeInstallCleanupIfNeeded() {
  try {
    const parsed = fs.existsSync(installStatusPath) ? readJsonFile(installStatusPath) : null;
    const session = readInstallSession();

    if (!parsed || !session) return false;
    if (!(parsed.state === "ok" || parsed.state === "error")) return false;
    if (session.cleanedUpload) return false;

    cleanupLastInstallUploadIfAny();

    writeInstallSession({
      ...session,
      phase: parsed.phase || (parsed.state === "ok" ? "success" : "error"),
      finished: true,
      cleanedUpload: true,
      finishedAt: parsed.ts || new Date().toISOString()
    });

    return true;
  } catch {
    return false;
  }
}

// -----------------------------
// Controller factory
// -----------------------------
function createUpdaterController(options = {}) {
  const {
    uploadsDir = "/opt/vs-astrolabio/uploads",
    sharedDir = "/opt/vs-astrolabio/shared",
    bundleDir = process.env.BUNDLE_DIR || path.resolve(__dirname, ".."),
    maxUploadSizeBytes = 1024 * 1024 * 1024 * 2
  } = options;

  ensureDir(uploadsDir);
  ensureDir(sharedDir);

  const versionPath = path.join(bundleDir, "package.json");
  const requestPath = path.join(sharedDir, "update-request.json");
  const installStatusPath = path.join(sharedDir, "update-status.json");
  const uploadsIndexPath = path.join(sharedDir, "uploaded-packages.json");
  const lastInstallMetaPath = path.join(sharedDir, "last-install-upload.json");
  const installSessionPath = path.join(sharedDir, "install-session.json");

  function readUploadsIndex() {
    try {
      if (!fs.existsSync(uploadsIndexPath)) return createUploadsIndex();
      return createUploadsIndex(readJsonFile(uploadsIndexPath));
    } catch {
      return createUploadsIndex();
    }
  }

  function writeUploadsIndex(data) {
    writeJsonFile(uploadsIndexPath, createUploadsIndex(data));
  }

  function saveUploadRecord(uploadId, record) {
    const db = readUploadsIndex();
    db.uploads[uploadId] = {
      ...(db.uploads[uploadId] || {}),
      ...record,
      updatedAt: new Date().toISOString()
    };
    writeUploadsIndex(db);
    return db.uploads[uploadId];
  }

  function getUploadRecord(uploadId) {
    const db = readUploadsIndex();
    return db.uploads[String(uploadId)] || null;
  }

  function deleteUploadFiles(record) {
    if (!record) return;

    try {
      if (record.outerPath && fs.existsSync(record.outerPath)) {
        fs.rmSync(record.outerPath, { force: true });
      }
    } catch {}

    try {
      if (record.payloadPath && fs.existsSync(record.payloadPath)) {
        fs.rmSync(record.payloadPath, { force: true });
      }
    } catch {}

    try {
      if (record.payloadPath) {
        const payloadDir = path.dirname(record.payloadPath);
        if (
          payloadDir.startsWith(uploadsDir) &&
          /_extracted$/.test(payloadDir) &&
          fs.existsSync(payloadDir)
        ) {
          fs.rmSync(payloadDir, { recursive: true, force: true });
        }
      }
    } catch {}
  }

  function removeUploadRecord(uploadId) {
    const db = readUploadsIndex();
    delete db.uploads[String(uploadId)];
    writeUploadsIndex(db);
  }

  function cleanupUploadById(uploadId) {
    if (!uploadId) return false;

    const record = getUploadRecord(uploadId);
    if (!record) return false;

    deleteUploadFiles(record);
    removeUploadRecord(uploadId);
    return true;
  }

  function writeLastInstallMeta(uploadId) {
    writeJsonFile(lastInstallMetaPath, {
      upload_id: String(uploadId),
      ts: new Date().toISOString()
    });
  }

  function readLastInstallMeta() {
    try {
      if (!fs.existsSync(lastInstallMetaPath)) return null;
      return readJsonFile(lastInstallMetaPath);
    } catch {
      return null;
    }
  }

  function clearLastInstallMeta() {
    try {
      fs.rmSync(lastInstallMetaPath, { force: true });
    } catch {}
  }

  function writeInstallSession(data) {
    writeJsonFile(installSessionPath, {
      ...data,
      updatedAt: new Date().toISOString()
    });
  }

  function readInstallSession() {
    try {
      if (!fs.existsSync(installSessionPath)) return null;
      return readJsonFile(installSessionPath);
    } catch {
      return null;
    }
  }

  function clearInstallSession() {
    try {
      fs.rmSync(installSessionPath, { force: true });
    } catch {}
  }

  function clearInstallStatus() {
    try {
      fs.rmSync(installStatusPath, { force: true });
    } catch {}
  }

  function clearInstallRequest() {
    try {
      fs.rmSync(requestPath, { force: true });
    } catch {}
  }
  function readDevice() {
    try {
      const einkConfig = getConfig("eink") || {};
      const display = normalizeDisplayModel(einkConfig.display || "6p");
      return { model: display, channel: "offline", display };
    } catch {
      return { model: "6p", channel: "offline", display: null };
    }
  }

  function readCurrentVersion() {
    try {
      const raw = fs.readFileSync(versionPath, "utf8");
      const pkg = JSON.parse(raw);
      return String(pkg.version || "0.0.0");
    } catch {
      return "0.0.0";
    }
  }

  async function validatePackageRecord(uploadRecord) {
    if (!uploadRecord) throw new Error("Pacchetto non trovato");
    if (!uploadRecord.outerPath || !fs.existsSync(uploadRecord.outerPath)) {
      throw new Error("File pacchetto esterno non trovato");
    }

    const device = readDevice();
    const currentVersion = readCurrentVersion();

    let rawManifest;
    try {
      rawManifest = await extractJsonFromTarGz(uploadRecord.outerPath, "update-manifest.json");
    } catch {
      throw new Error("update-manifest.json non trovato nel pacchetto");
    }

    const manifest = normalizeManifest(rawManifest);
    manifest.model = normalizeDisplayModel(manifest.model);
    
    if (!manifest.version) throw new Error("Manifest non valido: version mancante");
    if (!manifest.model) throw new Error("Manifest non valido: model mancante");
    if (!manifest.payloadFile) throw new Error("Manifest non valido: payloadFile mancante");
    if (!manifest.sha256) throw new Error("Manifest non valido: sha256 mancante");

    if (!parseSemver(manifest.version)) {
      throw new Error(`Manifest non valido: version non valida (${manifest.version})`);
    }

    if (manifest.minSupportedVersion && !parseSemver(manifest.minSupportedVersion)) {
      throw new Error(
        `Manifest non valido: minSupportedVersion non valida (${manifest.minSupportedVersion})`
      );
    }

    if (manifest.model !== device.model) {
      throw new Error(`Pacchetto incompatibile con questo dispositivo (${manifest.model} != ${device.model})`);
    }

    if (manifest.minSupportedVersion && compareSemver(currentVersion, manifest.minSupportedVersion) < 0) {
      throw new Error(
        `Versione corrente troppo vecchia. Minimo richiesto: ${manifest.minSupportedVersion}, attuale: ${currentVersion}`
      );
    }

    if (compareSemver(currentVersion, manifest.version) >= 0) {
      throw new Error(`Il pacchetto non contiene una versione più recente dell'attuale (${currentVersion})`);
    }

    const extractDir = path.join(uploadsDir, `${uploadRecord.uploadId}_extracted`);
    fs.rmSync(extractDir, { recursive: true, force: true });
    ensureDir(extractDir);

    let extractedPayloadPath;
    try {
      extractedPayloadPath = await extractFileFromTarGz(uploadRecord.outerPath, manifest.payloadFile, extractDir);
    } catch {
      throw new Error(`Payload non trovato nel pacchetto: ${manifest.payloadFile}`);
    }

    if (!fs.existsSync(extractedPayloadPath)) {
      throw new Error("Payload estratto non trovato");
    }

    const payloadSha256 = await sha256File(extractedPayloadPath);
    if (payloadSha256 !== manifest.sha256) {
      throw new Error("SHA256 del payload non corrispondente al manifest");
    }

    const payloadSizeBytes = fs.statSync(extractedPayloadPath).size;

    if (manifest.sizeBytes != null && manifest.sizeBytes !== payloadSizeBytes) {
      throw new Error("Dimensione payload non corrispondente al manifest");
    }

    return {
      valid: true,
      message: "Pacchetto verificato correttamente.",
      payloadPath: extractedPayloadPath,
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
        estimatedInstallMinutes: manifest.estimatedInstallMinutes
      }
    };
  }

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      ensureDir(uploadsDir);
      cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
      const uploadId = randomId(12);
      req._uploadId = uploadId;

      let original = safeFilename(file.originalname || "update.tar.gz");
      if (!isSupportedOuterPackageName(original)) {
        original = `${original}.tar.gz`;
      }

      cb(null, `${uploadId}__${original}`);
    }
  });

  const upload = multer({
    storage,
    limits: {
      fileSize: maxUploadSizeBytes,
      files: 1
    }
  });

  return {
    uploadMiddleware: upload.single("file"),

    info: async (req, res) => {
      try {
        const device = readDevice();
        const currentVersion = readCurrentVersion();

        finalizeInstallCleanupIfNeeded();

        res.json({
          ok: true,
          device,
          currentVersion
        });
      } catch (e) {
        res.status(500).json({ ok: false, error: String(e?.message || e) });
      }
    },

    uploadPackage: async (req, res) => {
      try {
        const file = req.file;
        if (!file) {
          return res.status(400).json({ ok: false, error: "Nessun file ricevuto" });
        }

        if (!isSupportedOuterPackageName(file.originalname)) {
          try { fs.unlinkSync(file.path); } catch {}
          return res.status(400).json({
            ok: false,
            error: "Formato file non supportato. Usa un pacchetto .tar.gz o .tgz"
          });
        }

        const uploadId = req._uploadId || randomId(12);

        const record = saveUploadRecord(uploadId, {
          uploadId,
          outerPath: file.path,
          outerFilename: path.basename(file.path),
          originalName: file.originalname,
          sizeBytes: file.size,
          mimeType: file.mimetype,
          validated: false,
          validationError: null,
          payloadPath: null,
          payloadSha256: null,
          payloadSizeBytes: null,
          packageInfo: null,
          createdAt: new Date().toISOString()
        });

        res.json({
          ok: true,
          uploadId: record.uploadId,
          filename: record.originalName,
          sizeBytes: record.sizeBytes
        });
      } catch (e) {
        res.status(500).json({ ok: false, error: String(e?.message || e) });
      }
    },

    validatePackage: async (req, res) => {
      try {
        const uploadId = String(req.body?.uploadId || "").trim();
        if (!uploadId) {
          return res.status(400).json({ ok: false, valid: false, error: "uploadId mancante" });
        }

        const record = getUploadRecord(uploadId);
        if (!record) {
          return res.status(404).json({ ok: false, valid: false, error: "Pacchetto upload non trovato" });
        }

        const validated = await validatePackageRecord(record);

        saveUploadRecord(uploadId, {
          validated: true,
          validationError: null,
          payloadPath: validated.payloadPath,
          payloadSha256: validated.payloadSha256,
          payloadSizeBytes: validated.payloadSizeBytes,
          packageInfo: validated.package
        });

        res.json({
          ok: true,
          valid: true,
          message: validated.message,
          package: validated.package
        });
      } catch (e) {
        const uploadId = String(req.body?.uploadId || "").trim();

        if (uploadId) {
          saveUploadRecord(uploadId, {
            validated: false,
            validationError: String(e?.message || e),
            payloadPath: null,
            payloadSha256: null,
            payloadSizeBytes: null,
            packageInfo: null
          });

          // pulisco solo eventuali file estratti, non elimino il record subito
          try {
            const record = getUploadRecord(uploadId);
            if (record?.payloadPath && fs.existsSync(record.payloadPath)) {
              fs.rmSync(record.payloadPath, { force: true });
            }
            if (record?.payloadPath) {
              const payloadDir = path.dirname(record.payloadPath);
              if (
                payloadDir.startsWith(uploadsDir) &&
                /_extracted$/.test(payloadDir) &&
                fs.existsSync(payloadDir)
              ) {
                fs.rmSync(payloadDir, { recursive: true, force: true });
              }
            }
          } catch {}
        }

        res.status(400).json({
          ok: false,
          valid: false,
          message: String(e?.message || e),
          error: String(e?.message || e)
        });
      }
    },

    install: async (req, res) => {
      try {
        const uploadId = String(req.body?.uploadId || "").trim();
        if (!uploadId) {
          return res.status(400).json({ ok: false, error: "uploadId mancante" });
        }

        const record = getUploadRecord(uploadId);
        if (!record) {
          return res.status(404).json({ ok: false, error: "Pacchetto upload non trovato" });
        }

        if (!record.validated || !record.packageInfo || !record.payloadPath || !record.payloadSha256) {
          return res.status(400).json({ ok: false, error: "Pacchetto non validato" });
        }

        if (!fs.existsSync(record.payloadPath)) {
          return res.status(400).json({ ok: false, error: "Payload non trovato sul disco" });
        }

        const payload = {
          version: record.packageInfo.version,
          tar_path: record.payloadPath,
          sha256: record.payloadSha256,
          min_supported_version: record.packageInfo.minSupportedVersion || null,
          upload_id: record.uploadId || uploadId
        };

        // Pulizia preventiva completa per evitare riuso di stato/richiesta vecchi
        clearInstallStatus();
        clearInstallRequest();
        clearInstallSession();

        writeJsonFile(requestPath, payload);
        writeLastInstallMeta(record.uploadId || uploadId);

        writeInstallSession({
          startedAt: new Date().toISOString(),
          targetVersion: record.packageInfo.version,
          estimatedInstallMinutes: Number(record.packageInfo.estimatedInstallMinutes || 10),
          phase: "starting",
          expectedReboot: true,
          finished: false,
          cleanedUpload: false
        });

        if (!fs.existsSync(requestPath)) {
          return res.status(500).json({
            ok: false,
            error: "update-request.json non è stato creato correttamente"
          });
        }

        const isRpi = process.env.RPI_MODE === "true" || process.env.IS_BUNDLE_PROD === "true";
        if (!isRpi) {
          return res.json({
            ok: true,
            message: "Richiesta installazione scritta, ma systemd non avviato (dev mode).",
            requestPath
          });
        }

        execFile("sudo", ["systemctl", "start", "vs-updater.service"], (err) => {
          if (err) {
            console.error(err);

            let realError = "Installazione non avviata correttamente.";
            try {
              if (fs.existsSync(installStatusPath)) {
                const st = readJsonFile(installStatusPath);
                if (st?.message) {
                  realError = String(st.message);
                }
              }
            } catch {}

            return res.status(500).json({
              ok: false,
              error: realError
            });
          }

          res.json({
            ok: true,
            message: "Installazione avviata."
          });
        });
      } catch (e) {
        res.status(500).json({ ok: false, error: String(e?.message || e) });
      }
    },

    installStatus: (req, res) => {
      try {
        finalizeInstallCleanupIfNeeded();

        const parsed = fs.existsSync(installStatusPath) ? readJsonFile(installStatusPath) : null;
        const currentVersion = readCurrentVersion();

        return res.json({
          ok: true,
          status: parsed,
          session: readInstallSession(),
          currentVersion
        });
      } catch (e) {
        return res.status(500).json({ ok: false, error: String(e?.message || e) });
      }
    }
  };
}

module.exports = () => {
  const c = createUpdaterController({});
  const r = express.Router();

  r.get("/info", c.info);
  r.post("/upload", c.uploadMiddleware, c.uploadPackage);
  r.post("/validate", express.json(), c.validatePackage);
  r.post("/install", express.json(), c.install);
  r.get("/install/status", c.installStatus);

  return r;
};