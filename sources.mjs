// Optional live connectivity smoke test. Public terms only. No account, no provider, no keys.
import { research } from '../worker.mjs';
for (const source of ['wikipedia', 'github', 'nvidia', 'pmc', 'arxiv', 'huggingface', 'crossref', 'openalex']) {
  const {
    results: [r],
  } = await research({ jobs: [{ source, query: source === 'nvidia' ? 'NIM' : 'transformer' }] });
  console.log(source, r.error ?? 'HTTP OK · ' + r.items.length + ' risultati');
  if (r.error) process.exitCode = 1;
}
