"use strict";

const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const { execFile } = require("child_process");
const express = require("express");

const { getConfig } = require("../helpers/configs.helper.js");
const {
  parseSemver,
  compareSemver,
  normalizeDisplayModel,
  sha256File,
  validateAndExtractUpdatePackage,
} = require("../services/update-package.service.js");

function fetchJson(url, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https:") ? https : http;
    const req = lib.request(
      url,
      { method: "GET", headers: { accept: "application/json" } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return resolve(fetchJson(res.headers.location, timeoutMs));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }

        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(body));
          } catch {
            reject(new Error("JSON non valido dal feed aggiornamenti"));
          }
        });
      }
    );

    req.on("error", reject);
    req.setTimeout(timeoutMs, () => req.destroy(new Error("Timeout feed aggiornamenti")));
    req.end();
  });
}

function requestStream(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https:") ? https : http;
    const req = lib.request(url, { method: "GET", headers }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(requestStream(res.headers.location, headers));
      }
      if (![200, 206].includes(res.statusCode)) {
        const code = res.statusCode;
        res.resume();
        return reject(new Error(`HTTP ${code}`));
      }
      resolve(res);
    });
    req.on("error", reject);
    req.end();
  });
}

class DownloadJob {
  constructor({ downloadsDir }) {
    this.downloadsDir = downloadsDir;
    this.active = null;
    this.state = {
      phase: "idle",
      version: null,
      model: null,
      family: null,
      url: null,
      sha256: null,
      sizeBytes: null,
      partPath: null,
      tarPath: null,
      downloadedBytes: 0,
      totalBytes: null,
      percent: null,
      speedBps: null,
      message: "",
      error: null,
      ts: new Date().toISOString(),
    };
  }

  status() {
    return { ...this.state };
  }

  _set(patch) {
    this.state = { ...this.state, ...patch, ts: new Date().toISOString() };
  }

  cancel() {
    if (this.active?.cancel) this.active.cancel();
  }

