"use strict";

function quantize(value, step = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(n / step) * step;
}

function createPortalClockSignature(payload) {
  return JSON.stringify({
    displayTime: payload.displayTime,

    planetaryHourAsset: payload.planetaryHourAsset,
    dayRulerAsset: payload.dayRulerAsset,
    yearPlanetAsset: payload.yearPlanetAsset,

    sunDegreeText: payload.sunDegreeText,
    moonDegreeText: payload.moonDegreeText,
    sunSignAsset: payload.sunSignAsset,
    moonSignAsset: payload.moonSignAsset,

    moonPhaseProgressDegQ: quantize(payload.moonPhaseProgressDeg, 2),

    dateText: payload.dateNumerology?.dateText || "",
    dateRowSum: payload.dateNumerology?.rowSum ?? null,
    dateFinalSum: payload.dateNumerology?.finalSum ?? null,
  });
}

module.exports = {
  createPortalClockSignature,
};