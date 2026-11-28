# Astrolabio – Sistema Wi‑Fi

Questo documento descrive la logica del sistema Wi‑Fi dell’Astrolabio basato su Raspberry Pi, i file coinvolti, il flusso operativo, la strategia di fallback e i comandi di test.

## Obiettivo del sistema

Il dispositivo usa **una sola interfaccia Wi‑Fi (`wlan0`)** e supporta due modalità operative esclusive:

- **AP (Access Point)**: modalità predefinita e di recupero.
- **STA (Client)**: modalità in cui il Raspberry si collega a una rete Wi‑Fi esterna per avere accesso a Internet.

Il principio fondamentale è:

- se tutto va bene, il dispositivo può stare in modalità client;
- se qualcosa va storto, il sistema deve **tornare sempre all’hotspot locale**;
- il dispositivo non deve diventare irraggiungibile lato Wi‑Fi.

## Principi architetturali

1. **Solo `wlan0`**
   - Nessun dongle `wlan1`.
   - Niente doppie radio, niente conflitti, niente routing ambiguo.

2. **NetworkManager puro**
   - L’hotspot è gestito da `nmcli` / NetworkManager.
   - Non si usano `hostapd` o `dnsmasq` manuali.
   - Il DHCP dell’AP è quello interno di NetworkManager (`ipv4.method=shared`).

3. **Configurazione minima dell’AP**
   - La configurazione funzionante è volutamente semplice:
     - `mode=ap`
     - `wifi-sec.key-mgmt=wpa-psk`
     - `wifi-sec.psk=<password>`
     - `ipv4.method=shared`
   - Non vengono forzati manualmente canale, subnet, banda o txpower, perché questo aveva creato problemi in precedenza.

4. **Wrapper unico di sistema**
   - Il backend e gli script futuri non devono chiamare `nmcli` in mille punti diversi.
   - Il punto di ingresso unico è:
     - `/usr/local/bin/astrolabio-net`

5. **Clone-safe**
   - Se la SD viene clonata su un altro Raspberry, il sistema deve rilevare il cambio di MAC e rigenerare identità e stato in modo sicuro.

---

## Flusso logico generale

### Modalità AP

Il dispositivo crea un hotspot Wi‑Fi con:

- SSID univoco, derivato dal MAC di `wlan0`
- password WPA2 deterministica, derivata dal suffix del MAC
- DHCP automatico tramite NetworkManager
- interfaccia accessibile in locale

Questa è la modalità di:

- primo avvio
- recupero
- fallback
- configurazione iniziale

### Modalità STA

Il dispositivo prova a collegarsi a una rete esterna fornita dall’utente.

Il flusso è:

1. riceve `SSID` e `password`
2. crea una connessione client con NetworkManager
3. prova a collegarsi
4. aspetta un IP
5. verifica connettività reale (`ping` e/o `curl`)
6. se tutto è OK, resta client
7. se qualcosa fallisce, fa rollback automatico ad AP

### Rollback

Il rollback è il meccanismo che garantisce che il dispositivo non resti irraggiungibile.

Se la connessione client fallisce perché:

- non si associa alla rete,
- non prende IP,
- non ha Internet,

allora il sistema:

- rimuove/disattiva la connessione client
- riporta `wlan0` in modalità AP
- riapre l’hotspot Astrolabio

---
## Scan delle reti Wi-Fi

Poiché il sistema usa una sola interfaccia (`wlan0`), durante lo scan l’hotspot deve essere temporaneamente disattivato.

Il flusso è:

1. spegnere l’AP
2. eseguire lo scan con `nmcli`
3. salvare il risultato su file
4. riattivare l’AP

Il risultato dello scan viene salvato in:

/var/lib/astrolabio/wifi-scan.json

Formato esempio:

```json
{
  "status": "done",
  "networks": [
    {"ssid":"Casa","signal":88,"security":"WPA2"},
    {"ssid":"Guest","signal":40,"security":""}
  ]
}
```

Comandi

Avvia scan:

sudo astrolabio-net scan

Leggi risultato:

astrolabio-net scan-result

Nota: durante lo scan la connessione Wi-Fi al dispositivo cade temporaneamente.

---

# 5️⃣ Nuova sezione: Factory Reset

Aggiungi questa sezione.

