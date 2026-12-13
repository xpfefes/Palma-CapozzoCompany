import {nativeThinking} from './thinking7.js';
import { estimateMessages } from './context65.js';
import { capability, nonChat, paidModel, retired, requestedEffort } from './model-caps.js';
import { ledger, Blocked, LedgerError, validLimits, meter, fingerprint } from './usage.mjs';
export { SharedUsage } from './usage.mjs';
import { groqSnapshot } from './quota.js';
function validMessage(m) {
  if (!m || !['system', 'assistant', 'user'].includes(m.role)) return false;
  if (typeof m.content === 'string') return true;
  return (
    m.role === 'user' &&
    Array.isArray(m.content) &&
    m.content.length <= 5 &&
    m.content.every(
      (p) =>
        (p?.type === 'text' && typeof p.text === 'string') ||
        (p?.type === 'image_url' &&
          typeof p.image_url?.url === 'string' &&
          /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(p.image_url.url)),
    )
  );
}
const secretPattern = /gsk_|nvapi-|sk-(?:or-|nry-|proj-|[a-z0-9]{12})|bearer\s+|gh[pousr]_|[\w.-]+@[\w.-]+\.[a-z]{2,}/i;
const validId = (id) =>
  typeof id === 'string' &&
  id.length > 0 &&
  id.length <= 250 &&
  !secretPattern.test(id) &&
  !/[\s\x00-\x1f]/.test(id);
