export const TIERS=[['light','Leggeri','Risposte rapide'],['medium','Intermedi','Uso quotidiano e studio'],['high','Avanzati','Lavori complessi'],['unknown','Non classificati','Fascia non verificata']];
export function modelKey(provider,id){return String(provider)+':'+String(id);}
export function modelPresentation(provider,id,overrides={}){
 const key=modelKey(provider,id), value=Object.hasOwn(overrides||{},key)?overrides[key]:null;
 const raw=String(id||'');
 const alias=typeof value?.alias==='string'?value.alias.trim().slice(0,80):'';
 let tier='unknown';
 if(/kimi.*(?:k3|pro)|nemotron.*ultra|mistral.*large|(?:^|[-/])opus|deepseek.*(?:reasoner|r1)(?:$|[-/])/.test(raw.toLowerCase()))tier='high';
 else if(/nemotron.*(?:nano|bolt|lightning)|inkling.*mini|gpt-oss-20b|(?:^|[-/])haiku|(?:^|[-/])tiny/.test(raw.toLowerCase()))tier='light';
 else if(/nemotron.*super|inkling.*small|step.*fun|gpt-oss-120b|deepseek.*flash|glm|mistral.*medium|minimax|(?:^|[-/])sonnet/.test(raw.toLowerCase()))tier='medium';
 if(TIERS.some(t=>t[0]===value?.tier))tier=value.tier;
 return {name:alias||raw.split('/').at(-1).replace(/-/g,' '),alias,tier,description:typeof value?.description==='string'?value.description.slice(0,180):''};
}
export function normalizeLimits(value){
 const x=value?.limits??value;
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('JSON limiti non valido.');
 const out={five:x.five,week:x.week,minute:x.minute??40};
 for(const [k,v] of Object.entries(out))if(!Number.isSafeInteger(v)||v<1||v>(k==='minute'?40:20000))throw Error('Valori interi: sessione e settimana 1–20000, minuto 1–40.');
 return out;
}
