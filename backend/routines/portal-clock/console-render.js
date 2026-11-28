"use strict";

function renderConsole(state, config) {
  console.clear();

  console.log("OROLOGIO DEI PORTALI");
  console.log("====================");
  console.log("");

  console.log(`Ora reale:        ${state.realTime}`);
  console.log(`Data reale:       ${state.realDate}`);
  console.log(`Timezone:         ${config.timezone}`);
  console.log(`Formato:          ${config.hourFormat}h`);
  console.log(`Modalità:         ${config.mode}`);
  console.log(`Persistenza:      ${config.persistence}`);
  console.log(`Secondi portale:  ${config.includeSeconds ? "attivi" : "disattivi"}`);
  console.log("");

  console.log("DISPLAY");
  console.log("-------");
  console.log(state.displayTime);
  if (state.planetaryHourShort) console.log(state.planetaryHourShort);
  if (state.dayRulerShort) console.log(state.dayRulerShort);
  console.log("");

  console.log("DETTAGLIO");
  console.log("---------");
  console.log(`Portale:          ${state.portalLabel || "-"}`);
  console.log(`Tipo:             ${state.portalType || "-"}`);
  console.log(`Data portale:     ${state.lastDatePortal?.date || "-"}`);
  console.log(`Sole:             ${state.sunDisplay || "-"}`);
  console.log(`Luna:             ${state.moonDisplay || "-"}`);
  console.log("");
}

module.exports = {
  renderConsole,
};