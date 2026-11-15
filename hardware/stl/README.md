# STL — parti stampabili dell'Astrolabio

**Cartella pronta: nessun STL è stato ancora caricato.** Puoi usare **Add file → Upload files** su GitHub, selezionando questa directory nel branch appropriato, oppure con `git add hardware/stl/`.

## Come organizzare le revisioni

- `rpi5-6p/v1/` — esempio di nome *soltanto* quando esiste un modello testato per questo hardware.
- `rpi5-7_8p/v1/` — possibile famiglia distinta.
- `rpi5-13_3p/v1/` — possibile famiglia distinta.

Nessuna di queste famiglie è dichiarata compatibile finché non vengono caricate e testate. Per ogni set aggiungere `README.md` con hardware supportato, dimensioni effettive, BOM, numero di pezzi, materiale, layer height, supporti, infill, orientamento, eventuale scala e test d'incastro. Preferire nomi `front-cover.stl`, `back-cover.stl`, `stand.stl`, `button.stl` *solo se esistono davvero*.

**Non unire STL di varianti incompatibili** e non modificare un `v1` già usato dagli utenti: creare `v2` e riportare il changelog. Una futura release dovrà associare chiaramente una revisione meccanica all'immagine microSD.

### Licenza

Il codice e gli STL possono avere licenze distinte. Prima di rendere pubblico il repository, decidere quale licenza open-hardware/Creative Commons appropriata attribuire ai propri progetti CAD/STL; non assumere che la licenza del software si applichi automaticamente a disegni e modelli. Verificare i diritti sui componenti di terzi.
