import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {SharedUsage,meter} from '../usage.mjs';
import {upsertCommitted,mergeSnapshots} from '../sync-state.js';
import {retired,nonChat} from '../model-caps.js';
let a={id:'a',updated:1,messages:[{id:'q'}]},b={...a,updated:2,messages:[...a.messages,{id:'answer'}]};
let m=new Map([['a',{chat:b,at:0}]]);let chats=upsertCommitted([a],b);assert.equal(chats[0].messages.length,2);
assert.equal(mergeSnapshots([a],m,20000,false)[0].messages[1].id,'answer');
assert.equal(mergeSnapshots([],m,20001,true)[0].messages[1].id,'answer');
assert.equal(mergeSnapshots([b],m,20002,false)[0].messages.length,2);assert.equal(m.size,0);
assert.equal(mergeSnapshots([],m,21000,false).length,0);
assert(retired({id:'google/gemma-2-9b-it-deprecated'}));assert(retired({id:'google/gemma-3',lifecycle:{status:'retired'}}));assert(!retired({id:'google/gemma-4-31b-it'}));assert(!nonChat('mistralai/mistral-large-4-1t-a52b'));
const db=new DatabaseSync(':memory:');const state={storage:{sql:{exec(sql,...a){if(sql.startsWith('CREATE')){db.exec(sql);return;}const rows=db.prepare(sql).all(...a);return {one:()=>rows[0],toArray:()=>rows};}}}};
const o=new SharedUsage(state,{}),at=1800000000000;o.ensureModeSchema();db.prepare('INSERT INTO bonus VALUES(1,?,0,0,NULL,NULL)').run(Math.floor(at/86400000));
const base={actor:'sameuid',profile:'Giuseppe',model:'moonshotai/kimi-k3.1-pro',provider:'nvidia',credential:'',kind:'chat',retry:false,fallback:false,maxTokens:65536,effort:'max',workmode:'duty'};
const windows=()=>o.apply('snapshot',{workmode:'duty'},at).windows;
let r=o.apply('reserve',base,at);assert.equal(windows()[0].used,64);assert.equal(windows()[0].pending,1);
o.apply('finish',{id:r.id,status:200,input:null,output:null,estimatedOutput:500,duration:1},at);assert.equal(windows()[0].used,16);assert.equal(windows()[0].pending,0);assert.equal(windows()[0].estimated,1);assert.equal(db.prepare('SELECT outp FROM events WHERE id=?').get(r.id).outp,null);
let r2=o.apply('reserve',{...base,workmode:'chat'},at);o.apply('finish',{id:r2.id,status:404,input:null,output:null,rejected:true,duration:1},at);assert.equal(windows()[0].used,16);assert.equal(windows()[1].used,16);
let r3=o.apply('reserve',{...base,workmode:'chat'},at);o.apply('finish',{id:r3.id,status:200,input:50,output:100,duration:1},at);assert.equal(windows()[0].used,18);assert.equal(windows()[1].used,16);
// Repeated settlement must not charge twice.
o.apply('finish',{id:r3.id,status:200,input:50,output:30000,duration:1},at);assert.equal(windows()[0].used,18);
// Persist 404 cooldown across worker instances.
o.apply('modelUnavailable',{credential:'keyhash',model:'kimi'},at);assert.deepEqual(o.apply('modelStatus',{credential:'keyhash'},at+1).unavailable,['kimi']);assert.deepEqual(o.apply('modelStatus',{credential:'keyhash'},at+600000).unavailable,[]);
let result,finished=false;
const s='data: '+JSON.stringify({choices:[{delta:{content:'abc',reasoning_content:'def'}}]})+'\n\ndata: '+JSON.stringify({choices:[{delta:{},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n';
const stream=new Response(meter(new Response(s).body,true,async (...args)=>{await new Promise(r=>setTimeout(r,5));result=args;finished=true;}));assert.equal(await stream.text(),s);assert(finished);assert.equal(result[0],200);assert.equal(result[1].completion_tokens,undefined);assert.equal(result[2],2);
console.log('PASS: stale snapshot protection, explicit retirement, reservations settled, rejected attempts refunded, estimate distinct, Chat/Duty, persistent 404, SSE settles before EOF');
