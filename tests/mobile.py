# Run from dist after npm run build with Python Playwright and Chromium.
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,json,uuid
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=[])
 p=b.new_page(viewport={'width':390,'height':844})
 p.set_default_timeout(5000)
 p.on('pageerror',lambda e: print(e))
 p.on('dialog',lambda d:d.accept())
 p.route('**/api',lambda r:r.fulfill(json={}))
 p.goto('http://127.0.0.1:'+str(server.server_port))
 p.wait_for_function("document.querySelector('#status').textContent.includes('Synchronizováno')")
 assert p.evaluate("document.documentElement.scrollWidth<=390")
 p.click('#settings')
 r=dict(id=str(uuid.uuid4()),title='Test',category='Obědy',rating=4,servings=2,minutes=None,kcal=None,protein=None,steps='',tags='',ingredients='2 g',notes='č',favorite=True,photo='',updated='2026')
 p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 p.context.set_offline(True)
 for msg in ['Přidáno','Sbírka již']:
  p.set_input_files('#import',dict(name='test.json',mimeType='application/json',buffer=json.dumps([r]).encode()))
  p.wait_for_function("document.querySelector('#accountError').textContent.includes("+json.dumps(msg)+")")
 with p.expect_download() as dl:p.click('#export')
 assert json.load(open(dl.value.path()))['recipes']==[r]
 p.reload()
 p.wait_for_selector('text=Test',state='attached')
 print('mobile offline export/import OK')
