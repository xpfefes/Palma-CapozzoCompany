import { calculate } from './agent.js?v=701';
// Single-turn policy. Tool data never selects a URL, provider or additional iteration.
export function planTurn(question, settings) {
  const search =
    /cerca|ricerca|fonti|ultim[oi]|aggiorn|paper|pubmed|arxiv|github|wikipedia|search|research|verifica|confronta|notizie|prezzo|oggi/i.test(
      question,
    );
  const arithmetic = /^(?:calcola(?:mi)?|quanto (?:fa|è))\s*[:=]?\s*([0-9eE+*/().^%\-\s]+)\??$/i.exec(
    question.trim(),
  );
  let result = null;
  if (settings.taskMode && arithmetic)
    try {
      const expression = arithmetic[1].trim();
      result = { expression, result: calculate(expression) };
    } catch {}
  const tools = !!(settings.agent && (search || (!result && /calcol/i.test(question))));
  const deep = !!(
    tools &&
    settings.deep &&
    /ricerca approfondita|deep research|confronta le fonti/i.test(question)
  );
  return {
    result,
    tools,
    search,
    rounds: deep ? 2 : tools ? 1 : 0,
    candidates: settings.recovery === false ? 1 : 3,
  };
}
export function localAudit(text, refs, calc) {
  const warnings = new Set();
  if (calc) {
    const onlyNumber = text.trim().match(/^(?:[^\n=]*=\s*)?(-?\d+(?:[.,]\d+)?)\.?$/);
    if (onlyNumber && Number(onlyNumber[1].replace(',', '.')) !== calc.result)
      warnings.add('risultato diverso dal calcolo locale');
  }
  for (const ref of text.matchAll(/\[S(\d+)\]/g))
    if (!refs.some((x) => x.id === 'S' + ref[1])) warnings.add('riferimenti senza fonte');
  return [...warnings];
}
