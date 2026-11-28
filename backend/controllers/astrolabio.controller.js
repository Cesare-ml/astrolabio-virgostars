const fs = require("fs");
const path = require("path");
const express = require('express');
const { DateTime } = require('luxon');

var {
  getPianetiCase,
  getAscendenze,
  pianetiIDNome,
  nomeToIDElementoCeleste,
  getPianetiCaseByNomiElCelesti
} = require('../services/astrology/func.js');

const {ELEMENTI_CELESTI, NOMI_PIANETI} = require('../helpers/astro.helper.js');
const {getConfig,updateConfig} = require('../helpers/configs.helper.js');
const {getSizigia} = require('../helpers/sizigie.helper.js');



module.exports = () => {
  const router = express.Router();


  router.get('/', async (req, res) => {

    const settaggiConfig = getConfig('settaggi');
    const graficoConfig = getConfig('grafico');
    const temaUtenteConfig = getConfig('temaUtente');
    
    // Calcolo dataora adesso e render
    const dataoraAdesso = 
      DateTime.now()
        .setZone('utc') 
        .toFormat("yyyy-MM-dd HH:mm:ss")
    ;
    const calcCase = true;
    const pianeti = NOMI_PIANETI;

    console.log(dataoraAdesso)
    const adessoRender = getPianetiCaseByNomiElCelesti(
      dataoraAdesso,
      settaggiConfig.modalita_adesso_posizione.citta.lng,
      settaggiConfig.modalita_adesso_posizione.citta.lat,
      pianeti,
      calcCase,
      settaggiConfig.inversione_in_australe
    );

    // Calcolo sizigia adesso
    dataoraSizigiaDiAdesso = getSizigia(dataoraAdesso);
    const sizigiaRender = getPianetiCaseByNomiElCelesti(
      dataoraSizigiaDiAdesso,
      settaggiConfig.modalita_adesso_posizione.citta.lng,
      settaggiConfig.modalita_adesso_posizione.citta.lat,
      pianeti,
      calcCase,
      settaggiConfig.inversione_in_australe
    );

    //temaUtente render
    let temaUtenteRender = null;
    if(temaUtenteConfig 
      && temaUtenteConfig.data
      && temaUtenteConfig.ora
      && temaUtenteConfig?.posizione?.citta?.lng
      && temaUtenteConfig?.posizione?.citta?.lat
    ) {
      temaUtenteRender = getPianetiCaseByNomiElCelesti(
        temaUtenteConfig.data + ' ' + temaUtenteConfig.ora,
        temaUtenteConfig.posizione.citta.lng,
        temaUtenteConfig.posizione.citta.lat,
        pianeti,
        calcCase,
        settaggiConfig.inversione_in_australe
      );
    }
    var data = {};
    data.config = {
      settaggi: settaggiConfig,
      grafico: graficoConfig,
      temaUtente: temaUtenteConfig,
    };
    data.renders = {
      adesso: {
        dataora: dataoraAdesso,
        render: adessoRender
      },
      sizigia: {
        dataora: dataoraSizigiaDiAdesso,
        render: sizigiaRender
      },
      temaUtente: {
        tema: temaUtenteConfig,
        render: temaUtenteRender,
      }
    };
    switch(graficoConfig.modalita) {
      case 'orologio': 
        data.radixRender = adessoRender;
        break;
      case 'orologio+sizigia': 
        data.radixRender = adessoRender;
        data.transitiRender = sizigiaRender;
        break;
      case 'radix+transiti':
        data.radixRender = temaUtenteRender;
        data.transitiRender = adessoRender;
        break;
    }
    
    return res.json(data);
  });

  router.post('/config', (req, res) => {
    try {
      const { settaggi, grafico, temaUtente } = req.body;

      // Validazione minima
      if (
        typeof settaggi !== "object" ||
        typeof grafico !== "object" ||
        typeof temaUtente !== "object"
      ) {
        return res.status(400).json({ ok: false, error: "Body non valido" });
      }

      // Sovrascrive completamente i file
      updateConfig('settaggi', settaggi);
      updateConfig('grafico', grafico);
      updateConfig('temaUtente', temaUtente);

      return res.json({ ok: true });

    } catch (err) {
      console.error("Errore POST /config:", err);
      return res.status(500).json({ ok: false, error: "Errore interno server" });
    }
  });

  return router;
}