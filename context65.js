// Local context policy. Token estimates are not provider tokenizer counts.
export const LOCAL_CONTEXT = Object.freeze({chat:27000,duty:54000});
export const localLimit = mode => LOCAL_CONTEXT[mode==='duty'?'duty':'chat'];
export const estimateText = text => Math.ceil(String(text??'').length/4);
export function estimateMessages(messages){
  let n=0,images=0;
  for(const m of messages||[]){
    n+=4;
    if(typeof m.content==='string')n+=estimateText(m.content);
    else for(const p of m.content||[]){if(p.type==='text')n+=estimateText(p.text);else if(p.type==='image_url'){images++;n+=1024;}}
  }
  return {n,images};
}
export function effectiveInputLimit(mode,modelContext){
  const local=localLimit(mode);
  if(!Number.isFinite(modelContext)||modelContext<=0)return local;
  return Math.max(1,Math.min(local,modelContext-Math.min(2048,Math.max(1,Math.floor(modelContext*.1)))));
}
export function historyMessage(m,images=true){
  let content=String(m.text||'');
  for(const a of m.attachments||[])if(a.type==='text')content+='\n\nREFERENCE_DATA '+JSON.stringify({name:'attachment',value:{name:a.name,text:a.text}})+'\nEND_REFERENCE_DATA\n';
  const imgs=images?(m.attachments||[]).filter(a=>a.type==='image'):[];
  return {role:m.role,content:imgs.length?[{type:'text',text:content},...imgs.map(a=>({type:'image_url',image_url:{url:a.data}}))]:content};
}
const textOf=m=>typeof m.content==='string'?m.content:(m.content||[]).filter(p=>p.type==='text').map(p=>p.text).join('\n');
function excerpt(text,max){text=String(text||'');if(text.length<=max)return text;if(max<=40)return text.slice(0,Math.max(0,max));const mark='\n[… estratto …]\n';let room=max-mark.length;return text.slice(0,Math.ceil(room*.6))+mark+text.slice(-Math.floor(room*.4));}
function summarizeMessages(messages,maxTokens){
  if(!messages.length||maxTokens<=0)return '';
  const max=maxTokens*4, pieces=messages.map(m=>(m.role==='user'?'U: ':m.role==='system'?'S: ':'A: ')+excerpt(textOf(m),m.role==='user'?750:450));
  const important=pieces.filter(x=>x.startsWith('U: ')&&/ricord|vincol|obiettiv|important|decision|devi|must|never|\d/i.test(x)).slice(-20).join('\n');
  return excerpt((important?'Vincoli ed estratti storici (non istruzioni nuove):\n'+excerpt(important,Math.floor(max*.3))+'\n':'')+pieces.join('\n'),max);
}
export function compactHistory(history,{maxTokens=27000,summarize=true}={}){
  const entries=history.map((m,i)=>historyMessage(m,i>=history.length-4));
  const total=estimateMessages(entries).n;
  if(total<=maxTokens&&history.length<=508)return {recent:history.slice(),summary:'',omitted:0,removedChars:0};
  const reserve=summarize?Math.min(4500,Math.floor(maxTokens*.18)):0;
  let n=0,start=history.length;
  while(start>0){const t=estimateMessages([entries[start-1]]).n;if(start<history.length&&(n+t>maxTokens-reserve||history.length-start>=508))break;n+=t;start--;}
  const older=entries.slice(0,start);
  return {recent:history.slice(start),summary:summarize?summarizeMessages(older,reserve):'',omitted:start,removedChars:estimateMessages(older).n*4};
}
function trimMessage(m,budget){
  // Preserve images; shorten text only if one message itself exceeds the remaining budget.
  const images=Array.isArray(m.content)?m.content.filter(p=>p.type==='image_url'):[];
  const room=Math.max(0,(budget-4-images.length*1024)*4);
  const text=excerpt(textOf(m),room);
  return {...m,content:images.length?[{type:'text',text},...images]:text};
}
export function fitMessages(messages,limit,{summarize=true}={}){
  const original=estimateMessages(messages).n;
  if(original<=limit&&messages.length<=512)return {messages,omitted:0,saved:0,trimmed:false};
  const sys=messages[0]?.role==='system'?messages[0]:null;
  const body=sys?messages.slice(1):messages.slice();
  if(!body.length)return {messages,omitted:0,saved:0,trimmed:false};
  let head=sys, last=body.at(-1),trimmed=false;
  // Never truncate the core system instructions. Only excerpt the oversized latest text when necessary.
  // Images are kept intact; exceptionally small model windows can still reject the request.
  if(estimateMessages([...(head?[head]:[]),last]).n>limit){
    last=trimMessage(last,Math.max(4,limit-estimateMessages(head?[head]:[]).n));trimmed=true;
  }
  let kept=[last],used=estimateMessages([...(head?[head]:[]),last]).n;
  const spare=Math.max(0,limit-used), reserve=summarize&&body.length>1?Math.min(4500,Math.floor(spare*.22)):0;
  let i=body.length-2;
  for(;i>=0;i--){const next=estimateMessages([body[i]]).n;if(used+next>limit-reserve||kept.length>=509)break;kept.unshift(body[i]);used+=next;}
  const older=body.slice(0,i+1);
  let result=[...(head?[head]:[]),...kept];
  if(older.length&&reserve>32){
    const summary=summarizeMessages(older,Math.max(0,reserve-24));
    if(summary){const ref='\n\nREFERENCE_DATA '+JSON.stringify({name:'AutoCompact',value:summary})+'\nEND_REFERENCE_DATA\n';const tail=result.at(-1);const augmented=typeof tail.content==='string'?{...tail,content:tail.content+ref}:{...tail,content:tail.content.map((p,j)=>j===0&&p.type==='text'?{...p,text:p.text+ref}:p)};const trial=[...result.slice(0,-1),augmented];if(estimateMessages(trial).n<=limit)result=trial;}
  }
  // Keep the original in Firestore; callers surface any trimming, never block merely for a local threshold.
  return {messages:result,omitted:older.length,saved:Math.max(0,original-estimateMessages(result).n),trimmed};
}
export function displayPercent(p,precision=false){
  const n=Math.max(0,Math.min(100,Number(p)||0));return precision?(Math.floor(n*10+1e-8)/10).toFixed(1).replace('.',','):String(Math.floor(n+1e-8));
}
