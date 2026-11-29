# File STL >100 MB e immagini Raspberry Pi da 32 GB

## Decisione tecnica (15 novembre 2026)

- **Git normale:** codice e documentazione.
- **Git LFS:** tutti gli STL nel repository, tramite `.gitattributes`. Git LFS gestisce binari come oggetti esterni con piccoli puntatori Git.
- **GitHub Releases:** ZIP STL per release (ogni asset <2 GiB), se si vuole ridurre il consumo LFS per chi scarica solo i pezzi.
- **Cloudflare R2 (opzione da valutare, non destinazione definitiva):** immagini Raspberry Pi `.img.xz` più grandi di 2 GiB, con **multipart upload** tramite `rclone`, checksum SHA-256 e un eventuale dominio pubblico dedicato.
- Mai committare `.iso`, `.img` o `.img.xz` nel repository e mai versionare chiavi Cloudflare.

## Sblocco degli STL già visibili in GitHub Desktop

Non cliccare **Commit anyway** nella finestra "Files too large". Apri il terminale da GitHub Desktop, fai Fetch/Pull della branch per ricevere `.gitattributes` e poi:

```powershell
git lfs install
git add -A -- hardware/stl
git add --renormalize -- hardware/stl
git lfs ls-files
```

Assicurati che i 10 STL compaiano nella lista LFS prima del commit/push. Se la branch locale ha già commit non caricati, evita di forzare il pull senza prima esaminare `git status` e il grafico dei commit. Le modifiche remote a `.gitattributes` sono già su `main`; i file STL restano sul computer fino al tuo push.

GitHub Free/Pro: limite per singolo file LFS 2 GB e quota inclusa 10 GiB storage / 10 GiB banda per mese (dati della documentazione GitHub verificati al 15/11/2026). I download molto popolari possono esaurire rapidamente la banda; è utile pubblicare i pezzi per stampa anche in ZIP via release o R2.

## Dove mettere l'immagine da 32 GB

Il proprietario dispone già di un'immagine da 32 GB di un Raspberry Pi configurato per la produzione. Il download pubblico è in attesa della scelta di un hosting gratuito e affidabile. R2 è una delle opzioni, ma non è necessariamente gratuito per file di queste dimensioni; la procedura seguente è una possibilità, non un servizio già attivato.

L'immagine di una microSD Raspberry Pi dovrebbe essere una **raw disk image** `.img`, eventualmente compressa `.img.xz`; chiamarla "ISO" colloquialmente non la rende avviabile. Una vera `.iso` installer PC non è intercambiabile con un'immagine SD. Prima di distribuire occorre un'immagine sanificata e collaudata su Raspberry Pi, non la copia privata di una SD già usata.

1. Usa **un bucket R2 privato per staging** dedicato alle release Astrolabio (nome a tua scelta, per esempio `astrolabio-private-staging` — non viene creato da questo commit). Non usare la cartella dei file del sito e non rendere pubblico lo staging.
2. Installa `rclone` sul PC Windows. In Cloudflare crea un token R2 S3 limitato al bucket appropriato, poi esegui `rclone config`: storage S3, provider Cloudflare, endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`. Inserisci le chiavi **solo nel configuratore locale**.
3. Dal repo, lancia il controllo senza upload:

```powershell
.\scripts\upload-image-r2.ps1 -ImagePath "D:\Release\astrolabio-rpi5-6p.img.xz" -RemoteBucket "r2:astrolabio-private-staging"
```

4. Quando la destinazione è stata controllata, aggiungi `-Upload` per l'invio **al bucket privato**. Lo script calcola l'hash SHA-256 e usa `rclone copyto` con multipart da 128 MiB; non pubblica né crea da solo un URL pubblico.
5. Crea il `image-manifest.json` e `SHA256SUMS` con `node scripts/create-image-release-metadata.mjs` (vedi `images/README.md`); nota: il manifest attuale rimane **candidate/unverified**. Controlla segreti/chiavi/SSID, proprietà e licenze, primo avvio, root filesystem, API locali e test hardware. Verifica l'integrità dopo download; gli ETag R2 multipart **non equivalgono** a SHA-256.
6. Dopo il QA, pubblica solo l'immagine approvata in **un bucket pubblico diverso da quello di staging**, con Cloudflare R2 → Bucket → Settings → Custom Domains → Add. Un eventuale hostname del tipo `downloads.virgostars.it` è **solo una proposta**, non risulta creato/attivato. Pubblica URL, tag, compatibilità display, checksum e istruzioni (anche via pagina Astro/README e GitHub Release con link).
7. L'utente scarica il `.img.xz` e lo scrive con Raspberry Pi Imager → Use custom. La scrittura **cancella la SD selezionata**.

R2 usa upload multipart per oggetti oltre 5 GiB; il limite documentato è circa 5 TiB per oggetto multipart. Il trasferimento verso Internet è senza fee di egress standard, ma restano possibili costi di storage/operazioni. La tariffa verificata per la classe Standard è 10 GB-mese gratis e poi $0,015/GB-mese (soggetta a condizioni/prezzi aggiornati). Una immagine archiviata da 32 GB e non compressa comporta indicativamente 22 GB-mese oltre franchigia, ossia circa **$0,33/mese** di solo storage se usata tutto il mese, escluse imposte e altre risorse.

### Compressione e dimensione effettiva

Una microSD nominale da 32 GB non implica un file da 32 GB **dopo compressione**. Preparare il filesystem riducendo i dati inutili, liberando cache e zeroing dello spazio libero **soltanto in un ambiente di build**, poi comprimere una immagine già clonabile/testata:

```bash
xz -T0 -9 -k astrolabio-rpi5-6p.img
```

Non comprimere o modificare direttamente un device in produzione. Se la `.img.xz` finale risulta inferiore a 2 GiB, può essere distribuita come asset GitHub Release invece che su R2. Un'immagine da 32 GB scritta su microSD richiede comunque che il layout e i settori siano compatibili con la capacità reale della scheda ricevente; evitare l'assunzione "32 GB = 32 GB" tra produttori.

### Fonti tecniche
- https://docs.github.com/en/desktop/configuring-and-customizing-github-desktop/about-git-large-file-storage-and-github-desktop
- https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases
- https://developers.cloudflare.com/r2/objects/upload-objects/
- https://developers.cloudflare.com/r2/examples/rclone/
- https://developers.cloudflare.com/r2/buckets/public-buckets/
- https://developers.cloudflare.com/r2/pricing/
