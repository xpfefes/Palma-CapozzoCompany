// Groq documents requests/day and tokens/minute. Never derive daily tokens from TPM.
export function parseReset(v) {
  if (typeof v !== 'string') return null;
  let s = v.trim(),
    n = 0,
    i = 0;
  if (!s) return null;
  for (let m of s.matchAll(/(\d+(?:\.\d+)?)(ms|d|h|m|s)/g)) {
    if (m.index !== i) return null;
    n += Number(m[1]) * { ms: 1, s: 1000, m: 60000, h: 3600000, d: 86400000 }[m[2]];
    i += m[0].length;
  }
  return i === s.length && Number.isSafeInteger(Math.ceil(n)) ? Math.ceil(n) : null;
}
export function retryUntil(v, at) {
  if (!v?.trim()) return null;
  v = v.trim();
  if (/^\d+(?:\.\d+)?$/.test(v)) {
    const end = at + Math.ceil(Number(v) * 1000);
    return Number.isSafeInteger(end) ? end : null;
  }
  const d = Date.parse(v);
  return Number.isFinite(d) && /GMT$/i.test(v) ? Math.max(at, d) : null;
}
export function groqSnapshot(r, model, at = Date.now()) {
  const get = (k) => r.headers.get('x-ratelimit-' + k);
  const number = (k) => {
    let v = get(k);
    return /^\d+$/.test(v) && Number.isSafeInteger(+v) ? +v : null;
  };
  const reset = (k) => {
    let v = parseReset(get('reset-' + k));
    return v == null ? null : at + v;
  };
  const result = { at, model, retryAt: r.status === 429 ? retryUntil(r.headers.get('retry-after'), at) : null };
  for (let [metric, left, limit, deadline] of [
    ['requests', 'remaining', 'limit', 'requestReset'],
    ['tokens', 'tokens', 'tokenLimit', 'tokenReset'],
    ['requests-minute', 'rpm', 'rpmLimit', 'rpmReset'],
    ['tokens-day', 'tpd', 'tpdLimit', 'tpdReset'],
  ]) {
    const alias=metric==='requests'?'requests-day':metric==='tokens'?'tokens-minute':null;
    result[left] = number('remaining-' + metric) ?? (alias?number('remaining-'+alias):null);
    result[limit] = number('limit-' + metric) ?? (alias?number('limit-'+alias):null);
    result[deadline] = reset(metric) ?? (alias?reset(alias):null);
  }
  return result;
}
export function groqField(q, left, reset, at = Date.now()) {
  return !q?.at || at < q.at || ((left === 'tokens' || left === 'rpm') ? at-q.at>=60000 : at-q.at>=86400000) || (q[reset] != null && q[reset] <= at)
    ? null
    : (q[left] ?? null);
}

// Public Free-plan reference only; actual organization caps may differ. Checked 2026-12-12.
export const FREE_GROQ = Object.freeze({
 'openai/gpt-oss-120b':{rpm:30,tpd:200000},
 'openai/gpt-oss-20b':{rpm:30,tpd:200000},
 'qwen/qwen3.8-27b':{rpm:30,tpd:200000},
});
export function groqLocalEstimate(model, local, metric) {
 const cap=FREE_GROQ[model]?.[metric];
 const used=metric==='rpm'?local?.minute?.requests:local?.day?.tokens;
 if (!cap || !Number.isFinite(used) || (metric==='tpd' && local?.day?.missing)) return {left:null,limit:cap??null};
 return {left:Math.max(0,cap-used),limit:cap};
}
