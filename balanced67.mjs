import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {SharedUsage,weight,charge} from '../usage.mjs';
function setup(env={}) {
 const db=new DatabaseSync(':memory:');const state={storage:{sql:{exec(sql,...a){if(sql.startsWith('CREATE')){db.exec(sql);return;}const rows=db.prepare(sql).all(...a);return {one:()=>rows[0],toArray:()=>rows};}}}};
 const ledger=new SharedUsage(state,env);const at=1800000000000;ledger.ensureModeSchema();db.prepare('INSERT INTO bonus VALUES(1,?,0,0,NULL,NULL)').run(Math.floor(at/86400000));return {db,ledger,at};
}
const base={actor:'one',profile:'Giuseppe',model:'nvidia/nemotron-super',provider:'nvidia',credential:'key',kind:'chat',retry:false,fallback:false,maxTokens:65536,effort:'low',workmode:'chat'};
const cases=[{model:'nvidia/nemotron-super',effort:'low',workmode:'chat',output:100,expected:160},{model:'thinkingmachines/inkling-2-small',effort:'medium',workmode:'chat',output:100,expected:80},{model:'nvidia/nemotron-ultra',effort:'medium',workmode:'chat',output:100,expected:40},{model:'nvidia/nemotron-ultra',effort:'max',workmode:'duty',output:40000,expected:40},{model:'nvidia/nemotron-super',effort:'low',workmode:'duty',output:100,expected:40}];
for(const c of cases){const {ledger,at}=setup();let n=0,r;for(let i=0;i<200;i++){const t=at+i*61000;r=ledger.apply('reserve',{...base,...c,actor:i%2?'two':'one',profile:i%2?'Davide':'Giuseppe'},t);if(r.blocked)break;ledger.apply('finish',{id:r.id,status:200,input:1,output:Math.min(c.output,r.maxTokens),duration:1},t);n++;}assert.equal(n,c.expected);assert(r.blocked.some(w=>w.key==='five'));const w=ledger.apply('snapshot',{workmode:'duty'},at+n*61000).windows;assert.equal(w[0].used,40);assert.equal(w[1].used,40);}
const {ledger,db,at}=setup({NEX_LIMIT_FIVE:'160',NEX_LIMIT_WEEK:'200'});assert.deepEqual(ledger.limits(),{minute:40,five:40,week:240});
db.prepare(`INSERT INTO events(id,at,provider,model,profile,actor,credential,kind,retry,fallback,credits,workmode,rate,status) VALUES('old',?,'nvidia','m','a','a','key','chat',0,0,10,'chat',10,200)`).run(at-1000);
let w=ledger.apply('snapshot',{workmode:'chat'},at).windows;assert.equal(w[0].used,10);assert.equal(w[1].used,10);
assert(ledger.apply('configure',{limits:{five:40,week:20001}},at).error);assert(ledger.apply('configure',{limits:{five:50,week:300}},at).ok);assert.equal(ledger.limits().week,300);assert(ledger.apply('configure',{limits:{five:40,week:10}},at).ok);
for(const workmode of ['chat','duty'])assert(ledger.apply('reserve',{...base,workmode},at).blocked.some(w=>w.key==='week'));
assert(ledger.apply('reserve',{...base,provider:'groq'},at).id);
assert.equal(charge(65536,weight('kimi-k3.1','max','duty')),1);
assert.equal(charge(20000,.25),.5);assert.equal(charge(40000,.25),1);
const x=setup();x.ledger.apply('configure',{limits:{five:1,week:240}},x.at);let r=x.ledger.apply('reserve',base,x.at);assert.equal(r.maxTokens,65536);assert(x.ledger.apply('reserve',base,x.at).blocked);x.ledger.apply('finish',{id:r.id,status:200,input:1,output:1,duration:1},x.at);r=x.ledger.apply('reserve',base,x.at);assert.equal(r.maxTokens,32768);x.ledger.apply('finish',{id:r.id,status:200,input:1,output:20000,duration:1},x.at);r=x.ledger.apply('reserve',base,x.at);assert.equal(r.maxTokens,16384);x.ledger.apply('finish',{id:r.id,status:200,input:1,output:100,duration:1},x.at);assert(x.ledger.apply('reserve',base,x.at).blocked);
// Old in-flight reservations settle under their original v1 rules, no historical reweighting.
const old=setup();old.db.prepare(`INSERT INTO events(id,at,provider,model,profile,actor,credential,kind,retry,fallback,credits,workmode,rate,budget_version) VALUES('pending',?,'nvidia','m','a','a','key','chat',0,0,2.5,'duty',2.5,1)`).run(old.at);old.ledger.apply('finish',{id:'pending',status:200,input:1,output:100,duration:1},old.at);assert.equal(old.db.prepare("SELECT credits FROM events WHERE id='pending'").get().credits,2.5);
// Six full sessions consume the weekly budget; the next is blocked even if the session has refreshed.
const week=setup();for(let j=0;j<6;j++){const t=week.at+j*18000100;week.db.prepare('UPDATE bonus SET day=?').run(Math.floor(t/86400000));for(let i=0;i<40;i++){const r=week.ledger.apply('reserve',{...base,workmode:'duty'},t+i);assert(r.id);week.ledger.apply('finish',{id:r.id,status:200,input:1,output:1,duration:1},t+i);}}const t=week.at+6*18000100;week.db.prepare('UPDATE bonus SET day=?').run(Math.floor(t/86400000));assert(week.ledger.apply('reserve',base,t).blocked.some(w=>w.key==='week'));
console.log('PASS: 40/80/160 Chat, 40 Duty, shared weekly 240, legacy settlement, migration, reservation safety, independent Credits');
