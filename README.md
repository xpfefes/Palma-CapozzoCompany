# NEX Chat V1 — PWA privata per due persone

## Prova locale (senza API)
Su Mac, apri Terminale nella cartella estratta ed esegui `python3 -m http.server 8000`. Apri http://localhost:8000. Puoi provare UI, profili, temi, creazione/rinomina/eliminazione chat, importazione documenti e selezione provider. Senza configurazione non verranno inventate risposte AI. I dati locali sono separati dai dati condivisi.

## Pubblicazione su GitHub Pages
1. Crea un repository GitHub e carica il contenuto della cartella (index.html deve stare alla radice). Non caricare mai chiavi AI, password o file .dev.vars.
2. Settings → Pages → Deploy from a branch → main / root. L'URL sarà quello comunicato da GitHub. Il codice statico è pubblico se il repository è pubblico; le conversazioni non sono nel repository.

## Firebase (Spark, non abilitare Blaze)
1. https://console.firebase.google.com/ → crea un progetto, aggiungi app Web e copia la configurazione pubblica nel campo firebase di config.js. Lascia room: "nex".
2. Authentication → Sign-in method → Email/Password. Crea manualmente i due utenti nella scheda Users, uno per ciascuna persona. Copia i due UID. Non condividete la password.
3. Firestore Database → Create database → modalità production. Incolla firestore.rules nella scheda Rules dopo avere sostituito entrambi i placeholder UID, e pubblica. Nessuna regola pubblica/anonima. Aggiungi il dominio GitHub Pages agli Authorized domains di Firebase Auth se necessario.
4. Il workspace è unico: chat, knowledge base, nome/avatar AI, istruzioni e note memoria sono comuni. I nomi e colori degli utenti sono locali e non costituiscono identificazione certificata.

## Cloudflare Workers (Free)
1. Crea account gratuito e un Worker. Puoi usare la dashboard per incollare worker/worker.mjs e configurare le variabili/segreti, oppure dalla directory worker: `npx wrangler login`, poi modifica wrangler.toml e `npx wrangler deploy` (non attivare piani a pagamento).
2. APP_ORIGIN è solo l'origine (es. https://utente.github.io, senza percorso del repository); FIREBASE_WEB_API_KEY è la chiave pubblica Firebase; ALLOWED_UIDS è la lista dei due UID separati da virgola.
3. Imposta i secret NVIDIA_API_KEY, GROQ_API_KEY ecc. tramite dashboard, oppure `npx wrangler secret put NVIDIA_API_KEY` e `npx wrangler secret put GROQ_API_KEY`. Mai nel frontend. Imposta NVIDIA_MODELS / GROQ_MODELS ecc. come lista di ID esatti, separati da virgola, dopo aver verificato che siano gratuiti per il tuo account. Di default tutte le liste sono vuote: nessun modello è autorizzato. Custom API: imposta CUSTOM_BASE_URL (HTTPS, percorso base incluso /v1 se necessario), CUSTOM_API_KEY e CUSTOM_MODELS. OpenRouter consente solo ID terminanti :free. I provider devono avere endpoint OpenAI-compatible; /models può non essere disponibile, in quel caso inserisci l'ID a mano.
4. Copia l'URL HTTPS del Worker nel campo worker di config.js e ripubblica GitHub Pages. Il proxy verifica il token Firebase tramite Identity Toolkit, autorizza solo i due UID, limita l'origine e usa endpoint/chiavi fissati dall'amministratore. Non permette endpoint arbitrari scelti dal browser.
5. Accedi con i due account su dispositivi diversi. In menu modello seleziona provider, carica lista oppure inserisci ID; attiva Vision solo se documentata. Per GPT-OSS usa protocollo low/medium/high; per il Nemotron specifico seleziona il protocollo none/low/high, per altri modelli Auto. I parametri non verificati vengono rifiutati. Nessun Extra High simulato.
6. Su iPhone: Safari → Condividi → Aggiungi alla schermata Home.

## Limiti espliciti della V1
- Chat sincronizzate via Firestore al salvataggio; streaming visibile in diretta solo sul dispositivo che genera. Lock di 3 minuti per impedire generazioni contemporanee nella stessa chat (poi scade); si può generare in chat diverse. Nessun recupero automatico di risposte interrotte. La rigenerazione rimuove l'ultima risposta prima della chiamata.
- RAG lessicale, non vettoriale: fino a 4 estratti; PDF testuali prime 20 pagine (dipendenza PDF.js via CDN), testo fino a 30.000 caratteri/documento; no OCR, DOCX o XLSX. Immagini compresse a 800 px e 220 KB base64 ciascuna. Max 3 allegati per messaggio, 780 KB per chat, ultimi 24 messaggi inviati al modello e output max 4096 token. Non inviare dati sensibili ai provider.
- Memoria esplicita editabile (non auto-apprendimento). Dettatura e lettura tramite browser se supportate. Blocchi codice e anteprima HTML isolata, senza JS/rete; niente esecuzione Python, ricerca web live, tool calling automatico, modifica messaggi o voice mode full duplex. Nessuna presenza online individuale.
- Elimina tutte le chat richiede doppia conferma e rimuove i documenti chat condivisi; non elimina knowledge base, memoria o log dei provider. Non è un sistema di backup; Google Drive non integrato.
- Zero Cost: non attivare fatturazione, usa esclusivamente account e modelli gratuiti; le quote e i prezzi dei servizi possono cambiare. L'allowlist non verifica automaticamente il prezzo dei provider e non può impedire gli addebiti di una chiave esterna con fatturazione attiva. Le richieste non hanno fallback a pagamento. Non esiste garanzia di gratuità permanente.
- Backend e sincronizzazione richiedono configurazione reale. Non sono stati verificati con un account Firebase/Cloudflare o chiavi NVIDIA/Groq reali. Codice sorgente, non app nativa App Store.

Documentazione: https://firebase.google.com/docs/firestore/security/get-started · https://developers.cloudflare.com/workers/configuration/secrets/ · https://docs.api.nvidia.com/nim/reference/llm-apis · https://console.groq.com/docs/reasoning
