// Acknowledge local transactions immediately; do not let an older snapshot undo them.
export function upsertCommitted(chats, next) {
  const existing = chats.find(c=>c.id===next.id);
  if (existing && Number(existing.updated||0)>Number(next.updated||0)) return chats;
  return [...chats.filter(c=>c.id!==next.id), next];
}
export function mergeSnapshots(incoming, confirmed, time, fromCache=false) {
  const result = new Map(incoming.map(c=>[c.id,c]));
  for (const [id,p] of confirmed) {
    const remote=result.get(id);
    if (remote && Number(remote.updated||0)>=Number(p.chat.updated||0)) {confirmed.delete(id);continue;}
    // A server re-read resolves missing documents; age alone is not proof of deletion.
    result.set(id,p.chat);
  }
  return [...result.values()];
}
