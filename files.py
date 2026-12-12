"""Verify browser modules offline with real, previously downloaded CDN bytes. No production config."""
import hashlib, os, pathlib, threading, functools, http.server
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
site='http://127.0.0.1:%s/'%server.server_port
missing=[]
def route(r):
 u=r.request.url
 if u.endswith('/config.js'):return r.fulfill(body='window.NEX_CONFIG={}',content_type='text/javascript')
 if u.startswith(site):return r.continue_()
 f=pathlib.Path(os.environ['CACHE_DEPS'])/(hashlib.sha256(u.encode()).hexdigest()+'.js')
 if not f.exists():
  missing.append(u);return r.abort()
 r.fulfill(headers={'Access-Control-Allow-Origin':'*'},content_type='text/javascript',body=f.read_bytes())
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
 p=browser.new_page(viewport={'width':375,'height':750},service_workers='block')
 p.route("**/*",route)
 p.goto(site)
 try:
  sdk=p.evaluate("""async()=>{const [a,b,c]=await Promise.all(['app','auth','firestore'].map(x=>import('https://www.gstatic.com/firebasejs/10.14.1/firebase-'+x+'.js')));return [a.initializeApp,b.getAuth,b.signInWithEmailAndPassword,c.getFirestore,c.onSnapshot,c.runTransaction,c.setDoc].every(f=>typeof f==='function')}""")
  assert sdk
  print('Firebase ESM OK')
  for fmt in ['docx','xlsx','pdf']:
   data=p.evaluate("""async f=>{let {makeFile}=await import('./artifacts.js?v=56');let blob=await makeFile({format:f,paragraphs:['NEX'],rows:[['NEX',5]]});return Array.from(new Uint8Array(await blob.arrayBuffer()))}""",fmt)
   p.set_input_files('#file',dict(name='test.'+fmt,buffer=bytes(data),mimeType='application/octet-stream'))
   p.wait_for_function("!document.getElementById('send').disabled")
   msg=p.inner_text('#notice')
   assert 'pronto' in msg,(fmt,msg)
   print('Esportazione e importazione',fmt,len(data),'byte')
  assert p.locator('.attachment-tile').count()==3
 finally:
  if missing:print('Missing',missing)
  browser.close()
server.shutdown()

