"use strict";

const { buildPlanetaryDialSectors } = require("../portal-clock/build-planetary-dial-sectors");
const { mapPlanetToArchangel } = require("./angelic-mappings");

function buildAngelicClockPayload(state) {
  const rawHours = (state.planetaryClock?.hours || []).map((row) => {
    const arch = mapPlanetToArchangel(row.pianeta);

    return {
      dataora: row.dataora,
      pianeta: row.pianeta,
      localShort: row.localShort,
      localHms: row.localHms,
      planetAsset: "__keep__", // workaround per il builder esistente
      isCurrent: row.isCurrent === true,
      isSunriseStart: row.isSunriseStart === true,
      isSunsetStart: row.isSunsetStart === true,

      archangelFull: arch?.full || row.pianeta || "",
      archangelShort: arch?.short || row.pianeta || "",
      archangelPlanetSymbol: arch?.symbol || "",
    };
  });

  const dialSectors = buildPlanetaryDialSectors(rawHours).map((sector) => ({
    ...sector,
    labelText: sector.localShort || "",
  }));

  return {
    dayAngelName: (state.dayAngel?.name || "").toUpperCase(),
    dayAngelHebrew: state.dayAngel?.hebrew || "",
    dayAngelPsalm: state.dayAngel?.psalm || "",

    currentHourArchangelFull: state.currentHourArchangel?.full || "",
    currentHourArchangelShort: state.currentHourArchangel?.short || "",
    currentHourArchangelSymbol: state.currentHourArchangel?.symbol || "",
    currentHourClockSymbol: "◷",

    dialSectors,
  };
}

module.exports = {
  buildAngelicClockPayload,
};