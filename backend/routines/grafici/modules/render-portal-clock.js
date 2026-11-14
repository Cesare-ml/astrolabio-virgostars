import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const { DateTime } = require('luxon');

const {
  findActivePortal,
  pad2,
  getTimeParts,
  formatHHMM,
  findLastSecondPortal,
} = require('../../portal-clock/portal-time');

const { getAstroSnapshot } = require('../../portal-clock/astrology-adapter');
const { renderPortalClockImage } = require('../../portal-clock/portal-clock-image');

function reduceToSingleDigitOrMaster(n) {
  let value = Number(n);

  while (value > 9 && value !== 11 && value !== 22 && value !== 33) {
    value = String(value)
      .split('')
      .reduce((acc, ch) => acc + Number(ch), 0);
  }

  return value;
}

function buildDateNumerology(dt) {
  const dateText = dt.toFormat('dd/MM/yyyy');
  const rawDigits = `${dt.toFormat('dd')}${dt.toFormat('MM')}${dt.year}`
    .split('')
    .map(Number);

  const digits = rawDigits.filter((n) => n !== 0);
  const rowSum = digits.reduce((acc, n) => acc + n, 0);
  const finalSum = reduceToSingleDigitOrMaster(rowSum);

  return {
    dateText,
    digits,
    rowSum,
    finalSum,
  };
}

function formatRealTime(dt, hourFormat = 24) {
  const parts = getTimeParts(dt, hourFormat);
  return `${formatHHMM(parts.hours, parts.minutes)}:${pad2(parts.seconds)}${parts.suffix ? ` ${parts.suffix}` : ''}`;
}

function getPortalDefaults() {
  return {
    mode: 'both',
    hourFormat: 24,
    persistence: 'last',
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
}

export async function renderPortalClock(ctx) {
  const {
    SETTAGGI_CONFIG,
    EINK_CONFIG,
    CUSTOM_CONFIG,
  } = ctx;

  const defaults = getPortalDefaults();
  const config = {
    ...defaults,
    ...(CUSTOM_CONFIG || {}),
    timePortalTypes: {
      ...defaults.timePortalTypes,
      ...(CUSTOM_CONFIG?.timePortalTypes || {}),
    },
    datePortalTypes: {
      ...defaults.datePortalTypes,
      ...(CUSTOM_CONFIG?.datePortalTypes || {}),
    },
  };

  const posizione = SETTAGGI_CONFIG?.modalita_adesso_posizione?.citta;

  const timezone =
    CUSTOM_CONFIG?.timezone ||
    posizione?.tz ||
    'Europe/Rome';

  const lng =
    CUSTOM_CONFIG?.lng ??
    posizione?.lng;

  const lat =
    CUSTOM_CONFIG?.lat ??
    posizione?.lat;

  if (lng == null || lat == null) {
    throw new Error('Lat/Lng mancanti per renderPortalClock');
  }

  const nowTz = DateTime.now().setZone(timezone);
  const nowUtc = nowTz.toUTC();

  const portalMinute = findActivePortal(nowTz, {
    mode: config.mode,
    hourFormat: config.hourFormat,
    persistence: config.persistence,
  });

  const timeParts = getTimeParts(nowTz, config.hourFormat);

  const secondPortal = config.includeSeconds
    ? findLastSecondPortal(nowTz, config.hourFormat, config.timePortalTypes)
    : null;

  const dateNumerology = buildDateNumerology(nowTz);

  const astro = await getAstroSnapshot({
    dtUtc: nowUtc,
    dtLocal: nowTz,
    lng,
    lat,
  });

  let displayTime = portalMinute?.time || '--:--';
  let portalLabel = portalMinute?.label || null;
  let portalType = portalMinute?.type || null;

  if (secondPortal) {
    displayTime = `${secondPortal.time}, ${secondPortal.secondSuffix}`;
    portalLabel = secondPortal.primaryMatch?.label || portalLabel;
    portalType = secondPortal.primaryMatch?.type || portalType;
  }

  const state = {
    realTime: formatRealTime(nowTz, config.hourFormat),
    realDate: nowTz.toFormat('dd/MM/yyyy'),

    displayTime,
    portalLabel,
    portalType,

    currentSecond: timeParts.seconds,
    portalMinute,
    secondPortal,

    currentLocalHour: nowTz.hour,

    planetaryHourShort: astro?.planetaryHour?.short || '',
    dayRulerShort: astro?.dayRuler?.short || '',

    planetaryHourPlanet: astro?.planetaryHour?.planet || '',
    dayRulerPlanet: astro?.dayRuler?.planet || '',

    yearPlanet: astro?.planetaryYear?.planet || '',
    yearCyclePlanet: astro?.planetaryYear?.cycle || '',

    sunSignIndex: astro?.sun?.signIndex1to12 || null,
    moonSignIndex: astro?.moon?.signIndex1to12 || null,

    sunDegreeText: astro?.sun?.degreeText || '',
    moonDegreeText: astro?.moon?.degreeText || '',

    dateNumerology,
    moonPhaseProgressDeg: astro?.moonPhaseProgressDeg ?? null,

    planetaryClock: astro?.planetaryClock || null,
  };

  const imageResult = await renderPortalClockImage({
    state,
    EINK_CONFIG,
    SETTAGGI_CONFIG,
    CUSTOM_CONFIG: config,
  });

  return {
    outPath: imageResult?.outPath || null,
    changed: imageResult?.changed ?? true,
  };
}