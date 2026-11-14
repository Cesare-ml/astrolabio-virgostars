const express = require('express');
const fs = require('fs');
const { execSync } = require('child_process');

const { getConfig, updateConfig } = require('../helpers/configs.helper.js');
const { normalizeSettaggiForPersistence } = require('../helpers/settaggi-compatibility.helper.js');

module.exports = () => {
  const router = express.Router();

  const DEFAULT_EINK_CONFIG = {
    display: null,
    'b/n': true,
    VCOM_display: null,
    imgPaddingLeftPx: 118,
    imgPaddingTopPx: 0,
    imgScale: 1,
    imgRotateDeg: -90
  };

  function getDeviceId() {
    try {
      return execSync('sudo astrolabio-net show-device-id', { encoding: 'utf8' }).trim();
    } catch (err) {
      console.error('[configs] errore recupero device-id:', err);
      return null;
    }
  }

  function getDeviceModel() {
    try {
      const modelPath = '/proc/device-tree/model';
      if (!fs.existsSync(modelPath)) return null;
      return fs.readFileSync(modelPath, 'utf8').replace(/\0/g, '').trim();
    } catch (err) {
      console.error('[configs] errore recupero model:', err);
      return null;
    }
  }

  function getMacAddress() {
    try {
      const networkConfPath = '/etc/astrolabio/network.conf';
      let iface = 'wlan0';

      if (fs.existsSync(networkConfPath)) {
        const conf = fs.readFileSync(networkConfPath, 'utf8');
        const match = conf.match(/^INTERFACE="?([^"\n]+)"?/m);
        if (match?.[1]) iface = match[1];
      }

      const macPath = `/sys/class/net/${iface}/address`;
      if (!fs.existsSync(macPath)) return null;
      return fs.readFileSync(macPath, 'utf8').trim();
    } catch (err) {
      console.error('[configs] errore recupero MAC:', err);
      return null;
    }
  }

  function normalizeDisplay(value) {
    const raw = String(value || '').trim().toLowerCase();
    const normalized = raw.replace(/\s+/g, '').replace(/,/g, '.').replace(/_/g, '.');

    if (normalized === '6' || normalized === '6p') return '6p';
    if (normalized === '7.8' || normalized === '7.8p') return '7.8p';
    if (normalized === '13.3' || normalized === '13.3p' || normalized === '13p3') return '13.3p';
    return null;
  }

  function normalizeEinkConfig(config) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) return null;

    return {
      ...config,
      display: normalizeDisplay(config.display),
      'b/n': config['b/n'],
      VCOM_display: config.VCOM_display,
      imgPaddingLeftPx: config.imgPaddingLeftPx,
      imgPaddingTopPx: config.imgPaddingTopPx,
      imgScale: config.imgScale,
      imgRotateDeg: config.imgRotateDeg
    };
  }

  function validateEinkConfig(config) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      return 'Config non valida';
    }

    if (!normalizeDisplay(config.display)) {
      return 'display non valido';
    }

    if (typeof config['b/n'] !== 'boolean') {
      return 'b/n non valido';
    }

    if (typeof config.VCOM_display !== 'number' || Number.isNaN(config.VCOM_display)) {
      return 'VCOM_display non valido';
    }
    if (config.VCOM_display > 0 || config.VCOM_display < -5) {
      return 'VCOM_display fuori range';
    }

    if (typeof config.imgPaddingLeftPx !== 'number' || Number.isNaN(config.imgPaddingLeftPx)) {
      return 'imgPaddingLeftPx non valido';
    }
    if (typeof config.imgPaddingTopPx !== 'number' || Number.isNaN(config.imgPaddingTopPx)) {
      return 'imgPaddingTopPx non valido';
    }
    if (typeof config.imgScale !== 'number' || Number.isNaN(config.imgScale) || config.imgScale <= 0) {
      return 'imgScale non valido';
    }
    if (typeof config.imgRotateDeg !== 'number' || Number.isNaN(config.imgRotateDeg)) {
      return 'imgRotateDeg non valido';
    }

    return null;
  }

  router.get('/', async (req, res) => {
    return res.json({
      settaggi: normalizeSettaggiForPersistence(getConfig('settaggi')),
      grafico: getConfig('grafico'),
      temaUtente: getConfig('temaUtente')
    });
  });

  router.post('/', async (req, res) => {
    const configs = req.body || {};

    if (!configs.settaggi || typeof configs.settaggi !== 'object') {
      return res.status(400).json({ ok: false, error: 'settaggi non validi' });
    }
    if (!configs.grafico || typeof configs.grafico !== 'object') {
      return res.status(400).json({ ok: false, error: 'grafico non valido' });
    }

    updateConfig('settaggi', normalizeSettaggiForPersistence(configs.settaggi));
    updateConfig('grafico', configs.grafico);
    updateConfig('temaUtente', configs.temaUtente && typeof configs.temaUtente === 'object' ? configs.temaUtente : {});

    return res.json({ ok: true });
  });

  router.get('/device-info', async (req, res) => {
    return res.json({
      deviceId: getDeviceId(),
      model: getDeviceModel(),
      macAddress: getMacAddress(),
      einkConfigPresent: getConfig('eink')
    });
  });

  router.get('/eink', async (req, res) => {
    return res.json(getConfig('eink'));
  });

  router.post('/eink/init', async (req, res) => {
    let einkConfig = getConfig('eink');

    if (!einkConfig) {
      einkConfig = { ...DEFAULT_EINK_CONFIG };
      updateConfig('eink', einkConfig);
    }

    return res.json({ ok: true, config: einkConfig });
  });

  router.post('/eink', async (req, res) => {
    const validationError = validateEinkConfig(req.body);

    if (validationError) {
      return res.status(400).json({ ok: false, error: validationError });
    }

    const config = normalizeEinkConfig(req.body);
    updateConfig('eink', config);

    return res.json({ ok: true, config });
  });

  return router;
};