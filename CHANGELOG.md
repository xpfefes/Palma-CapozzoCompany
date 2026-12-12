# NEX Omni-5.6 — Live Experience

## Modifiche rispetto alla 5.5

- NVIDIA: due budget mobili condivisi, 160 unità/5 ore e 800/7 giorni; una unità per ogni 16.384 token di output iniziati, minimo una per tentativo, massimo quattro nel budget ordinario da 65.536. Prenotazione atomica e restituzione dell’eccedenza quando il provider comunica l’uso effettivo. Migrazione SQLite additiva, senza cancellare gli eventi esistenti.
- Protezione interna al minuto conservata ma non visualizzata nella dashboard NVIDIA; solo Session limit e Weekly limit con percentuali e countdown. Nessun budget separato per gli upload.
- Groq: contatori RPM, TPM, RPD, TPD distinti; snapshot condivisi per impronta di credenziale e modello; scadenza corretta dei saldi; stime Free per modelli conosciuti chiaramente distinte dai valori ufficiali.
- Live Preview: esecuzione esplicita, iframe isolato, stop, console, sorgente, espansione; Three.js core r160 classico/modulo tramite CDN consentito; supporto touch. Safari e WebGL reale da verificare.
- Cache PWA aggiornata. Configurazioni di produzione non incluse né sovrascritte. Nessun nuovo servizio a pagamento attivato.

## Cronologia precedente (5.5, conservata come riferimento storico)

# NEX Omni-5.5 — Beyond Intelligence

Aggiornamento del 12 dicembre 2026 a partire da `NEX-Omni-5-Update.zip`. La guida operativa è in [INSTALLAZIONE.md](INSTALLAZIONE.md). I risultati e i limiti delle prove sono in [VERIFICA.md](VERIFICA.md).

## Cosa cambia nell’app

- **Chat.** Nuova schermata iniziale, icone monocromatiche, fiore di Even, navigazione inferiore con etichette, temi scuro, chiaro e sistema, layout Aurora, Minimal e Compatto. Le superfici rispettano area sicura, viewport visivo e riduzione del movimento. Il testo in streaming viene aggiunto al nodo attivo con aggiornamenti raggruppati. Scorrendo indietro si sospende il movimento automatico.
- **Cronologia.** Fissaggio, archivio, modifica sul posto o in un nuovo ramo, riprova del messaggio rimasto senza risposta, rigenerazione con modello ed effort, allegati con anteprima, copia, condivisione e lettura con arresto. La ricerca laterale include titoli, messaggi, testo degli allegati, knowledge base, Apps, progetti, prompt, file, attività e promemoria. I rami sono copie indipendenti fino al messaggio scelto.
- **Modelli.** Vetrina personale con preferiti e livelli scelti, Force nelle opzioni avanzate del catalogo. I metadati espliciti del provider prevalgono sui profili di Omni-5. I suggerimenti ereditati sono segnalati. Il limite di contesto resta sconosciuto quando manca nel catalogo. AUTO può distribuire le richieste su modelli NVIDIA approvati per il Worker.
- **Quote.** Registro condiviso atomico, limiti mobili, conto alla rovescia, storico indipendente, grafici a 7 e 28 giorni UTC, dettagli per profilo, account pseudonimizzato, provider, modello e credenziale Groq. Il registro conserva l’esito HTTP o lo stato finale del flusso. Il rapporto mostra quanti tentativi hanno restituito i token. La velocità aggregata include la latenza, mentre il valore live parte dal primo frammento quando disponibile. Le vecchie risposte vengono riepilogate separatamente dalle chat ancora presenti.
- **Groq.** Chiave personale di sessione o ricordata esplicitamente, cache distinta per modello e credenziale, blocco locale durante Retry-After, saldi mancanti o scaduti nascosti. I dati standard sono richieste giornaliere e token al minuto. Altri saldi compaiono solo con gli header corrispondenti. L’ultima rilevazione resta visibile al massimo 60 secondi e comunque fino al reset. I tentativi NEX sono separati dalle quote di organizzazione.
- **CTX.** Prompt, completamento, totale, residuo, tetto richiesto e budget inviato, metodo di compattazione e risparmio stimato. Le stime testuali usano circa quattro caratteri per token e non includono il costo delle immagini. I valori riportati dal provider hanno precedenza. La sintesi progressiva comprime esclusivamente il contesto da inviare. Le chat salvate rimangono integre. La sintesi semantica opzionale usa il modello scelto e può perdere dettagli.
- **Assistente singolo.** Piano adattivo per calcolo e ricerca, controllo di fonti e blocchi strutturati, calcolatrice senza eval, recupero su errori temporanei, AutoContinue opzionale e cache volatile delle ricerche pubbliche. Il pulsante informazioni della risposta riporta le attività realmente eseguite. Self Check segnala problemi di struttura, riferimenti e alcuni risultati numerici. Non certifica la correttezza fattuale e non produce un secondo parere indipendente.
- **Canvas Studio.** Editor, anteprima statica, esecuzione esplicita, patch per frammento univoco, confronto dell’intervallo di righe cambiato, annullamento della patch, download, salvataggio in Apps e ripristino in bozza delle dieci versioni precedenti. HTML con CSS e JavaScript incorporati, sorgenti CSS e JS autonome, SVG, JSON, Markdown, TXT, CSV e strutture JSON per DOCX, PDF e XLSX. Lo strumento AI prepara una bozza per la chat e richiede l’invio manuale.
- **Even.** Note e istruzioni personali locali, accesso alla memoria condivisa, progetti associabili alle chat, file locali, prompt salvati, knowledge base, checklist, registro attività, strumenti ed esportazione dei promemoria nel calendario in formato ICS. Le notifiche dipendono dal calendario del dispositivo.
- **Adaptive UI.** Grafici a barre e a torta, diagrammi sequenziali, tabelle, timeline, passaggi, checklist, calcolatori, slider, confronti, moduli con riepilogo locale e anteprime HTML/SVG. Validazione dei tipi e delle dimensioni. In caso di struttura non valida viene mostrato il testo del blocco.
- **RAG.** Conservate le otto fonti pubbliche, con limitazione delle risposte, validazione degli URL HTTPS, conferma delle query, filtro di alcuni dati sensibili, deduplicazione e segnalazione delle fonti indisponibili. I riferimenti esterni e i documenti vengono trattati nel prompt come dati non fidati.