  async start({ version, model, family, url, sha256, sizeBytes }) {
    if (this.state.phase === "downloading" || this.state.phase === "verifying") {
      throw new Error("Download già in corso");
    }

    fs.mkdirSync(this.downloadsDir, { recursive: true });

    const safeVersion = String(version).replace(/[^0-9A-Za-z.\-_]/g, "_");
    const tarPath = path.join(this.downloadsDir, `${safeVersion}.tar.gz`);
    const partPath = path.join(this.downloadsDir, `${safeVersion}.tar.gz.part`);

    if (fs.existsSync(tarPath)) {
      this._set({
        phase: "verifying",
        version,
        model,
        family,
        url,
        sha256,
        sizeBytes,
        tarPath,
        partPath,
        message: "Verifica file già presente...",
        error: null,
      });

      const got = await sha256File(tarPath);
      if (got !== sha256) {
        fs.rmSync(tarPath, { force: true });
        this._set({
          phase: "error",
          error: "SHA256 mismatch su file già presente. Verrà riscaricato al prossimo tentativo.",
          message: "Errore verifica SHA256.",
        });
        throw new Error("SHA256 mismatch");
      }

      const existingSize = fs.statSync(tarPath).size;
      this._set({
        phase: "downloaded",
        downloadedBytes: existingSize,
        totalBytes: sizeBytes || existingSize,
        percent: 100,
        message: "Pacchetto già presente e verificato.",
        error: null,
      });
      return this.status();
    }

    let startByte = fs.existsSync(partPath) ? fs.statSync(partPath).size : 0;

    this._set({
      phase: "downloading",
      version,
      model,
      family,
      url,
      sha256,
      sizeBytes,
      tarPath,
      partPath,
      downloadedBytes: startByte,
      totalBytes: sizeBytes || null,
      percent: sizeBytes ? Math.floor((startByte / sizeBytes) * 100) : null,
      speedBps: null,
      message: startByte > 0 ? `Riprendo da ${startByte} bytes...` : "Avvio download...",
      error: null,
    });

    let cancelled = false;
    let activeResponse = null;
    let activeOutput = null;

    const cancel = () => {
      cancelled = true;
      try { activeResponse?.destroy(); } catch {}
      try { activeOutput?.destroy(); } catch {}
      this._set({ phase: "idle", message: "Download annullato.", error: null });
    };
    this.active = { cancel };

    try {
      const headers = startByte > 0 ? { Range: `bytes=${startByte}-` } : {};
      const res = await requestStream(url, headers);
      activeResponse = res;

      // Se il server ignora Range e risponde 200, ricominciamo da zero invece di appendere.
      if (startByte > 0 && res.statusCode === 200) {
        startByte = 0;
        fs.rmSync(partPath, { force: true });
        this._set({
          downloadedBytes: 0,
          percent: 0,
          message: "Il server non supporta resume: riavvio download da zero...",
        });
      }

      let total = sizeBytes || null;
      if (!total) {
        if (res.statusCode === 200 && res.headers["content-length"]) {
          total = Number(res.headers["content-length"]);
        } else if (res.statusCode === 206 && res.headers["content-range"]) {
          const m = String(res.headers["content-range"]).match(/\/(\d+)$/);
          if (m) total = Number(m[1]);
        }
      }
      this._set({ totalBytes: total });

      const append = startByte > 0 && res.statusCode === 206;
      const out = fs.createWriteStream(partPath, { flags: append ? "a" : "w" });
      activeOutput = out;

      let downloadedBytes = startByte;
      let lastBytes = downloadedBytes;
      let lastT = Date.now();

      res.on("data", (chunk) => {
        if (cancelled) return;

        out.write(chunk);
        downloadedBytes += chunk.length;

        const now = Date.now();
        const dt = (now - lastT) / 1000;
        let speedBps = this.state.speedBps;
        if (dt >= 1) {
          speedBps = Math.max(0, downloadedBytes - lastBytes) / dt;
          lastBytes = downloadedBytes;
          lastT = now;
        }

        const percent = total
          ? Math.min(100, Math.floor((downloadedBytes / total) * 100))
          : null;

        this._set({
          downloadedBytes,
          percent,
          speedBps,
          message: "Download in corso...",
        });
      });

      await new Promise((resolve, reject) => {
        res.on("error", reject);
        out.on("error", reject);
        out.on("finish", resolve);
        res.on("end", () => out.end());
      });

      if (cancelled) return this.status();

      fs.renameSync(partPath, tarPath);

      this._set({ phase: "verifying", message: "Verifica SHA256 pacchetto..." });
      const got = await sha256File(tarPath);
      if (got !== sha256) {
        fs.rmSync(tarPath, { force: true });
        this._set({
          phase: "error",
          error: "SHA256 mismatch: download corrotto.",
          message: "Errore verifica SHA256.",
        });
        throw new Error("SHA256 mismatch");
      }

      this._set({
        phase: "downloaded",
        percent: 100,
        speedBps: null,
        message: "Download completato e pacchetto esterno verificato.",
        error: null,
      });
      return this.status();
    } catch (error) {
      if (!cancelled && this.state.phase !== "error") {
        this._set({
          phase: "error",
          error: String(error?.message || error),
          message: "Download non completato.",
        });
      }
      throw error;
    } finally {
      this.active = null;
      activeResponse = null;
      activeOutput = null;
    }
  }
}

