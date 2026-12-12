# NEX Omni-5.6 — Live Experience

Aggiornamento per una **installazione Omni-5 o Omni-5.5 esistente** su GitHub Pages, Firebase Auth, Firestore e Cloudflare Workers. Lo ZIP contiene il codice e i test. La configurazione dell’installazione resta nel tuo progetto. Nessun deploy viene eseguito dallo ZIP.

**Operazione indispensabile se provieni da Omni-5 o precedenti** — aggiungi al Worker il binding SQLite descritto al punto 2. Se Omni-5.5 è già pubblicata con NEX_USAGE, conserva binding e migrazione: non duplicarli. Senza registro il Worker restituisce HTTP 503 prima di inoltrare le inferenze, anche per gli altri provider.

## 1. Prima di iniziare

1. Conserva una copia privata del repository, della configurazione e delle regole in uso. Annota la versione del Worker. Usa un ramo separato e controlla le differenze prima della pubblicazione.
2. Mantieni lo stesso dominio, il percorso Pages, il nome del Worker, il progetto Firebase e la stanza. In particolare conserva `config.js`, `wrangler.toml`, manifest, icone, eventuali file di dominio, workflow e segreti. Questi file di configurazione e gli asset PWA erano assenti dal pacchetto sorgente Omni-5. Non eliminare file dalla root per farla coincidere con lo ZIP.
3. Controlla in `config.js` che `window.NEX_CONFIG.firebase`, `worker` e `room` puntino ai servizi esistenti. `worker` deve essere la base HTTPS senza `/chat`. La stanza predefinita è `nex`. In GitHub Pages devono comparire solo dati pubblici di configurazione. Le chiavi dei provider rimangono nei segreti Worker o nella sezione personale Groq.
4. Fai terminare le generazioni sui due dispositivi. Sospendi gli invii per almeno 60 secondi prima del passaggio. Il vecchio contatore copriva solo l’ultimo minuto. Se provieni da Omni-5, il nuovo registro parte vuoto e non ricostruisce le ultime cinque ore o la settimana. Se provieni da Omni-5.5, gli eventi già registrati vengono conservati e inizialmente pesano una unità. Il vecchio campo Firestore rimane intatto.

## 2. Configurazione Cloudflare

Il documento delle impostazioni usato da Omni-5 era scrivibile dai client autorizzati. Per evitare azzeramenti e contese, 5.5 usa un Durable Object SQLite privato. Entrambi i dispositivi devono puntare allo stesso Worker e allo stesso namespace. Il piano Workers Free supporta i Durable Objects SQLite entro le soglie del piano. Su un account già a consumo verifica i costi della configurazione esistente. Nessun cambio piano è incluso.

Nella configurazione Wrangler in uso mantieni `main` puntato a `worker.mjs` o al suo wrapper che riesporta anche `SharedUsage`. **Preserva `fetch_redirect_error`** nell’array principale `compatibility_flags`, insieme agli altri flag. Non aggiungere una seconda definizione della stessa chiave. Mantieni la data di compatibilità esistente se accettata. La prova storica di Omni-5.5 ha usato il runtime 2026-12-08; la 5.6 non è stata ridistribuita sul runtime Cloudflare reale.

Aggiungi in fondo al TOML queste due sezioni, una sola volta, dopo le eventuali migrazioni precedenti.

```toml
[[durable_objects.bindings]]
name = "NEX_USAGE"
class_name = "SharedUsage"

[[migrations]]
tag = "nex-omni-55-v1"
new_sqlite_classes = ["SharedUsage"]
```

- Se usi un ambiente Wrangler nominato, aggiungi il binding all’ambiente di deploy, ad esempio `[[env.production.durable_objects.bindings]]`. Mantieni l’ordine delle migrazioni del progetto. Usa un tag nuovo se quello mostrato è già occupato. Non ricreare la classe a ogni aggiornamento.
- Se il Worker viene costruito dal repository, includi le due nuove sezioni e i moduli backend nella stessa revisione. Rispetta eventuali percorsi del progetto. Un editor che accetta soltanto un file JavaScript non basta per questi moduli.
- Verifica i valori già presenti in Cloudflare. `APP_ORIGIN` è la sola origine Pages, ad esempio `https://utente.github.io`, senza percorso e senza slash finale. `FIREBASE_WEB_API_KEY` corrisponde al progetto Firebase, `ALLOWED_UIDS` è la lista degli UID autorizzati separati da virgola. Non usare nomi o email al posto degli UID.
- Per NVIDIA mantieni `NVIDIA_API_KEY` e `NVIDIA_MODELS` con ID esatti, approvati per l’account e separati da virgola. AUTO sceglie tra gli ID ammessi e attivi. Per un ID manuale fuori lista, NEX richiede conferma esplicita e rifiuta i prezzi positivi riconosciuti. Verifica le condizioni dell’endpoint prima di confermare. Un prezzo mancante non garantisce gratuità.
- Rimangono facoltativi `GROQ_API_KEY` e `GROQ_MODELS`, `OPENROUTER_API_KEY` e `OPENROUTER_MODELS`, `CUSTOM_BASE_URL`, `CUSTOM_API_KEY` e `CUSTOM_MODELS`. Non popolare provider inutilizzati. OpenRouter richiede ID con suffisso `:free`. Non riconfigurare Custom come proxy della chiave NVIDIA condivisa.

