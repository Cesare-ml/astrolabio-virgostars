"use strict";

const { DateTime } = require("luxon");

const { calcoloOrePlanetarie } = require("../../services/astrology/func-ore-planetarie.js");
const { getPianetiCaseByNomiElCelesti } = require("../../services/astrology/func.js");
const {getPlanetaryYear} = require("../../services/astrology/planetary-year.js");

const {
  NOMI_PIANETI_IT,
  SEGNI_ZODIACALI_IT,
  getPlanetSymbol,
} = require("../../helpers/astro.helper.js");

function longitudeToSignIndex1to12(longitude) {
  if (typeof longitude !== "number" || Number.isNaN(longitude)) return null;
  return Math.floor((((longitude % 360) + 360) % 360) / 30) + 1;
}

function longitudeToSignIndex(longitude) {
  if (typeof longitude !== "number" || Number.isNaN(longitude)) return null;
  return Math.floor((((longitude % 360) + 360) % 360) / 30);
}

function longitudeToSignNameIt(longitude) {
  const index = longitudeToSignIndex(longitude);
  if (index == null) return null;
  return SEGNI_ZODIACALI_IT[index] || null;
}

function normalizeUtcString(dtUtc) {
  return dtUtc.setZone("utc").startOf("second").toFormat("yyyy-MM-dd HH:mm:ss");
}

function longitudeToSignDegree(longitude) {
  if (typeof longitude !== "number" || Number.isNaN(longitude)) return null;
  const normalized = (((longitude % 360) + 360) % 360);
  return normalized % 30;
}

function formatDegreeInSign(longitude) {
  const degree = longitudeToSignDegree(longitude);
  if (degree == null) return null;
  return `${Math.floor(degree)}°`;
}
function formatUtcSql(dt) {
  return dt.setZone("utc").toFormat("yyyy-MM-dd HH:mm:ss");
}

function formatLocalShortFromUtcSql(sqlUtc, dtLocal) {
  const local = localDateTimeFromUtcSql(sqlUtc, dtLocal);
  if (!local) return "";
  return local.toFormat("H:mm");
}

function buildPlanetaryHoursForDial(orePlanetarieResult, dtUtc, dtLocal) {
  const diurne = Array.isArray(orePlanetarieResult?.dh?.diurne)
    ? orePlanetarieResult.dh.diurne
    : [];

  const notturne = Array.isArray(orePlanetarieResult?.dh?.notturne)
    ? orePlanetarieResult.dh.notturne
    : [];

  const alba = orePlanetarieResult?.alba || "";
  const tramonto = orePlanetarieResult?.tramonto || "";

  const rows = [...diurne, ...notturne]
    .filter((row) => row?.dataora && row?.pianeta)
    .map((row) => ({
      dataora: row.dataora,
      pianeta: row.pianeta,
      symbol: getPlanetSymbol(row.pianeta),
      localSecondsOfDay: localSecondsOfDayFromUtcSql(row.dataora, dtLocal),
      localShort: formatLocalShortFromUtcSql(row.dataora, dtLocal),
      isCurrent: false,
      isSunriseStart: row.dataora === alba,
      isSunsetStart: row.dataora === tramonto,
    }))
    .filter((row) => Number.isFinite(row.localSecondsOfDay))
    .sort((a, b) => a.localSecondsOfDay - b.localSecondsOfDay);

  const nowSeconds =
    dtLocal.hour * 3600 +
    dtLocal.minute * 60 +
    dtLocal.second;

  for (let i = 0; i < rows.length; i += 1) {
    const start = rows[i].localSecondsOfDay;
    const end = i + 1 < rows.length
      ? rows[i + 1].localSecondsOfDay
      : rows[0].localSecondsOfDay;

    const inside = end > start
      ? nowSeconds >= start && nowSeconds < end
      : nowSeconds >= start || nowSeconds < end;

    if (inside) {
      rows[i].isCurrent = true;
      break;
    }
  }

  return rows;
}

function localDateTimeFromUtcSql(sqlUtc, dtLocal) {
  if (!sqlUtc) return null;

  const dtUtc = DateTime.fromFormat(sqlUtc, "yyyy-MM-dd HH:mm:ss", {
    zone: "utc",
  });

  if (!dtUtc.isValid) return null;

  return dtUtc.setZone(dtLocal.zoneName);
}

function localSecondsOfDayFromUtcSql(sqlUtc, dtLocal) {
  const local = localDateTimeFromUtcSql(sqlUtc, dtLocal);
  if (!local) return null;

  return local.hour * 3600 + local.minute * 60 + local.second;
}

function formatLocalShortFromUtcSql(sqlUtc, dtLocal) {
  const local = localDateTimeFromUtcSql(sqlUtc, dtLocal);
  if (!local) return "";
  return local.toFormat("H:mm");
}

