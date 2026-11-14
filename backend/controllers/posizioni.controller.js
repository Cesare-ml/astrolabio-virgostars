const express = require('express');
const fs = require('fs');
const path = require('path');

const POSITIONS_ROOT = path.join(__dirname, '..', 'db-posizioni', 'posizioni-default-dizionario');
const posizioniRidotte = require('../db-posizioni/posizioni-default_min.json');
const listaStati = require('../db-posizioni/lista-stati.json');
const statiConsentiti = new Set(listaStati.map((item) => String(item.stato)));

function normalizeSearch(value) {
  return String(value || '').trim().toLowerCase().normalize();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cercaPosizioniNelloStato(stato, cerca) {
  const posizioni = {};
  const search = normalizeSearch(cerca);

  if (!search || !statiConsentiti.has(String(stato))) {
    return posizioni;
  }

  const indice = search.substring(0, 2);
  const pathStato = path.join(POSITIONS_ROOT, String(stato));

  if (!fs.existsSync(pathStato) || !fs.statSync(pathStato).isDirectory()) {
    return posizioni;
  }

  const listaIndiciPerStato = fs
    .readdirSync(pathStato, { withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => item.name)
    .sort();

  const MAX_COUNT = 30;
  const MAX_FILES_COUNT = 1;
  let filesCount = 0;

  for (
    let i = 0;
    i < listaIndiciPerStato.length &&
    Object.keys(posizioni).length < MAX_COUNT &&
    filesCount < MAX_FILES_COUNT;
    i++
  ) {
    const fileName = listaIndiciPerStato[i];
    if (!fileName.startsWith(indice)) continue;

    const posizioniData = fs.readFileSync(path.join(pathStato, fileName), 'utf8');
    const parsed = JSON.parse(posizioniData);
    Object.assign(posizioni, parsed);
    filesCount++;
  }

  return posizioni;
}

const middleWare = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

class APIResponse {
  constructor(data, code = 0, text = 'ok') {
    this.code = code;
    this.text = text;
    this.data = data;
  }
}

function stringifyDeg(deg) {
  const unsigned = Math.abs(Number(deg));
  const gradi = Math.trunc(unsigned);
  const primi = Math.trunc((unsigned - gradi) * 60);
  return `${gradi}°${primi}′`;
}

function buildCoordinateLabel(position) {
  const lng = `${stringifyDeg(position.lng)}${Number(position.lng) >= 0 ? 'E' : 'O'}`;
  const lat = `${stringifyDeg(position.lat)}${Number(position.lat) >= 0 ? 'N' : 'S'}`;
  return `${position.citta} (${lat}, ${lng})`;
}

module.exports = () => {
  const router = express.Router();

  router.get('/stati', middleWare(async (req, res) => {
    res.send(new APIResponse({ stati: [...statiConsentiti] }));
  }));

  router.get('/ridotte', middleWare(async (req, res) => {
    const posizioni = Object.values(posizioniRidotte).map((position) => ({
      ...position,
      label: buildCoordinateLabel(position),
    }));

    res.send(new APIResponse({ posizioni }));
  }));

  router.get('/:stato/:cerca', middleWare(async (req, res) => {
    const stato = String(req.params.stato || '');
    const cerca = normalizeSearch(req.params.cerca);

    if (!statiConsentiti.has(stato)) {
      return res.status(400).send(new APIResponse({ posizioni: [] }, 1, 'stato non valido'));
    }

    if (!cerca) {
      return res.send(new APIResponse({ posizioni: [] }));
    }

    const posizioni = cercaPosizioniNelloStato(stato, cerca);
    const cercaRegExp = new RegExp(escapeRegExp(cerca), 'i');

    const matches = Object.values(posizioni)
      .filter((position) => normalizeSearch(position.citta).search(cercaRegExp) >= 0)
      .sort((a, b) => {
        const aName = normalizeSearch(a.citta);
        const bName = normalizeSearch(b.citta);

        const aExact = aName === cerca ? 0 : 1;
        const bExact = bName === cerca ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;

        const aIndex = aName.search(cercaRegExp);
        const bIndex = bName.search(cercaRegExp);
        if (aIndex !== bIndex) return aIndex - bIndex;

        return aName.localeCompare(bName, 'it');
      })
      .slice(0, 16);

    return res.send(new APIResponse({ posizioni: matches }));
  }));

  router.get('/', middleWare(async (req, res) => {
    res.send(new APIResponse({ posizioni: [] }));
  }));

  return router;
};