### Amministrazione

Con un **solo login condiviso** lascia `NEX_SEPARATE_ACCOUNTS` assente o impostato alla stringa `"false"`. Il pulsante di amministrazione è disabilitato e `/limits` rifiuta le modifiche. I profili Giuseppe e Davide sono etichette dichiarate. Con lo stesso UID Firebase non è possibile stabilire chi sta usando il dispositivo.

Per variare i valori iniziali senza ruoli distinti, imposta sul Worker le variabili protette `NEX_LIMIT_MINUTE`, `NEX_LIMIT_FIVE` e `NEX_LIMIT_WEEK`. I valori predefiniti sono 40 tentativi, 160 unità e 800 unità. Se sono già presenti override di Omni-5.5 (es. 250/2000), aggiorna NEX_LIMIT_FIVE e NEX_LIMIT_WEEK; se esiste una configurazione amministrativa persistente, aggiorna quella, che ha precedenza. Interi ammessi da 1 a 20.000. Per la configurazione TOML usa la sezione `[vars]` già presente o il corrispondente ambiente, mantenendo le altre variabili. I valori salvati con il pannello amministrativo hanno precedenza sulle variabili anche dopo un redeploy.

Solo con credenziali Firebase effettivamente distinte, configura almeno due UID in `ALLOWED_UIDS`, imposta `NEX_SEPARATE_ACCOUNTS` alla stringa `"true"` e `NEX_ADMIN_UIDS` ai soli UID amministratori. In **Impostazioni → Usage e quote → Modifica limiti** il Worker verifica di nuovo l’UID. Una riduzione non annulla le prenotazioni. Se in futuro torni a un login unico, imposta prima i valori desiderati e disabilita l’amministrazione.

### Finestre e costi delle richieste

| Finestra mobile | Soglia iniziale | Quando si libera una prenotazione |
| --- | ---: | --- |
| 60 secondi | 40 | Esattamente 60 secondi dopo il tentativo |
| 5 ore | 160 unità | 18.000 secondi dopo il tentativo |
| 7 giorni | 800 unità | 604.800 secondi dopo il tentativo |

Si usa l’orologio del Durable Object. Il controllo e l’inserimento avvengono in una transazione sincrona prima di ogni tentativo HTTP. Il bordo sinistro è escluso. Se più soglie sono sature, vale l’attesa maggiore. Il reset è progressivo, senza azzeramento a mezzanotte o di lunedì. Il limite al minuto resta una protezione interna e non compare come barra NVIDIA. Ogni inferenza prenota da una a quattro unità in base al budget di output (una per 16.384 token iniziati); il tetto di output è adattato alle unità disponibili. Se il provider comunica i token generati, l’eventuale eccedenza viene restituita. Alcuni rifiuti HTTP noti costano una unità; esiti incerti conservano la prenotazione. Gli upload non hanno una quota separata: solo l’inferenza eventualmente necessaria alla loro analisi pesa sul budget. I limiti dei file e della dimensione dei documenti rimangono. Un rifiuto locale per quota non genera un altro addebito. Le chiamate già autorizzate possono finire.

Planner, sintesi semantica, rigenerazioni, recuperi, continuazioni, verifiche che usassero il modello e retry interni passano dallo stesso controllo. Consultazioni pubbliche, cataloghi e calcolatrice locale sono esclusi. La quota copre le richieste NVIDIA attraverso questo deployment. Altri servizi o copie del Worker che usano la stessa chiave non condividono automaticamente il registro.

## 3. Firebase e Firestore

L’app continua a usare email e password, le conversazioni e i documenti della stanza originale. Le quote non richiedono nuove collezioni o account di servizio. Le regole effettive non erano incluse. Verificale nella console prima di pubblicare.

- Limita lettura e scrittura della stanza ai soli UID Firebase autorizzati. Verifica che regole più ampie non concedano accessi aggiuntivi. Nega accessi anonimi, UID estranei e altre stanze. L’allowlist del Worker da sola non protegge Firestore.
- Mantieni i controlli esistenti su `rooms/{room}/chats/{id}`, `rooms/{room}/knowledge/{id}` e `rooms/{room}/settings/assistant`. La normale operatività richiede lettura ed elenco delle chat e dei documenti, creazione, aggiornamento e cancellazione per i membri. Le transazioni sulle chat richiedono sia lettura sia scrittura. Conserva l’ID del documento nei dati della chat.
- Se le regole hanno una lista chiusa di campi, estendi **solo** quella delle chat con `archived` e `pinned` booleani opzionali, `parentId` e `branchAt` stringhe opzionali. Mantieni i campi precedenti. Nei messaggi, se validati singolarmente, ammetti anche `editedAt` numerico, `activity` e `checks` come liste di stringhe, `continuations` intero e `fallback` booleano. Sono tutti opzionali per i documenti storici.
- Per le impostazioni condivise limita gli aggiornamenti ai campi `ai`, `aiAvatar`, `system` e `memory` usando `request.resource.data.diff(resource.data).affectedKeys().hasOnly(['ai','aiAvatar','system','memory'])` insieme alla verifica dell’UID e della stanza. Per la creazione usa `keys().hasOnly(...)` sui dati in ingresso. Il precedente campo `nvidiaRequests` può rimanere invariato. Controlla le modifiche nel simulatore delle regole prima di applicarle.

