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
  const modalities = meta.input_modalities ?? meta.modalities?.input ?? meta.architecture?.input_modalities;
  const vision = Array.isArray(modalities) ? modalities.includes('image') : known?.vision === true;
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
    vision,
    source: values
      ? 'catalogo API'
      : known && Object.keys(efforts).length
        ? 'profilo Omni-5 da verificare'
        : 'non verificato',
    note: known?.note || '',
    maxTokens: verified ? max : known?.maxTokens || null,
    outputDeclared: verified,
    visionDeclared: Array.isArray(modalities),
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
