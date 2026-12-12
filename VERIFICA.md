# Verifica Omni-5.6

## Test eseguiti per questa versione

- Sintassi JavaScript/MJS: controllo locale superato.
- Node 22.16, SQLite locale: 6 test superati con `node --experimental-default-type=module --test tests/core.mjs`. Quote adattive, prenotazione/rilascio, protezione minuto, gestione header Groq e stime, streaming SSE, task e documenti.
- Chromium offline, `tests/live56.py`: superato con storage e rete simulati. Due barre NVIDIA, quattro metriche Groq, anteprima statica, Esegui/Stop, isolamento dal padre, console, touch, espansione e caricamento Three.js classico/modulo simulato.
- Integrità ZIP e checksum dei file verificati prima della consegna.

## Non verificato

Il test browser completo su server locale è stato bloccato dall’ambiente (ERR_BLOCKED_BY_ADMINISTRATOR). La suite completa Miniflare/Worker non è stata rieseguita: runtime non disponibile. I test originali di Omni-5.5 restano nel progetto ma non costituiscono nuovi risultati della 5.6. Non sono state utilizzate chiavi reali, effettuati deploy, o testati Firebase/NVIDIA/Groq in produzione. Safari iOS/iPadOS, WebGL reale e download effettivo di Three.js da CDN devono essere verificati. Non è stato svolto un audit indipendente. Le quote Groq stimate non includono il consumo esterno al Worker e possono differire dai limiti dell’organizzazione. Le quote NVIDIA interne pesano l’output, non tutti i token del prompt. Una risposta interrotta senza metadati può conservare la prenotazione. Le finestre sono mobili, il countdown indica il prossimo rilascio, non necessariamente il ripristino completo del saldo.

## Riproduzione

```bash
node --experimental-default-type=module --test tests/core.mjs
python tests/live56.py
shasum -a 256 -c SHA256SUMS.txt
```

Il test browser offline richiede Playwright e Chromium. Per il deployment seguire INSTALLAZIONE.md: il binding SQLite è obbligatorio per chi non ha ancora installato la 5.5. Non caricare chiavi API o configurazioni private nei test.
