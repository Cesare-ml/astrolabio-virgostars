import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const { DateTime } = require('luxon');

const { getAstroSnapshot } = require('../../portal-clock/astrology-adapter');
const { renderAngelicClockImage } = require('../../angelic-clock/angelic-clock-image');
const {
  get72AngelByLongitude,
  mapPlanetToArchangel,
} = require('../../angelic-clock/angelic-mappings');

export async function renderAngelicClock(ctx) {
  const {
    SETTAGGI_CONFIG,
    EINK_CONFIG,
    CUSTOM_CONFIG,
  } = ctx;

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
    throw new Error('Lat/Lng mancanti per renderAngelicClock');
  }

  const nowTz = DateTime.now().setZone(timezone);
  const nowUtc = nowTz.toUTC();

  const astro = await getAstroSnapshot({
    dtUtc: nowUtc,
    dtLocal: nowTz,
    lng,
    lat,
  });

  const dayAngel = get72AngelByLongitude(astro?.sun?.longitude);
  const currentHourArchangel = mapPlanetToArchangel(
    astro?.planetaryHour?.planet || ''
  );

  const state = {
    planetaryClock: astro?.planetaryClock || null,
    dayAngel,
    currentHourArchangel,
  };

  const imageResult = await renderAngelicClockImage({
    state,
    EINK_CONFIG,
    SETTAGGI_CONFIG,
    CUSTOM_CONFIG,
  });

  return {
    outPath: imageResult?.outPath || null,
    changed: imageResult?.changed ?? true,
  };
}