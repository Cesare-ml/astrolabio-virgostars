import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const { getConfig } = require('../helpers/configs.helper.js');
const { writeLoopHealth } = require('../services/loop-health.service.js');
const { execFile } = require('child_process');
const { promisify } = require('util');
const execFileAsync = promisify(execFile);

import path from 'path';
import { fileURLToPath } from 'url';

import { GRAPH_REGISTRY } from './grafici/registry.js';
import { renderAstroLegacy } from './grafici/modules/render-astro-legacy.js';
import { renderPortalClock } from './grafici/modules/render-portal-clock.js';
import { renderAngelicClock } from './grafici/modules/render-angelic-clock.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_INTERVAL_SEC = 60;
const MIN_INTERVAL_SEC = 5;
const MAX_INTERVAL_SEC = 24 * 60 * 60;

function safeWriteLoopHealth(patch) {
  try {
    writeLoopHealth(patch);
  } catch (error) {
    console.warn('⚠️ Impossibile scrivere loop-health:', error?.message || error);
  }
}

function getConfigSafe(name, fallback = null) {
  try {
    return getConfig(name);
  } catch (err) {
    console.error(`⚠️ Impossibile leggere config ${name}:`, err?.message || err);
    return fallback;
  }
}

function normalizeIntervalSec(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_INTERVAL_SEC;
  return Math.min(MAX_INTERVAL_SEC, Math.max(MIN_INTERVAL_SEC, Math.round(n)));
}

function getRegistryEntry(modalita) {
  return GRAPH_REGISTRY[modalita] || GRAPH_REGISTRY['orologio'];
}

function getRenderer(entry) {
  switch (entry?.module) {
    case 'portal-clock': return renderPortalClock;
    case 'angelic-clock': return renderAngelicClock;
    case 'astro-legacy':
    default: return renderAstroLegacy;
  }
}

function getCustomConfig(entry) {
  if (!entry?.customConfig) return null;
  return getConfigSafe(entry.customConfig, null);
}

async function runDisplayCommand(command, args) {
  try {
    const { stdout, stderr } = await execFileAsync(command, args, {
      timeout: 120000,
      maxBuffer: 4 * 1024 * 1024,
    });

    if (stdout?.trim()) console.log(stdout.trim());
    if (stderr?.trim()) console.warn(stderr.trim());
  } catch (error) {
    const detail = error?.stderr?.trim?.() || error?.message || String(error);
    console.error('❌ Errore EPD:', detail);
    throw error;
  }
}

async function sendToDisplay(pathFilePaginaBmp, EINK_CONFIG) {
  const IS_RPI = process.env.RPI_MODE === 'true';

  if (!pathFilePaginaBmp) {
    console.log('ℹ️ Nessun file immagine da inviare al display.');
    return false;
  }

  if (!EINK_CONFIG || typeof EINK_CONFIG !== 'object') {
    throw new Error('Configurazione e-ink mancante');
  }

  const imagePath = path.resolve(String(pathFilePaginaBmp));
  const vcom = Number(EINK_CONFIG.VCOM_display);
  if (!Number.isFinite(vcom) || vcom > 0 || vcom < -5) {
    throw new Error(`VCOM non valido: ${EINK_CONFIG.VCOM_display}`);
  }

  if (IS_RPI && EINK_CONFIG.display === '6p') {
    const executable = path.join(__dirname, '../scripts/e-ink-updater/6p-7_8p/epd6');
    console.log('🖥️ Invio a display 6p...');
    await runDisplayCommand('sudo', [executable, String(vcom), '0', 'display', imagePath, 'full']);
    return true;
  }

  if (IS_RPI && EINK_CONFIG.display === '7.8p') {
    const executable = path.join(__dirname, '../scripts/e-ink-updater/6p-7_8p/epd7_8');
    console.log('🖥️ Invio a display 7.8p...');
    await runDisplayCommand('sudo', [executable, String(vcom), '0', 'display', imagePath, 'full']);
    return true;
  }

  if (IS_RPI && EINK_CONFIG.display === '13.3p') {
    const script = path.join(__dirname, '../scripts/e-ink-updater/13.3p/invia-immagine.py');
    console.log('🖥️ Invio a display 13.3p...');
    await runDisplayCommand('sudo', ['python3', script, imagePath]);
    return true;
  }

  if (IS_RPI) {
    throw new Error(`Display non supportato dal runtime: ${EINK_CONFIG.display || 'non configurato'}`);
  }

  console.log('💤 Modalità simulazione: skip invio a display.');
  return false;
}

