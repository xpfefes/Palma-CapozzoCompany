// Legacy Omni-5 hints. Live declarations take precedence.
export const LEVELS = ['auto', 'instant', 'minimal', 'low', 'medium', 'high', 'extra', 'max'];
export const LABELS = {
  auto: 'AUTO',
  instant: 'Instant',
  minimal: 'Minimal',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  extra: 'XHigh',
  max: 'Max',
};
const ink = {
  instant: 'none',
  minimal: 'minimal',
  low: 'low',
  medium: 'medium',
  high: 'high',
  extra: 'xhigh',
  max: 'max',
};
const standard = { low: 'low', medium: 'medium', high: 'high' };
const registry = {
  'thinkingmachines/inkling-2-small': { vision: true, efforts: ink },
  'thinkingmachines/inkling-2-mini': { vision: true, efforts: ink },
  'moonshotai/kimi-k3.1-pro': { vision: true, efforts: { ...standard, max: 'max' }, maxTokens: 65536 },
  'moonshotai/kimi-k3': { vision: true, efforts: { low: 'low', high: 'high', max: 'max' }, maxTokens: 65536 },
  'nvidia/nemotron-3.5-super-vl-120b-a12b': {
    vision: true,
    efforts: { instant: 'none', low: 'low', high: 'high' },
    maxTokens: 131072,
  },
  'openai/gpt-oss-20b': { vision: false, efforts: standard, maxTokens: 4096 },
  'openai/gpt-oss-120b': { vision: false, efforts: standard, maxTokens: 4096 },
  'minimaxai/minimax-m3.1-flash': {
    vision: true,
    efforts: {},
    maxTokens: 65536,
    note: 'Il model card descrive più livelli, ma lo schema hosted non espone il parametro.',
  },
  'z-ai/glm-5.3-flash': {
    vision: true,
    efforts: {},
    note: 'Effort nel model card, non dichiarato nello schema hosted.',
  },
  'z-ai/glm-5.3': {
    vision: false,
    efforts: {},
    note: 'Effort nel model card, non verificato nello schema hosted.',
  },
  'nvidia/deepseek-v4.1-flash': {
    vision: true,
    efforts: {},
    note: 'Effort numerico nel model card, non verificato nello schema hosted.',
  },
  'nvidia/nemotron-3.5-lightning-30b-a3b': { vision: false, efforts: {} },
  'nvidia/nemotron-3.5-bolt-e4b': { vision: false, efforts: {} },
  'nvidia/nemotron-3-ultra-550b-a55b': { vision: false, efforts: {} },
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning': { vision: true, efforts: {} },
};
// Legacy suggestions only. Check both availability and pricing.
export const EXTRA_FREE = [
  'thinkingmachines/inkling-2-mini',
  'moonshotai/kimi-k3',
  'openai/gpt-oss-120b',
  'nvidia/deepseek-v4.1-flash',
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'nvidia/nemotron-3.5-bolt-e4b',
  'nvidia/nemotron-3-ultra-550b-a55b',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  'z-ai/glm-5.3',
];
// Groq's documented vision IDs; always require presence in the authenticated catalog for AUTO.
const groqVision = {
  'qwen/qwen3.8-27b': {maxImages:3},
  'meta-models/muse-spark-open': {maxImages:5},
};
function imageCapability(provider,id,meta,known){
  const modalities = meta.input_modalities ?? meta.modalities?.input ?? meta.architecture?.input_modalities ?? meta.capabilities?.input_modalities ?? (Array.isArray(meta.modalities)?meta.modalities:null);
  const flag = [meta.vision,meta.supports_vision,meta.supportsVision,meta.supports_image_input,meta.supports_image,meta.supports_images,meta.image_input,meta.multimodal_image,meta.capabilities?.vision,meta.capabilities?.image_input,meta.capabilities?.image,meta.capabilities?.supports_vision,meta.capabilities?.supports_image_input].find(v=>typeof v==='boolean');
  let declared=null;
  if(Array.isArray(modalities)) declared=modalities.some(v=>typeof v==='string'&&/^(image|images|vision|image_url)$/i.test(v.trim()));
  else if(typeof flag==='boolean') declared=flag;
  else if(typeof meta.architecture?.modality==='string') declared=/(?:^|[+ ,])image(?:$|[+ ,])/.test(meta.architecture.modality.split('->')[0].trim().toLowerCase());
  else if(Array.isArray(meta.capabilities)&&meta.capabilities.some(v=>typeof v==='string'&&/^(vision|image_input|image)$/i.test(v))) declared=true;
  const profile=provider==='groq'&&Object.hasOwn(groqVision,id)?groqVision[id]:null;
  // OpenRouter documents that its free router filters for image-compatible models.
  const router=provider==='openrouter'&&id==='openrouter/free';
  const vision=declared??(router||!!profile||known?.vision===true);
  const max=Number(meta.max_images_per_request??meta.max_images??meta.capabilities?.max_images??profile?.maxImages);
  return {vision,visionDeclared:declared!==null,visionKnown:declared!==null||router||!!profile||typeof known?.vision==='boolean',maxImages:Number.isSafeInteger(max)&&max>0?max:null};
}
export function capability(provider, id, meta = {}) {
  const known = provider === 'nvidia' && Object.hasOwn(registry, id) ? registry[id] : null;
  const declared =
    meta.supported_reasoning_efforts ?? meta.capabilities?.reasoning_effort?.enum ?? meta.reasoning_effort?.enum;
  const values = Array.isArray(declared) ? declared.filter((x) => typeof x === 'string') : null;
  let efforts = known?.efforts || {};
  // A provider-supplied explicit enum is authoritative; never guess from a model name.
  if (values) {
    efforts = {};
    for (const [level, value] of Object.entries({
      instant: 'none',
      minimal: 'minimal',
      low: 'low',
      medium: 'medium',
      high: 'high',
      extra: 'xhigh',
      max: 'max',
    }))
      if (values.includes(value)) efforts[level] = value;
  }
  const image = imageCapability(provider,id,meta,known);
  const ctx = Number(
    meta.context_length ??
      meta.context_window ??
      meta.max_context_length ??
      meta.max_model_len ??
      meta.top_provider?.context_length,
  );
  const max = Number(
    meta.max_completion_tokens ?? meta.max_output_tokens ?? meta.top_provider?.max_completion_tokens,
  );
  const verified = Number.isSafeInteger(max) && max > 0;
  return {
    contextTokens: Number.isSafeInteger(ctx) && ctx > 0 ? ctx : null,
    efforts,
    ...image,
    source: values
      ? 'catalogo API'
      : known && Object.keys(efforts).length
        ? 'profilo Omni-5 da verificare'
        : 'non verificato',
    note: known?.note || '',
    maxTokens: verified ? max : known?.maxTokens || null,
    outputDeclared: verified,
  };
}
export function nonChat(id, meta = {}) {
  const types = [
    meta.type,
    meta.model_type,
    meta.task,
    ...(Array.isArray(meta.output_modalities) ? meta.output_modalities : []),
  ]
    .filter((x) => typeof x === 'string')
    .join(' ')
    .toLowerCase();
  const outputs = meta.output_modalities ?? meta.modalities?.output;
  return (
    (Array.isArray(outputs) &&
      outputs.length > 0 &&
      outputs.every((x) => typeof x === 'string' && !['text', 'string', 'chat'].includes(x.toLowerCase()))) ||
    /\b(embedding|embeddings|rerank|reranking|image-generation|text-to-image|text-to-speech|speech-to-text)\b/.test(
      types,
    ) ||
    /(?:^|[\/._-])(?:embed(?:ding|dings)?|rerank(?:er|ing)?|tts|asr|flux|ocr|parse|content-safety|guard|protein|proteina|evo2|gliner2|diffusion)(?:[\/._-]|$)/i.test(
      id,
    )
  );
}
export function supported(c) {
  return ['auto', ...LEVELS.slice(1).filter((x) => Object.hasOwn(c?.efforts || {}, x))];
}
export function chooseEffort(c, requested, adaptive = false) {
  let list = supported(c);
  if (list.includes(requested)) return requested;
  if (!adaptive) return 'auto';
  let order =
    {
      instant: ['minimal', 'low'],
      minimal: ['instant', 'low'],
      low: ['minimal', 'medium'],
      medium: ['low', 'high'],
      high: ['medium', 'low'],
      extra: ['max', 'high'],
      max: ['extra', 'high'],
    }[requested] || [];
  return order.find((x) => list.includes(x)) || 'auto';
}

