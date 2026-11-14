const express = require('express');
const os = require('os');
const { execFile } = require('child_process');

const IS_DEV = String(process.env.ASTROLABIO_IS_DEV).toLowerCase() === 'true';

module.exports = () => {
  const router = express.Router();

  function isWindows() {
    return process.platform === 'win32';
  }

  function useMock() {
    return IS_DEV || isWindows();
  }

  function execAstrolabioNet(args = [], options = {}) {
    return new Promise((resolve, reject) => {
      const useSudo = !useMock();

      const command = useSudo ? 'sudo' : 'astrolabio-net';
      const finalArgs = useSudo ? ['astrolabio-net', ...args] : args;

      execFile(
        command,
        finalArgs,
        {
          timeout: options.timeout ?? 30000,
          windowsHide: true,
          maxBuffer: 1024 * 1024,
        },
        (error, stdout, stderr) => {
          if (error) {
            return reject({
              message: error.message,
              code: error.code ?? 500,
              stdout: (stdout || '').toString().trim(),
              stderr: (stderr || '').toString().trim(),
            });
          }

          resolve({
            stdout: (stdout || '').toString().trim(),
            stderr: (stderr || '').toString().trim(),
          });
        }
      );
    });
  }

  function tryParseJson(value) {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  function normalizeStatus(parsed, rawText = '') {
    const raw = parsed && typeof parsed === 'object' ? parsed : {};

    const modeRaw = String(raw.mode || raw.MODE || 'unknown').toLowerCase();
    const mode =
      modeRaw === 'sta' || modeRaw === 'client'
        ? 'sta'
        : modeRaw === 'ap'
        ? 'ap'
        : modeRaw === 'connecting'
        ? 'connecting'
        : 'unknown';

    const currentSsid =
      raw.ssid ||
      raw.currentSsid ||
      raw.current_ssid ||
      raw.LAST_SSID ||
      raw.last_ssid ||
      '';

    const currentIp =
      raw.ip ||
      raw.currentIp ||
      raw.current_ip ||
      raw.LAST_IP ||
      raw.last_ip ||
      '';

    const targetSsid =
      raw.targetSsid ||
      raw.target_ssid ||
      raw.TARGET_SSID ||
      '';

    const lastResult =
      raw.lastResult ||
      raw.last_result ||
      raw.LAST_RESULT ||
      '';

    const lastInetRaw =
      raw.lastInetOk ??
      raw.last_inet_ok ??
      raw.LAST_INET_OK ??
      false;

    const failedAttemptsRaw =
      raw.failedAttempts ??
      raw.failed_attempts ??
      raw.FAILED_ATTEMPTS ??
      0;

    return {
      mode,
      currentSsid,
      currentIp,
      targetSsid,
      lastResult,
      lastInetOk:
        String(lastInetRaw).toLowerCase() === '1' ||
        String(lastInetRaw).toLowerCase() === 'true',
      failedAttempts: Number(failedAttemptsRaw || 0),
      raw: Object.keys(raw).length ? raw : rawText,
    };
  }

  function parseStatusOutput(raw) {
    const parsedJson = tryParseJson(raw);
    if (parsedJson) {
      return normalizeStatus(parsedJson, raw);
    }

    const result = {};
    const lines = String(raw || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const eqIdx = line.indexOf('=');
      if (eqIdx > 0) {
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();

        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }

        result[key] = val;
        continue;
      }

      const colonIdx = line.indexOf(':');
      if (colonIdx > 0) {
        const key = line
          .slice(0, colonIdx)
          .trim()
          .toLowerCase()
          .replace(/\s+/g, '_');
        const val = line.slice(colonIdx + 1).trim();
        result[key] = val;
      }
    }

    return normalizeStatus(result, raw);
  }

  function parseCredentialsText(raw) {
    const lines = String(raw || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const out = {
      ssid: '',
      password: '',
      mac: '',
      deviceId: '',
      raw: raw || '',
    };

    for (const line of lines) {
      const normalized = line.toLowerCase();

      if (normalized.startsWith('ssid=')) {
        out.ssid = line.split('=').slice(1).join('=').replace(/^["']|["']$/g, '');
      } else if (normalized.startsWith('password=')) {
        out.password = line.split('=').slice(1).join('=').replace(/^["']|["']$/g, '');
      } else if (normalized.startsWith('pass=')) {
        out.password = line.split('=').slice(1).join('=').replace(/^["']|["']$/g, '');
      } else if (normalized.startsWith('mac=')) {
        out.mac = line.split('=').slice(1).join('=').replace(/^["']|["']$/g, '');
      } else if (normalized.startsWith('device_id=')) {
        out.deviceId = line.split('=').slice(1).join('=').replace(/^["']|["']$/g, '');
      } else if (normalized.startsWith('ssid:')) {
        out.ssid = line.split(':').slice(1).join(':').trim();
      } else if (normalized.startsWith('password:')) {
        out.password = line.split(':').slice(1).join(':').trim();
      } else if (normalized.startsWith('mac:')) {
        out.mac = line.split(':').slice(1).join(':').trim();
      } else if (normalized.startsWith('device_id:')) {
        out.deviceId = line.split(':').slice(1).join(':').trim();
      }
    }

    return out;
  }

  function mockStatus() {
    return {
      ok: true,
      mock: true,
      system: {
        platform: os.platform(),
        dev: true,
      },
      data: {
        mode: 'ap',
        currentSsid: 'Astrolabio-VirgoStars-7B3C',
        currentIp: '192.168.4.1',
        targetSsid: '',
        lastResult: 'mock_ready',
        lastInetOk: false,
        failedAttempts: 0,
      },
    };
  }

  function mockCredentials() {
    return {
      ok: true,
      mock: true,
      data: {
        ssid: 'Astrolabio-VirgoStars-7B3C',
        password: 'A1B2C3D4E5',
        mac: '2c:cf:67:7b:7b:3c',
        deviceId: 'ASTR-FAKE-7B3C',
      },
    };
  }

  function mockScanResult() {
    return {
      ok: true,
      mock: true,
      data: {
        status: 'done',
        networks: [
          { ssid: 'Casa', signal: 88, security: 'WPA2' },
          { ssid: 'Studio', signal: 74, security: 'WPA2' },
          { ssid: 'iPhone Mirko', signal: 61, security: 'WPA2' },
          { ssid: 'Guest', signal: 41, security: '' },
        ],
      },
    };
  }

  router.get('/status', async (_req, res) => {
    try {
      if (useMock()) {
        return res.json(mockStatus());
      }

      const { stdout } = await execAstrolabioNet(['status']);
      return res.json({
        ok: true,
        mock: false,
        data: parseStatusOutput(stdout),
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: 'Errore nel recupero stato Wi-Fi',
        error,
      });
    }
  });

  router.get('/credentials', async (_req, res) => {
    try {
      if (useMock()) {
        return res.json(mockCredentials());
      }

      const { stdout } = await execAstrolabioNet(['show-credentials']);
      return res.json({
        ok: true,
        mock: false,
        data: parseCredentialsText(stdout),
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: 'Errore nel recupero credenziali hotspot',
        error,
      });
    }
  });

  router.post('/scan', async (_req, res) => {
    try {
      if (useMock()) {
        return res.json({
          ok: true,
          mock: true,
          message: 'Scan mock avviato',
        });
      }

      const { stdout, stderr } = await execAstrolabioNet(['scan'], { timeout: 60000 });
      return res.json({
        ok: true,
        mock: false,
        message: 'Scan completato',
        raw: stdout,
        warning: stderr || '',
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: 'Errore durante l’avvio scan Wi-Fi',
        error,
      });
    }
  });

  router.get('/scan-result', async (_req, res) => {
    try {
      if (useMock()) {
        return res.json(mockScanResult());
      }

      const { stdout } = await execAstrolabioNet(['scan-result'], { timeout: 30000 });
      const parsed = tryParseJson(stdout);

      return res.json({
        ok: true,
        mock: false,
        data: parsed || { status: 'unknown', raw: stdout, networks: [] },
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: 'Errore nel recupero risultato scan',
        error,
      });
    }
  });

  router.post('/connect', async (req, res) => {
    try {
      const { ssid, password } = req.body || {};

      if (!ssid || typeof ssid !== 'string') {
        return res.status(400).json({
          ok: false,
          message: 'SSID obbligatorio',
        });
      }

      if (password == null || typeof password !== 'string') {
        return res.status(400).json({
          ok: false,
          message: 'Password obbligatoria (può essere vuota per rete aperta)',
        });
      }

      if (useMock()) {
        return res.json({
          ok: true,
          mock: true,
          message: `Mock connect a "${ssid}" eseguito`,
          data: {
            mode: 'sta',
            targetSsid: ssid,
            currentIp: '192.168.1.77',
            lastResult: 'connected',
            lastInetOk: true,
          },
        });
      }

      const { stdout } = await execAstrolabioNet(['connect', ssid, password], {
        timeout: 120000,
      });

      return res.json({
        ok: true,
        mock: false,
        message: 'Tentativo connessione completato',
        raw: stdout,
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: 'Errore durante la connessione alla rete Wi-Fi',
        error,
      });
    }
  });

  router.post('/forget-client', async (_req, res) => {
    try {
      if (useMock()) {
        return res.json({
          ok: true,
          mock: true,
          message: 'Mock forget-client eseguito',
        });
      }

      const { stdout } = await execAstrolabioNet(['forget-client'], { timeout: 60000 });
      return res.json({
        ok: true,
        mock: false,
        message: 'Rete client dimenticata',
        raw: stdout,
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: 'Errore durante forget-client',
        error,
      });
    }
  });

  router.post('/set-pass', async (req, res) => {
    try {
      const { password } = req.body || {};

      if (!password || typeof password !== 'string') {
        return res.status(400).json({
          ok: false,
          message: 'Password hotspot obbligatoria',
        });
      }

      if (password.length < 8) {
        return res.status(400).json({
          ok: false,
          message: 'La password hotspot deve avere almeno 8 caratteri',
        });
      }

      if (useMock()) {
        return res.json({
          ok: true,
          mock: true,
          message: 'Password hotspot mock salvata',
        });
      }

      const { stdout } = await execAstrolabioNet(['set-pass', password], { timeout: 60000 });
      return res.json({
        ok: true,
        mock: false,
        message: 'Password hotspot aggiornata',
        raw: stdout,
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: 'Errore durante il salvataggio password hotspot',
        error,
      });
    }
  });

  router.post('/factory-reset', async (_req, res) => {
    try {
      if (useMock()) {
        return res.json({
          ok: true,
          mock: true,
          message: 'Factory reset mock eseguito',
        });
      }

      const { stdout } = await execAstrolabioNet(['factory-reset'], { timeout: 120000 });
      return res.json({
        ok: true,
        mock: false,
        message: 'Factory reset Wi-Fi eseguito',
        raw: stdout,
      });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: 'Errore durante factory reset',
        error,
      });
    }
  });

  return router;
};