const SOURCES = ['wikipedia', 'github', 'nvidia', 'pmc', 'arxiv', 'huggingface', 'crossref', 'openalex'];
const clean = (s) =>
  String(s ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
const cut = (s, n = 1200) => clean(s).slice(0, n);
async function publicFetch(url, type = 'json') {
  let r = await fetch(url, {
    headers: {
      'User-Agent': 'NEX-Omni/5.5 (personal educational research)',
      Accept: type === 'json' ? 'application/json' : 'text/plain,application/atom+xml',
    },
    signal: AbortSignal.timeout(12000),
    redirect: 'error',
  });
  if (!r.ok) throw Error('HTTP ' + r.status);
  const reader = r.body.getReader(),
    dec = new TextDecoder();
  let n = 0,
    text = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > 2000000) {
      await reader.cancel();
      throw Error('Risposta troppo grande');
    }
    text += dec.decode(value, { stream: true });
  }
  text += dec.decode();
  return type === 'json' ? JSON.parse(text) : text;
}
async function searchSource(source, q) {
  let e = encodeURIComponent(q),
    items = [],
    add = (title, url, text) => {
      let link;
      try {
        link = new URL(url);
      } catch {
        return;
      }
      if (title && link.protocol === 'https:' && !link.username && !link.password && url.length <= 1500)
        items.push({ source, title: cut(title, 240), url, text: cut(text) });
    };
  if (source === 'wikipedia') {
    let lang = /[àèéìòù]|\b(come|cosa|della|delle|italia|italiano|ricerca)\b/i.test(q) ? 'it' : 'en';
    let root = `https://${lang}.wikipedia.org`;
    let j = await publicFetch(
      root +
        '/w/api.php?action=query&generator=search&gsrsearch=' +
        e +
        '&gsrlimit=4&prop=extracts&exintro=1&explaintext=1&exchars=1200&format=json',
    );
    for (let x of Object.values(j.query?.pages || {})) add(x.title, root + '/?curid=' + x.pageid, x.extract);
  }
  if (source === 'github' || source === 'nvidia') {
    let j = await publicFetch(
      'https://api.github.com/search/repositories?per_page=4&q=' +
        encodeURIComponent(source === 'nvidia' ? q + ' org:NVIDIA' : q),
    ).catch((e) => {
      if (source === 'github') throw e;
      return { failed: true };
    });
    for (let x of j.items || [])
      add(
        x.full_name,
        x.html_url,
        `${x.description || ''} | ${x.language || ''} | aggiornato ${x.updated_at || ''}`,
      );
    if (source === 'nvidia') {
      try {
        let index = await publicFetch('https://docs.nvidia.com/nim/large-language-models/llms.txt', 'text');
        let words = q
          .toLowerCase()
          .split(/\W+/)
          .filter((w) => w.length > 2);
        let ranked = index
          .split('\n')
          .map((l) => ({ l, score: words.filter((w) => l.toLowerCase().includes(w)).length }))
          .filter((x) => x.score && /https:\/\/docs\.nvidia\.com\//.test(x.l))
          .sort((a, b) => b.score - a.score)
          .slice(0, 3);
        for (let { l } of ranked) {
          let m = l.match(/\[([^\]]+)\]\((https:\/\/docs\.nvidia\.com\/[^)]+)\)(.*)/);
          if (m) add(m[1], m[2], m[3] || 'Voce indice documentazione NVIDIA');
        }
      } catch {
        if (!items.length) throw Error('NVIDIA Docs non disponibile');
      }
      if (j.failed && !items.length) throw Error('GitHub non disponibile');
    }
  }
  if (source === 'pmc') {
    let j = await publicFetch(
      'https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=4&query=' +
        encodeURIComponent('(' + q + ') AND OPEN_ACCESS:Y'),
    );
    for (let x of j.resultList?.result || [])
      add(
        x.title,
        x.pmcid
          ? 'https://pmc.ncbi.nlm.nih.gov/articles/' + x.pmcid + '/'
          : 'https://europepmc.org/article/' + encodeURIComponent(x.source) + '/' + encodeURIComponent(x.id),
        `${x.pubYear || ''} ${x.authorString || ''}. ${x.abstractText || ''}`,
      );
  }
  if (source === 'arxiv') {
    let query = q
      .replace(/[^\p{L}\p{N} .-]/gu, ' ')
      .trim()
      .slice(0, 150);
    let xml = await publicFetch(
      'https://export.arxiv.org/api/query?search_query=' +
        encodeURIComponent('all:"' + query + '"') +
        '&start=0&max_results=4',
      'text',
    );
    for (let m of xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/g)) {
      let tag = (t) => m[1].match(new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + t + '>'))?.[1] || '';
      add(tag('title'), clean(tag('id')).replace(/^http:/, 'https:'), tag('published') + ' ' + tag('summary'));
    }
  }
  if (source === 'huggingface') {
    let j = await publicFetch('https://huggingface.co/api/models?limit=4&search=' + e);
    for (let x of j)
      add(
        x.id,
        'https://huggingface.co/' + x.id,
        `Tag: ${(x.tags || []).join(', ')} | Download: ${x.downloads ?? 'n.d.'}`,
      );
  }
  if (source === 'crossref') {
    let j = await publicFetch('https://api.crossref.org/works?rows=4&query=' + e);
    for (let x of j.message?.items || [])
      add(
        x.title?.[0],
        x.DOI ? 'https://doi.org/' + x.DOI : x.URL,
        `${x['published']?.['date-parts']?.[0]?.join('-') || ''} ${x['container-title']?.[0] || ''}. ${x.abstract || 'Metadati bibliografici; abstract non disponibile.'}`,
      );
  }
  if (source === 'openalex') {
    let j = await publicFetch('https://api.openalex.org/works?per-page=4&filter=is_oa:true&search=' + e);
    for (let x of j.results || []) {
      let words = [];
      for (let [w, ps] of Object.entries(x.abstract_inverted_index || {}))
        for (let p of ps) if (p < 500) words[p] = w;
      add(
        x.display_name,
        x.doi || x.id,
        `${x.publication_year || ''} ${words.join(' ') || 'Metadati open access'}`,
      );
    }
  }
  if (source === 'nvidia') {
    const docs = items.filter((x) => x.url.startsWith('https://docs.nvidia.com/'));
    return [...docs.slice(0, 2), ...items.filter((x) => !docs.includes(x))].slice(0, 4);
  }
  return items.slice(0, 4);
}
export async function research(data) {
  let jobs = Array.isArray(data.jobs) ? data.jobs.slice(0, 4) : [];
  jobs = jobs
    .filter(
      (j) =>
        SOURCES.includes(j.source) &&
        typeof j.query === 'string' &&
        j.query.trim() &&
        !secretPattern.test(j.query),
    )
    .map((j) => ({ source: j.source, query: j.query.trim().slice(0, 180) }));
  jobs = jobs.filter((j, i) => jobs.findIndex((x) => x.source === j.source) === i);
  if (!jobs.length) throw Error('Nessuna fonte valida');
  let results = await Promise.all(
    jobs.map(async (j) => {
      try {
        return { ...j, items: await searchSource(j.source, j.query) };
      } catch (e) {
        return { ...j, items: [], error: /^HTTP \d+$/.test(e.message) ? e.message : 'Fonte non disponibile' };
      }
    }),
  );
  return { results };
}

