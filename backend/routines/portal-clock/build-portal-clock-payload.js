"use strict";

const { buildPlanetaryDialSectors } = require("./build-planetary-dial-sectors");

function pad2(n) {
  return String(Number(n)).padStart(2, "0");
}

function planetAssetRef(planetNameEn) {
  if (!planetNameEn) return "";
  return `img/simboli-bianchi/elementi-celesti/${planetNameEn}.png`;
}

function signAssetRef(signIndex1to12) {
  const n = Number(signIndex1to12);
  if (!Number.isInteger(n) || n < 1 || n > 12) return "";
  return `img/simboli-bianchi/segni/${pad2(n)}.png`;
}

function buildPortalClockPayload(state) {
  const rawHours = (state.planetaryClock?.hours || []).map((row) => ({
    dataora: row.dataora,
    pianeta: row.pianeta,
    localShort: row.localShort,
    localHms: row.localHms,
    planetAsset: planetAssetRef(row.pianeta),
    isCurrent: row.isCurrent === true,
    isSunriseStart: row.isSunriseStart === true,
    isSunsetStart: row.isSunsetStart === true,
  }));/*
console.log(
  "rawHours",
  rawHours.map((row) => ({
    dataora: row.dataora,
    pianeta: row.pianeta,
    localSecondsOfDay: row.localSecondsOfDay,
    localShort: row.localShort,
    isCurrent: row.isCurrent,
    isSunriseStart: row.isSunriseStart,
    isSunsetStart: row.isSunsetStart,
  }))
);*//*
console.log(
  "validHours preview",
  rawHours.filter(
    (row) =>
      Number.isFinite(row.localSecondsOfDay) &&
      typeof row.localShort === "string"
  ).length
);*/
  const dialSectors = buildPlanetaryDialSectors(rawHours);/*
console.log(
  "dialSectors",
  dialSectors.map((s) => ({
    label: s.labelText,
    start: Math.round(s.startAngle * 10) / 10,
    end: Math.round(s.endAngle * 10) / 10,
    mid: Math.round(s.midAngle * 10) / 10,
    current: s.isCurrent,
    sunrise: s.isSunriseStart,
    sunset: s.isSunsetStart,
  }))
);*/
  return {
    displayTime: state.displayTime || "--:--",

    planetaryHourMode: state.planetaryHourShort ? "h" : "",
    dayRulerMode: state.dayRulerShort ? "d" : "",
    yearRulerMode: state.yearPlanet ? "y" : "",

    planetaryHourAsset: planetAssetRef(state.planetaryHourPlanet),
    dayRulerAsset: planetAssetRef(state.dayRulerPlanet),

    yearPlanetAsset: planetAssetRef(state.yearPlanet),
    yearCyclePlanetAsset: planetAssetRef(state.yearCyclePlanet),

    sunPlanetAsset: planetAssetRef("Sun"),
    moonPlanetAsset: planetAssetRef("Moon"),

    sunSignAsset: signAssetRef(state.sunSignIndex),
    moonSignAsset: signAssetRef(state.moonSignIndex),

    sunDegreeText: state.sunDegreeText || "",
    moonDegreeText: state.moonDegreeText || "",

    moonPhaseProgressDeg: Number.isFinite(state.moonPhaseProgressDeg)
      ? state.moonPhaseProgressDeg
      : 0,

    dateNumerology: state.dateNumerology || "",

    currentPlanetAsset: planetAssetRef(state.planetaryHourPlanet),

    dialSectors,
  };
}

module.exports = {
  buildPortalClockPayload,
};