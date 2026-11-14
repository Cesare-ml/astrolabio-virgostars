import { generaPaginaFinale } from '../../genera-carta-astrale.js';

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const { DateTime } = require('luxon');
const { getPianetiCaseByNomiElCelesti } = require('../../../services/astrology/func.js');
const { NOMI_PIANETI } = require('../../../helpers/astro.helper.js');
const { getSizigia } = require('../../../helpers/sizigie.helper.js');
const { calcoloOrePlanetarie } = require('../../../services/astrology/func-ore-planetarie.js');

const { defaultOpzioniGrafico } = await import('../../../node-cache/grafici-astrologici/lib/models/opzioni-grafico.model.js');

function hasCoordinates(position) {
  return position?.lng != null && position?.lat != null;
}

export async function renderAstroLegacy(ctx) {
  const {
    SETTAGGI_CONFIG,
    TEMA_UTENTE,
    GRAFICO_CONFIG,
    EINK_CONFIG,
  } = ctx;

  const impostazioni = {
    temaUtente: TEMA_UTENTE,
    settaggi: SETTAGGI_CONFIG,
    modalita: GRAFICO_CONFIG.modalita,
  };

  const dataoraAdesso = DateTime.now()
    .setZone('utc')
    .toFormat('yyyy-MM-dd HH:mm:ss');

  const calcCase = true;
  const pianeti = NOMI_PIANETI;

  const inversioneInAustrale =
    impostazioni.settaggi?.inversione_in_australe ?? true;

  const posizioneAdesso = impostazioni.settaggi?.modalita_adesso_posizione?.citta;

  if (!hasCoordinates(posizioneAdesso)) {
    throw new Error('Posizione attuale mancante in settaggi.config.json');
  }

  const adessoRender = getPianetiCaseByNomiElCelesti(
    dataoraAdesso,
    posizioneAdesso.lng,
    posizioneAdesso.lat,
    pianeti,
    calcCase,
    inversioneInAustrale
  );

  const data = {
    modalita: impostazioni.modalita,
    settaggi: impostazioni.settaggi,
  };

  const opzioni = { ...defaultOpzioniGrafico };
  opzioni.settaggi = data.settaggi;

  switch (impostazioni.modalita) {
    case 'orologio': {
      data.radixRender = adessoRender;
      opzioni.mostraTransiti = false;
      break;
    }

    case 'radix+transiti': {
      if (impostazioni.temaUtente?.data && impostazioni.temaUtente?.ora) {
        const tzTema =
          impostazioni.temaUtente?.posizione?.citta?.tz ||
          posizioneAdesso.tz ||
          'UTC';

        const dtTemaUtente = DateTime.fromFormat(
          `${impostazioni.temaUtente.data} ${impostazioni.temaUtente.ora}`,
          'yyyy-MM-dd HH:mm:ss',
          { zone: tzTema }
        );

        const temaPosizione = impostazioni.temaUtente?.posizione?.citta;
        if (!hasCoordinates(temaPosizione)) {
          throw new Error('Posizione temaUtente mancante');
        }

        const temaUtenteRender = getPianetiCaseByNomiElCelesti(
          dtTemaUtente.setZone('utc').toFormat('yyyy-MM-dd HH:mm:ss'),
          temaPosizione.lng,
          temaPosizione.lat,
          pianeti,
          calcCase,
          inversioneInAustrale
        );

        data.radixRender = temaUtenteRender;
        data.transitiRender = adessoRender;
        opzioni.mostraTransiti = true;
      } else {
        data.radixRender = adessoRender;
        opzioni.mostraTransiti = false;
      }
      break;
    }

    case 'transiti+sizigia': {
      const dataoraSizigiaDiAdesso = getSizigia(dataoraAdesso);

      const sizigiaRender = getPianetiCaseByNomiElCelesti(
        dataoraSizigiaDiAdesso,
        posizioneAdesso.lng,
        posizioneAdesso.lat,
        pianeti,
        calcCase,
        inversioneInAustrale
      );

      data.radixRender = adessoRender;
      data.transitiRender = sizigiaRender;
      opzioni.mostraTransiti = true;
      break;
    }

    case 'ore-planetarie': {
      data.radixRender = adessoRender;
      data.radixRender.orePlanetarie = calcoloOrePlanetarie(
        dataoraAdesso,
        posizioneAdesso.lng,
        posizioneAdesso.lat
      );
      opzioni.mostraTransiti = false;
      break;
    }

    default: {
      data.radixRender = adessoRender;
      opzioni.mostraTransiti = false;
      break;
    }
  }

  const lavagna = {
    radixRender: data.radixRender,
    transitiRender: data.transitiRender,
    sinastriaRender: null,
  };

  const outPath = await generaPaginaFinale(opzioni, lavagna, EINK_CONFIG);

  return {
    outPath,
    changed: true,
  };
}