function createUpdaterController(options = {}) {
  const {
    downloadsDir = "/opt/vs-astrolabio/downloads",
    sharedDir = "/opt/vs-astrolabio/shared",
    updatesBaseUrl = process.env.ASTROLABIO_UPDATES_BASE_URL || "https://astrolabio-updates.virgostars.it",
    defaultChannel = process.env.ASTROLABIO_UPDATE_CHANNEL || "stable",
    bundleDir = process.env.BUNDLE_DIR || path.resolve(__dirname, ".."),
  } = options;

  const versionPath = path.join(bundleDir, "package.json");
  const requestPath = path.join(sharedDir, "update-request.json");
  const installStatusPath = path.join(sharedDir, "update-status.json");
  const downloader = new DownloadJob({ downloadsDir });

  function readDevice() {
    try {
      const einkConfig = getConfig("eink") || {};
      const display = normalizeDisplayModel(einkConfig.display || "6p");
      return { model: display, channel: defaultChannel, display };
    } catch {
      return { model: "6p", channel: defaultChannel, display: "6p" };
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

  function modelToFeedUrl(model, channel) {
    const normalizedModel = normalizeDisplayModel(model);
    const safeModel = String(normalizedModel).replace(/[^0-9A-Za-z._-]/g, "_");
    const safeChannel = String(channel || defaultChannel).replace(/[^0-9A-Za-z._-]/g, "_");
    return `${updatesBaseUrl}/${safeChannel}/${safeModel}/latest.json`;
  }

  async function getLatestInfo() {
    const device = readDevice();
    const currentVersion = readCurrentVersion();

    if (!parseSemver(currentVersion)) {
      throw new Error(`Versione corrente non valida: ${currentVersion}`);
    }

    const feedUrl = modelToFeedUrl(device.model, device.channel);
    const latestJson = await fetchJson(feedUrl);
    const latest = latestJson?.latest || null;

    if (!latest) {
      return {
        device,
        currentVersion,
        feedUrl,
        latestJson,
        latest: null,
        updateAvailable: false,
        compatible: true,
        blockedReason: null,
      };
    }

    if (!latest.version || !parseSemver(latest.version)) {
      throw new Error("Feed non valido: latest.version mancante o non valida");
    }

    const feedModel = latestJson?.model
      ? normalizeDisplayModel(latestJson.model)
      : device.model;
    if (feedModel !== device.model) {
      throw new Error(`Feed incompatibile con il dispositivo (${feedModel} != ${device.model})`);
    }

    let compatible = true;
    let blockedReason = null;
    if (latest.minSupportedVersion) {
      if (!parseSemver(latest.minSupportedVersion)) {
        throw new Error("Feed non valido: minSupportedVersion non valida");
      }
      if (compareSemver(currentVersion, latest.minSupportedVersion) < 0) {
        compatible = false;
        blockedReason = `Questa release richiede almeno ${latest.minSupportedVersion}. Serve una release ponte.`;
      }
    }

    const updateAvailable =
      compatible && compareSemver(currentVersion, latest.version) < 0;

    return {
      device,
      currentVersion,
      feedUrl,
      latestJson,
      latest,
      updateAvailable,
      compatible,
      blockedReason,
    };
  }

  return {
    info: async (req, res) => {
      try {
        const info = await getLatestInfo();
        res.json({
          ok: true,
          device: info.device,
          currentVersion: info.currentVersion,
          feedUrl: info.feedUrl,
          updateAvailable: info.updateAvailable,
          compatible: info.compatible,
          blockedReason: info.blockedReason,
          latest: info.latest,
        });
      } catch (error) {
        res.status(503).json({
          ok: false,
          error: "UPDATE_FEED_UNAVAILABLE",
          message: String(error?.message || error),
        });
      }
    },

    downloadStart: async (req, res) => {
      try {
        const info = await getLatestInfo();
        if (!info.latest) {
          return res.status(400).json({ ok: false, error: "Nessuna release disponibile per questo modello/canale" });
        }
        if (!info.compatible) {
          return res.status(409).json({ ok: false, error: info.blockedReason || "Release non compatibile" });
        }
        if (!info.updateAvailable) {
          return res.status(200).json({
            ok: true,
            message: "Nessun aggiornamento necessario",
            status: downloader.status(),
          });
        }

        const asset = info.latest.asset;
        if (!asset?.url || !asset?.sha256) {
          return res.status(400).json({ ok: false, error: "Feed non valido: asset.url/sha256 mancanti" });
        }

        downloader.start({
          version: info.latest.version,
          model: info.latestJson?.model || info.device.model,
          family: info.latestJson?.family || null,
          url: asset.url,
          sha256: String(asset.sha256).toLowerCase(),
          sizeBytes: asset.sizeBytes || null,
        }).catch((error) => {
          console.error("[updater] Download fallito:", error?.message || error);
        });

        res.json({ ok: true, started: true, status: downloader.status() });
      } catch (error) {
        res.status(503).json({
          ok: false,
          error: "UPDATE_DOWNLOAD_START_FAILED",
          message: String(error?.message || error),
        });
      }
    },

    downloadStatus: (req, res) => {
      res.json({ ok: true, status: downloader.status() });
    },

    downloadCancel: (req, res) => {
      downloader.cancel();
      res.json({ ok: true, status: downloader.status() });
    },

    install: async (req, res) => {
      try {
        const st = downloader.status();
        if (st.phase !== "downloaded" || !st.tarPath || !st.version) {
          return res.status(400).json({
            ok: false,
            error: "Pacchetto non pronto: completare prima il download e la verifica",
          });
        }

        const device = readDevice();
        const currentVersion = readCurrentVersion();
        const safeVersion = String(st.version).replace(/[^0-9A-Za-z.\-_]/g, "_");
        const extractDir = path.join(downloadsDir, `${safeVersion}_extracted`);

        const validated = await validateAndExtractUpdatePackage({
          outerPath: st.tarPath,
          extractDir,
          deviceModel: device.model,
          currentVersion,
          expectedVersion: st.version,
        });

        fs.mkdirSync(sharedDir, { recursive: true });
        fs.rmSync(installStatusPath, { force: true });
        fs.rmSync(requestPath, { force: true });

        const payload = {
          version: validated.package.version,
          tar_path: validated.payloadPath,
          sha256: validated.payloadSha256,
          min_supported_version: validated.package.minSupportedVersion || null,
          source: "remote-feed",
        };
        fs.writeFileSync(requestPath, JSON.stringify(payload, null, 2), "utf8");

        const isRpi = process.env.RPI_MODE === "true" || process.env.IS_BUNDLE_PROD === "true";
        if (!isRpi) {
          return res.json({
            ok: true,
            message: "Pacchetto remoto validato e richiesta installazione scritta; systemd non avviato in dev mode.",
            requestPath,
            package: validated.package,
          });
        }

        execFile("sudo", ["systemctl", "start", "vs-updater.service"], (err) => {
          if (err) {
            console.error("[updater] avvio vs-updater fallito:", err);
            return res.status(500).json({
              ok: false,
              error: "Impossibile avviare vs-updater.service",
            });
          }

          res.json({
            ok: true,
            message: "Installazione avviata.",
            package: validated.package,
          });
        });
      } catch (error) {
        res.status(400).json({
          ok: false,
          error: "UPDATE_PACKAGE_VALIDATION_FAILED",
          message: String(error?.message || error),
        });
      }
    },

    installStatus: (req, res) => {
      try {
        if (!fs.existsSync(installStatusPath)) {
          return res.json({ ok: true, status: null, currentVersion: readCurrentVersion() });
        }
        const raw = fs.readFileSync(installStatusPath, "utf8");
        const parsed = JSON.parse(raw);
        return res.json({
          ok: true,
          status: parsed,
          currentVersion: readCurrentVersion(),
        });
      } catch (error) {
        return res.status(500).json({ ok: false, error: String(error?.message || error) });
      }
    },
  };
}

module.exports = () => {
  const c = createUpdaterController({});
  const r = express.Router();

  r.get("/info", c.info);
  r.post("/download/start", c.downloadStart);
  r.get("/download/status", c.downloadStatus);
  r.post("/download/cancel", c.downloadCancel);
  r.get("/install/status", c.installStatus);
  r.post("/install", c.install);

  return r;
};