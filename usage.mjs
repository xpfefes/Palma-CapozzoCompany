// One private Durable Object per deployment. Clients cannot select the ledger, clock or actor.
export const policies = [
  ['minute', 60000, 40, '60 secondi'],
  ['five', 18000000, 160, 'Session limit · 5 ore'],
  ['week', 604800000, 800, 'Weekly limit'],
];
const DAY = 86400000;
export const TOKENS_PER_CREDIT = 16384;
export function validLimits(l) {
  return policies.every(([k]) => (k === 'minute' && l?.[k] == null) || (Number.isSafeInteger(l?.[k]) && l[k] >= 1 && l[k] <= 20000));
}
export class SharedUsage {
  constructor(state, env) {
    this.store = state.storage;
    this.env = env;
    this.sql = state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, at INTEGER NOT NULL, provider TEXT NOT NULL, model TEXT NOT NULL,
      profile TEXT NOT NULL, actor TEXT NOT NULL, credential TEXT NOT NULL, kind TEXT NOT NULL,
      retry INTEGER NOT NULL, fallback INTEGER NOT NULL, status INTEGER, duration INTEGER, inp INTEGER, outp INTEGER
    );
    CREATE INDEX IF NOT EXISTS time_index ON events(at);
    CREATE INDEX IF NOT EXISTS budget ON events(provider, at);
    CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY, limits TEXT);
    CREATE TABLE IF NOT EXISTS groq_headers(credential TEXT NOT NULL, model TEXT NOT NULL, observed INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(credential,model));`);
    if (!this.sql.exec("PRAGMA table_info(events)").toArray().some(x => x.name === "credits")) this.sql.exec("ALTER TABLE events ADD COLUMN credits INTEGER NOT NULL DEFAULT 1");
  }
  limits() {
    const row = this.sql.exec('SELECT limits FROM config WHERE id=1').toArray()[0];
    const limits = row
      ? JSON.parse(row.limits)
      : Object.fromEntries(policies.map(([k, , n]) => [k, Number(this.env['NEX_LIMIT_' + k.toUpperCase()] ?? n)]));
    if (!validLimits(limits)) throw Error('Invalid quota configuration');
    return {...limits,minute:limits.minute??40};
  }
  window(at, limits, key, span, label) {
    const rows = this.sql.exec("SELECT at, credits FROM events WHERE provider='nvidia' AND at>? ORDER BY at", at-span).toArray();
    const weight = r => key === 'minute' ? 1 : r.credits;
    const used = rows.reduce((n,r)=>n+weight(r),0);
    let freed=0, resetAt=null;
    if (used >= limits[key]) for(const r of rows){freed += weight(r); if(used-freed < limits[key]){resetAt=r.at+span;break;}}
    return {key,label,limit:limits[key],used,nextAt:rows.length?rows[0].at+span:null,clearAt:rows.length?rows.at(-1).at+span:null,resetAt};
  }
  blocks(at, limits) {
    return policies.map(([k,span,,label])=>this.window(at,limits,k,span,label)).filter(w=>w.resetAt!==null);
  }
  apply(action, x, at) {
    if(action==='groqQuota'){
      this.sql.exec('INSERT INTO groq_headers VALUES(?,?,?,?) ON CONFLICT(credential,model) DO UPDATE SET observed=excluded.observed,data=excluded.data WHERE excluded.observed>=groq_headers.observed',x.credential,x.model,x.snapshot.at,JSON.stringify(x.snapshot));
      return {ok:true};
    }
    if (action === 'finish') {
      this.sql.exec(
        `UPDATE events SET status=?, duration=?, inp=?, outp=?, credits=CASE WHEN provider!='nvidia' THEN credits WHEN ? IS NOT NULL THEN MIN(credits,MAX(1,CAST((?+16383)/16384 AS INTEGER))) WHEN ? IN (400,401,403,404,422,429,503) THEN 1 ELSE credits END WHERE id=? AND status IS NULL`,
        x.status,
        x.duration,
        x.input,
        x.output,
        x.output, x.output, x.status,
        x.id,
      );
      return { ok: true };
    }
    if (action === 'configure') {
      if (!validLimits(x.limits)) return { error: 'Limiti non validi' };
      this.sql.exec(
        'INSERT OR REPLACE INTO config VALUES(1,?)',
        JSON.stringify({minute:this.limits().minute,...x.limits}),
      );
      return { ok: true };
    }
    const limits = this.limits();
    if (action === 'reserve') {
      let credits=1, maxTokens=null;
      if (x.provider === 'nvidia') {
        const blocked = this.blocks(at, limits);
        if (blocked.length) {
          const resetAt = Math.max(...blocked.map((b) => b.resetAt));
          return { blocked, serverAt: at, resetAt, retryAfter: Math.ceil((resetAt - at) / 1000) };
        }
        const available=Math.min(...policies.filter(([k])=>k!=='minute').map(([k,span,,label])=>{const w=this.window(at,limits,k,span,label);return w.limit-w.used;}));
        maxTokens=Math.min(Math.max(1,Number.isSafeInteger(x.maxTokens)?x.maxTokens:TOKENS_PER_CREDIT),available*TOKENS_PER_CREDIT);
        credits=Math.max(1,Math.ceil(maxTokens/TOKENS_PER_CREDIT));
      }
      this.sql.exec('DELETE FROM events WHERE id IN (SELECT id FROM events WHERE at<? LIMIT 100)', at - 90 * DAY);
      const id = crypto.randomUUID();
      this.sql.exec(
        'INSERT INTO events(id,at,provider,model,profile,actor,credential,kind,retry,fallback,credits) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        id,
        at,
        x.provider,
        x.model,
        x.profile,
        x.actor,
        x.credential,
        x.kind,
        +x.retry,
        +x.fallback,
        credits,
      );
      return { id, maxTokens };
    }
    if (action !== 'snapshot') throw Error('unknown');
    const windows = policies.filter(([k])=>k!=='minute').map(([k,span,,label])=>this.window(at,limits,k,span,label));
    let result = { serverAt: at, windows, blocked: this.blocks(at, limits) };
    if (x.groqCredential && x.groqModel) {
      const aggregate = since => this.sql.exec("SELECT count(*) requests, min(at) first, coalesce(sum(coalesce(inp,0)+coalesce(outp,0)),0) tokens, count(*) FILTER(WHERE (inp IS NULL OR outp IS NULL) AND (status IS NULL OR status NOT IN (400,401,403,404,422,429,503))) missing FROM events WHERE provider='groq' AND credential=? AND model=? AND at>?",x.groqCredential,x.groqModel,since).one();
      const midnight=Math.floor(at/DAY)*DAY;
      result.groqLocal={model:x.groqModel,minute:aggregate(at-60000),day:aggregate(midnight),dayReset:midnight+DAY};
      const header=this.sql.exec("SELECT data FROM groq_headers WHERE credential=? AND model=?",x.groqCredential,x.groqModel).toArray()[0];
      result.groqQuota=header?JSON.parse(header.data):null;
    }
    if (x.history) {
      const start = Math.floor(at / DAY) - 27;
      result.days = this.sql
        .exec(
          'SELECT CAST(at/86400000 AS INTEGER) day,count(*) n FROM events WHERE at>=? GROUP BY day ORDER BY day',
          start * DAY,
        )
        .toArray();
      result.groups = this.sql
        .exec(
          `SELECT profile,actor,provider,model,credential,count(*) n,sum(inp) input,sum(outp) output,
        count(inp) gotIn,count(outp) gotOut,sum(retry) retries,sum(fallback) fallbacks,
        count(*) FILTER(WHERE status>=400) errors,count(*) FILTER(WHERE status IS NULL) pending,
        sum(outp)*1000.0/nullif(sum(duration) FILTER(WHERE outp IS NOT NULL),0) speed
        FROM events WHERE at>=? GROUP BY profile,actor,provider,model,credential ORDER BY n DESC LIMIT 301`,
          start * DAY,
        )
        .toArray();
      result.recent = this.sql
        .exec('SELECT at,provider,model,kind,status,retry,fallback FROM events ORDER BY at DESC LIMIT 20')
        .toArray();
    }
    return result;
  }
  async fetch(req) {
    const { action, data } = await req.json();
    // No await inside the critical section. Durable Object output gates precede the external POST.
    return Response.json(this.store.transactionSync(() => this.apply(action, data, Date.now())));
  }
}
export class LedgerError extends Error {}
export class Blocked extends Error {
  constructor(result) {
    super('NEX_LIMIT');
    this.result = result;
  }
}
export async function ledger(env, action, data) {
  try {
    const ns = env.NEX_USAGE;
    const target = ns.get(ns.idFromName('shared-nvidia-v1'));
    const res = await target.fetch('https://ledger.internal/', {
      method: 'POST',
      body: JSON.stringify({ action, data }),
    });
    if (!res.ok) throw Error();
    const result = await res.json();
    if (action === 'reserve' && !result.id && !result.blocked?.length) throw Error();
    return result;
  } catch {
    throw new LedgerError();
  }
}
export async function fingerprint(text) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).slice(0, 10),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');
}
// Observe usage without cloning the response or buffering the entire event stream.
export function meter(body, sse, finish) {
  const reader = body.getReader(),
    decoder = new TextDecoder();
  let buf = '',
    usage = {},
    ended = false,
    failed = false,
    closed = false;
  function item(raw) {
    if (sse && !raw.startsWith('data:')) return;
    const data = (sse ? raw.slice(5) : raw).trim();
    if (!data) return;
    if (data === '[DONE]') {
      ended = true;
      return;
    }
    try {
      const j = JSON.parse(data);
      if (j.error) failed = true;
      if (j.choices?.[0]?.finish_reason || !sse) ended = true;
      const u = j.usage || j.x_groq?.usage;
      if (u)
        for (const k of ['prompt_tokens', 'completion_tokens'])
          if (Number.isSafeInteger(u[k]) && u[k] >= 0) usage[k] = u[k];
    } catch {
      failed = true;
    }
  }
  function close(status) {
    if (!closed) {
      closed = true;
      finish(status, usage);
    }
  }
  return new ReadableStream({
    async pull(controller) {
      try {
        const { value, done } = await reader.read();
        buf += decoder.decode(value, { stream: !done });
        if (sse) {
          let lines = buf.split('\n');
          buf = lines.pop();
          for (const line of lines) item(line);
        }
        if (buf.length > 4000000) {
          buf = '';
          failed = true;
        }
        if (done) {
          item(buf);
          close(ended && !failed ? 200 : 502);
          controller.close();
        } else controller.enqueue(value);
      } catch (e) {
        close(502);
        controller.error(e);
      }
    },
    cancel(reason) {
      close(499);
      return reader.cancel(reason);
    },
  });
}