function enrichPlanetaryHourRow(row, dtLocal, extra = {}) {
  const dtUtc = DateTime.fromFormat(row.dataora, "yyyy-MM-dd HH:mm:ss", {
    zone: "utc",
  });

  return {
    dataora: row.dataora,
    pianeta: row.pianeta,
    symbol: getPlanetSymbol(row.pianeta),
    utcMillis: dtUtc.isValid ? dtUtc.toMillis() : null,
    localSecondsOfDay: localSecondsOfDayFromUtcSql(row.dataora, dtLocal),
    localShort: formatLocalShortFromUtcSql(row.dataora, dtLocal),
    isCurrent: false,
    isSunriseStart: false,
    isSunsetStart: false,
    ...extra,
  };
}
function buildPlanetaryHoursForDial(prevCycle, todayCycle, nextCycle, dtUtc, dtLocal) {
  const prevDiurne = Array.isArray(prevCycle?.dh?.diurne) ? prevCycle.dh.diurne : [];
  const prevNotturne = Array.isArray(prevCycle?.dh?.notturne) ? prevCycle.dh.notturne : [];

  const todayDiurne = Array.isArray(todayCycle?.dh?.diurne) ? todayCycle.dh.diurne : [];
  const todayNotturne = Array.isArray(todayCycle?.dh?.notturne) ? todayCycle.dh.notturne : [];

  const nextDiurne = Array.isArray(nextCycle?.dh?.diurne) ? nextCycle.dh.diurne : [];
  const nextNotturne = Array.isArray(nextCycle?.dh?.notturne) ? nextCycle.dh.notturne : [];

  const rows = [
    ...prevDiurne.map((row) =>
      enrichPlanetaryHourRow(row, dtLocal, {
        isSunriseStart: row.dataora === prevCycle?.alba,
        isSunsetStart: row.dataora === prevCycle?.tramonto,
      })
    ),
    ...prevNotturne.map((row) =>
      enrichPlanetaryHourRow(row, dtLocal, {
        isSunriseStart: false,
        isSunsetStart: row.dataora === prevCycle?.tramonto,
      })
    ),

    ...todayDiurne.map((row) =>
      enrichPlanetaryHourRow(row, dtLocal, {
        isSunriseStart: row.dataora === todayCycle?.alba,
        isSunsetStart: row.dataora === todayCycle?.tramonto,
      })
    ),
    ...todayNotturne.map((row) =>
      enrichPlanetaryHourRow(row, dtLocal, {
        isSunriseStart: false,
        isSunsetStart: row.dataora === todayCycle?.tramonto,
      })
    ),

    ...nextDiurne.map((row) =>
      enrichPlanetaryHourRow(row, dtLocal, {
        isSunriseStart: row.dataora === nextCycle?.alba,
        isSunsetStart: row.dataora === nextCycle?.tramonto,
      })
    ),
    ...nextNotturne.map((row) =>
      enrichPlanetaryHourRow(row, dtLocal, {
        isSunriseStart: false,
        isSunsetStart: row.dataora === nextCycle?.tramonto,
      })
    ),
  ]
    .filter(
      (row) =>
        Number.isFinite(row.utcMillis) &&
        Number.isFinite(row.localSecondsOfDay)
    )
    .sort((a, b) => a.utcMillis - b.utcMillis);

  const nowMillis = dtUtc.toMillis();

  for (let i = 0; i < rows.length; i += 1) {
    const start = rows[i].utcMillis;
    const end = i + 1 < rows.length ? rows[i + 1].utcMillis : start + 3600 * 1000;

    if (nowMillis >= start && nowMillis < end) {
      rows[i].isCurrent = true;
      break;
    }
  }

  return rows;
}

function getCurrentPlanetaryHour(orePlanetarieResult, nowUtcString) {
  const allHours = [
    ...(orePlanetarieResult?.dh?.diurne || []),
    ...(orePlanetarieResult?.dh?.notturne || []),
  ];

  if (!allHours.length) return null;

  const now = DateTime.fromFormat(nowUtcString, "yyyy-MM-dd HH:mm:ss", { zone: "utc" });

  let current = null;

  for (let i = 0; i < allHours.length; i += 1) {
    const start = DateTime.fromFormat(allHours[i].dataora, "yyyy-MM-dd HH:mm:ss", { zone: "utc" });
    const nextRaw =
      i + 1 < allHours.length ? allHours[i + 1].dataora : orePlanetarieResult?.albaSucc;

    const end = nextRaw
      ? DateTime.fromFormat(nextRaw, "yyyy-MM-dd HH:mm:ss", { zone: "utc" })
      : null;

    if (now >= start && (!end || now < end)) {
      current = allHours[i];
      break;
    }
  }

  if (!current) return null;

  return {
    planet: current.pianeta,
    planetIt: NOMI_PIANETI_IT[current.pianeta] || current.pianeta,
    symbol: getPlanetSymbol(current.pianeta),
    short: `${getPlanetSymbol(current.pianeta)}h`,
    start: current.dataora,
  };
}