## Limiti operativi

| Risorsa | Limite implementato |
| --- | --- |
| Output chat NVIDIA | fino a 65.536 token per chiamata, adattati a catalogo, profilo, stima del prompt ed eventuali rifiuti del provider |
| Sintesi semantica | al massimo una per turno lungo su NVIDIA, richiesta fino a 2.048 token |
| Planner | al massimo uno, sui modelli NVIDIA già supportati dalla versione precedente |
| Ricerca | fino a 4 fonti nel primo ciclo e 2 nel secondo. Massimo 12 riferimenti finali |
| Cache | cataloghi per 5 minuti, fino a 24 ricerche pubbliche per 3 minuti in RAM. Nessuna cache delle risposte personali |
| AutoRecovery | fino a 3 candidati NVIDIA in AUTO o un retry transitorio sul singolo modello. Un eventuale passaggio a Groq |
| Adattamento Worker | massimo 8 tentativi per singola chiamata chat NVIDIA, inclusa la prima. Ogni tentativo richiede una prenotazione |
| AutoContinue | disattivato inizialmente, massimo una continuazione su limite o stream incompleto |
| Allegati | massimo 3, testo estratto fino a 30.000 caratteri per file, PDF fino a 20 pagine, immagini ricodificate JPEG |
| Chat | un documento, soglia prudenziale di 780.000 byte JSON. Oltre soglia viene offerto il recupero del testo prodotto |
| Registro | grafici e gruppi sugli ultimi 28 giorni UTC, 20 tentativi recenti, massimo 300 gruppi esposti. Pulizia incrementale degli eventi oltre 90 giorni durante nuove prenotazioni |

## Dati e sicurezza

Le conversazioni normali, la knowledge base e il profilo condiviso restano su Firestore quando configurato. La chat temporanea resta in memoria, esclude checkpoint, note personali, memoria condivisa e RAG locale. Le istruzioni generali condivise restano valide. Provider, Worker e registro possono trattare richieste e metadati. Salvare manualmente un file o esportarlo crea una copia persistente.

Le chiavi Groq personali transitano nel Worker per la chiamata e non vengono scritte nel registro o in Firestore dal flusso di configurazione. Il registro usa impronte SHA-256 troncate per distinguere account e credenziali. Il primo UID che accede dopo l’aggiornamento eredita un’eventuale chiave Omni-5 presente su quel browser. Effettua il primo accesso con il suo proprietario. La separazione per UID evita il riuso automatico tra account, ma il browser locale non è una cassaforte. Usa profili del browser differenti su dispositivi condivisi. Con un UID unico i ruoli e la proprietà delle chiavi non sono distinguibili.

Il codice generato non viene eseguito nella pagina principale. Le anteprime usano iframe con origine opaca, policy restrittiva, nessun accesso allo storage dell’app e nessun canale per invocare il Worker a nome dell’utente. Il pulsante Esegui abilita script inline nell’iframe. Evita credenziali e dati personali nelle mini app. Un programma può occupare CPU o simulare un’interfaccia ingannevole. I file scaricati e aperti esternamente escono da questo isolamento.

Gli input di ricerca possono essere trasmessi a siti esterni solo dopo conferma nell’app. I filtri e la delimitazione dei documenti riducono il rischio di prompt injection senza garantire che un modello ignori ogni istruzione ostile. Non inserire segreti in chat, allegati, memoria, nomi o prompt. Evita il logging dei corpi HTTP su infrastrutture esterne.