## 4. Pubblicazione e collaudo

1. Nel percorso del Worker aggiorna `worker.mjs`, `usage.mjs`, `quota.js` e `model-caps.js`. Nella root Pages aggiorna `index.html`, `style.css`, `sw.js`, `app.js`, `agent.js`, `artifacts.js`, `intelligence.js`, `model-caps.js`, `omni-shell.js`, `quota.js` e `task.js`. Se la root è comune basta una copia. Lascia test, documentazione e checksum fuori dalla cartella pubblicata quando possibile.
2. Dalla root del progetto, con la CLI Wrangler del progetto, esegui `npx wrangler deploy --dry-run`. Verifica il binding `NEX_USAGE (SharedUsage)` e l’assenza di errori sui flag. Se la vecchia CLI non riconosce il flag, aggiorna il runtime di build. Il test di build di Omni-5.5 era riuscito con Wrangler 4.173.1; ripeti il controllo per 5.6.
3. Pubblica prima il Worker con il normale workflow, oppure con `npx wrangler deploy` se usi la CLI. Poi pubblica Pages. Se il push attiva entrambe le build, aspetta il completamento di entrambe. Il pacchetto non presume un deploy automatico.
4. Chiudi le vecchie schede su entrambi i dispositivi. Riapri e aggiorna la PWA due volte se necessario. Evita di cancellare i dati del sito, che comprendono progetti, chiavi ricordate e versioni locali.
5. Verifica accesso, presenza delle vecchie chat, catalogo, impostazioni e dashboard su entrambi. Prima di consumare inferenze controlla che la dashboard mostri soltanto Session limit e Weekly limit per NVIDIA. Una richiesta concordata su un dispositivo deve comparire anche sull’altro dopo l’aggiornamento. I test di saturazione inclusi lavorano offline senza usare il budget reale.
6. In **Connettori → Groq** verifica la chiave e seleziona un modello Groq con la stella in **Modelli e intelligenza**. Per impostazione iniziale NEX chiede conferma al limite NVIDIA. Puoi disattivare il passaggio o autorizzare il modello scelto in **Impostazioni → Passaggio a Groq**. La richiesta invia al secondo provider anche gli allegati e il contesto applicabile. Senza preferiti compatibili resta disponibile il messaggio da riprovare. La verifica manuale delle quote Groq usa una vera richiesta con un massimo richiesto di 128 token.
7. Controlla il flusso su Safari e su dispositivi fisici prima di affidarti a dettatura, voce, tastiera e calendario. Verifica un utente escluso e, se configurato, un membro senza ruolo amministrativo.

### Ripristino

Per un problema di interfaccia ripubblica solo il frontend precedente conservando il Worker 5.6 e il suo registro. Il contatore minuto della vecchia UI potrà risultare obsoleto. Se il problema riguarda il backend, sospendi gli invii e conserva namespace, classe, binding e migrazione già applicata. Non eliminare il Durable Object e non riusare il tag. Un rollback al vecchio Worker ripristinerebbe solo il precedente controllo al minuto e potrebbe essere incompatibile con la migrazione. Correggi il backend con una revisione che continui a esportare la classe.

## Riferimenti tecnici

- [Cloudflare · SQLite e transazioni](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)
- [Cloudflare · migrazioni](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/)
- [Cloudflare · limiti e prezzi](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [Firebase · condizioni per le regole](https://firebase.google.com/docs/firestore/security/rules-conditions)
- [Firebase · API REST Auth](https://firebase.google.com/docs/reference/rest/auth)
- [Groq · significato degli header di quota](https://console.groq.com/docs/rate-limits)
- [MDN · isolamento iframe](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe)


## Novità 5.6: Groq e Live Preview

Le quote Groq sono separate in RPM, TPM, RPD e TPD. Gli header standard Groq documentano RPD e TPM. RPM/TPD usano eventuali header specifici oppure stime dai limiti Free pubblici per i modelli conosciuti, riferite solo alle richieste passate da questo Worker con la stessa chiave e lo stesso modello. Non sono saldi ufficiali dell’organizzazione. Il giorno locale del registro è UTC. I saldi scaduti non vengono inventati.

Per avviare un HTML usa Esegui nell’anteprima Omni, non Quick Look. Sono disponibili console, stop, riavvio e vista espansa; Three.js r160 core è disponibile tramite caricamento isolato da CDN consentito. Non sono supportati tutti gli addon o dipendenze esterne. Verifica WebGL e Safari sul dispositivo reale. Non inserire segreti nell’HTML.
