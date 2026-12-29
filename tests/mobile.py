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
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 p.route('**/api',lambda r:r.fulfill(json={}))
 p.add_init_script("""if(!localStorage.getItem('cookbook.device'))localStorage.setItem('cookbook.device', JSON.stringify({personal:true,until:Date.now()+600000}))""")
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
 p.get_by_role('button',name='Otevřít',exact=True).first.click()
 p.get_by_role('button',name='Smazat',exact=True).click()
 p.wait_for_selector('#detail',state='hidden')
 p.reload()
 p.click('#settings')
 p.click('#showBin')
 p.locator('#bin button').first.click()
 p.wait_for_function("document.querySelector('#accountError').textContent.includes('Recept obnoven')")
 with p.expect_download() as dl:p.click('#export')
 assert json.load(open(dl.value.path()))['recipes']==[r]
 print('offline trash reload and restore OK')
 p.click('#logout button')
 p.wait_for_selector('text=Dokončit odhlášení')
 assert p.evaluate("localStorage.getItem('cookbook.device')")== 'logout-pending'
 p.reload()
 p.wait_for_selector('text=Dokončit odhlášení')
 assert p.locator('article').count()==0
 print('offline logout locked on reload OK')
 guest=b.new_context(viewport={'width':390,'height':844})
 guest.add_init_script("""if(!localStorage.getItem('cookbook.device'))localStorage.setItem('cookbook.device',JSON.stringify({personal:false,until:Date.now()+900000}))""")
 guest.route('**/api',lambda route:route.fulfill(json={r['id']:1}))
 guest.route('**/api/'+r['id'],lambda route:route.fulfill(json={'rev':1,'recipe':r}))
 tabs=[guest.new_page(),guest.new_page()]
 for tab in tabs:
  tab.on('pageerror',lambda e: errors.append(str(e)))
  tab.set_default_timeout(4000)
  tab.goto('http://127.0.0.1:'+str(server.server_port))
  tab.wait_for_selector('article')
  assert tab.locator('#add').is_disabled()
  assert tab.evaluate('indexedDB.databases()')==[]
 tabs[0].evaluate("localStorage.setItem('cookbook.device','signed-out')")
 tabs[1].wait_for_selector('text=Kuchařka je zamčená')
 assert tabs[1].locator('article').count()==0
 print('shared browsing without IndexedDB and cross-tab lock OK')
 assert not errors,errors
