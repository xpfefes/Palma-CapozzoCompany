// Monochrome icons. All paths are fixed trusted UI markup, never model output.
const paths = {
  camera: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13" r="4"/>',
  menu: '<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M10 4v16"/>',
  branch:
    '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M6 7v10m0-2c0-6 12 0 12-8"/>',
  star: '<path d="m12 3 2.8 5.8 6.4 1-4.6 4.5 1 6.2-5.6-3-5.6 3 1-6.2L3 9.8l6.3-1z"/>',
  down: '<path d="M12 4v16m-7-7 7 7 7-7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',
  code: '<path d="m7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16"/>',
  idea: '<path d="M8 16c0-4-3-4-3-8a7 7 0 0 1 14 0c0 4-3 4-3 8zM9 20h6"/>',
  book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  archive: '<path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',

  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/>',
  even: '<path d="M12 3.8c2.6-2 5.8-.4 6.1 2.4 3.1.3 4.7 3.5 3.1 6.1 1.6 2.7-.1 5.9-3.1 6.2-.5 3-3.9 4.2-6.1 2.3-2.2 1.9-5.6.7-6.1-2.3-3-.3-4.7-3.5-3.1-6.2-1.6-2.6 0-5.8 3.1-6.1.3-2.8 3.5-4.4 6.1-2.4Z"/><path d="M7 12c1.6-2.3 3.2-2.3 5 0 1.8-2.3 3.4-2.3 5 0"/>',
  apps: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  connect: '<path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2"/>',
  settings:
    '<path d="m9 3-1 3-3 1-2 4 2 2v3l3 2 1 3h6l1-3 3-2v-3l2-2-2-4-3-1-1-3z"/><circle cx="12" cy="12" r="3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3zm12 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  retry: '<path d="M20 11a8 8 0 1 0-2 6m2-13v7h-7"/>',
  share: '<path d="M12 15V3m-4 4 4-4 4 4M7 10H4v11h16V10h-3"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>',
  image:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 6"/>',
  attach: '<path d="M8 13l6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l9-9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m4 16-1 5 5-1L20 8l-4-4zM14 6l4 4"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  drive: '<path d="m9 3-8 14 4 5h14l4-5-8-14zm0 0 8 14m-12 5 8-14M1 17h22"/>',
  chart: '<path d="M4 4v16h16M8 15v-4m5 4V7m5 8v-9"/>',
  shield: '<path d="m12 3 8 3v6c0 4-3 7-8 10-5-3-8-6-8-10V6zM9 12l2 2 4-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  file: '<path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h8"/>',
  pin: '<path d="m8 3 8 0-1 6 4 4v2H5v-2l4-4zM12 15v7"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="3"/>',
  send: '<path d="M12 20V4m-7 7 7-7 7 7"/>',
};
export function icon(name) {
  let n = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  n.setAttribute('viewBox', '0 0 24 24');
  n.setAttribute('fill', 'none');
  n.setAttribute('stroke', 'currentColor');
  n.setAttribute('stroke-width', '1.75');
  n.setAttribute('stroke-linecap', 'round');
  n.setAttribute('stroke-linejoin', 'round');
  n.setAttribute('aria-hidden', 'true');
  n.innerHTML = paths[name] || paths.more;
  return n;
}
export function iconize(b, name, label) {
  b.replaceChildren(icon(name));
  b.classList.add('glyph-btn');
  b.title = label;
  b.setAttribute('aria-label', label);
  return b;
}
export function iconButton(name, label, fn) {
  let b = document.createElement('button');
  b.type = 'button';
  b.onclick = fn;
  return iconize(b, name, label);
}
export function replaceExact(text, before, after) {
  if (!before || text.indexOf(before) < 0) throw Error('Testo originale non trovato.');
  if (text.indexOf(before, text.indexOf(before) + 1) !== -1)
    throw Error('Testo presente più volte: scegli un frammento univoco.');
  return text.replace(before, () => after);
}

// Copy source without executing it. Fallback for Safari/PWA clipboard restrictions.
export async function copySource(value) {
  const text=String(value??'');
  if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(text);return true;}catch{}}
  const area=document.createElement('textarea');area.value=text;area.readOnly=true;
  area.style.cssText='position:fixed;left:8px;top:8px;opacity:0;width:1px;height:1px;';
  const host=document.querySelector('dialog[open]')||document.body;
  const previous=document.activeElement;host.append(area);area.focus();area.select();area.setSelectionRange(0,text.length);
  let copied=false;try{copied=!!document.execCommand('copy');}catch{}area.remove();try{previous?.focus({preventScroll:true});}catch{}
  if(!copied)window.prompt('Copia manualmente il codice:',text);
  return copied;
}
