// One private Durable Object per deployment. Clients cannot select the ledger, clock or actor.
export const policies = [
  ['minute', 60000, 40, '60 secondi'],
  ['five', 18000000, 160, 'Session limit · 5 ore'],
  ['week', 604800000, 2400, 'Weekly limit'],
];
const DAY = 86400000;
// v2 budget: one Duty inference = one unit; Chat uses quarter/half/full units.
export function weight(model='', effort='auto', mode='chat') {
 if(mode==='duty') return 1;
 const m=model.toLowerCase(), e=String(effort).toLowerCase();
 const base=/kimi.*k3|nemotron.*ultra/.test(m)?1:/nemotron/.test(m)?0.25:0.5;
 const level=['instant','minimal','low','none'].includes(e)?0.5:['extra','xhigh','max','ultra'].includes(e)?2:e==='high'?1.5:1;
 const raw=base*level;
 return raw<=0.25?0.25:raw<=0.5?0.5:1;
}
export function charge(tokens, rate){const raw=Math.max(1,Math.ceil(Math.max(0,tokens)/16384))*rate;return raw<=0.25?0.25:raw<=0.5?0.5:1;}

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
  ensureModeSchema() {
   const cols=this.sql.exec('PRAGMA table_info(events)').toArray().map(x=>x.name);
   for(const [name,type] of [['workmode',"TEXT NOT NULL DEFAULT 'legacy'"],['rate','REAL NOT NULL DEFAULT 1'],['estimated_out','INTEGER'],['budget_version','INTEGER NOT NULL DEFAULT 0']]) if(!cols.includes(name)) this.sql.exec('ALTER TABLE events ADD COLUMN '+name+' '+type);
   this.sql.exec('CREATE TABLE IF NOT EXISTS ledger_repairs(id TEXT PRIMARY KEY)');
   if(!this.sql.exec("SELECT id FROM ledger_repairs WHERE id='omni61-rejected'").toArray().length){
    this.sql.exec("UPDATE events SET credits=0 WHERE provider='nvidia' AND outp IS NULL AND status IN (400,401,403,404,422,429,503)");
    this.sql.exec("INSERT INTO ledger_repairs VALUES('omni61-rejected')");
   }
   if(!this.sql.exec("SELECT id FROM ledger_repairs WHERE id='omni67-budget'").toArray().length){
    const row=this.sql.exec('SELECT limits FROM config WHERE id=1').toArray()[0];
    const old=row?JSON.parse(row.limits):Object.fromEntries(policies.map(([k,,n])=>[k,Number(this.env['NEX_LIMIT_'+k.toUpperCase()]??n)]));
    if(!validLimits(old)) throw Error('Invalid quota configuration');
    this.sql.exec('INSERT OR REPLACE INTO config VALUES(1,?)',JSON.stringify({minute:old.minute??40,five:Math.min(40,old.five),week:old.week>=200?240:old.week}));
    this.sql.exec("INSERT INTO ledger_repairs VALUES('omni67-budget')");
   }
   this.sql.exec('CREATE TABLE IF NOT EXISTS model_unavailable(credential TEXT NOT NULL, model TEXT NOT NULL, until INTEGER NOT NULL, PRIMARY KEY(credential,model))');
   this.sql.exec('CREATE TABLE IF NOT EXISTS bonus(id INTEGER PRIMARY KEY, day INTEGER, five INTEGER NOT NULL DEFAULT 0, week INTEGER NOT NULL DEFAULT 0, grantKind TEXT, grantAt INTEGER)');
  }
  bonus(at,draw=false) {
   let b=this.sql.exec('SELECT * FROM bonus WHERE id=1').toArray()[0]||{day:-1,five:0,week:0,grantKind:null,grantAt:null};
   const day=Math.floor(at/DAY);
   if(draw&&day>b.day){
    b.day=day;
    const n=crypto.getRandomValues(new Uint32Array(2));
    if(n[0]/4294967296<0.075){const k=['full','five','week'][n[1]%3]; if(k!=='week')b.five=at-1;if(k!=='five')b.week=at-1;b.grantKind=k;b.grantAt=at;}
    this.sql.exec('INSERT OR REPLACE INTO bonus VALUES(1,?,?,?,?,?)',b.day,b.five,b.week,b.grantKind,b.grantAt);
   }
   return b;
  }
  limits() {
    const row = this.sql.exec('SELECT limits FROM config WHERE id=1').toArray()[0];
    const limits = row
      ? JSON.parse(row.limits)
      : Object.fromEntries(policies.map(([k, , n]) => [k, Number(this.env['NEX_LIMIT_' + k.toUpperCase()] ?? n)]));
    if (!validLimits(limits)) throw Error('Invalid quota configuration');
    return {...limits,minute:Math.min(40,limits.minute??40)};
  }
  window(at, limits, key, span, label) {
    const b=this.bonus(at), cutoff=Math.max(at-span,key==='five'?b.five:key==='week'?b.week:0);
    const rows = this.sql.exec("SELECT at, credits, status, estimated_out FROM events WHERE provider='nvidia' AND at>? AND (?='minute' OR credits>0) ORDER BY at", cutoff,key).toArray();
    const weight = r => key === 'minute' ? 1 : r.credits;
    const used = rows.reduce((n,r)=>n+weight(r),0);
    let freed=0, resetAt=null;
    if (used >= limits[key]) for(const r of rows){freed += weight(r); if(used-freed < limits[key]){resetAt=r.at+span;break;}}
    return {key,label,limit:limits[key],used,pending:rows.filter(r=>r.status===null).length,estimated:rows.filter(r=>r.estimated_out!=null).length,nextAt:rows.length?rows[0].at+span:null,clearAt:rows.length?rows.at(-1).at+span:null,resetAt};
  }
  blocks(at, limits, mode='duty') {
    return policies.map(([k,span,,label])=>this.window(at,limits,k,span,label)).filter(w=>w.resetAt!==null);
  }
  apply(action, x, at) {
    this.ensureModeSchema();
    if(action==='modelUnavailable'){
      this.sql.exec('DELETE FROM model_unavailable WHERE until<=?',at);
      this.sql.exec('INSERT OR REPLACE INTO model_unavailable VALUES(?,?,?)',x.credential,x.model,at+600000);
      return {ok:true};
    }
    if(action==='modelStatus')return {unavailable:this.sql.exec('SELECT model FROM model_unavailable WHERE credential=? AND until>?',x.credential,at).toArray().map(r=>r.model)};
    if(action==='groqQuota'){
      this.sql.exec('INSERT INTO groq_headers VALUES(?,?,?,?) ON CONFLICT(credential,model) DO UPDATE SET observed=excluded.observed,data=excluded.data WHERE excluded.observed>=groq_headers.observed',x.credential,x.model,x.snapshot.at,JSON.stringify(x.snapshot));
      return {ok:true};
    }
    if (action === 'finish') {
      const actual=Number.isSafeInteger(x.output)&&x.output>=0?x.output:null;
      const estimate=Number.isSafeInteger(x.estimatedOutput)&&x.estimatedOutput>=0?x.estimatedOutput:null;
      const basis=actual??estimate;
      // Preserve actual provider usage in outp; estimate is only an internal billing basis.
      // HTTP rejection consumes an RPM attempt, but no adaptive generation credits.
      this.sql.exec(`UPDATE events SET status=?,duration=?,inp=?,outp=?,estimated_out=?,credits=CASE
        WHEN provider!='nvidia' THEN credits
        WHEN ? IS NOT NULL THEN MIN(credits,CASE WHEN budget_version=2 THEN CASE WHEN rate*MAX(1,CAST((?+16383)/16384 AS INTEGER))<=0.25 THEN 0.25 WHEN rate*MAX(1,CAST((?+16383)/16384 AS INTEGER))<=0.5 THEN 0.5 ELSE 1 END WHEN budget_version=1 THEN MIN(2.5,rate*MAX(1,CAST((?+16383)/16384 AS INTEGER))) ELSE rate*MAX(1,CAST((?+16383)/16384 AS INTEGER)) END)
        WHEN ?=1 THEN 0 ELSE credits END WHERE id=? AND status IS NULL`,
        x.status,x.duration,x.input,actual,actual==null?estimate:null,basis,basis,basis,basis,basis,+!!x.rejected,x.id);
      return {ok:true};
    }
    if(action==='adminAttempt') {
      this.sql.exec('CREATE TABLE IF NOT EXISTS admin_attempts(actor TEXT PRIMARY KEY, since INTEGER NOT NULL, failures INTEGER NOT NULL)');
      const old=this.sql.exec('SELECT since,failures FROM admin_attempts WHERE actor=?',x.actor).toArray()[0];
      const active=old&&at-old.since<900000;
      if(active&&old.failures>=5)return {ok:false,locked:true,retryAfter:Math.ceil((old.since+900000-at)/1000)};
      if(x.verified===true){this.sql.exec('DELETE FROM admin_attempts WHERE actor=?',x.actor);return {ok:true};}
      this.sql.exec('INSERT OR REPLACE INTO admin_attempts VALUES(?,?,?)',x.actor,active?old.since:at,active?old.failures+1:1);
      return {ok:false};
    }
    if(action==='readConfig') return {limits:this.limits()};
    if (action === 'configure') {
      if (!validLimits(x.limits)||(x.limits.minute??40)>40) return { error: 'Limiti non validi: 1–20000 unità, guardia 1–40 al minuto' };
      this.sql.exec(
        'INSERT OR REPLACE INTO config VALUES(1,?)',
        JSON.stringify({minute:x.limits.minute??this.limits().minute,five:x.limits.five,week:x.limits.week}),
      );
      return { ok: true };
    }
    const limits = this.limits();
    if (action === 'reserve') {
      let credits=1, maxTokens=null, mode=x.workmode==='duty'?'duty':'chat',rate=weight(x.model,x.effort,mode);
      if (x.provider === 'nvidia') {
        this.bonus(at,true);
        const blocked = this.blocks(at, limits,mode);
        if (blocked.length) {
          const resetAt = Math.max(...blocked.map((b) => b.resetAt));
          return { blocked, serverAt: at, resetAt, retryAfter: Math.ceil((resetAt - at) / 1000) };
        }
        const windows=policies.filter(([k])=>k!=='minute').map(([k,span,,label])=>this.window(at,limits,k,span,label));
        const available=Math.min(...windows.map(w=>w.limit-w.used));
        if(available+1e-9<rate){const blocked=windows.filter(w=>w.limit-w.used+1e-9<rate).map(w=>{const span=policies.find(p=>p[0]===w.key)[1],bonus=this.bonus(at),cutoff=Math.max(at-span,w.key==='five'?bonus.five:bonus.week);const rows=this.sql.exec("SELECT at,credits FROM events WHERE provider='nvidia' AND at>? AND credits>0 ORDER BY at",cutoff).toArray();let freed=0,resetAt=w.clearAt||at+span;for(const row of rows){freed+=row.credits;if(w.limit-w.used+freed+1e-9>=rate){resetAt=row.at+span;break;}}return {...w,resetAt};});const resetAt=Math.max(...blocked.map(w=>w.resetAt));return {blocked,serverAt:at,resetAt,retryAfter:Math.ceil((resetAt-at)/1000)};}
        maxTokens=Math.min(Math.max(1,Number.isSafeInteger(x.maxTokens)?x.maxTokens:TOKENS_PER_CREDIT),(available+1e-9>=1?Number.MAX_SAFE_INTEGER:Math.floor((available+1e-9>=0.5?0.5:0.25)/rate)*TOKENS_PER_CREDIT));
        credits=charge(maxTokens,rate);
      }
      this.sql.exec('DELETE FROM events WHERE id IN (SELECT id FROM events WHERE at<? LIMIT 100)', at - 90 * DAY);
      const id = crypto.randomUUID();
      this.sql.exec(
        'INSERT INTO events(id,at,provider,model,profile,actor,credential,kind,retry,fallback,credits,workmode,rate,budget_version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,2)',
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
        credits,mode,rate,
      );
      return { id, maxTokens };
    }
    if (action !== 'snapshot') throw Error('unknown');
    const windows = policies.filter(([k])=>k!=='minute').map(([k,span,,label])=>this.window(at,limits,k,span,label));
    let result = { serverAt: at, windows, blocked: this.blocks(at, limits,x.workmode), bonus:this.bonus(at), creditUsage:this.sql.exec("SELECT provider,count(*) requests,coalesce(sum(inp),0) input,coalesce(sum(outp),0) output FROM events WHERE provider IN ('groq','openrouter','nara') AND at>=? GROUP BY provider",Math.floor(at/DAY)*DAY).toArray() };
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
    closed = false, outputChars=0, sawChoice=false, lengthStop=false;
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
      const choice=j.choices?.[0];
      if(choice){sawChoice=true;const m=choice.delta||choice.message||{};for(const v of [m.content,m.reasoning_content??m.reasoning])if(typeof v==='string')outputChars+=v.length; if(m.tool_calls)outputChars+=JSON.stringify(m.tool_calls).length; if(choice.finish_reason==='length')lengthStop=true;}
      if (choice?.finish_reason || !sse) ended = true;
      const u = j.usage || j.x_groq?.usage;
      if (u)
        for (const k of ['prompt_tokens', 'completion_tokens'])
          if (Number.isSafeInteger(u[k]) && u[k] >= 0) usage[k] = u[k];
    } catch {
      failed = true;
    }
  }
  async function close(status) {
    if (!closed) {
      closed = true;
      // Estimate only completed streams with an observed response, not interrupted or length-limited streams.
      const estimate=status===200&&sawChoice&&outputChars>0&&!lengthStop&&!Number.isSafeInteger(usage.completion_tokens)?Math.ceil(outputChars/3):null;
      await finish(status, usage, estimate);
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
          await close(ended && !failed ? 200 : 502);
          controller.close();
        } else controller.enqueue(value);
      } catch (e) {
        await close(502);
        controller.error(e);
      }
    },
    async cancel(reason) {
      await Promise.allSettled([close(499),reader.cancel(reason)]);
    },
  });
}
