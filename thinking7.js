// Prompt targets are not enforceable reasoning limits. Native controls are allowlisted.
export const THINK_LEVELS=['low','medium','high','extra','max'];
const nativeBudgets=new Map([['nvidia/nemotron-3-super-120b-a12b',32768],['nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',32768],['nvidia/nemotron-3.5-lightning-30b-a3b',32768]]);
export function nativeBudgetMax(provider,model){return provider==='nvidia'?nativeBudgets.get(model)||null:null;}
export function thinkingConfig(value={}){
 value=value&&typeof value==='object'?value:{};const raw=Number(value.budget);
 return {force:value.force===true,level:THINK_LEVELS.includes(value.level)?value.level:'high',budgetMode:['auto','recommended','custom','maximum'].includes(value.budgetMode)?value.budgetMode:'auto',budget:Number.isSafeInteger(raw)&&raw>=0?Math.min(raw,65536):8192,show:value.show===true};
}
export function thinkingTarget(value,provider,model,cap={}){
 const p=thinkingConfig(value),native=nativeBudgetMax(provider,model),output=Number(cap.maxTokens)|| (provider==='nvidia'?65536:provider==='nara'?65536:8192);
 const documentedOutput=model==='nvidia/nemotron-3-super-120b-a12b'&&provider==='nvidia'?32768:output;
 const upper=Math.max(0,Math.min(native||65536,output-1024,documentedOutput-1024));
 const targets={low:1024,medium:4096,high:8192,extra:16384,max:32768};
 return {p,native,upper,target:p.budgetMode==='auto'?0:p.budgetMode==='custom'?Math.min(p.budget,upper):p.budgetMode==='maximum'?upper:Math.min(targets[p.level],upper)};
}
export function thinkingPrompt(value,provider,model,cap){
 const {p,target}=thinkingTarget(value,provider,model,cap);if(!p.force)return '';
 const level={low:'brief',medium:'moderate',high:'careful',extra:'very thorough',max:'as thorough as useful within available limits'}[p.level];
 return `\n[Thinking Force — preference, not an API guarantee] Use ${level} reasoning appropriate to the task. ${target?`Aim for no more than about ${target} reasoning tokens if your architecture permits it. `:''}Check assumptions and the result; give a clear final answer and, when useful, a concise explanation of the key steps. Do not invent a private reasoning trace.`;
}
export function nativeThinking(payload,provider,model,value,cap){
 const {p,native,target}=thinkingTarget(value,provider,model,cap);
 if(p.force&&native&&target>0&&payload.reasoning_effort!=='none'&&Number.isFinite(payload.max_tokens)&&payload.max_tokens>1024)payload.reasoning_budget=Math.min(target,payload.max_tokens-1024,native);
 // Groq documents parsed reasoning for this model; GPT-OSS does not accept reasoning_format.
 if(p.show&&provider==='groq'&&model==='qwen/qwen3.8-27b')payload.reasoning_format='parsed';
 return payload;
}
export function reasoningText(part){
 if(!part)return '';
 for(const field of ['reasoning_content','reasoning'])if(typeof part[field]==='string'&&part[field])return part[field];
 if(Array.isArray(part.reasoning_details))return part.reasoning_details.map(x=>typeof x?.text==='string'?x.text:typeof x?.summary==='string'?x.summary:'').join('');
 return '';
}
