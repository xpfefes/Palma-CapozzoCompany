import assert from 'node:assert/strict';
import worker from '../worker.mjs';
const origins='https://test.invalid', calls=[], pending=[];let kimi404=false;
const env={APP_ORIGIN:origins,FIREBASE_WEB_API_KEY:'fake',ALLOWED_UIDS:'a',NVIDIA_MODELS:'moonshotai/kimi-k3.1-pro',NVIDIA_API_KEY:'fake',NEX_USAGE:{idFromName(x){return x;},get(){return{async fetch(url,opt){const x=JSON.parse(opt.body);calls.push(x);return Response.json(x.action==='reserve'?{id:'one',maxTokens:16384}:{});}};}}};
globalThis.fetch=async (url,opt={})=>{
 const u=new URL(url);
 if(u.hostname==='identitytoolkit.googleapis.com')return Response.json({users:[{localId:'a'}]});
 if(u.pathname.endsWith('/models'))return Response.json({data:u.hostname==='openrouter.ai'?[{id:'test/model:free',pricing:{prompt:'0',completion:'0'}},{id:'test/paid:free',pricing:{prompt:'1',completion:'0'}},{id:'test/paid',pricing:{prompt:'1',completion:'1'}}]:u.hostname==='router.bynara.id'?[{id:'looks-free'},{id:'free-zero',pricing:{prompt:0,completion:0}},{id:'free-paid',pricing:{prompt:0,completion:1}},{id:'old',deprecated:true},{id:'embed',type:'embedding'}]:[{id:'moonshotai/kimi-k3.1-pro'}]});
 if(u.pathname.endsWith('/chat/completions')){const body=JSON.parse(opt.body);calls.push({body,host:u.hostname});if(kimi404&&body.model==='moonshotai/kimi-k3.1-pro')return Response.json({error:'not found'},{status:404});return Response.json({choices:[{message:{content:'OK'},finish_reason:'stop'}],usage:{prompt_tokens:2,completion_tokens:3}},{headers:{'x-ratelimit-remaining-requests':'80','x-ratelimit-limit-requests':'100','x-ratelimit-reset-requests':'3h','x-ratelimit-remaining-tokens':'300','x-ratelimit-limit-tokens':'600','x-ratelimit-reset-tokens':'15s'}});}
 throw Error('unhandled '+url);
};
async function call(route,data){const res=await worker.fetch(new Request(origins+route,{method:'POST',headers:{Origin:origins,Authorization:'Bearer fake','Content-Type':'application/json'},body:JSON.stringify(data)}),env,{waitUntil(p){pending.push(p);}});const body=await res.json();await Promise.allSettled(pending.splice(0));return {status:res.status,body,headers:res.headers};}
const msg=[{role:'user',content:'hi'}];
assert.equal((await call('/research',{workmode:'chat',jobs:[]})).status,403);
assert.equal((await call('/plan',{workmode:'chat'})).status,403);
assert.equal((await call('/chat',{provider:'nvidia',model:'moonshotai/kimi-k3.1-pro',messages:msg,workmode:'duty',effort:'auto'})).status,200);
assert.equal(calls.find(x=>x.action==='reserve').data.workmode,'duty');
const or={provider:'openrouter',personalAltKey:'sk-or-v1-0123456789012345',workmode:'chat',messages:msg};
let r=await call('/models',or);assert.equal(r.status,200);assert.deepEqual(r.body.data.map(x=>x.id),['test/model:free']);
assert.equal((await call('/chat',{...or,model:'test/paid:free'})).status,403);
assert.equal((await call('/chat',{...or,model:'test/model:free'})).status,200);
assert.deepEqual(calls.find(x=>x.host==='openrouter.ai').body.provider.max_price,{prompt:0,completion:0});
const na={provider:'nara',personalAltKey:'sk-nry-0123456789012345',workmode:'chat',messages:msg};
r=await call('/models',na);assert.deepEqual(r.body.data.map(x=>x.id),['looks-free','free-zero','free-paid','old','embed']);assert.equal(r.body.data[0].quotaConsentRequired,true);assert.equal(r.body.data[1].zeroPriceVerified,true);assert.equal(r.body.data[2].selectable,true);assert.equal(r.body.data[3].selectable,false);
assert.equal((await call('/chat',{...na,model:'looks-free'})).status,403);
assert.equal((await call('/chat',{...na,model:'free-zero'})).status,200);
assert.equal((await call('/chat',{...na,model:'looks-free',naraQuotaConsent:true})).status,200);
assert.equal((await call('/chat',{...na,model:'free-paid'})).status,403);
assert.equal((await call('/chat',{...na,model:'free-paid',naraQuotaConsent:true})).status,200);
assert.equal((await call('/chat',{...na,model:'not-in-catalog',naraQuotaConsent:true})).status,403);
assert.equal((await call('/chat',{...na,model:'old',naraQuotaConsent:true})).status,403);
assert.equal((await call('/models',{...na,personalAltKey:'bad'})).status,400);
assert.equal((await call('/chat',{...na,personalAltKey:undefined,model:'free-paid',naraQuotaConsent:true})).status,403);
const gr={provider:'groq',personalGroqKey:'gsk_0123456789012345',model:'test',messages:msg};
r=await call('/chat',gr);assert.equal(r.status,200);assert.equal(r.headers.get('x-ratelimit-remaining-requests'),'80');assert.equal(r.headers.get('x-ratelimit-remaining-tokens'),'300');
console.log('PASS: authenticated proxy, Duty-only tools, zero-cost catalog, free provider guards, Groq headers');

kimi404=true;
const k={provider:'nvidia',model:'moonshotai/kimi-k3.1-pro',messages:msg,workmode:'chat',effort:'auto'};
r=await call('/chat',k);assert.equal(r.status,404);
r=await call('/models',{provider:'nvidia',refresh:true});assert.equal(r.body.data[0].selectable,false);assert.equal(r.body.data[0].autoEligible,false);assert.equal(r.body.data[0].unavailable,true);
const before=calls.filter(x=>x.body?.model===k.model).length;r=await call('/chat',k);assert.equal(r.status,404);assert.equal(calls.filter(x=>x.body?.model===k.model).length,before);
console.log('PASS: upstream 404 excluded from AUTO, repeat inference suppressed, model marked unavailable');