const fixed = {
  nvidia: 'https://integrate.api.nvidia.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  nara: 'https://router.bynara.id/v1',
};
const secretNames = {
  nvidia: 'NVIDIA_API_KEY',
  groq: 'GROQ_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  nara: 'NARA_API_KEY',
  custom: 'CUSTOM_API_KEY',
};
const split = (s) =>
  String(s || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
let nvidiaCatalogCache = null;
const unavailableNvidia = new Map();
async function unavailableKey(key,id){return (await fingerprint('nvidia:'+key))+':'+id;}
async function temporarilyUnavailable(key,id,env){const k=await unavailableKey(key,id),until=unavailableNvidia.get(k)||0;if(until>Date.now())return true;unavailableNvidia.delete(k);try{const r=await ledger(env,'modelStatus',{credential:await fingerprint('nvidia:'+key)});return (r.unavailable||[]).includes(id);}catch{return false;}}
async function markUnavailable(key,id,env){if(unavailableNvidia.size>=256)unavailableNvidia.delete(unavailableNvidia.keys().next().value);unavailableNvidia.set(await unavailableKey(key,id),Date.now()+10*60*1000);try{await ledger(env,'modelUnavailable',{credential:await fingerprint('nvidia:'+key),model:id});}catch{}}

async function nvidiaCatalog(key, endpoint, refresh = false) {
  if (!refresh && nvidiaCatalogCache?.key === key && Date.now() - nvidiaCatalogCache.at < 300000)
    return nvidiaCatalogCache.data;
  let seen = new Set(), data = [], after = null;
  for (let page=0;page<20;page++) {
    const address = new URL(endpoint+'/models');
    if(after) address.searchParams.set('after',after);
    const r=await fetch(address.toString(), {headers:{Authorization:'Bearer '+key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!r.ok) throw Error('catalog:'+r.status);
    const j=await r.json();
    if(!Array.isArray(j.data)) throw Error('catalog:invalid');
    for(const x of j.data) if(validId(x?.id)&&!retired(x)&&!seen.has(x.id)){seen.add(x.id);data.push(x);}
    if(j.has_more!==true) break;
    const next=j.last_id || j.data.at(-1)?.id;
    if(!validId(next)||next===after||page===19) throw Error('catalog:pagination');
    after=next;
  }
  nvidiaCatalogCache = { key, at: Date.now(), data };
  return data;
}
function freeAlt(provider,x){
 if(provider==='openrouter') return !paidModel(x)&&(x.id==='openrouter/free'||x.id.endsWith(':free'));
 if(provider!=='nara')return false;
 // A marketing label or a temporary free daily allowance is not a zero price.
 const price=x.pricing;
 if(paidModel(x))return false;
 return !/^(?:auto|combo)\/|:online$/i.test(x.id)&&price&&[price.prompt??price.input,price.completion??price.output].every(v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number(v)===0)&&Object.values(price).every(v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number(v)===0);
}
// Nara's authenticated catalog lists account-entitled aliases, not just zero-priced models.
function naraEntry(x) {
 const e=entry('nara',x,[x.id]);
 const zero=freeAlt('nara',x), inactive=retired(x);
 return {...e,selectable:!inactive&&e.kind!=='other',autoEligible:false,
   unavailable:inactive,quotaConsentRequired:!zero,zeroPriceVerified:!!zero};
}
function entry(provider, x, allowed) {
  let other = nonChat(x.id, x),
    paid = provider === 'nvidia' && paidModel(x),
    approved = allowed.includes(x.id),
    cap = capability(provider, x.id, x);
  return {
    id: x.id,
    name: String(x.display_name||x.name||x.id).slice(0,250),
    kind: other ? 'other' : 'chat-or-unknown',
    autoEligible: approved && !other && !paid,
    selectable: !other && !paid && (approved || provider === 'nvidia'),
    approvalRequired: !approved,
    paid,
    cap,
  };
}
export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin');
    const cors = {
      'Access-Control-Allow-Origin': env.APP_ORIGIN || 'null',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      Vary: 'Origin',
      'Cache-Control': 'no-store',
    };
    const reply = (body, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (!env.APP_ORIGIN || origin !== env.APP_ORIGIN) return reply({ error: 'Origin non autorizzata' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return reply({ error: 'Metodo non supportato' }, 405);
    try {
      const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
      if (!token || !env.FIREBASE_WEB_API_KEY || !env.ALLOWED_UIDS)
        return reply({ error: 'Autenticazione richiesta' }, 401);
      const verify = await fetch(
        'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' +
          encodeURIComponent(env.FIREBASE_WEB_API_KEY),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: token }),
          redirect: 'error',
        },
      );
      if (!verify.ok) return reply({ error: 'Token non valido' }, 401);
      const account = (await verify.json()).users?.[0],
        uid = account?.localId;
      if (account?.disabled) return reply({ error: 'Account disabilitato' }, 403);
      if (!uid || !split(env.ALLOWED_UIDS).includes(uid)) return reply({ error: 'Utente non autorizzato' }, 403);
      const route = new URL(req.url).pathname;
      if (!['/chat', '/models', '/research', '/plan', '/usage', '/limits'].includes(route))
        return reply({ error: 'Endpoint non trovato' }, 404);
      if (Number(req.headers.get('Content-Length') || 0) > 1600000)
        return reply({ error: 'Richiesta troppo grande' }, 413);
      const input = req.body?.getReader(),
        decoder = new TextDecoder();
      let bytes = 0,
        raw = '';
      if (!input) return reply({ error: 'Corpo mancante' }, 400);
      for (;;) {
        const { done, value } = await input.read();
        if (done) break;
        bytes += value.length;
        if (bytes > 1600000) {
          await input.cancel();
          return reply({ error: 'Richiesta troppo grande' }, 413);
        }
        raw += decoder.decode(value, { stream: true });
      }
      raw += decoder.decode();
      if (raw.length > 1600000) return reply({ error: 'Richiesta troppo grande' }, 413);
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        return reply({ error: 'JSON non valido' }, 400);
      }
      if (!data || typeof data !== 'object') return reply({ error: 'Dati mancanti' }, 400);
      const workmode=data.workmode==='duty'?'duty':'chat';
      if ((['/plan','/research'].includes(route)||(route==='/chat'&&['compact','check'].includes(data.kind)))&&workmode!=='duty') return reply({error:'Strumenti riservati a Duty'},403);
      const admins=split(env.NEX_ADMIN_UIDS);
      const admin=admins.length ? admins.includes(uid) : true;
      if (route === '/limits') {
        if (!admin) return reply({ error: 'Amministratore richiesto' }, 403);
        const secret=env.NEX_ADMIN_CODE;
        if(typeof secret!=='string'||secret.length<8||secret.length>256) return reply({error:'Configura NEX_ADMIN_CODE nei Secrets Cloudflare (8–256 caratteri).'},403);
        const supplied=typeof data.code==='string'&&data.code.length<=256?data.code:'';
        const digest=async v=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
        const [a,b]=await Promise.all([digest(secret),digest(supplied)]);
        let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
        const gate=await ledger(env,'adminAttempt',{actor:uid,verified:diff===0});
        if(!gate.ok)return reply({error:gate.locked?'Troppi tentativi. Riprova tra 15 minuti.':'Codice non valido.',retryAfter:gate.retryAfter},gate.locked?429:403);
        if(data.action==='read')return reply(await ledger(env,'readConfig',{}));
        if(data.action!=='write'||!validLimits(data.limits)||(data.limits.minute??40)>40)return reply({error:'Limiti non validi: 1–20000 unità; guardia 1–40 al minuto.'},400);
        return reply(await ledger(env,'configure',{limits:data.limits}));
      }
      if (route === '/usage') {
        const gkey=typeof data.personalGroqKey==='string' && /^gsk_[\w-]{10,}$/.test(data.personalGroqKey) && data.personalGroqKey.length<300 ? data.personalGroqKey : env.GROQ_API_KEY;
        const groqCredential=gkey && validId(data.groqModel) ? await fingerprint('groq:'+gkey) : '';
        return reply({ ...(await ledger(env, 'snapshot', { history: data.history === true, workmode, groqCredential, groqModel:groqCredential?data.groqModel:null })) });
      }
      if (
        route === '/research' &&
        (!Array.isArray(data.jobs) || data.jobs.some((j) => !j || secretPattern.test(j.query)))
      )
        return reply({ error: 'Controlla i termini di ricerca' }, 400);
      if (route === '/research') return reply(await research(data));
      const provider = data.provider;
      if (!Object.hasOwn(secretNames, provider)) return reply({ error: 'Provider non autorizzato' }, 400);
      const personal =
        provider === 'groq' &&
        typeof data.personalGroqKey === 'string' &&
        /^gsk_[\w-]{10,}$/.test(data.personalGroqKey) &&
        data.personalGroqKey.length < 300;
      if (provider === 'groq' && data.personalGroqKey && !personal)
        return reply({ error: 'Chiave Groq non valida' }, 400);
      const alt=['openrouter','nara'].includes(provider);
      const altKey=typeof data.personalAltKey==='string'&&data.personalAltKey.length<300&& (provider==='openrouter'?/^sk-or-v1-[\w-]{10,}$/:/^sk-nry-[\w-]{10,}$/).test(data.personalAltKey)?data.personalAltKey:'';
      if (alt && data.personalAltKey && !altKey) return reply({error:'Chiave personale non valida'},400);
      const key = personal ? data.personalGroqKey : alt&&altKey?altKey:env[secretNames[provider]],
        base = provider === 'custom' ? env.CUSTOM_BASE_URL : fixed[provider],
        allowed = split(env[provider.toUpperCase() + '_MODELS']);
      if (!key || !base || (provider !== 'nvidia' && !allowed.length && !personal && !alt))
        return reply({ error: 'Provider disabilitato: configura chiave e modelli consentiti nel Worker' }, 403);
      const url = new URL(base);
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
        return reply({ error: 'Base URL non valida' }, 400);
      if (provider === 'custom' && url.hostname.endsWith('.nvidia.com'))
        return reply({ error: 'Usa il provider NVIDIA' }, 400);
      const endpoint = base.replace(/\/$/, '');
      const headers = {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        Accept: route === '/chat' ? 'text/event-stream' : 'application/json',
      };
      if (route === '/models') {
        if (provider === 'nvidia') {
          try {
            let all = await nvidiaCatalog(key, endpoint, data.refresh === true);
            const credentialHash=await fingerprint('nvidia:'+key);
            let unavailable=[];try{unavailable=(await ledger(env,'modelStatus',{credential:credentialHash})).unavailable||[];}catch{}
            return reply({
              data: all.map(x=>{const e=entry(provider,x,allowed);return ((unavailableNvidia.get(credentialHash+':'+x.id)||0)>Date.now()||unavailable.includes(x.id))?{...e,selectable:false,autoEligible:false,unavailable:true}:e;}),
              complete: true,
              checkedAt: Date.now(),
            });
          } catch (e) {
            return reply({ error: 'Catalogo NVIDIA non disponibile' }, 502);
          }
        }
        let r = await fetch(endpoint + '/models', { headers, redirect: 'error' });
        if (!r.ok) return reply({ error: r.status===401?'Chiave API rifiutata dal provider':r.status===403?'Accesso al catalogo negato dal provider':'Catalogo provider non disponibile', upstream: r.status }, [401,403,429].includes(r.status)?r.status:502);
        let j = await r.json();
        if(provider==='nara') {
          if(!Array.isArray(j.data))return reply({error:'Formato catalogo NaraRouter non valido'},502);
          const seen=new Set();
          return reply({data:j.data.filter(x=>validId(x?.id)&&!seen.has(x.id)&&seen.add(x.id)).map(naraEntry)});
        }
        return reply({
          data: (j.data || [])
            .filter((x) => validId(x?.id) && (alt ? freeAlt(provider,x) : personal || allowed.includes(x.id)))
            .filter((x) => !nonChat(x.id, x) && !retired(x))
            .map((x) => entry(provider, x, personal || alt ? [x.id] : allowed)),
        });
      }
      if (!validId(data.model)) return reply({ error: 'ID modello non valido' }, 400);
      let modelMeta = {};
      let approved = allowed.includes(data.model);
      if (provider === 'nvidia') {
        if (!approved && (route !== '/chat' || data.manualConfirmed !== true))
          return reply({ error: 'Conferma manualmente un endpoint gratuito NVIDIA.' }, 403);
        try {
          modelMeta = (await nvidiaCatalog(key, endpoint)).find((x) => x.id === data.model);
          if (!modelMeta) modelMeta=(await nvidiaCatalog(key,endpoint,true)).find(x=>x.id===data.model);
          if (!modelMeta || await temporarilyUnavailable(key,data.model,env))
            return reply({ error: 'Modello non presente nel catalogo NVIDIA attivo. Aggiorna il catalogo.' }, 404);
        } catch {
          return reply({ error: 'Catalogo NVIDIA non disponibile' }, 502);
        }
        if (paidModel(modelMeta))
          return reply({ error: 'Zero Cost: il catalogo indica un modello a pagamento' }, 403);
        if (nonChat(data.model, modelMeta))
          return reply({ error: 'Questo modello richiede un endpoint diverso dalla chat' }, 400);
      } else if (alt) {
        const r=await fetch(endpoint+'/models',{headers,redirect:'error'});
        if(!r.ok)return reply({error:'Catalogo provider non verificabile',upstream:r.status},[401,403,429].includes(r.status)?r.status:503);
        modelMeta=(await r.json()).data?.find(x=>x.id===data.model);
        if(!modelMeta||nonChat(data.model,modelMeta)||retired(modelMeta))return reply({error:'Modello non disponibile per questa chiave o non compatibile con la chat'},403);
        if(provider==='openrouter'&&!freeAlt(provider,modelMeta))return reply({error:'Zero Cost: prezzo gratuito non verificato'},403);
        if(provider==='nara'&&!freeAlt(provider,modelMeta)) {
          if(!altKey)return reply({error:'Per usare la quota NaraRouter con possibili addebiti configura una chiave personale.'},403);
          if(data.naraQuotaConsent!==true)return reply({error:'NaraRouter: conferma il possibile consumo di saldo prima di usare il modello.',code:'NARA_QUOTA_CONSENT'},403);
        }
      } else if (!approved && !personal) return reply({ error: 'Modello non nella lista autorizzata' }, 403);
      if (provider === 'openrouter' && data.model!=='openrouter/free' && !data.model.endsWith(':free'))
        return reply({ error: 'Zero Cost: OpenRouter accetta solo modelli :free' }, 403);
      if (
        !Array.isArray(data.messages) ||
        data.messages.length > 512 ||
        !data.messages.length ||
        data.messages.some((m) => !validMessage(m))
      )
        return reply({ error: 'Messaggi non validi' }, 400);
      let payload = {
        model: data.model,
        messages: data.messages,
        stream: route === '/chat',
        max_tokens: route === '/plan' ? 2048 : provider === 'nvidia' ? 65536 : 8192,
      };
      if (route === '/plan') {
        if (
          provider !== 'nvidia' ||
          ![
            'thinkingmachines/inkling-2-small',
            'moonshotai/kimi-k3.1-pro',
            'nvidia/nemotron-3.5-super-vl-120b-a12b',
          ].includes(data.model)
        )
          return reply({ error: 'Planner non supportato' }, 400);
        payload.tools = [
          {
            type: 'function',
            function: {
              name: 'search_public',
              description: 'Search public knowledge sources; send only non-sensitive search terms.',
              parameters: {
                type: 'object',
                properties: { source: { type: 'string', enum: SOURCES }, query: { type: 'string' } },
                required: ['source', 'query'],
                additionalProperties: false,
              },
            },
          },
          {
            type: 'function',
            function: {
              name: 'calculator',
              description: 'Evaluate arithmetic using + - * / % ^ and parentheses',
              parameters: {
                type: 'object',
                properties: { expression: { type: 'string' } },
                required: ['expression'],
                additionalProperties: false,
              },
            },
          },
        ];
        payload.tool_choice = 'auto';
      }
      const cap = capability(provider, data.model, modelMeta);
      // Do not let an explicitly text-only Credits model silently discard images.
      // Unknown catalog capability can still be tried by an explicitly selected client.
      const imageCount=data.messages.reduce((n,m)=>n+(Array.isArray(m.content)?m.content.filter(p=>p.type==='image_url').length:0),0);
      if(['groq','openrouter','nara'].includes(provider)&&imageCount&&cap.visionDeclared&&!cap.vision)
        return reply({error:'Questo modello non supporta immagini. Seleziona AUTO sullo stesso provider.'},400);
      if(cap.maxImages&&imageCount>cap.maxImages)
        return reply({error:'Il modello accetta al massimo '+cap.maxImages+' immagini per richiesta.'},400);
      const requested = provider==='nara' ? 0 :
        data.quotaProbe && provider === 'groq' ? 512 : data.kind === 'compact' ? 2048 : payload.max_tokens;
      payload.max_tokens = Math.min(requested, cap.maxTokens ?? requested);
      if (provider !== 'nvidia' && Number.isSafeInteger(data.outputHint) && data.outputHint > 0)
        payload.max_tokens = Math.min(payload.max_tokens, data.outputHint);
      if (cap.contextTokens) {
        const estimatedInput = estimateMessages(data.messages).n;
        payload.max_tokens = Math.max(1, Math.min(payload.max_tokens, cap.contextTokens - estimatedInput - 64));
      }
      // NaraRouter documents omission of max_tokens for automatic output sizing.
      if(provider==='nara')delete payload.max_tokens;
      if (data.effort && data.effort !== 'auto') {
        try {
          let c = cap;
          if (provider !== 'nvidia' && /^(openai\/gpt-oss-(20b|120b))$/.test(data.model) && data.mode === 'oss')
            c = { efforts: { low: 'low', medium: 'medium', high: 'high' } };
          payload.reasoning_effort = requestedEffort(c, data.effort, data.forceEffort === true);
        } catch (e) {
          return reply({ error: e.message + '. Usa AUTO o Force Effort.' }, 400);
        }
      }
      if(route==='/chat'&&data.thinking7&&typeof data.thinking7==='object')nativeThinking(payload,provider,data.model,data.thinking7,cap);
      if(provider==='openrouter')payload.provider={max_price:{prompt:0,completion:0},allow_fallbacks:false};
      if (route === '/chat' && provider === 'nvidia') payload.stream_options = { include_usage: true };
      if (provider === 'groq') {
        payload.max_completion_tokens = payload.max_tokens;
        delete payload.max_tokens;
        if (route === '/chat' && data.quotaProbe === true) {
          payload = {
            model: data.model,
            messages: [{ role: 'user', content: 'Reply only OK.' }],
            stream: false,
            max_completion_tokens: 512,
            ...(/^openai\/gpt-oss-(20b|120b)$/.test(data.model) ? { reasoning_effort: 'low' } : {}),
          };
        }
      }
      const actor = await fingerprint('firebase:' + uid);
      const credential = provider === 'groq' ? await fingerprint('groq:' + key) : '';
      const profile =
        ['Giuseppe', 'Davide'].find(
          (p) =>
            p.toLowerCase() ===
            String(data.profile || '')
              .trim()
              .toLowerCase(),
        ) || 'Altro';
      const kind =
        route === '/plan'
          ? 'plan'
          : data.quotaProbe === true
            ? 'probe'
            : ['compact', 'regenerate', 'continue', 'check', 'recovery'].includes(data.kind)
              ? data.kind
              : 'chat';
      let upstream,
        finish,
        attempt = 0;
      for (;;) {
        if (req.signal.aborted) return reply({ error: 'Richiesta annullata' }, 499);
        const reservation = await ledger(env, 'reserve', {
          provider,workmode,effort:payload.reasoning_effort||data.effort||'auto',
          maxTokens: provider === 'nvidia' ? payload.max_tokens : null,
          model: data.model,
          profile,
          actor,
          credential,
          kind,
          retry: attempt > 0 || kind === 'regenerate' || kind === 'recovery',
          fallback: data.fallback === true,
        });
        if (reservation.blocked) throw new Blocked(reservation);
        if (provider === 'nvidia' && reservation.maxTokens) payload.max_tokens = Math.min(payload.max_tokens,reservation.maxTokens);
        if(payload.reasoning_budget!=null){if(payload.max_tokens<=1024)delete payload.reasoning_budget;else payload.reasoning_budget=Math.min(payload.reasoning_budget,payload.max_tokens-1024);}
        const start = Date.now();
        finish = (status, usage = {}, estimatedOutput = null, rejected = false) => {
          const settled=ledger(env,'finish',{
            id:reservation.id,status,duration:Math.max(1,Date.now()-start),
            input:usage.prompt_tokens??null,output:usage.completion_tokens??null,
            estimatedOutput,rejected,
          }).catch(()=>console.warn('usage.finish.failed'));
          ctx.waitUntil(settled);
          return settled;
        };
        try {
          upstream = await fetch(endpoint + '/chat/completions', {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
            redirect: 'error',
            signal: req.signal,
          });
        } catch (e) {
          finish(req.signal.aborted ? 499 : 502);
          return reply({ error: 'Provider non raggiungibile' }, 502);
        }
        if (upstream.ok) break;
        await finish(upstream.status, {}, null, [400,401,403,404,422,429,503].includes(upstream.status));
        if(provider==='nvidia'&&route==='/chat'&&upstream.status===404){await markUnavailable(key,data.model,env);nvidiaCatalogCache=null;}
        const reader = upstream.body?.getReader();
        let failure = '';
        if (reader) {
          try {
            const dec = new TextDecoder();
            while (failure.length < 4000) {
              const { value, done } = await reader.read();
              if (done) break;
              failure += dec.decode(value, { stream: true });
            }
          } finally {
            await reader.cancel().catch(() => {});
          }
        }
        if (provider !== 'nvidia' || route !== '/chat' || ![400, 422].includes(upstream.status) || ++attempt >= 8)
          break;
        if (payload.stream_options && /stream_options|include_usage|stream options/i.test(failure)) {
          delete payload.stream_options;
          continue;
        }
        if (
          payload.max_tokens <= 1024 ||
          !/max_tokens|max_completion_tokens|completion.token|output.token|context.length|context window/i.test(
            failure,
          )
        )
          break;
        const explicit = Number(
          failure.match(
            /(?:must be (?:less than or equal to|at most)|maximum(?: allowed)?(?: value)?(?: is)?|<=)\s*[:=]?\s*(\d{2,7})\b/i,
          )?.[1],
        );
        payload.max_tokens =
          explicit > 0 && explicit < payload.max_tokens
            ? explicit
            : Math.max(1024, Math.floor(payload.max_tokens / 2));
      }
      const quotaHeaders = {};
      if (provider === 'groq')
        for (const h of [
          'X-RateLimit-Remaining-Requests',
          'X-RateLimit-Limit-Requests',
          'X-RateLimit-Remaining-Tokens',
          'X-RateLimit-Limit-Tokens',
          'X-RateLimit-Reset-Requests',
          'X-RateLimit-Reset-Tokens',
          'Retry-After',
          'X-RateLimit-Remaining-Requests-Minute',
          'X-RateLimit-Remaining-Tokens-Day',
          'X-RateLimit-Limit-Requests-Minute',
          'X-RateLimit-Limit-Tokens-Day',
          'X-RateLimit-Reset-Requests-Minute',
          'X-RateLimit-Reset-Tokens-Day',
          'X-RateLimit-Limit-Requests-Day','X-RateLimit-Remaining-Requests-Day','X-RateLimit-Reset-Requests-Day','X-RateLimit-Limit-Tokens-Minute','X-RateLimit-Remaining-Tokens-Minute','X-RateLimit-Reset-Tokens-Minute',
        ]) {
          let v = upstream.headers.get(h);
          if (v !== null) quotaHeaders[h] = v;
        }
      const exposed =
        'X-NEX-Max-Tokens, X-NEX-Requested, X-NEX-Credential, X-NEX-Context, X-RateLimit-Remaining-Requests, X-RateLimit-Limit-Requests, X-RateLimit-Remaining-Tokens, X-RateLimit-Limit-Tokens, X-RateLimit-Reset-Requests, X-RateLimit-Reset-Tokens, Retry-After, X-RateLimit-Remaining-Requests-Minute, X-RateLimit-Remaining-Tokens-Day, X-RateLimit-Limit-Requests-Minute, X-RateLimit-Limit-Tokens-Day, X-RateLimit-Reset-Requests-Minute, X-RateLimit-Reset-Tokens-Day, X-RateLimit-Limit-Requests-Day, X-RateLimit-Remaining-Requests-Day, X-RateLimit-Reset-Requests-Day, X-RateLimit-Limit-Tokens-Minute, X-RateLimit-Remaining-Tokens-Minute, X-RateLimit-Reset-Tokens-Minute';
      if (credential) {
        quotaHeaders['X-NEX-Credential'] = credential;
        const snapshot=groqSnapshot(upstream,data.model,Date.now());
        ctx.waitUntil(ledger(env,'groqQuota',{credential,model:data.model,snapshot}).catch(()=>console.warn('usage.groqQuota.failed')));
      }
      if (!upstream.ok) {
        return new Response(JSON.stringify({ error: upstream.status===404&&provider==='nvidia'?'Modello NVIDIA non raggiungibile. Riprova tra 10 minuti o seleziona AUTO.':'Errore provider', upstream: upstream.status }), {
          status: upstream.status >= 400 && upstream.status <= 599 ? upstream.status : 502,
          headers: {
            ...cors,
            ...quotaHeaders,
            'Content-Type': 'application/json',
            'Access-Control-Expose-Headers': exposed,
          },
        });
      }
      if (upstream.status === 202 || !upstream.body) {
        await finish(503, {}, null, true);
        return reply({ error: 'Risposta asincrona o vuota del provider' }, 503);
      }
      const sse = upstream.headers.get('Content-Type')?.includes('text/event-stream');
      return new Response(meter(upstream.body, sse, finish), {
        headers: {
          ...cors,
          ...quotaHeaders,
          'Content-Type': sse ? 'text/event-stream' : 'application/json',
          'X-Content-Type-Options': 'nosniff',
          'Access-Control-Expose-Headers': exposed,
          'X-NEX-Requested': String(requested),
          'X-NEX-Context': String(cap.contextTokens || ''),
          'X-NEX-Max-Tokens': String(payload.max_tokens ?? payload.max_completion_tokens ?? 0),
        },
      });
    } catch (e) {
      if (e instanceof Blocked)
        return new Response(
          JSON.stringify({ error: 'Quota interna NVIDIA raggiunta', code: 'NEX_LIMIT', ...e.result }),
          {
            status: 429,
            headers: {
              ...cors,
              'Content-Type': 'application/json',
              'Retry-After': String(e.result.retryAfter),
              'Access-Control-Expose-Headers': 'Retry-After',
            },
          },
        );
      if (e instanceof LedgerError)
        return reply({ error: 'Registro NEX non disponibile. Richiesta bloccata.', code: 'NEX_LEDGER' }, 503);
      return reply({ error: 'Errore proxy o richiesta non valida' }, 502);
    }
  },
};
