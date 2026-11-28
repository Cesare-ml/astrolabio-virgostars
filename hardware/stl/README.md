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

## File STL grandi (GitHub Desktop)

GitHub **blocca il normale push** di file Git sopra i 100 MiB. Tutti i file `.stl` vengono ora gestiti con Git LFS tramite `/.gitattributes` (non basta aggiungere i file allo stage).

**Prima di fare il commit dei 10 STL locali**:

1. In GitHub Desktop scegli `Repository > Open in Terminal` e verifica di essere sul branch `migration/extract-core-from-virgo-stars`.
2. Se hai solo modifiche STL locali e nessun commit locale in uscita, usa `Fetch origin` / `Pull origin` per ricevere `.gitattributes`. Se Git segnala conflitti, **non forzare né eliminare i file STL**: salva una copia locale e risolvi prima il pull.
3. Nel terminale del repository esegui:

```powershell
git lfs install
git check-attr filter -- "hardware/stl/astrolabio-6p-scocca.stl"
git add -A -- hardware/stl
git add --renormalize -- hardware/stl
git lfs ls-files
```

`git check-attr` deve riportare `filter: lfs` per i file `.stl`. `git lfs ls-files` deve elencare gli STL aggiunti; se non succede, **non fare commit/push** finché la conversione non è stata corretta. GitHub Desktop può quindi eseguire Commit e Push normalmente.

Se hai **già committato** STL superiori a 100 MiB nel normale Git, aggiungere `.gitattributes` non ripulisce la storia: interrompi il push e migra il commit con una procedura separata, senza riscrivere rami condivisi alla cieca.

### Costi e distribuzione pubblica

GitHub Free/Pro (alla verifica del 15/11/2026): 10 GiB di storage e 10 GiB di download LFS inclusi, con possibili costi/blocchi superata la quota. Gli STL di parecchie centinaia di MB e molti download pubblici possono consumare la banda. Per i pacchetti destinati alla stampa conviene **anche** allegare uno ZIP della versione verificata a una GitHub Release (singolo asset <2 GiB) o caricarlo su R2, lasciando i sorgenti CAD/versionamento in LFS. Non caricare 32 GB di immagini SD in LFS.

Eventuali file CAD originali `.step`, `.3mf`, `.blend` non vengono automaticamente gestiti con LFS da queste regole: valutarne dimensione e diritti prima dell'aggiunta. LFS e i download di release sono meccanismi distinti.
