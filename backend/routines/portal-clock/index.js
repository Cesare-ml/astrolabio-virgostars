"use strict";

const { DateTime } = require("luxon");
const { findActivePortal,  pad2 , getTimeParts, formatHHMM, classifyPortalWithSeconds, findLastSecondPortal } = require("./portal-time");
const { getAstroSnapshot } = require("./astrology-adapter");
const { renderConsole } = require("./console-render");
//const { classifyDatePortals, findLastDatePortal } = require("./portal-date");
const { renderPortalClockImage } = require("./portal-clock-image");


const {getConfig} = require('../../helpers/configs.helper.js');

const CONFIG = {
    mode: "both",
    hourFormat: 24,
    persistence: "last",
    refreshMs: 1000,
    lng: 11.2558,
    lat: 43.7696,
    timezone: "Europe/Rome",

    includeSeconds: false,
    datePortalsEnabled: true,

    timePortalTypes: {
      double: true,
      palindrome: false,
      fullPalindromeWithSeconds: false,
      tripleDoubleWithSeconds: false,
    },

    datePortalTypes: {
      dayMonthEqual: true,
      dayMonthMirror: true,
      fullDatePalindrome: true,
      strongDateRepetition: true,
    },
};

function sumDigitsOfString(value) {
  return String(value)
    .replace(/\D/g, "")
    .split("")
    .reduce((acc, ch) => acc + Number(ch), 0);
}

function reduceToSingleDigitOrMaster(n) {
  let value = Number(n);

  while (value > 9 && value !== 11 && value !== 22 && value !== 33) {
    value = String(value)
      .split("")
      .reduce((acc, ch) => acc + Number(ch), 0);
  }

  return value;
}

function buildDateNumerology(dt) {
  const dateText = dt.toFormat("dd/MM/yyyy");
  const rawDigits = `${dt.toFormat("dd")}${dt.toFormat("MM")}${dt.year}`
    .split("")
    .map(Number);

  const digits = rawDigits.filter(n => n !== 0);

  const rowSum = digits.reduce((acc, n) => acc + n, 0);
  const finalSum = reduceToSingleDigitOrMaster(rowSum);

  return {
    dateText,
    digits,
    rowSum,
    finalSum,
  };
}

function getNowInTimezone() {
  return DateTime.now().setZone(CONFIG.timezone);
}

function formatRealTime(dt, hourFormat = 24) {
  const parts = getTimeParts(dt, hourFormat);
  return `${formatHHMM(parts.hours, parts.minutes)}:${pad2(parts.seconds)}${parts.suffix ? ` ${parts.suffix}` : ""}`;
}

async function tick() {
  const nowTz = getNowInTimezone();
  const nowUtc = nowTz.toUTC();

  const portalMinute = findActivePortal(nowTz, {
    mode: CONFIG.mode,
    hourFormat: CONFIG.hourFormat,
    persistence: CONFIG.persistence,
  });

  const timeParts = getTimeParts(nowTz, CONFIG.hourFormat);

  const secondPortal = CONFIG.includeSeconds
    ? findLastSecondPortal(
        nowTz,
        CONFIG.hourFormat,
        CONFIG.timePortalTypes
      )
    : null;

    /*
  const dateMatchesToday = CONFIG.datePortalsEnabled
    ? classifyDatePortals(nowTz, CONFIG.datePortalTypes)
    : [];

  const lastDatePortal = CONFIG.datePortalsEnabled
    ? findLastDatePortal(nowTz, CONFIG.datePortalTypes)
    : null;
*/
  const dateNumerology = buildDateNumerology(nowTz);

  const astro = await getAstroSnapshot({
    dtUtc: nowUtc,
    dtLocal: nowTz,
    lng: CONFIG.lng,
    lat: CONFIG.lat,
  });

  let displayTime = portalMinute?.time || "--:--";
  let portalLabel = portalMinute?.label || null;
  let portalType = portalMinute?.type || null;

  if (secondPortal) {
    displayTime = `${secondPortal.time}, ${secondPortal.secondSuffix}`;
    portalLabel = secondPortal.primaryMatch?.label || portalLabel;
    portalType = secondPortal.primaryMatch?.type || portalType;
  }

  const state = {
    realTime: formatRealTime(nowTz, CONFIG.hourFormat),
    realDate: nowTz.toFormat("dd/MM/yyyy"),

    displayTime,
    portalLabel,
    portalType,

    currentSecond: timeParts.seconds,
    portalMinute,
    secondPortal,

    currentLocalHour: nowTz.hour,

    planetaryHourShort: astro?.planetaryHour?.short || "",
    dayRulerShort: astro?.dayRuler?.short || "",

    planetaryHourPlanet: astro?.planetaryHour?.planet || "",
    dayRulerPlanet: astro?.dayRuler?.planet || "",

    yearPlanet: astro?.planetaryYear?.planet || "",
    yearCyclePlanet: astro?.planetaryYear?.cycle || "",

    sunSignIndex: astro?.sun?.signIndex1to12 || null,
    moonSignIndex: astro?.moon?.signIndex1to12 || null,

    sunDegreeText: astro?.sun?.degreeText || "",
    moonDegreeText: astro?.moon?.degreeText || "",

    dateNumerology,
    moonPhaseProgressDeg: astro?.moonPhaseProgressDeg ?? null,

    planetaryClock: astro?.planetaryClock || null,
  };

  //renderConsole(state, CONFIG);

  const EINK_CONFIG = getConfig('eink');
  const SETTAGGI_CONFIG = getConfig('settaggi');
  
  const imageResult = await renderPortalClockImage({
    state,
    EINK_CONFIG,
    SETTAGGI_CONFIG
  });

  if (imageResult?.changed) {
    console.log("Immagine generata:", imageResult.outPath);
  }
}

async function main() {
  await tick();

  setInterval(async () => {
    try {
      await tick();
    } catch (err) {
      console.clear();
      console.error("Errore tick orologio portali:");
      console.error(err);
    }
  }, CONFIG.refreshMs);
}

main().catch(console.error);