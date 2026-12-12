"""Run against the static files. Mock only remote APIs, with no production credentials."""
import os, http.server, threading, functools, time, json, base64, pathlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
site='http://127.0.0.1:%s/'%server.server_port
model='moonshotai/kimi-k3.1-pro'
firebase="""
const db={},subs={};
export function initializeApp(){return {}}
export function getAuth(){return {}}
export function onAuthStateChanged(a,cb){cb({uid:'uid-test',getIdToken:async()=>'test'})}
export function getFirestore(){return {}}
export function collection(_,a,b,c){db[c]={};return c}
export function doc(a,...rest){return a==='chats'||a==='knowledge'?[a,rest[0]]:'settings'}
export function onSnapshot(col,cb){subs[col]=cb;emit(col);return ()=>{}}
function emit(col){
 if(col==='settings')return subs[col]({exists:()=>false});
 subs[col]({docs:Object.values(db[col]).map(x=>({data:()=>structuredClone(x)})),metadata:{fromCache:false}})
}
export async function setDoc([c,k],data){db[c][k]=structuredClone(data);emit(c)}
export async function runTransaction(_,cb){await cb({get:async([c,k])=>({exists:()=>!!db[c][k],data:()=>structuredClone(db[c][k])}),set:setDoc})}
"""
state={'block':False,'length':False}
requests=[]
def mock(route):
 req=route.request
 if req.url.endswith('config.js'):
  return route.fulfill(content_type='application/javascript',body='window.NEX_CONFIG={firebase:{},worker:location.origin+"/backend"};')
 if req.url.startswith('https://www.gstatic.com/'):
  return route.fulfill(headers={'Access-Control-Allow-Origin':'*'},content_type='application/javascript',body=firebase)
 if '/backend/' not in req.url:return route.continue_()
 data=req.post_data_json
 if req.url.endswith('/usage'):
  return route.fulfill(json={'serverAt':int(time.time()*1000),'days':[],'blocked':[],'windows':[dict(used=0,limit=n,key=k) for k,n in [('five',160),('week',800)]],'groups':[],'recent':[]})
 if req.url.endswith('/models'):
  return route.fulfill(json=dict(data=[dict(id=model if data['provider']=='nvidia' else 'llama',cap=dict(vision=True,contextTokens=80000,efforts={'low':'low'}),autoEligible=True,selectable=True)]))
 if req.url.endswith('/chat'):
  requests.append(data)
  if state['block'] and data['provider']=='nvidia':
   return route.fulfill(status=429,json=dict(code='NEX_LIMIT',blocked=[dict(label='5 ore')],retryAfter=900))
  content='Continua' if data.get('kind')=='continue' else 'Risposta di prova\n```nex-ui\n{"type":"checklist","items":["Verifica"]}\n```'
  reason='length' if state['length'] and data.get('kind')!='continue' else 'stop'
  headers={'X-NEX-Requested':'65536','X-NEX-Max-Tokens':'8192','X-NEX-Credential':'idtest','x-ratelimit-remaining-tokens':'17997','x-ratelimit-limit-tokens':'18000','x-ratelimit-reset-tokens':'7.66s'}
  body=''.join('data: '+json.dumps(x)+'\r\n\r\n' for x in [dict(choices=[dict(delta={'content':content[:4]})]),dict(choices=[dict(delta={'content':content[4:]},finish_reason=reason)],usage={'prompt_tokens':11,'completion_tokens':20})])+'data: [DONE]\n\n'
  return route.fulfill(headers=headers,content_type='text/event-stream',body=body)
 route.abort()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
 p=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.set_default_timeout(3700)
 p.route("**/*",mock)
 p.add_init_script("""if(window===top&&!localStorage.getItem('nex-prefs'))localStorage.setItem('nex-prefs',JSON.stringify({favorites:['nvidia:moonshotai/kimi-k3.1-pro','groq:llama'],autoContinue:true}));""")
 p.goto(site)
 def tx(t):return p.get_by_text(t,exact=True).first
 def click(css):p.locator(css).first.click()
 def tab(name):click('[data-tab='+name+']')
 def wait():p.wait_for_function("!document.documentElement.classList.contains('generating')")
 def send(t):
  p.fill('#prompt',t);click('#send');wait()
 def snap(n):
  if os.environ.get('PREVIEW'):
   p.wait_for_timeout(300);p.screenshot(path=n+'.png')
 def check_layout(width):
  p.set_viewport_size(dict(width=width,height=820 if width>360 else 640))
  p.wait_for_timeout(80)
  for css in ['#app','#composer','#tabbar','main','.actions','#thread']:
   assert p.locator(css).evaluate('n=>n.scrollWidth<=n.clientWidth+1'),(css,width)
  assert not p.locator('#jumpBottom').is_visible()
 try:
  tx('Condiviso').wait_for()
  for w in [320,375,390,430,768,1280,390]:check_layout(w)
  click('#modelBtn');p.get_by_text('kimi k3.1 pro').wait_for();snap('models');p.keyboard.press('Escape')
  click('#effortBtn');tx('Low').click()
  p.set_input_files('#file',dict(name='esempio.txt',mimeType='text/plain',buffer=b'prova allegato'))
  p.locator('.attachment-tile').wait_for()
  pixel=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
  p.set_input_files('#imageFile',dict(name='pixel.png',mimeType='image/png',buffer=pixel))
  p.locator('.attachment-tile img').wait_for()
  state['length']=True;send('Domanda uno')
  state['length']=False
  assert len(requests)==2 and requests[-1]['kind']=='continue',p.inner_text('#notice')
  first=requests[0]['messages'][-1]['content']
  assert first[-1]['image_url']['url'].startswith('data:image/jpeg;base64,') and 'prova allegato' in first[0]['text']
  assert 'Continua' in p.inner_text('#thread') and requests[0]['effort']=='low'
  snap('answer')
  click('#ctxButton');assert '65.536' in p.inner_text('#modalBody') and '8192' in p.inner_text('#modalBody').replace('.','');snap('ctx');click('#closeModal')
  click('[aria-label="Rigenera"]');p.locator('#modalBody .primary').click();wait()
  assert requests[-1]['kind']=='regenerate'
  click('[aria-label="Modifica messaggio"]');p.fill('#modalBody textarea','Modificato');tx('Invia in una diramazione').click()
  tx('Modificato').wait_for();wait()
  click('#menu');assert p.locator('.chatrow').count()==2
  click('.chatrow.active .glyph-btn');tx('Archivia conversazione').click();p.wait_for_timeout(100)
  click('#archiveBtn');assert p.locator('.chatrow').count()==1
  p.fill('#search','Modificato');assert p.locator('.chatrow').count()==1
  click('#closeSide')
  state['block']=True;p.on('dialog',lambda d:d.dismiss())
  send('Domanda due');assert 'Quota NEX' in p.inner_text('#notice'),p.inner_text('#notice')
  assert 'Domanda due' in p.inner_text('#thread')
  tab('settings');tx('Passaggio a Groq').click();p.locator('#modalBody select').nth(0).select_option('auto');p.locator('#modalBody select').nth(1).select_option('llama')
  tx('Salva preferenza').click();tab('chat');click('[aria-label="Rispondi a questo messaggio"]');wait()
  assert requests[-1]['fallback'] and requests[-1]['provider']=='groq'
  assert p.inner_text('#thread').count('Domanda due')==1
  click('#rpmMetric');tx('Ultimi 7 giorni').wait_for();assert '17.997' in p.inner_text('#modalBody')
  click('#closeModal');state['block']=False
  click('#temporaryBtn');send('temp');click('.adaptive-check input')
  assert not p.evaluate("Object.keys(localStorage).some(k=>k.startsWith('nex-ui-')||k.includes('recovery'))")
  print('OK · layout 320–1280, modelli, allegati, Vision, SSE, CTX, AutoContinue, rigenera, rami, archivio, ricerca, 429, consenso Groq, temporanea')
  tab('apps');tx('Canvas Studio').click()
  source='<div id="output">prima</div><script>document.getElementById("output").textContent="eseguito"</script>'
  p.fill('.source-editor',source);tx('Salva in Apps').click()
  tx('Anteprima').click()
  frame=p.frame_locator('#modal iframe')
  assert frame.locator('#output').inner_text()=='prima'
  tx('Esegui').click()
  frame.locator('#output').get_by_text('eseguito',exact=True).wait_for() if False else frame.locator('#output').wait_for()
  assert frame.locator('#output').inner_text()=='eseguito'
  assert frame.locator('body').evaluate("""()=>{try{void parent.document;return false}catch{}try{void localStorage;return false}catch{}return true}""")
  assert p.locator('#modal iframe').get_attribute('sandbox')=='allow-scripts'
  tx('Editor').click();p.locator('.workspace-patch summary').first.click()
  p.get_by_label('Cerca testo esatto').fill('prima');p.get_by_label('Sostituisci con').fill('dopo')
  tx('Applica patch').click();assert 'dopo' in p.inner_text('.added')
  tx('Salva in Apps').click();p.locator('.workspace-patch summary').last.click();tx('Ripristina').click()
  assert p.locator('.source-editor').input_value()==source
  click('#closeModal');tab('even');tx('Progetti').click();p.locator('#modalBody input').first.fill('Studio');tx('Aggiungi').click();tx('Studio').wait_for()
  assert not errors,errors
  print('OK · Canvas statico, JS isolato, patch, diff, versioni, ripristino, progetti')
 except Exception:
  print('Errori JS',errors,'Avviso',p.inner_text('#notice'));snap('failed');raise
 finally:b.close()
server.shutdown()

