import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const roots = [
  ...['app', 'auth', 'firestore'].map((k) => 'https://www.gstatic.com/firebasejs/10.14.1/firebase-' + k + '.js'),
  ...[
    'jspdf@4.2.1/+esm',
    'jszip@3.10.1/+esm',
    'pdfjs-dist@4.10.38/build/pdf.min.mjs',
    'pdfjs-dist@4.10.38/build/pdf.worker.min.mjs',
  ].map((k) => 'https://cdn.jsdelivr.net/npm/' + k),
];
const seen = new Set();
async function verify(url) {
  if (seen.has(url) || seen.size > 40) return;
  if (!['www.gstatic.com', 'cdn.jsdelivr.net'].includes(new URL(url).hostname)) throw Error('Host inatteso');
  seen.add(url);
  try {
    const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(24000) });
    if (!r.ok) throw Error('HTTP ' + r.status);
    const a = await r.text();
    if (!/javascript/.test(r.headers.get('Content-Type')) || a.length < 10) throw Error('Tipo inatteso');
    console.log('OK', url, a.length);
    if (process.env.CACHE_DEPS) {
      const path = process.env.CACHE_DEPS;
      mkdirSync(path, { recursive: true });
      writeFileSync(path + '/' + createHash('sha256').update(url).digest('hex') + '.js', a);
    }
    const imports = [
      ...a.matchAll(/(?:from\s*|import\s*\(\s*)["']((?:\/npm\/|https:\/\/www\.gstatic\.com\/)[^"']{1,160})["']/g),
    ];
    await Promise.all(imports.map((m) => verify(new URL(m[1], url).href)));
  } catch (e) {
    console.log('Errore', url, e.message);
    process.exitCode = 1;
  }
}
await Promise.all(roots.map(verify));
