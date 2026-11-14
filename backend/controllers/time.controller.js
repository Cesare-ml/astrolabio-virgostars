const express = require('express');
const os = require('node:os');
const fs = require('node:fs');
const { execFile } = require('node:child_process');
const util = require('node:util');

const execFileAsync = util.promisify(execFile);

const BIN_STATUS = '/usr/local/bin/astrolabio-time-status';
const BIN_SET_TIME = '/usr/local/bin/astrolabio-set-time';
const BIN_SET_AUTO = '/usr/local/bin/astrolabio-set-time-auto';
const BIN_SAVE_RTC = '/usr/local/bin/astrolabio-save-system-to-rtc';
const REQUIRED_TIME_HELPERS = [BIN_STATUS, BIN_SET_TIME, BIN_SET_AUTO, BIN_SAVE_RTC];

function parseKeyValueOutput(output = '') {
  const result = {};
  for (const rawLine of output.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const idx = line.indexOf('=');
    if (idx === -1) continue;
    result[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return result;
}

function yesNoToBool(value) {
  if (value === 'yes' || value === 'true') return true;
  if (value === 'no' || value === 'false') return false;
  return null;
}

function normalizeUtcIso(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 19) + 'Z';
}

function envFlag(name) {
  const value = String(process.env[name] ?? '').trim().toLowerCase();
  return value === '1' || value === 'true' || value === 'yes';
}

function isDevMode() {
  return envFlag('ASTROLABIO_IS_DEV');
}

function isRpiProduction() {
  return envFlag('RPI_MODE') || envFlag('IS_BUNDLE_PROD');
}

function missingTimeHelpers() {
  return REQUIRED_TIME_HELPERS.filter((filePath) => !fs.existsSync(filePath));
}

async function commandExists(command) {
  const lookupCmd = process.platform === 'win32' ? 'where' : 'which';
  try {
    await execFileAsync(lookupCmd, [command], { timeout: 5000, maxBuffer: 1024 * 256 });
    return true;
  } catch {
    return false;
  }
}

function isRootProcess() {
  return typeof process.getuid === 'function' && process.getuid() === 0;
}

async function detectProvider() {
  if (isDevMode() || process.platform === 'win32') {
    return 'mock';
  }

  const missing = missingTimeHelpers();
  if (missing.length === 0) {
    return 'system';
  }

  if (isRpiProduction()) {
    const error = new Error(
      `Provisioning orario incompleto: helper mancanti (${missing.join(', ')})`
    );
    error.code = 'TIME_HELPERS_MISSING';
    throw error;
  }

  // Su Linux desktop non-RPi è ancora possibile sviluppare senza provisioning host.
  return 'mock';
}

async function runPrivileged(command, args = []) {
  const execOptions = { timeout: 15000, maxBuffer: 1024 * 1024 };

  if (isRootProcess()) {
    return execFileAsync(command, args, execOptions);
  }

  if (!(await commandExists('sudo'))) {
    throw new Error('Permessi insufficienti: sudo non disponibile');
  }

  return execFileAsync('sudo', ['-n', command, ...args], execOptions);
}

const mockClockState = {
  baseUtcMs: Date.now(),
  baseRealMs: Date.now(),
  ntpEnabled: false,
  ntpSynced: false,
  rtcDevice: 'mock-rtc',
  rtcRaw: 'mock-rtc-unsaved',
};

function getMockNowMs() {
  return mockClockState.baseUtcMs + (Date.now() - mockClockState.baseRealMs);
}

function setMockNowMs(utcMs) {
  mockClockState.baseUtcMs = utcMs;
  mockClockState.baseRealMs = Date.now();
}

function getMockStatusData() {
  const nowMs = getMockNowMs();
  const iso = new Date(nowMs).toISOString();

  return {
    systemUtcIso: iso,
    systemUnixMs: nowMs,
    timezone: 'UTC',
    ntpEnabled: mockClockState.ntpEnabled,
    ntpSynced: mockClockState.ntpSynced,
    rtcDevice: mockClockState.rtcDevice,
    rtcRaw: mockClockState.rtcRaw,
    raw: {
      system_utc_iso: iso,
      system_unix_ms: String(nowMs),
      timezone: 'UTC',
      ntp: String(mockClockState.ntpEnabled),
      ntp_synced: String(mockClockState.ntpSynced),
      rtc_device: mockClockState.rtcDevice,
      rtc_raw: mockClockState.rtcRaw,
      provider: 'mock',
      host_os: os.platform(),
    },
  };
}

async function getSystemStatusData() {
  const { stdout } = await runPrivileged(BIN_STATUS);
  const parsed = parseKeyValueOutput(stdout);

  return {
    systemUtcIso: parsed.system_utc_iso || null,
    systemUnixMs: parsed.system_unix_ms ? Number(parsed.system_unix_ms) : null,
    timezone: parsed.timezone || 'UTC',
    ntpEnabled: yesNoToBool(parsed.ntp),
    ntpSynced: yesNoToBool(parsed.ntp_synced),
    rtcDevice: parsed.rtc_device || null,
    rtcRaw: parsed.rtc_raw || null,
    raw: parsed,
  };
}

async function getStatusData(provider) {
  return provider === 'mock' ? getMockStatusData() : getSystemStatusData();
}

async function setManualUtc(provider, utcIso) {
  if (provider === 'mock') {
    const utcMs = new Date(utcIso).getTime();
    setMockNowMs(utcMs);
    mockClockState.ntpEnabled = false;
    mockClockState.ntpSynced = false;
    mockClockState.rtcRaw = `mock-rtc-saved ${utcIso}`;
    return { systemUtcIso: utcIso, systemUnixMs: utcMs, rtcRaw: mockClockState.rtcRaw };
  }

  const { stdout } = await runPrivileged(BIN_SET_TIME, [utcIso]);
  const parsed = parseKeyValueOutput(stdout);
  return {
    systemUtcIso: parsed.system_utc_iso || utcIso,
    systemUnixMs: parsed.system_unix_ms ? Number(parsed.system_unix_ms) : null,
    rtcRaw: parsed.rtc_raw || null,
  };
}

async function setAutomaticTime(provider) {
  if (provider === 'mock') {
    setMockNowMs(Date.now());
    mockClockState.ntpEnabled = true;
    mockClockState.ntpSynced = true;
    return { output: 'MOCK_OK' };
  }
  const { stdout } = await runPrivileged(BIN_SET_AUTO);
  return { output: stdout.trim() };
}

async function saveSystemToRtc(provider) {
  if (provider === 'mock') {
    mockClockState.rtcRaw = `mock-rtc-saved ${new Date(getMockNowMs()).toISOString()}`;
    return { output: 'MOCK_OK' };
  }
  const { stdout } = await runPrivileged(BIN_SAVE_RTC);
  return { output: stdout.trim() };
}

function errorMessage(error, fallback) {
  return error?.stderr?.trim?.() || error?.message || fallback;
}

module.exports = () => {
  const router = express.Router();

  router.get('/now', async (req, res) => {
    try {
      const provider = await detectProvider();
      const data = await getStatusData(provider);
      return res.json({
        ok: true,
        data: { utcIso: data.systemUtcIso, unixMs: data.systemUnixMs, provider },
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        error: error?.code || 'TIME_NOW_FAILED',
        message: errorMessage(error, 'Unable to get current time'),
      });
    }
  });

  router.get('/status', async (req, res) => {
    try {
      const provider = await detectProvider();
      const data = await getStatusData(provider);
      return res.json({ ok: true, data: { ...data, provider } });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        error: error?.code || 'TIME_STATUS_FAILED',
        message: errorMessage(error, 'Unable to read time status'),
      });
    }
  });

  router.post('/manual', async (req, res) => {
    try {
      const normalizedUtcIso = normalizeUtcIso(req.body?.utcIso);
      if (!normalizedUtcIso) {
        return res.status(400).json({
          ok: false,
          error: 'INVALID_UTC_ISO',
          message: 'utcIso must be a valid UTC ISO string like 2026-03-15T14:35:00Z',
        });
      }

      const provider = await detectProvider();
      const data = await setManualUtc(provider, normalizedUtcIso);
      return res.json({
        ok: true,
        message: provider === 'mock' ? 'Manual UTC time set successfully (mock)' : 'Manual UTC time set successfully',
        data: { ...data, provider, utcIso: normalizedUtcIso },
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        error: error?.code || 'TIME_SET_MANUAL_FAILED',
        message: errorMessage(error, 'Unable to set manual time'),
      });
    }
  });

  router.post('/auto', async (req, res) => {
    try {
      const provider = await detectProvider();
      const result = await setAutomaticTime(provider);
      return res.json({
        ok: true,
        message: provider === 'mock' ? 'Automatic time enabled (mock)' : 'Automatic time enabled',
        output: result.output,
        provider,
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        error: error?.code || 'TIME_SET_AUTO_FAILED',
        message: errorMessage(error, 'Unable to enable automatic time'),
      });
    }
  });

  router.post('/save-rtc', async (req, res) => {
    try {
      const provider = await detectProvider();
      const result = await saveSystemToRtc(provider);
      return res.json({
        ok: true,
        message: provider === 'mock' ? 'System time saved to RTC (mock)' : 'System time saved to RTC',
        output: result.output,
        provider,
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        error: error?.code || 'TIME_SAVE_RTC_FAILED',
        message: errorMessage(error, 'Unable to save system time to RTC'),
      });
    }
  });

  return router;
};
