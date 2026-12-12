"""Offline Chromium test. Source modules concatenated only for the test; no credentials or provider requests."""
import pathlib,re,os
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
mods=['model-caps','agent','omni-shell','intelligence','artifacts','quota','task']
chunks=[]
def transform(s):
 return re.sub(r'^import\s+\{([^}]+)\}\s+from\s+[\'\"]\./([^\'\"?]+)\.js[^\'\"]*[\'\"];?',lambda x:'const {'+x[1]+'}=modules['+repr(x[2])+'];',s,flags=re.M)
for m in mods:
 s=(root/(m+'.js')).read_text();names=re.findall(r'export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)',s);s=transform(s);s=re.sub(r'\bexport\s+(?=(?:async\s+)?(?:function|const|let|class)\s)', '',s);chunks.append('modules['+repr(m)+']=(()=>{'+s+'\nreturn {'+','.join(names)+'};})();')
s=transform((root/'app.js').read_text());bundle='const modules={};\n'+'\n'.join(chunks)+'\n'+s
html=(root/'index.html').read_text();html=re.sub(r'<script[^>]*>.*?</script>','',html,flags=re.S);html=re.sub(r'<link[^>]*>','',html);html=html.replace('</head>','<style>'+(root/'style.css').read_text()+'</style></head>')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);page.set_default_timeout(5000);errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_content(html)
 page.evaluate("""()=>{for(const k of ['localStorage','sessionStorage']){let d=new Map;Object.defineProperty(window,k,{value:{getItem:k=>d.get(k)??null,setItem:(k,v)=>d.set(k,String(v)),removeItem:k=>d.delete(k),key:i=>[...d.keys()][i],get length(){return d.size}}})}window.NEX_CONFIG={}}""")
 page.add_script_tag(content=bundle)
 page.wait_for_selector('#tabbar button')
 page.evaluate("""()=>{shared={serverAt:Date.now(),start:performance.now(),windows:[{key:'five',used:32,limit:160,nextAt:Date.now()+3600000,clearAt:Date.now()+4000000},{key:'week',used:64,limit:800,nextAt:Date.now()+86400000,clearAt:Date.now()+90000000}],blocked:[],groqLocal:{model:'openai/gpt-oss-120b',minute:{requests:3,tokens:120,first:Date.now()-2000},day:{requests:20,tokens:4000,missing:0},dayReset:Date.now()+18000000}};activeCredential='test';groqQuota={model:'openai/gpt-oss-120b'};groqQuotas.set('test:openai/gpt-oss-120b',{model:'openai/gpt-oss-120b',at:Date.now(),tokens:4800,tokenLimit:8000,tokenReset:Date.now()+40000,remaining:900,limit:1000,requestReset:Date.now()+18000000});usagePanel();paintQuota();}""")
 panel=page.locator('#modalBody')
 assert panel.get_by_text('Session limit · 5 ore',exact=True).is_visible()
 assert panel.get_by_text('Weekly limit',exact=True).is_visible()
 assert panel.get_by_text('80% rimanente',exact=True).is_visible()
 assert panel.get_by_text('92% rimanente',exact=True).is_visible()
 assert '128 / 160' not in panel.inner_text()
 assert '60 secondi' not in panel.locator('.quota-card').first.inner_text()
 assert panel.get_by_text('Richieste al minuto',exact=True).is_visible()
 print(panel.inner_text());assert '27 / 30' in panel.inner_text() and '4800 / 8000' in panel.inner_text().replace('.','') and '196000 / 200000' in panel.inner_text().replace('.','')
 if os.environ.get('PREVIEW'):page.screenshot(path=os.environ['PREVIEW']+'-usage.png')
 page.locator('#closeModal').click()
 page.evaluate("""()=>{const host=modal('Anteprima di test');livePreview('<div id="out">fermo</div><button id="go">Tocca</button><script>document.getElementById("out").textContent="attivo";console.log("hello test");document.getElementById("go").onclick=()=>document.getElementById("out").textContent="toccato";</script>',host)}""")
 frame=page.frame_locator('#modal iframe')
 assert frame.locator('#out').inner_text()=='fermo'
 page.get_by_role('button',name='Esegui',exact=True).click()
 frame.locator('#out').get_by_text('attivo',exact=True).wait_for() if False else frame.locator('#out').wait_for()
 assert frame.locator('#out').inner_text()=='attivo'
 frame.locator('#go').click();assert frame.locator('#out').inner_text()=='toccato'
 assert page.locator('#modal iframe').get_attribute('sandbox')=='allow-scripts'
 assert frame.locator('body').evaluate("""()=>{try{void parent.document;return false}catch{}try{void localStorage;return false}catch{}return true}""")
 page.get_by_role('button',name='Console',exact=True).click();page.locator('.live-console').get_by_text('[log] hello test',exact=True).wait_for()
 page.get_by_role('button',name='Espandi',exact=True).click();assert page.locator('.live-preview').evaluate("el=>el.classList.contains('live-expanded')")
 if os.environ.get('PREVIEW'):page.screenshot(path=os.environ['PREVIEW']+'-live.png')
 page.get_by_role('button',name='Riduci',exact=True).click();page.get_by_role('button',name='Stop',exact=True).click();assert page.locator('#modal iframe').count()==0
 # Only simulate library retrieval. Check importmap + execution of a module and classic script, not real WebGL.
 page.evaluate("""()=>{window.fetch=async (u,o)=>{if(!String(u).startsWith('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three'))throw Error('unexpected network');let code=String(u).includes('module')?'export const REVISION="160";':'window.THREE={REVISION:"160"};';return new Response(code+'/*'+'x'.repeat(10000)+'*/')};livePreview('<p id="out">fermo</p><script type="module">import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";document.querySelector("#out").textContent=THREE.REVISION;</script>',document.getElementById('modalBody'))}""")
 page.get_by_role('button',name='Esegui',exact=True).click()
 frame=page.frame_locator('#modal iframe');frame.get_by_text('160',exact=True).wait_for()
 page.get_by_role('button',name='Stop',exact=True).click()
 page.evaluate("""()=>livePreview('<p id="out">fermo</p><script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script><script>document.querySelector("#out").textContent=THREE.REVISION;</script>',document.getElementById('modalBody'))""")
 page.get_by_role('button',name='Esegui',exact=True).click();page.frame_locator('#modal iframe').get_by_text('160',exact=True).wait_for()
 page.locator('#closeModal').click();page.locator('#modal iframe').wait_for(state='detached');assert page.locator('#modal iframe').count()==0
 assert not errors,errors
 print('PASS: two weighted quota bars, Groq 4 metrics, static/run/stop, touch, sandbox, console, expand, simulated Three.js module and classic.')
 b.close()
