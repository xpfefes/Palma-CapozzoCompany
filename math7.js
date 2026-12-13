// Render model text as DOM text nodes. Only MathJax-generated SVG is inserted.
const cache = new Map();
function formula(tex, display, original) {
  const node=document.createElement(display?'div':'span');
  node.className='nex-math '+(display?'nex-math-display':'nex-math-inline');
  node.textContent=original;
  if(!tex.trim()||tex.length>4096)return node;
  const run=()=>{
    const engine=window.MathJax;
    if(!node.isConnected||typeof engine?.tex2svg!=='function')return;
    const key=(display?'D':'I')+tex;
    try{
      let result=cache.get(key);
      if(!result){
        result=engine.tex2svg(tex,{display});
        if(!result.querySelector('svg')||result.querySelector('[data-mml-node="merror"]'))return;
        // We provide our own accessible label, so remove the duplicate assistive MathML.
        result.querySelectorAll('mjx-assistive-mml').forEach(e=>e.remove());
        if(cache.size>=100)cache.delete(cache.keys().next().value);
        cache.set(key,result);
      }
      node.replaceChildren(result.cloneNode(true));
      node.setAttribute('role','math');node.setAttribute('aria-label',tex);
    }catch{/* Original TeX remains readable and copyable. */}
  };
  Promise.resolve().then(()=>window.MathJax?.startup?.promise).then(run).catch(()=>{});
  return node;
}
function inline(parent, text) {
  const pattern=/`[^`\n]+`|\*\*[^*\n]+\*\*|\\\([^\n]+?\\\)|\$(?![\s$])[^$\n]+?\$/g;
  let offset=0;
  for(const match of text.matchAll(pattern)){
    const t=match[0],i=match.index;
    if(i>0&&text[i-1]==='\\'&&t.startsWith('$'))continue;
    parent.append(document.createTextNode(text.slice(offset,i)));
    if(t.startsWith('`')){const code=document.createElement('code');code.textContent=t.slice(1,-1);parent.append(code);}
    else if(t.startsWith('**')){const strong=document.createElement('strong');inline(strong,t.slice(2,-2));parent.append(strong);}
    else if(t.startsWith('\\('))parent.append(formula(t.slice(2,-2),false,t));
    else {
      const tex=t.slice(1,-1);
      // Avoid interpreting common dollar-denominated prose as mathematics.
      if(/\\|[=^_+*/<>−-]|^[\w\d.,]+$/u.test(tex))parent.append(formula(tex,false,t));
      else parent.append(document.createTextNode(t));
    }
    offset=i+t.length;
  }
  parent.append(document.createTextNode(text.slice(offset)));
}
function lines(parent,text){
  if(!text)return;
  for(const line of text.split('\n')){
    const heading=/^#{1,4}\s+/.test(line);
    const n=document.createElement(heading?'h3':'div');n.className='mdline';
    inline(n,line.replace(/^#{1,4}\s+/,''));parent.append(n);
  }
}
export function renderProse(parent,text){
  // Match inline code as well, so display delimiters inside it are never typeset.
  const pattern=/`[^`\n]+`|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]/g;
  let offset=0;
  for(const match of String(text).matchAll(pattern)){
    const t=match[0];if(t.startsWith('`'))continue;
    lines(parent,text.slice(offset,match.index).replace(/\n$/,''));
    parent.append(formula(t.slice(2,-2),true,t));offset=match.index+t.length;
    if(text[offset]==='\n')offset++;
  }
  lines(parent,text.slice(offset));
}
