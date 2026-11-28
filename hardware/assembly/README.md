# Guida di montaggio — da completare con il primo set di STL

La procedura finale dipende dai modelli effettivamente testati. Non utilizzare questa pagina come schema di cablaggio.

1. Scegli la **variante di hardware** esatta dalla distinta `../bom.csv` (Pi, display/controller, RTC, alimentatore e pulsante).
2. Scarica gli STL della stessa variante/revisione, verifica quote, tolleranze e ventilazione, quindi stampa un prototipo.
3. Monta il Raspberry e il pannello seguendo **i manuali dei rispettivi produttori**: documentare foto, connettori, isolanti, cavi e fissaggi prima di pubblicare istruzioni.
4. Scrivi sulla microSD l'immagine preparata per lo stesso modello di Raspberry. Vedi `../../docs/BOOTABLE_IMAGE.md`.
5. Configura rete, luogo/fuso, display e VCOM **specifico del pannello**; non utilizzare parametri VCOM generici.
6. Esegui la checklist di primo avvio: UI locale, servizi, grafico, display, RTC, Wi-Fi, pulsante, aggiornamento/rollback.

**Da allegare per ogni modello:** foto reali, schema elettrico revisionato, elenco viti/distanziatori, dimensioni e procedura di smontaggio senza danneggiare il pannello.
