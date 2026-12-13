import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {SharedUsage,weight,charge} from '../usage.mjs';
import {groqSnapshot,groqField} from '../quota.js';
const db=new DatabaseSync(':memory:');
const state={storage:{sql:{exec(sql,...a){if(sql.startsWith('CREATE')){db.exec(sql);return;}const rows=db.prepare(sql).all(...a);return {one:()=>rows[0],toArray:()=>rows};}}}};
const o=new SharedUsage(state,{}),at=1800000000000;
o.ensureModeSchema();db.prepare('INSERT INTO bonus VALUES(1,?,0,0,NULL,NULL)').run(Math.floor(at/86400000));
const b={actor:'sameuid',profile:'Giuseppe',model:'moonshotai/kimi-k3.1-pro',provider:'nvidia',credential:'',kind:'chat',retry:false,fallback:false,maxTokens:16384,effort:'max'};
assert.equal(weight(b.model,'max','duty')/weight(b.model,'max','chat'),8);
assert.equal(weight('nvidia/nemotron-3.5-super','low','chat'),0.125);
assert.equal(weight('thinkingmachines/inkling-2-small','medium','chat'),0.5);
let r=o.apply('reserve',{...b,workmode:'chat'},at);assert(r.id);
o.apply('finish',{id:r.id,status:200,input:1,output:100,duration:1},at);
let w=o.apply('snapshot',{workmode:'chat'},at).windows;assert.equal(w[0].used,2);assert.equal(w[1].used,0);
r=o.apply('reserve',{...b,workmode:'duty',profile:'Davide'},at);assert(r.id);
w=o.apply('snapshot',{workmode:'duty'},at).windows;assert.equal(w[0].used,18);assert.equal(w[1].used,16);
o.apply('configure',{limits:{minute:40,five:160,week:16}},at);
assert(o.apply('reserve',{...b,workmode:'duty'},at).blocked.some(x=>x.key==='week'));
assert(o.apply('reserve',{...b,workmode:'chat'},at).id);
assert.equal(o.apply('snapshot',{workmode:'chat'},at).blocked.length,0);
// Bonus resets don't delete history, and new events still count in the reset millisecond.
db.prepare('UPDATE bonus SET five=?,week=?,grantKind=?,grantAt=?').run(at,at,'full',at+1);
r=o.apply('reserve',{...b,workmode:'duty'},at+1);assert(r.id);
w=o.apply('snapshot',{workmode:'duty'},at+1).windows;assert.equal(w[1].used,16);assert.equal(db.prepare('SELECT count(*) n FROM events').get().n,4);
// Provider header windows cannot be swapped.
const q=groqSnapshot(new Response(null,{status:429,headers:{'x-ratelimit-remaining-requests':'80','x-ratelimit-limit-requests':'100','x-ratelimit-reset-requests':'3h','x-ratelimit-remaining-tokens':'300','x-ratelimit-limit-tokens':'600','x-ratelimit-reset-tokens':'15s','retry-after':'15'}}),'m',at);
assert.equal(q.remaining,80);assert.equal(q.tokens,300);assert.equal(q.rpm,null);assert.equal(q.tpd,null);assert.equal(groqField(q,'tokens','tokenReset',at+15000),null);assert.equal(groqField(q,'remaining','requestReset',at+15000),80);
console.log('PASS: weighted shared budget; mode separation; weekly block; bonus cutoff; Groq RPD/TPM and expiry');
