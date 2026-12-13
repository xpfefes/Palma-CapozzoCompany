import { copySource } from './omni-shell.js?v=701';
// Real file exporters. Generated content is data, never evaluated as JavaScript.
const enc = new TextEncoder();
const xml = (s) =>
  String(s ?? '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
const decl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
function crc32(bytes) {
  let c = -1;
  for (let b of bytes) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ -1) >>> 0;
}
function zip(files) {
  let locals = [],
    central = [],
    offset = 0,
    size = 0;
  for (let [name, content] of Object.entries(files)) {
    let n = enc.encode(name),
      b = enc.encode(content),
      crc = crc32(b);
    let h = new Uint8Array(30 + n.length),
      v = new DataView(h.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 0x800, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, b.length, true);
    v.setUint32(22, b.length, true);
    v.setUint16(26, n.length, true);
    h.set(n, 30);
    let c = new Uint8Array(46 + n.length),
      w = new DataView(c.buffer);
    w.setUint32(0, 0x02014b50, true);
    w.setUint16(4, 20, true);
    w.setUint16(6, 20, true);
    w.setUint16(8, 0x800, true);
    w.setUint32(16, crc, true);
    w.setUint32(20, b.length, true);
    w.setUint32(24, b.length, true);
    w.setUint16(28, n.length, true);
    w.setUint32(42, offset, true);
    c.set(n, 46);
    locals.push(h, b);
    central.push(c);
    offset += h.length + b.length;
    size += c.length;
  }
  let end = new Uint8Array(22),
    d = new DataView(end.buffer);
  d.setUint32(0, 0x06054b50, true);
  d.setUint16(8, central.length, true);
  d.setUint16(10, central.length, true);
  d.setUint32(12, size, true);
  d.setUint32(16, offset, true);
  return new Blob([...locals, ...central, end]);
}
const types = (part, mime) =>
  decl +
  `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/${part}" ContentType="${mime}"/></Types>`;