// An explicit nonzero price reported by the provider always overrides a local approval.
export function paidModel(meta = {}) {
  if (meta.free === false || meta.is_free === false || meta.requires_payment === true) return true;
  let p = meta.pricing;
  if (!p || typeof p !== 'object') return false;
  return ['prompt', 'completion', 'input', 'output', 'input_token', 'output_token', 'request'].some(
    (k) => p[k] != null && p[k] !== '' && Number.isFinite(Number(p[k])) && Number(p[k]) > 0,
  );
}

export function retired(meta = {}) {
  return (
    meta.deprecated === true ||
    meta.deprecation?.deprecated === true ||
    meta.lifecycle?.deprecated === true ||
    meta.is_active === false ||
    /(?:^|[\s(/_\-])(?:deprecated|retired|end.of.life)(?:$|[\s)/_\-])/i.test(String(meta.id||"")+" "+String(meta.name||"")+" "+String(meta.display_name||"")) ||
    meta.is_deprecated === true ||
    meta.active === false ||
    meta.available === false ||
    [meta.status, meta.lifecycle, meta.lifecycle?.status, meta.lifecycle_status, meta.availability, meta.availability?.status, meta.deprecation?.status].some(
      (x) =>
        typeof x === 'string' &&
        /^(deprecated|retired|disabled|unavailable|removed|sunset|decommissioned|end.of.life|inactive|discontinued)(?:\s*[:(].*)?$/i.test(x.trim()),
    )
  );
}
export function requestedEffort(cap, level, force = false) {
  if (level === 'auto') return null;
  if (!LEVELS.includes(level)) throw Error('Effort non valido');
  if (Object.hasOwn(cap.efforts || {}, level)) return cap.efforts[level];
  if (force) return { instant: 'none', extra: 'xhigh' }[level] || level;
  throw Error('Effort non supportato');
}

// Never choose a different provider or an unverified vision endpoint automatically.
export function creditCandidates(rows,{provider,selected='',auto=false,images=false,manualVision=false,effort='auto',favorites=[]}={}){
 const eligible=(rows||[]).filter(x=>x?.selectable===true&&typeof x.id==='string'&&x.kind!=='other'&&x.unavailable!==true&&(provider!=='nara'||x.id===selected||!/:online$|^(?:auto|combo)\//i.test(x.id)));
 const cap=x=>x.cap||capability(provider,x.id);
 const usable=x=>!images||cap(x).vision===true||(x.id===selected&&manualVision&&!cap(x).visionKnown&&!cap(x).visionDeclared);
 const chosen=eligible.find(x=>x.id===selected);
 if(!auto&&chosen&&usable(chosen))return [selected];
 const fav=new Set(favorites);
 const score=x=> (x.id===selected?100:0)+(provider==='nara'&&x.zeroPriceVerified?40:0)+(provider==='groq'&&x.id==='qwen/qwen3.8-27b'&&images?20:0)+(fav.has(provider+':'+x.id)?10:0)+(effort!=='auto'&&supported(cap(x)).includes(effort)?5:0);
 return eligible.filter(usable).sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id)).map(x=>x.id);
}
// Limit older images only when a provider documents a per-request maximum. Never drop latest-turn images.
export function fitVisionImages(messages,maxImages){
 if(!Number.isSafeInteger(maxImages)||maxImages<1)return {messages,omitted:0};
 const latest=messages.findLastIndex(m=>m.role==='user'&&Array.isArray(m.content)&&m.content.some(p=>p.type==='image_url'));
 if(latest<0)return {messages,omitted:0};
 if(messages[latest].content.filter(p=>p.type==='image_url').length>maxImages)throw Error('Questo modello accetta al massimo '+maxImages+' immagini. Riduci gli allegati e riprova.');
 let remaining=maxImages,omitted=0;
 const result=messages.slice();
 for(let i=messages.length-1;i>=0;i--){const m=messages[i];if(!Array.isArray(m.content))continue;let removed=0;const parts=[];for(const part of m.content){if(part.type!=='image_url'||remaining>0){parts.push(part);if(part.type==='image_url')remaining--;}else removed++;}if(removed){omitted+=removed;parts.push({type:'text',text:'[Omni: '+removed+' immagini precedenti non reinviate per il limite del modello.]'});result[i]={...m,content:parts};}}
 return {messages:result,omitted};
}
