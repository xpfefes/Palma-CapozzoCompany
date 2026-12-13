from pathlib import Path
import re, json,base64
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parent.parent
html=(p/'index.html').read_text(); html=re.sub(r'<link[^>]*>','',html);html=re.sub(r'<script[^>]*src=[^>]*></script>','',html)
js=(p/'app.js').read_text()
# Offline test of the actual app, with only catalog and browser storage simulated.
js += '''\nwindow.v7test={prefs,applyPrefs,renderBody,models,catalogSettings,customization7,thinkingSettings7,localTool7,readStream};\nloadCatalog=async(provider)=>['nvidia/nemotron-3-nano','thinkingmachines/inkling-2-small','stepfun/step-5-fun','moonshotai/kimi-k3.1-pro','another-model'].map(id=>({id,selectable:true}));'''
# rewrite module references recursively to data urls
cache={}
def uri(name,source=None):
 if source is None and name in cache:return cache[name]
 s=source if source is not None else (p/name).read_text()
 s=re.sub(r"(?<=from )(['\"])\./([a-zA-Z0-9-]+\.js)(?:\?[^'\"]*)?\1",lambda m:m[1]+uri(m[2])+m[1],s)
 out='data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
 if source is None:cache[name]=out
 return out
url=uri('app.js',js)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
 errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_content(html)
 page.add_style_tag(content=(p/'style.css').read_text())
 page.add_script_tag(path=str(p/'math7-config.js'))
 page.add_script_tag(path=str(p/'mathjax-tex-svg.js'))
 page.evaluate("MathJax.startup.promise.then(()=>true)")
 page.evaluate('''() => {for(const k of ['localStorage','sessionStorage']){const m=new Map();Object.defineProperty(window,k,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),clear:()=>m.clear()}});}window.NEX_CONFIG={};}''')
 page.evaluate('(url)=>import(url).then(()=>true)',url)
 page.locator('#modelBtn').click();page.wait_for_selector('.tier-group .intelligence-row');assert page.locator('.tier-group .intelligence-row').count()==4
 assert 'AUTO' not in page.locator('#intelligenceContent').inner_text();page.wait_for_timeout(450);page.screenshot(path=str(p/'Omni-7-ModelPicker.png'))
 page.locator('.tier-close').click();page.evaluate('v7test.customization7()');assert page.locator('.custom7-group label').count()==40
 page.locator('.custom7-group summary').first.click(); page.locator('.custom7-group select').first.select_option('violet');assert page.locator('html').get_attribute('data-accent7')=='violet'
 page.locator('#closeModal').click();page.evaluate('v7test.thinkingSettings7()');assert 'Budget ragionamento' in page.locator('#modalBody').inner_text();page.locator('#closeModal').click()
 page.evaluate('v7test.localTool7("json")');page.locator('#modalBody textarea').fill('{"a":1}');page.get_by_role('button',name='Formatta e valida').click();assert '"a": 1' in page.locator('#modalBody pre').inner_text()
 page.locator('#closeModal').click()
 page.evaluate(r"""() => {let t=document.querySelector('#thread');t.replaceChildren();let u=document.createElement('article'),a=document.createElement('article');u.className='message user';a.className='message assistant';for(const m of [u,a]){let b=document.createElement('div');b.className='bodytext';m.append(b);t.append(m);v7test.renderBody(b,m===u?'Esempio parabola':String.raw`**Pure** $x^2-9=0$: $x=\pm3$. \(\frac{1}{2}\)
$$\begin{aligned}y&=x^2\\x&=2\end{aligned}$$
Codice `+'`$x$`'+String.raw` e <script>non eseguire</script>`);}document.documentElement.dataset.layout='claude';}""")
 page.wait_for_selector('.nex-math svg');assert page.locator('.nex-math svg').count()==4, page.locator('.nex-math').all_text_contents()
 assert page.locator('.message.assistant code').inner_text()=='$x$'
 assert page.locator('mjx-assistive-mml').count()==0
 assert page.locator('.message.assistant .bodytext script').count()==0
 assert page.locator('.message.user .bodytext').evaluate('(e)=>getComputedStyle(e).fontFamily')==page.locator('.message.assistant .bodytext').evaluate('(e)=>getComputedStyle(e).fontFamily')
 page.screenshot(path=str(p/'Math-fontfix.png'))
 assert not errors,errors
 print('PASS UI: 4 models, AUTO hidden, 40 controls, accent, thinking settings, local JSON tool; actual app, simulated catalog/storage')
 browser.close()