const rel = (target, type = 'officeDocument') =>
  decl +
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`;
function paragraphs(spec) {
  return [
    String(spec.title || 'Documento'),
    ...(Array.isArray(spec.paragraphs) ? spec.paragraphs : []).slice(0, 300).map(String),
  ];
}
export function docx(spec) {
  const path = 'word/document.xml',
    body = paragraphs(spec)
      .map(
        (s, i) =>
          `<w:p>${i === 0 ? '<w:pPr><w:spacing w:after="240"/></w:pPr>' : ''}<w:r>${i === 0 ? '<w:rPr><w:b/><w:sz w:val="36"/></w:rPr>' : ''}<w:t xml:space="preserve">${xml(s)}</w:t></w:r></w:p>`,
      )
      .join('');
  return zip({
    '[Content_Types].xml': types(
      path,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
    ),
    '_rels/.rels': rel(path),
    [path]:
      decl +
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`,
  });
}
function col(n) {
  let s = '';
  for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
export function rowsOf(spec) {
  if (!Array.isArray(spec.rows) || !spec.rows.every(Array.isArray))
    throw Error('rows deve essere una matrice JSON');
  return spec.rows
    .slice(0, 500)
    .map((r) => r.slice(0, 40).map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : String(v ?? ''))));
}
export function xlsx(spec) {
  let rows = rowsOf(spec),
    p = 'xl/workbook.xml',
    sheet = 'xl/worksheets/sheet1.xml',
    ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
    t = types(p, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml').replace(
      '</Types>',
      `<Override PartName="/${sheet}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    );
  let data = rows
    .map(
      (r, i) =>
        `<row r="${i + 1}">${r.map((v, j) => (typeof v === 'number' ? `<c r="${col(j)}${i + 1}"><v>${v}</v></c>` : `<c r="${col(j)}${i + 1}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`)).join('')}</row>`,
    )
    .join('');
  return zip({
    '[Content_Types].xml': t,
    '_rels/.rels': rel(p),
    [p]:
      decl +
      `<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Dati" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': rel('worksheets/sheet1.xml', 'worksheet'),
    [sheet]: decl + `<worksheet xmlns="${ns}"><sheetData>${data}</sheetData></worksheet>`,
  });
}
async function pdf(spec) {
  let { jsPDF } = await import('https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm');
  let d = new jsPDF(),
    y = 20;
  for (let [i, p] of paragraphs(spec).entries()) {
    d.setFontSize(i ? 11 : 20);
    for (let l of d.splitTextToSize(p, 170)) {
      if (y > 278) {
        d.addPage();
        y = 20;
      }
      d.text(l, 20, y);
      y += i ? 6 : 9;
    }
    y += 4;
  }
  return d.output('blob');
}
export function artifactSpec(lang, code) {
  lang = { javascript: 'js', markdown: 'md' }[lang] || lang;
  if (!['js', 'css', 'nex-file', 'json', 'html', 'svg', 'csv', 'txt', 'md'].includes(lang)) return null;
  if (lang === 'nex-file') {
    let s = JSON.parse(code);
    if (!s || !['css', 'js', 'docx', 'xlsx', 'pdf', 'json', 'html', 'svg', 'csv', 'txt', 'md'].includes(s.format))
      throw Error('Formato artifact non valido');
    return s;
  }
  if (lang === 'json') JSON.parse(code);
  return { format: lang, name: 'nex-output.' + lang, content: code };
}
export async function makeFile(spec) {
  let f = spec.format;
  if (f === 'docx') return docx(spec);
  if (f === 'xlsx') return xlsx(spec);
  if (f === 'pdf') return pdf(spec);
  let content =
    f === 'json' && typeof spec.content !== 'string'
      ? JSON.stringify(spec.content, null, 2)
      : String(spec.content ?? '');
  if (f === 'json') JSON.parse(content);
  let mime = {
    css: 'text/css',
    js: 'text/javascript',
    json: 'application/json',
    html: 'text/html',
    svg: 'image/svg+xml',
    csv: 'text/csv',
    txt: 'text/plain',
    md: 'text/markdown',
  }[f];
  if (!mime) throw Error('Formato non supportato');
  return new Blob([content], { type: mime + ';charset=utf-8' });
}
export async function downloadFile(spec) {
  let blob = await makeFile(spec),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  let name = String(spec.name || 'nex-output')
    .replace(/[^\p{L}\p{N}_. -]/gu, '_')
    .slice(0, 100);
  a.download = name.toLowerCase().endsWith('.' + spec.format) ? name : name + '.' + spec.format;
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function previewFile(spec, node) {
  let f = spec.format;
  if (f === 'svg') {
    const source=String(spec.content??'').trim().replace(/^\uFEFF/,'');
    const parser=new DOMParser();
    if(source.length>1500000||/<!DOCTYPE|<!ENTITY/i.test(source))throw Error('SVG non valido o troppo grande. Usa il sorgente.');
    let input=source;
    // Normalize missing namespaces before XML parsing, including common xlink use.
    input=input.replace(/<svg(?=\s|>)([^>]*?)(>)/i,(all,attrs,end)=>'<svg'+attrs+(/\bxmlns\s*=/.test(attrs)?'':' xmlns="http://www.w3.org/2000/svg"')+(/\bxlink:/.test(input)&&! /\bxmlns:xlink\s*=/.test(attrs)?' xmlns:xlink="http://www.w3.org/1999/xlink"':'')+end);
    const doc=parser.parseFromString(input,'image/svg+xml'),svg=doc.documentElement;
    if(doc.querySelector('parsererror')||svg.localName!=='svg'||svg.namespaceURI!=='http://www.w3.org/2000/svg')throw Error('SVG incompleto o XML non valido. Usa il codice sorgente o chiedi di rigenerarlo.');
    for(const n of [...svg.querySelectorAll('*')])if(n.namespaceURI!==svg.namespaceURI||/^(script|foreignobject|iframe|object|embed|animate|animatemotion|animatetransform|set|discard|a)$/i.test(n.localName))n.remove();
    const safeRef=v=>/^#[\w:.-]+$/.test(v)||/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(v);
    const safeCss=v=>!/@import|expression\s*\(|-moz-binding|\\/i.test(v)&&[...v.matchAll(/url\s*\(\s*(['"]?)(.*?)\1\s*\)/gi)].every(m=>safeRef(m[2]));
    for(const n of [svg,...svg.querySelectorAll('*')]){
      if(n.localName==='style'&&!safeCss(n.textContent)){n.remove();continue;}
      for(const a of [...n.attributes]){
        if(/^on/i.test(a.localName)||(/^(?:href|src)$/i.test(a.localName)&&!safeRef(a.value))||((/url\s*\(/i.test(a.value)||a.localName==='style')&&!safeCss(a.value)))n.removeAttributeNode(a);
      }
    }
    // Give Safari intrinsic dimensions even when the model emits width="100%".
    const dimension=(v)=>{const m=String(v??'').match(/^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/i);return m&&Number(m[1])>0?Number(m[1]):null;};
    let vb=String(svg.getAttribute('viewBox')||'').trim().split(/[ ,]+/).map(Number);
    if(vb.length!==4||!vb.every(Number.isFinite)||vb[2]<=0||vb[3]<=0){vb=[0,0,dimension(svg.getAttribute('width'))||300,dimension(svg.getAttribute('height'))||150];svg.setAttribute('viewBox',vb.join(' '));}
    const scale=Math.min(1,1200/Math.max(vb[2],vb[3]));
    svg.setAttribute('width',String(Math.max(1,Math.round(vb[2]*scale))));svg.setAttribute('height',String(Math.max(1,Math.round(vb[3]*scale))));
    const img=document.createElement('img');img.className='svg-static-preview';img.alt=String(spec.name||'Disegno SVG');
    img.onerror=()=>{const p=document.createElement('p');p.textContent='Immagine SVG non visualizzabile. Copia il sorgente.';img.replaceWith(p);};
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    node.append(img);return;
  }
  if (['html','js','css'].includes(f)) {
    const pre=document.createElement('pre');pre.textContent=String(spec.content??'');
    const button=document.createElement('button');button.type='button';button.textContent='Copia codice';
    button.onclick=async()=>{if(await copySource(pre.textContent))button.textContent='Copiato';};node.append(button,pre);return;
  }
  if (f === 'md') {
    for (let line of String(spec.content || '')
      .split('\n')
      .slice(0, 2000)) {
      const n = document.createElement(
        /^# /.test(line) ? 'h2' : /^##+ /.test(line) ? 'h3' : /^[-*] /.test(line) ? 'li' : 'p',
      );
      n.textContent = line.replace(/^(#+|[-*]) /, '');
      node.append(n);
    }
    return;
  }
  if (f === 'xlsx') {
    let table = document.createElement('table');
    table.className = 'sheet';
    for (let r of rowsOf(spec).slice(0, 40)) {
      let tr = table.insertRow();
      for (let c of r) {
        let td = tr.insertCell();
        td.textContent = c;
      }
    }
    let wrap = document.createElement('div');
    wrap.className = 'sheetwrap';
    wrap.append(table);
    node.append(wrap);
    return;
  }
  let pre = document.createElement('pre');
  pre.textContent = ['pdf', 'docx'].includes(f)
    ? paragraphs(spec).join('\n\n')
    : typeof spec.content === 'string'
      ? spec.content
      : JSON.stringify(spec.content, null, 2);
  node.append(pre);
}
