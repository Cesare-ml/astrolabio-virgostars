const fs = require("fs");
const path = require("path");
const os = require("os");

const SYSTEM_CONFIG_DIR = path.join(os.homedir(), ".vs-astrolabio");
const PROJECT_DB_DIR = path.join(__dirname, "..", "db");

const CONFIG_MAP = {
  grafico: "grafico.config.json",
  settaggi: "settaggi.config.json",
  temaUtente: "temaUtente.config.json",
  eink: "e-ink.config.json"
};

function ensureSystemDir() {
  if (!fs.existsSync(SYSTEM_CONFIG_DIR)) {
    fs.mkdirSync(SYSTEM_CONFIG_DIR, { recursive: true });
  }
}

function fsyncDirSafe(dirPath) {
  let fd = null;
  try {
    fd = fs.openSync(dirPath, "r");
    fs.fsyncSync(fd);
  } catch {
    // Non tutte le piattaforme/filesystem permettono fsync su directory.
  } finally {
    if (fd != null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function parseJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

function atomicWriteJson(filePath, obj, { keepBackup = true } = {}) {
  if (typeof obj !== "object" || obj === null) {
    throw new Error("atomicWriteJson richiede un oggetto valido");
  }

  ensureSystemDir();

  const dir = path.dirname(filePath);
  const base = path.basename(filePath);
  const tmpPath = path.join(dir, `.${base}.${process.pid}.${Date.now()}.tmp`);
  const backupPath = `${filePath}.bak`;
  const content = JSON.stringify(obj, null, 2);

  let fd = null;
  try {
    if (keepBackup && fs.existsSync(filePath)) {
      // Conserva come backup solo un file JSON ancora valido.
      try {
        parseJsonFile(filePath);
        fs.copyFileSync(filePath, backupPath);
      } catch {
        // Se il file corrente è già corrotto non sovrascrivere un backup valido.
      }
    }

    fd = fs.openSync(tmpPath, "w", 0o600);
    fs.writeFileSync(fd, content, "utf8");
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;

    fs.renameSync(tmpPath, filePath);
    fsyncDirSafe(dir);
    return obj;
  } catch (error) {
    if (fd != null) {
      try { fs.closeSync(fd); } catch {}
    }
    try { fs.rmSync(tmpPath, { force: true }); } catch {}
    throw error;
  }
}

function ensureConfigInitialized(tipo) {
  const fileName = CONFIG_MAP[tipo];
  if (!fileName) return null;

  ensureSystemDir();

  const systemPath = path.join(SYSTEM_CONFIG_DIR, fileName);
  if (!fs.existsSync(systemPath)) {
    const examplePath = path.join(PROJECT_DB_DIR, `${fileName}.example`);

    if (!fs.existsSync(examplePath)) {
      throw new Error(`File example mancante: ${fileName}.example`);
    }

    const example = parseJsonFile(examplePath);
    atomicWriteJson(systemPath, example, { keepBackup: false });
    console.log(`Config ${fileName} inizializzata da .example`);
  }

  return systemPath;
}

function resolveConfigPath(tipo) {
  return ensureConfigInitialized(tipo);
}

function readConfigWithRecovery(filePath) {
  try {
    return parseJsonFile(filePath);
  } catch (error) {
    const backupPath = `${filePath}.bak`;

    if (!fs.existsSync(backupPath)) {
      throw error;
    }

    let backup;
    try {
      backup = parseJsonFile(backupPath);
    } catch {
      throw error;
    }

    console.warn(
      `[configs] Config corrotta: ${filePath}. Ripristino automatico dal backup last-known-good.`
    );

    atomicWriteJson(filePath, backup, { keepBackup: false });
    return backup;
  }
}

function getConfig(tipo) {
  const filePath = resolveConfigPath(tipo);
  if (!filePath) return null;

  const parsed = readConfigWithRecovery(filePath);

  if (
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    Object.keys(parsed).length === 0
  ) {
    return null;
  }

  return parsed;
}

function updateConfig(tipo, obj) {
  const filePath = resolveConfigPath(tipo);
  if (!filePath) return null;

  if (typeof obj !== "object" || obj === null) {
    throw new Error("updateConfig richiede un oggetto valido");
  }

  return atomicWriteJson(filePath, obj, { keepBackup: true });
}

module.exports = {
  getConfig,
  updateConfig,
  atomicWriteJson,
  readConfigWithRecovery
};
