import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { SharedUsage, policies, validLimits, meter } from '../usage.mjs';
import { parseReset, groqSnapshot, groqField, retryUntil, groqLocalEstimate } from '../quota.js';
import { parseUI, compactHistory } from '../intelligence.js';
import { replaceExact } from '../omni-shell.js';
import { calculate, rankModels, parseCalculations } from '../agent.js';
import { capability, requestedEffort } from '../model-caps.js';
import { makeFile } from '../artifacts.js';
test('limiti predefiniti e scadenza esatta sulle tre finestre', () => {
  const db = new DatabaseSync(':memory:');
  const obj = new SharedUsage(
    {
      storage: {
        sql: {
          exec: (sql, ...a) => {
            if (sql.startsWith('CREATE')) return db.exec(sql);
            const rows = db.prepare(sql).all(...a);
            return { one: () => rows[0], toArray: () => rows };
          },
        },
      },
    },
    {},
  );
  const at = 1800000000000;
  const x = {
    actor: 'a',
    profile: 'Giuseppe',
    model: 'test',
    provider: 'nvidia',
    credential: '',
    kind: 'chat',
    retry: false,
    fallback: false,
  };
  assert.deepEqual(obj.limits(), { minute: 40, five: 160, week: 800 });
  assert(!validLimits({ minute: 0, five: 1, week: 1 }));
  for (const [key, span, , label] of policies) {
    db.exec('DELETE FROM events');
    obj.apply('configure', { limits: { minute: 40, five: 160, week: 800, [key]: 1 } }, at);
    const id = obj.apply('reserve', x, at).id;
    assert(id);
    obj.apply('finish', { id, status: 500, input: null, output: null, duration: 20 }, at);
    assert.equal(obj.apply('reserve', x, at + span - 1).blocked[0].label, label);
    assert.equal(obj.apply('reserve', x, at + span - 1).retryAfter, 1);
    assert(obj.apply('reserve', x, at + span).id);
  }
  db.exec('DELETE FROM events');
  obj.apply('configure',{limits:{minute:40,five:5,week:8}},at);
  const a=obj.apply('reserve',{...x,maxTokens:65536},at);
  assert.equal(a.maxTokens,65536);
  const b=obj.apply('reserve',{...x,maxTokens:65536},at);
  assert.equal(b.maxTokens,16384);
  assert.equal(obj.apply('reserve',x,at).blocked[0].key,'five');
  obj.apply('finish',{id:a.id,status:200,input:1,output:17000,duration:1},at);
  assert.equal(obj.apply('snapshot',{},at).windows[0].used,3);
  assert.equal(obj.apply('reserve',{...x,maxTokens:65536},at).maxTokens,32768);
  assert.equal(obj.apply('snapshot',{},at).windows.length,2);
  assert.deepEqual(groqLocalEstimate('openai/gpt-oss-120b',{minute:{requests:3}},'rpm'),{left:27,limit:30});
  assert.equal(groqLocalEstimate('openai/gpt-oss-120b',{day:{tokens:30,missing:1}},'tpd').left,null);
  db.close();
});
test('Groq · esempi header documentati, 429, scadenze e header assenti', () => {
  const at = 100000;
  const headers = {
    'x-ratelimit-limit-requests': '14400',
    'x-ratelimit-remaining-requests': '14370',
    'x-ratelimit-limit-tokens': '18000',
    'x-ratelimit-remaining-tokens': '17997',
    'x-ratelimit-reset-requests': '2m59.56s',
    'x-ratelimit-reset-tokens': '7.66s',
    'retry-after': '2',
  };
  const q = groqSnapshot(new Response(null, { status: 429, headers }), 'm', at);
  assert.equal(q.requestReset, 279560);
  assert.equal(q.tokenReset, 107660);
  assert.equal(q.tokens, 17997);
  assert.equal(q.remaining, 14370);
  assert.equal(q.tpd, null);
  assert.equal(q.retryAt, 102000);
  assert.equal(groqField(q, 'tokens', 'tokenReset', at + 7660), null);
  assert.equal(groqField(q, 'remaining', 'requestReset', at + 60000), 14370);
  assert.equal(groqField(q, 'remaining', 'requestReset', q.requestReset),null);
  assert.equal(groqSnapshot(new Response(), 'm', at).tokens, null);
  assert.equal(parseReset('1h2m3s5ms'), 3723005);
  assert.equal(parseReset('2m?'), null);
  assert.equal(parseReset(''), null);
  assert.equal(retryUntil(new Date(at + 3000).toUTCString(), at), at + 3000);
  assert.equal(retryUntil('bad', at), null);
});
test('contesto, validazione interfacce e operazioni locali', () => {
  const h = Array.from({ length: 60 }, (_, i) => ({
      role: i % 2 ? 'assistant' : 'user',
      text: 'Vincolo ' + i + ' ' + '.'.repeat(2200),
    })),
    copy = structuredClone(h);
  const c = compactHistory(h);
  assert(c.omitted > 0 && c.summary.includes('Vincolo 0'));
  assert.equal(c.recent.at(-1), h.at(-1));
  assert.deepEqual(h, copy);
  assert.equal(replaceExact('a b c', 'b', '$1'), 'a $1 c');
  assert.throws(() => replaceExact('a a', 'a', 'b'));
  for (const x of [
    { type: 'form', fields: [] },
    { type: 'chart', items: [{ value: 'x' }] },
    { type: 'slider', min: 4, max: 1 },
    { type: 'table', headers: ['a'], rows: [[1, 2]] },
    { type: 'script' },
  ])
    assert.throws(() => parseUI(JSON.stringify(x)));
  assert(parseUI('{"type":"compare","items":[{"title":"A","text":"B"}]}').type === 'cards');
  assert.equal(calculate('2*(3+4)'), 14);
  assert.throws(() => calculate('1/0'));
  assert.deepEqual(parseCalculations({}), []);
  const cap = capability('nvidia', 'unknown', {
    context_window: 8192,
    max_completion_tokens: 1024,
    input_modalities: ['image'],
    supported_reasoning_efforts: ['high'],
  });
  assert.equal(cap.contextTokens, 8192);
  assert.equal(cap.maxTokens, 1024);
  assert.equal(cap.vision, true);
  assert.throws(() => requestedEffort(cap, 'low'));
  assert.equal(capability('nvidia', 'unknown').contextTokens, null);
  assert.deepEqual(
    rankModels('a', true, 'auto', ['a', 'b'], [], (id) => ({ vision: id === 'a' })),
    ['a'],
  );
});
test('documenti reali ed errori JSON', async () => {
  for (const format of ['docx', 'xlsx']) {
    const blob = await makeFile({ format, rows: [['a', 1]], paragraphs: ['testo'] });
    assert.equal(await blob.slice(0, 2).text(), 'PK');
  }
  await assert.rejects(makeFile({ format: 'json', content: '{' }));
});
test('SSE diviso su byte UTF-8 e conteggio server', async () => {
  const raw =
    'data: {"choices":[{"delta":{"content":"è"}}]}\r\ndata: {"x_groq":{"usage":{"completion_tokens":9}}}\n\ndata: [DONE]';
  const body = new ReadableStream({
    start(c) {
      for (const b of new TextEncoder().encode(raw)) c.enqueue(Uint8Array.of(b));
      c.close();
    },
  });
  let end;
  const result = await new Response(meter(body, true, (status, u) => (end = [status, u]))).text();
  assert.equal(result, raw);
  assert.deepEqual(end, [200, { completion_tokens: 9 }]);
});

import { planTurn, localAudit } from '../task.js';
test('Task Engine e Self Check · calcoli, riferimenti e limiti', () => {
  const opts = { taskMode: true, agent: true, deep: true };
  const p = planTurn('Calcola (4+5)*3', opts);
  assert.equal(p.result.result, 27);
  assert(!p.tools);
  assert.equal(p.rounds, 0);
  assert.equal(localAudit('23', [], p.result).length, 1);
  assert.equal(localAudit('27', [], p.result).length, 0);
  assert.equal(localAudit('Vedi [S5]', [], null).length, 1);
  assert.equal(planTurn('Ricerca approfondita', opts).rounds, 2);
  assert.equal(planTurn('Ricerca approfondita', { ...opts, agent: false }).rounds, 0);
});
