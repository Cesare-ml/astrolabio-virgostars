"use strict";

function createAngelicClockSignature(payload) {
  return JSON.stringify({
    dayAngelName: payload.dayAngelName || "",
    dayAngelHebrew: payload.dayAngelHebrew || "",
    dayAngelPsalm: payload.dayAngelPsalm || "",

    currentHourArchangelFull: payload.currentHourArchangelFull || "",
    currentHourArchangelShort: payload.currentHourArchangelShort || "",

    sectors: Array.isArray(payload.dialSectors)
      ? payload.dialSectors.map((sector) => ({
          startAngle: sector.startAngle,
          endAngle: sector.endAngle,
          archangelShort: sector.archangelShort || "",
          isCurrent: sector.isCurrent === true,
          isSunriseStart: sector.isSunriseStart === true,
          isSunsetStart: sector.isSunsetStart === true,
        }))
      : [],
  });
}

module.exports = {
  createAngelicClockSignature,
};