```markdown
## Factory Reset

Il comando `factory-reset` riporta completamente il sistema Wi-Fi allo stato iniziale.

Cancella:

- connessione client
- password client
- password custom hotspot
- risultati scan
- stato rete

Poi ricrea automaticamente:

- hotspot AP
- SSID derivato dal MAC
- password default derivata dal MAC
- DEVICE_ID

### Comando

sudo astrolabio-net factory-reset


### Effetto

Dopo il reset il dispositivo torna nello stato:

MODE="ap"

ed espone nuovamente l’hotspot Astrolabio.


## Identità del dispositivo

### SSID

Formato:

```text
Astrolabio-VirgoStars-XXXX
```

Dove `XXXX` sono gli ultimi 4 caratteri del MAC di `wlan0` senza i due punti.

Esempio:

- MAC: `2c:cf:67:7b:7b:3c`
- suffix: `7B3C`
- SSID: `Astrolabio-VirgoStars-7B3C`

### Password Wi-Fi

Per default la password dell’hotspot è **deterministica** e si calcola dal suffix dell’SSID.

Schema:

- input: `PASS_SALT + suffix`
- hash: `sha1`
- output: primi `PASS_LEN` caratteri in maiuscolo

Questo permette di:

- avere una password diversa per ogni device
- calcolarla da PC a partire dal nome Wi-Fi
- non salvarla in chiaro in modo permanente

### Password custom

L’utente può impostare una password personalizzata.

Se esiste il file:
/var/lib/astrolabio/ap-password

allora questa password **sovrascrive quella generata automaticamente**.

Se il file non esiste, il sistema usa la password deterministica derivata dal MAC.

### DEVICE_ID

Il `DEVICE_ID` è diverso dalla password e deriva dal **MAC completo** di `wlan0`.

Serve per:

- identificare univocamente il dispositivo
- associarlo a un account su VirgoStars
- non esporre direttamente il MAC all’utente

Il `DEVICE_ID` non è ricavabile solo dall’SSID.

---

## File del sistema

### `/etc/astrolabio/network.conf`

File di configurazione persistente.

Contiene i parametri “di prodotto”, ad esempio:

- interfaccia Wi‑Fi usata (`wlan0`)
- nomi logici delle connessioni (`AP_CONNAME`, `CLIENT_CONNAME`)
- prefisso SSID
- salt e lunghezza password
- timeout di connessione
- endpoint usati per il test Internet

Non contiene stato runtime.

---

### `/var/lib/astrolabio/network-state.env`

File di stato persistente.

Contiene informazioni aggiornate dinamicamente, ad esempio:

- `DEVICE_MAC`
- `DEVICE_ID`
- `MODE` (`ap`, `sta`, `connecting`)
- `LAST_SSID`
- `LAST_RESULT`
- `LAST_IP`
- `LAST_INET_OK`
- `FAILED_ATTEMPTS`
- `TARGET_SSID`

Questo file serve a:

- sapere in che stato era il dispositivo
- decidere cosa fare al boot
- gestire rollback e clone-safe

---

### `/var/lib/astrolabio/ap-password`

File opzionale che contiene una **password personalizzata per l’hotspot**.

Se presente:

- l’AP userà questa password
- la password generata dal MAC viene ignorata

Se il file viene cancellato, il sistema torna automaticamente alla password deterministica.

Permessi consigliati:


chmod 600 /var/lib/astrolabio/ap-password

### `/usr/local/bin/astrolabio-net`

È il **wrapper principale**.

Tutti i comandi di rete passano da qui.

Comandi disponibili:

- `astrolabio-net ap`
- `astrolabio-net connect "<ssid>" "<password>"`
- `astrolabio-net rollback [reason]`
- `astrolabio-net forget-client`
- `astrolabio-net factory-reset`
- `astrolabio-net set-pass "<password>"`
- `astrolabio-net scan`
- `astrolabio-net scan-result`
- `astrolabio-net test-inet`
- `astrolabio-net status`
- `astrolabio-net current-ip`
- `astrolabio-net current-mode`
- `astrolabio-net current-ssid`
- `astrolabio-net current-connection`
- `astrolabio-net show-pass`
- `astrolabio-net show-ssid`
- `astrolabio-net show-mac`
- `astrolabio-net show-device-id`
- `astrolabio-net show-credentials`

Il backend futuro dovrebbe chiamare **solo questo wrapper**.

---

### `/usr/local/lib/astrolabio/net/ap-up.sh`

Crea l’Access Point.

Fa questo:

1. legge `network.conf`
2. genera SSID e password
3. elimina/ricrea la connessione AP di NetworkManager
4. imposta:
   - `mode=ap`
   - `wpa-psk`
   - `psk=<password>`
   - `ipv4.method=shared`
5. attiva la connessione
6. aggiorna `network-state.env`

È la base stabile del sistema.

---

### `/usr/local/lib/astrolabio/net/sta-up.sh`

Prova la connessione in modalità client.

Fa questo:

1. riceve `SSID` e `password`
2. salva la password client in `/var/lib/astrolabio/client-password`
3. rimuove la connessione client precedente
4. crea una nuova connessione `AstrolabioClient`
5. prova a connettersi
6. attende l’IP
7. esegue il test Internet
8. se tutto va bene:
   - imposta `MODE=sta`
   - aggiorna lo stato
9. se fallisce:
   - richiama `rollback-ap.sh`

---

### `/usr/local/lib/astrolabio/net/test-inet.sh`

Verifica la connettività reale.

Fa due controlli possibili:

- `ping` a un target noto (es. `1.1.1.1`)
- `curl` verso un endpoint HTTP di controllo

Se almeno uno dei due passa, la rete è considerata valida.

---

### `/usr/local/lib/astrolabio/net/rollback-ap.sh`

Ripristina l’Access Point dopo un fallimento in modalità client.

Fa questo:

1. spegne/rimuove la connessione client
2. incrementa `FAILED_ATTEMPTS`
3. richiama `ap-up.sh`
4. aggiorna lo stato con il motivo del rollback

---

### `/usr/local/lib/astrolabio/net/forget-client.sh`

Dimentica completamente la rete esterna salvata.

Fa questo:

1. disattiva e cancella `AstrolabioClient`
2. cancella `/var/lib/astrolabio/client-password`
3. resetta `TARGET_SSID`
4. torna in AP

Serve quando l’utente vuole riportare il dispositivo in modalità hotspot e “scordare” la rete di casa.

---

### `/usr/local/lib/astrolabio/net/status.sh`

Produce uno status leggibile del sistema.

In pratica raccoglie:

- modalità (`ap` / `sta`)
- connessione attiva
- SSID
- tipo interfaccia
- IP attuale
- ultimo risultato
- tentativi falliti

È pensato per essere letto facilmente dal backend o da strumenti di debug.

---

### `/usr/local/lib/astrolabio/net/bootstrap.sh`

È lo script di bootstrap al boot.

Fa tre cose fondamentali:

1. legge lo stato salvato
2. controlla se il dispositivo è stato clonato su un altro Raspberry (clone-safe)
3. decide se partire in AP o provare la modalità client

#### Logica clone-safe

Confronta:

- `DEVICE_MAC` salvato nello stato
- MAC reale di `wlan0`

Se sono diversi:

- elimina la connessione client
- cancella la password client salvata
- resetta lo stato
- forza modalità AP

In questo modo una SD clonata su un nuovo Raspberry non eredita una configurazione client non valida.

---

### `/etc/systemd/system/astrolabio-hotspot.service`

Service systemd che avvia il bootstrap al boot.

Invece di partire sempre direttamente in AP, il service lancia:

```text
/usr/local/lib/astrolabio/net/bootstrap.sh
```

Così il sistema decide al boot se:

- aprire AP
- riprovare una rete client salvata
- resettare stato clone-safe

---

## Flusso di boot

### Caso 1 – stato AP

1. parte `astrolabio-hotspot.service`
2. lancia `bootstrap.sh`
3. `MODE=ap`
4. esegue `ap-up.sh`
5. hotspot disponibile

### Caso 2 – stato STA valido

1. parte `bootstrap.sh`
2. `MODE=sta`
3. esiste `TARGET_SSID`
4. esiste `/var/lib/astrolabio/client-password`
5. esegue `sta-up.sh`
6. se la rete funziona resta client

### Caso 3 – stato STA ma rete non valida

1. `sta-up.sh` fallisce
2. chiama `rollback-ap.sh`
3. AP ripristinato

### Caso 4 – clone SD su nuovo Raspberry

1. `bootstrap.sh` vede che `DEVICE_MAC` salvato != MAC reale
2. resetta stato e rete client
3. torna AP
4. nuovo SSID, nuova password, nuovo DEVICE_ID

---

## Comandi di test

### Test AP

Avvia hotspot:

```bash
sudo /usr/local/bin/astrolabio-net ap
```

Mostra credenziali:

```bash
/usr/local/bin/astrolabio-net show-credentials
```

Mostra stato:

```bash
/usr/local/bin/astrolabio-net status
```

Mostra connessione attiva:

```bash
/usr/local/bin/astrolabio-net current-connection
```

Mostra SSID corrente:

```bash
/usr/local/bin/astrolabio-net current-ssid
```

Mostra modalità:

```bash
/usr/local/bin/astrolabio-net current-mode
```

Verifica NetworkManager:

```bash
nmcli connection show AstrolabioHotspot
ip a show wlan0
```

---

### Test client

Prova a connetterti a una rete esterna:

```bash
sudo /usr/local/bin/astrolabio-net connect "NOME_WIFI" "PASSWORD_WIFI"
```

Controlla stato:

```bash
/usr/local/bin/astrolabio-net status
/usr/local/bin/astrolabio-net current-mode
/usr/local/bin/astrolabio-net current-ssid
```

Verifica connettività:

```bash
/usr/local/bin/astrolabio-net test-inet
```

Verifica IP e routing:

```bash
ip a
ip route
```

---

### Test rollback

Forza rollback manuale:

```bash
sudo /usr/local/bin/astrolabio-net rollback
```

Verifica che sia tornato in AP:

```bash
/usr/local/bin/astrolabio-net current-mode
/usr/local/bin/astrolabio-net current-ssid
```

---

### Test forget-client

Dimentica la rete esterna e torna AP:

```bash
sudo /usr/local/bin/astrolabio-net forget-client
```

Verifica:

```bash
cat /var/lib/astrolabio/network-state.env
ls -l /var/lib/astrolabio/client-password
```

Il file password non deve più esistere.

---

### Test clone-safe

Simula una SD clonata scrivendo un MAC finto nello stato:

```bash
sudo nano /var/lib/astrolabio/network-state.env
```

Imposta per esempio:

```bash
DEVICE_MAC="FFFFFFFFFFFF"
```

Poi lancia:

```bash
sudo /usr/local/lib/astrolabio/net/bootstrap.sh
```

Verifica:

```bash
cat /var/lib/astrolabio/network-state.env
```

Atteso:

- `DEVICE_MAC` aggiornato al MAC reale
- `MODE="ap"`
- `LAST_RESULT="clone_safe_reset"`

---

### Test systemd

Ricarica il service:

```bash
sudo systemctl daemon-reload
sudo systemctl enable astrolabio-hotspot.service
sudo systemctl restart astrolabio-hotspot.service
```

Verifica stato:

```bash
systemctl status astrolabio-hotspot.service
journalctl -u astrolabio-hotspot.service -b --no-pager
```

---

## Comandi utili di debug

### Vedere le connessioni NetworkManager

```bash
nmcli connection show
nmcli connection show --active
```

### Vedere lo stato dei device

```bash
nmcli device status
```

### Vedere il MAC di `wlan0`

```bash
cat /sys/class/net/wlan0/address
```

### Vedere informazioni Wi‑Fi

```bash
iw dev wlan0 info
```

### Vedere IP e routing

```bash
ip a
ip route
```

### Verificare il service NetworkManager

```bash
systemctl status NetworkManager
```

---

## Cose da NON fare

Per questa architettura, evitare:

- `dnsmasq` installato/configurato manualmente
- `hostapd` manuale
- iptables custom per l’AP
- subnet forzate manualmente senza necessità
- modifiche non minime al profilo `.nmconnection`
- logica Wi‑Fi sparsa nel backend Angular/Node

Il motivo è semplice: la configurazione che ha funzionato davvero è quella **più semplice e più vicina al comportamento nativo di Raspberry OS**.

---

## Roadmap futura

### Già pronto

- AP stabile
- password deterministica
- device id
- modalità client
- rollback
- forget-client
- clone-safe
- bootstrap intelligente


### Da fare in futuro

- endpoint backend/API per chiamare `astrolabio-net`
- UI Angular per configurare la rete esterna
- mostrare `DEVICE_ID` all’utente in interfaccia
- mDNS (`astrolabio.local`) in modalità client
- eventuale logica di update automatici via Internet
- eventuale registrazione del dispositivo su VirgoStars tramite `DEVICE_ID`
- gestione password hotspot da UI
- visualizzazione scan Wi-Fi in UI
- factory reset da interfaccia

---

## Sintesi finale

Il sistema Wi‑Fi di Astrolabio è costruito per essere:

- **semplice** nella configurazione AP
- **robusto** nei fallback
- **aggiornabile** tramite script
- **clone-safe** per produzione di più dispositivi
- **facilmente controllabile** dal backend tramite un wrapper unico

La filosofia corretta è:

- hotspot locale come stato sicuro
- modalità client come stato opzionale e reversibile
- nessuna possibilità di brick lato Wi‑Fi

Questo README deve essere considerato il riferimento principale per capire il comportamento del sistema e per estenderlo in futuro.

