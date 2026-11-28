const path = require('path');
const fs = require('fs');
const cors = require('cors');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const express = require('express');
const { getLoopHealthStatus } = require('./services/loop-health.service.js');

const corsOptions = {
  origin: ['http://localhost:4200', 'http://localhost:80'],
  credentials: true,
};

const port = 3000;

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(cors(corsOptions));

const IS_RPI = process.env.RPI_MODE === 'true' || process.env.IS_BUNDLE_PROD === 'true';
const BASE_DIR = '/opt/vs-astrolabio';
const SHARED_DIR = path.join(BASE_DIR, 'shared');
const BOOT_OK_FILE = path.join(SHARED_DIR, 'boot-ok-version');

let appReady = false;
let appVersion = '0.0.0';
let readyDetails = {
  routesMounted: false,
  bootOkWritten: false,
};

try {
  const pkg = require('./package.json');
  appVersion = String(pkg.version || '0.0.0');
} catch (e) {
  console.warn('[server] Impossibile leggere package.json per la versione:', e?.message || e);
}

function ensureDirSafe(dirPath) {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    return true;
  } catch (e) {
    console.warn('[server] Impossibile creare cartella:', dirPath, e?.message || e);
    return false;
  }
}

function clearBootOkFile() {
  if (!IS_RPI) return;

  try {
    if (fs.existsSync(BOOT_OK_FILE)) {
      fs.unlinkSync(BOOT_OK_FILE);
      console.log('[boot-ok] file precedente rimosso');
    }
  } catch (e) {
    console.warn('[boot-ok] Impossibile rimuovere file precedente:', e?.message || e);
  }
}

function writeBootOkFile() {
  if (!IS_RPI) {
    readyDetails.bootOkWritten = false;
    return;
  }

  try {
    ensureDirSafe(SHARED_DIR);
    fs.writeFileSync(BOOT_OK_FILE, `${appVersion}\n`, 'utf8');
    readyDetails.bootOkWritten = true;
    console.log(`[boot-ok] scritto ${BOOT_OK_FILE} = ${appVersion}`);
  } catch (e) {
    readyDetails.bootOkWritten = false;
    console.warn('[boot-ok] Impossibile scrivere boot-ok-version:', e?.message || e);
  }
}

function markAppReady() {
  appReady = true;
  writeBootOkFile();
  console.log(`[server] App pronta. Versione ${appVersion}`);
}

const configsController = require('./controllers/configs.controller');
const astrolabioController = require('./controllers/astrolabio.controller');
const posizioniController = require('./controllers/posizioni.controller');
const wifiController = require('./controllers/wifi.controller');
const manualUpdaterController = require('./controllers/manual-updater.controller');
const remoteUpdaterController = require('./controllers/updater.controller');
const timeController = require('./controllers/time.controller');

function publicLoopHealth() {
  const loop = getLoopHealthStatus();
  const data = loop.data;

  return {
    available: loop.available,
    healthy: loop.healthy,
    stale: loop.stale,
    ageMs: loop.ageMs,
    staleAfterMs: loop.staleAfterMs ?? null,
    mode: data?.mode || null,
    display: data?.display || null,
    intervalSec: data?.intervalSec ?? null,
    processStartedAt: data?.processStartedAt || null,
    lastSuccessAt: data?.lastSuccessAt || null,
    lastFailureAt: data?.lastFailureAt || null,
    lastDisplayUpdateAt: data?.lastDisplayUpdateAt || null,
    changed: data?.changed ?? null,
    lastError: data?.lastError || null,
  };
}

app.get('/health', (req, res) => {
  const payload = {
    ok: appReady,
    ready: appReady,
    version: appVersion,
    env: {
      rpiMode: process.env.RPI_MODE === 'true',
      bundleProd: process.env.IS_BUNDLE_PROD === 'true',
      isRpiLike: IS_RPI,
    },
    details: {
      ...readyDetails,
      // Informativo: il vecchio updater deve poter controllare backend prima di avviare vs-loop.
      loop: publicLoopHealth(),
    },
    ts: new Date().toISOString(),
  };

  if (!appReady) return res.status(503).json(payload);
  return res.status(200).json(payload);
});

// Health specifico del loop: utile per QA, diagnostica e futuro updater v2.
app.get('/health/loop', (req, res) => {
  const loop = publicLoopHealth();
  return res.status(loop.healthy ? 200 : 503).json({
    ok: loop.healthy,
    version: appVersion,
    loop,
    ts: new Date().toISOString(),
  });
});

app.use('/configs', configsController());
app.use('/astrolabio', astrolabioController());
app.use('/posizioni', posizioniController());
app.use('/wifi', wifiController());
app.use('/time', timeController());
app.use('/update', remoteUpdaterController());
app.use('/manual-update', manualUpdaterController());

readyDetails.routesMounted = true;
clearBootOkFile();

const server = app.listen(port, () => {
  console.log(`Server in esecuzione sulla porta ${port}`);
  markAppReady();
});

function shutdownCleanup(signal) {
  return () => {
    console.log(`[server] Ricevuto ${signal}, chiusura...`);

    try {
      if (IS_RPI && fs.existsSync(BOOT_OK_FILE)) {
        fs.unlinkSync(BOOT_OK_FILE);
        console.log('[boot-ok] file rimosso in shutdown');
      }
    } catch (e) {
      console.warn('[boot-ok] errore rimozione in shutdown:', e?.message || e);
    }

    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };
}

process.on('SIGINT', shutdownCleanup('SIGINT'));
process.on('SIGTERM', shutdownCleanup('SIGTERM'));
