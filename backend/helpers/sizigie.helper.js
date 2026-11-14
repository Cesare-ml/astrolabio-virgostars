const fs = require("fs");
const path = require("path");
const { DateTime } = require('luxon');

const SIZIGIE_FILE = path.join(__dirname, "..", "db", "sizigie");

// Scegli zona coerente con i tuoi dati:
const ZONE = "Europe/Rome"; // oppure "utc"
const FORMAT = "yyyy-MM-dd HH:mm:ss";

let _loaded = false;
let _sizigieStr = []; // stringhe originali
let _sizigieMs = [];  // timestamp (ms) per confronti veloci

function parseToMs(dtStr) {
  const dt = DateTime.fromFormat(dtStr, FORMAT, { zone: ZONE });
  if (!dt.isValid) {
    throw new Error(`Data non valida nel formato atteso (${FORMAT}): "${dtStr}"`);
  }
  return dt.toMillis();
}

function loadSizigieOnce() {
  if (_loaded) return;

  const raw = fs.readFileSync(SIZIGIE_FILE, "utf8");
  const lines = raw
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);

  // Le righe sono in ordine decrescente (più recente -> più vecchia)
  _sizigieStr = lines;
  _sizigieMs = lines.map(parseToMs);

  _loaded = true;
}

/**
 * Restituisce la sizigia precedente o uguale più vicina alla dataora di riferimento.
 *
 * @param {string} dataora - "yyyy-MM-dd HH:mm:ss"
 * @returns {string|null} - la riga della sizigia trovata, o null se non esiste (ref più vecchia dell'ultima)
 */
function getSizigia(dataora) {
  loadSizigieOnce();

  const ref = parseToMs(dataora);

  // Array decrescente: sizigieMs[0] è la più grande (più recente).
  // Trova il primo indice i con sizigieMs[i] <= ref.
  let lo = 0;
  let hi = _sizigieMs.length - 1;
  let ans = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const v = _sizigieMs[mid];

    if (v <= ref) {
      ans = mid;
      hi = mid - 1; // prova a trovare una sizigia ancora più recente ma sempre <= ref
    } else {
      lo = mid + 1; // v > ref, vai verso sizigie più vecchie
    }
  }

  return ans === -1 ? null : _sizigieStr[ans];
}

module.exports = {
    getSizigia
};