function getAstrologicalDayRuler(prevCycle, todayCycle, dtUtc) {
  const albaToday = todayCycle?.alba
    ? DateTime.fromFormat(todayCycle.alba, "yyyy-MM-dd HH:mm:ss", { zone: "utc" })
    : null;

  const sourceCycle =
    albaToday && albaToday.isValid && dtUtc < albaToday
      ? prevCycle
      : todayCycle;

  const firstDayHour = sourceCycle?.dh?.diurne?.[0];
  if (!firstDayHour?.pianeta) return null;

  const planet = firstDayHour.pianeta;

  return {
    planet,
    planetIt: NOMI_PIANETI_IT[planet] || planet,
    symbol: getPlanetSymbol(planet),
    short: `${getPlanetSymbol(planet)}d`,
    start: firstDayHour.dataora,
  };
}

function normalize360(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return ((n % 360) + 360) % 360;
}

function getMoonPhaseProgressDeg(sunLongitude, moonLongitude) {
  const sun = normalize360(sunLongitude);
  const moon = normalize360(moonLongitude);

  if (sun == null || moon == null) return null;

  // distanza zodiacale dal Sole alla Luna
  // 0 = Luna nuova, 180 = piena, 270 = ultimo quarto, ecc.
  return normalize360(moon - sun);
}

async function getAstroSnapshot({ dtUtc, dtLocal, lng, lat }) {
  const datetime = normalizeUtcString(dtUtc);

  const dtPrev = dtUtc.minus({ days: 1 });
  const dtNext = dtUtc.plus({ days: 1 });

  const prevDatetime = normalizeUtcString(dtPrev);
  const nextDatetime = normalizeUtcString(dtNext);

  const orePrev = calcoloOrePlanetarie(prevDatetime, lng, lat);
  const oreToday = calcoloOrePlanetarie(datetime, lng, lat);
  const oreNext = calcoloOrePlanetarie(nextDatetime, lng, lat);

  const currentHour = getCurrentPlanetaryHour(oreToday, datetime);
  const dayRuler = getAstrologicalDayRuler(orePrev, oreToday, dtUtc);

  const soleLuna = getPianetiCaseByNomiElCelesti(
    datetime,
    lng,
    lat,
    ["Sun", "Moon"],
    true,
    true
  );

  const sunLongitude = soleLuna?.planets?.Sun?.longitude ?? null;
  const moonLongitude = soleLuna?.planets?.Moon?.longitude ?? null;
  const moonPhaseProgressDeg = getMoonPhaseProgressDeg(sunLongitude, moonLongitude);

  const planetaryYear = getPlanetaryYear(dtUtc.year,dtUtc.month,dtUtc.day,sunLongitude);
  
  return {
    datetime,
    planetaryHour: currentHour,
    dayRuler,
    planetaryYear,
    moonPhaseProgressDeg,

    planetaryClock: {
      nowUtc: datetime,
      alba: oreToday?.alba || "",
      tramonto: oreToday?.tramonto || "",
      albaSucc: oreToday?.albaSucc || "",
      albaLocalShort: formatLocalShortFromUtcSql(oreToday?.albaSucc || oreToday?.alba, dtLocal),
      tramontoLocalShort: formatLocalShortFromUtcSql(oreToday?.tramonto, dtLocal),
      hours: buildPlanetaryHoursForDial(orePrev, oreToday, oreNext, dtUtc, dtLocal),
    },

    sun: {
      longitude: sunLongitude,
      sign: longitudeToSignNameIt(sunLongitude),
      signIndex1to12: longitudeToSignIndex1to12(sunLongitude),
      degree: longitudeToSignDegree(sunLongitude),
      degreeText: formatDegreeInSign(sunLongitude),
      symbol: getPlanetSymbol("Sun"),
      planetIt: NOMI_PIANETI_IT.Sun,
    },

    moon: {
      longitude: moonLongitude,
      sign: longitudeToSignNameIt(moonLongitude),
      signIndex1to12: longitudeToSignIndex1to12(moonLongitude),
      degree: longitudeToSignDegree(moonLongitude),
      degreeText: formatDegreeInSign(moonLongitude),
      symbol: getPlanetSymbol("Moon"),
      planetIt: NOMI_PIANETI_IT.Moon,
    },
  };
}


module.exports = {
  getAstroSnapshot, buildPlanetaryHoursForDial
};