async function cicloAggiornamento() {
  console.log('🕒 Avvio ciclo');
  safeWriteLoopHealth({
    processStartedAt: new Date().toISOString(),
    cycleStartedAt: null,
    lastSuccessAt: null,
    lastFailureAt: null,
    lastDisplayUpdateAt: null,
    lastError: null,
    mode: null,
    display: null,
    intervalSec: DEFAULT_INTERVAL_SEC,
    changed: null,
  });

  while (true) {
    let intervalSec = DEFAULT_INTERVAL_SEC;
    let modalita = null;
    let display = null;

    safeWriteLoopHealth({
      cycleStartedAt: new Date().toISOString(),
      lastError: null,
    });

    try {
      const EINK_CONFIG = getConfig('eink');
      const GRAFICO_CONFIG = getConfig('grafico');
      const SETTAGGI_CONFIG = getConfig('settaggi');
      const TEMA_UTENTE = getConfigSafe('temaUtente', null);

      if (!EINK_CONFIG) throw new Error('e-ink.config.json mancante o vuoto');
      if (!GRAFICO_CONFIG) throw new Error('grafico.config.json mancante o vuoto');
      if (!SETTAGGI_CONFIG) throw new Error('settaggi.config.json mancante o vuoto');

      intervalSec = normalizeIntervalSec(GRAFICO_CONFIG.interval_sec);
      modalita = GRAFICO_CONFIG.modalita || 'orologio';
      display = EINK_CONFIG.display || null;

      safeWriteLoopHealth({ mode: modalita, display, intervalSec });

      const entry = getRegistryEntry(modalita);
      const renderer = getRenderer(entry);
      const CUSTOM_CONFIG = getCustomConfig(entry);

      console.log(`🎛️ Modalità attiva: ${modalita}`);
      if (entry?.customConfig) console.log(`🧩 Custom config: ${entry.customConfig}`);

      const result = await renderer({
        EINK_CONFIG,
        GRAFICO_CONFIG,
        SETTAGGI_CONFIG,
        TEMA_UTENTE,
        CUSTOM_CONFIG,
      });

      let displayUpdated = false;
      if (result?.changed !== false && result?.outPath) {
        displayUpdated = await sendToDisplay(result.outPath, EINK_CONFIG);
      } else {
        console.log('ℹ️ Nessuna variazione da inviare al display.');
      }

      const completedAt = new Date().toISOString();
      const healthPatch = {
        cycleStartedAt: null,
        lastSuccessAt: completedAt,
        lastError: null,
        mode: modalita,
        display,
        intervalSec,
        changed: result?.changed !== false,
      };
      if (displayUpdated) healthPatch.lastDisplayUpdateAt = completedAt;
      safeWriteLoopHealth(healthPatch);

      console.log(`✅ Ciclo completato. Prossimo in ${intervalSec}s...\n`);
    } catch (err) {
      const failureAt = new Date().toISOString();
      const errorMessage = err?.message || String(err);

      safeWriteLoopHealth({
        cycleStartedAt: null,
        lastFailureAt: failureAt,
        lastError: errorMessage,
        mode: modalita,
        display,
        intervalSec,
      });

      console.error('⚠️ Errore durante il ciclo:', err?.stack || err);
      console.log(`↻ Nuovo tentativo tra ${intervalSec}s...\n`);
    }

    await new Promise((resolve) => setTimeout(resolve, intervalSec * 1000));
  }
}

async function main() {
  await cicloAggiornamento();
}

main();
