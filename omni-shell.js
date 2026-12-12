// Monochrome icons. All paths are fixed trusted UI markup, never model output.
const paths = {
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

// HTML is parsed in a detached template. Do not fetch resources in the parent document.
export function miniPreview(html, node, run = false, options = {}) {
  const frame = document.createElement('iframe');
  frame.title = run ? 'Esecuzione isolata' : 'Anteprima statica';
  frame.className = run ? 'mini-frame' : 'preview';
  frame.setAttribute('sandbox', run ? 'allow-scripts' : '');
  frame.setAttribute(
    'allow',
    "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'; fullscreen 'none'; display-capture 'none'; usb 'none'; serial 'none'; web-share 'none'",
  );
  frame.referrerPolicy = 'no-referrer';
  const t = document.createElement('template');
  t.innerHTML = String(html);
  t.content
    .querySelectorAll(
      'base,link,meta,iframe,frame,frameset,object,embed,portal,foreignObject,template,applet,script[src],input[type=file]' +
        (run ? ',script[type=importmap]' : ',script'),
    )
    .forEach((n) => n.remove());
  for (const n of t.content.querySelectorAll('*')) {
    for (const a of [...n.attributes]) {
      const name = a.name.toLowerCase();
      if (
        (!run && name.startsWith('on')) ||
        [
          'target',
          'download',
          'action',
          'formaction',
          'ping',
          'srcdoc',
          'srcset',
          'autofocus',
          'background',
          'poster',
        ].includes(name) ||
        (['src', 'href', 'xlink:href'].includes(name) &&
          !/^#|^data:image\/(png|jpeg|webp|gif);base64,/i.test(a.value))
      )
        n.removeAttribute(a.name);
    }
    if (run && n.matches('script[type=module]') && options.module) n.textContent = n.textContent.replace(/(["'])(https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/three@[^/"']+\/build\/three\.module(?:\.min)?\.js)\1/g, '$1three$1');
    if (n.matches('input,form,textarea')) n.setAttribute('autocomplete', 'off');
  }
  const policy =
    "default-src 'none'; script-src " +
    (run ? "'unsafe-inline' data:" : "'none'") +
    "; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; connect-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";
  const bootstrap = run
    ? `<script>for(const k of ['RTCPeerConnection','webkitRTCPeerConnection','open','showOpenFilePicker','showDirectoryPicker','Notification'])try{Object.defineProperty(window,k,{value:undefined,configurable:false})}catch{}<\/script>`
    : '';
  const nonce = JSON.stringify(options.nonce || '');
  const consoleBridge = run && options.nonce ? `<script>(()=>{const send=(kind,args)=>{try{parent.postMessage({nexPreview:${nonce},kind,text:Array.from(args).map(x=>{try{return typeof x==='string'?x:JSON.stringify(x)}catch{return String(x)}}).join(' ').slice(0,2000)},'*')}catch{}};for(const k of ['log','info','warn','error']){const fn=console[k];console[k]=function(...args){send(k,args);return fn.apply(console,args)}};addEventListener('error',e=>send('error',[e.message||'Risorsa non caricata']));addEventListener('unhandledrejection',e=>send('error',[String(e.reason)]));send('info',['Anteprima avviata']);})();<\/script>` : '';
  const libs=run?(options.classic?`<script src="${options.classic}"><\/script>`:'')+(options.module?`<script type="importmap">${JSON.stringify({imports:{three:options.module}})}<\/script>`:''):'';
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><style>body{font:16px system-ui;overflow-wrap:anywhere}svg,img{max-width:100%}</style>${bootstrap}${consoleBridge}${libs}${t.innerHTML}`;
  node.replaceChildren(frame);
  return frame;
}

// Only these fixed public library URLs may be retrieved by the trusted parent.
// Generated code executes in an opaque sandbox with network disabled by CSP.
const pinnedThree = {
 classic:'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js',
 module:'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'
};
const libCache = new Map();
async function getThree(kind) {
 if (!libCache.has(kind)) {
   const promise=(async()=>{
      const r=await fetch(pinnedThree[kind],{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(15000)});
      if(!r.ok) throw Error('Three.js non disponibile: HTTP '+r.status);
      const raw=await r.text();
      if(raw.length<10000||raw.length>3000000) throw Error('Libreria non valida');
      const bytes=new TextEncoder().encode(raw);let binary='';
      for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
      return 'data:text/javascript;base64,'+btoa(binary);
   })();libCache.set(kind,promise);promise.catch(()=>libCache.delete(kind));
 }
 return libCache.get(kind);
}
const previewFrames=new WeakMap();
if(typeof window!=='undefined') window.addEventListener('message',e=>{
 const p=e.source && previewFrames.get(e.source), d=e.data;
 if(!p||!p.frame.isConnected||e.origin!=='null'||!d||d.nexPreview!==p.nonce||typeof d.text!=='string')return;
 if(p.lines>=100)return;p.lines++;
 const line=document.createElement('div');line.textContent='['+(['log','info','warn','error'].includes(d.kind)?d.kind:'log')+'] '+d.text.slice(0,2000);p.output.append(line);
 if(d.kind==='error')p.status.textContent='Errore nell’anteprima · apri Console';
});
export function livePreview(html,node,{start=false}={}) {
 const root=document.createElement('section');root.className='live-preview';
 const tools=document.createElement('div');tools.className='live-tools';
 const stage=document.createElement('div');stage.className='live-stage';
 const status=document.createElement('small');status.className='live-status';
 const output=document.createElement('div');output.className='live-console';output.hidden=true;output.setAttribute('aria-live','polite');
 const code=document.createElement('pre');code.className='live-source';code.textContent=String(html);code.hidden=true;
 let frame, seq=0, running=false, expanded=false;
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b};
 const destroy=()=>{seq++;if(frame){previewFrames.delete(frame.contentWindow);frame.remove();frame=null;}running=false;};
 const staticView=()=>{destroy();stage.hidden=false;code.hidden=true;frame=miniPreview(html,stage);status.textContent='Anteprima statica · premi Esegui per attivare JavaScript';};
 const stop=()=>{destroy();stage.replaceChildren();status.textContent='Anteprima arrestata';};
 const run=async()=>{
   destroy();const ticket=seq;running=true;stage.hidden=false;code.hidden=true;output.replaceChildren();stage.replaceChildren();status.textContent='Avvio in ambiente isolato…';
   try{
     const text=String(html);const classic=/(?:<script[^>]+src=["'][^"']*three(?:\.min)?\.js|\bTHREE\.)/i.test(text);
     const module=/(?:from\s*["']three["']|import\s*\(\s*["']three["']|three\.module(?:\.min)?\.js)/i.test(text);
     const options={nonce:crypto.randomUUID?.()||String(Math.random())};
     if(classic&&!module)options.classic=await getThree('classic');
     if(module)options.module=await getThree('module');
     if(ticket!==seq||!root.isConnected)return;
     frame=miniPreview(text,stage,true,options);
     previewFrames.set(frame.contentWindow,{frame,nonce:options.nonce,output,status,lines:0});
     status.textContent='Esecuzione isolata'+(classic||module?' · Three.js r160':'');
   }catch(e){if(ticket===seq){running=false;status.textContent=String(e.message||e);}}
 };
 const full=button('Espandi',()=>{expanded=!expanded;root.classList.toggle('live-expanded',expanded);full.textContent=expanded?'Riduci':'Espandi'});
 tools.append(button('Esegui',run),button('Stop',stop),button('Riavvia',run),button('Codice',()=>{const show=code.hidden;stop();code.hidden=!show;stage.hidden=show;if(!show)staticView()}),button('Console',()=>{output.hidden=!output.hidden}),full);
 root.append(tools,status,stage,code,output);node.replaceChildren(root);staticView();
 const details=root.closest('details');if(details)details.addEventListener('toggle',()=>{if(!details.open)stop()});
 const dialog=root.closest('dialog');if(dialog){const onClose=()=>{if(dialog.open&&root.isConnected)return;stop();dialog.removeEventListener('close',onClose)};dialog.addEventListener('close',onClose);}
 if(start)run();
 return root;
}
