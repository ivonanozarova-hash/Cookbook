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
 state=dict(items=[],history=[],groups=[],preferences={},rev=0)
 def inventory(route):
  if route.request.method=='PUT':
   e=route.request.post_data_json
   assert e['rev']==state['rev']
   if e['type']=='Nová':
    state['items'].append(dict(e['value'],id=e['operation']))
   elif e['type']=='Spotřeba':
    state['items'][0]['qty']-=e['value']
   else:
    assert e['type']=='Profil'
    state['preferences']=e['value']
   state['rev']+=1
   route.fulfill(json=state['rev'])
  else:
   route.fulfill(json=state)
 p.route('**/api/inventory',inventory)
 p.click('#stock')
 p.get_by_text('+ Potravina',exact=True).click()
 p.get_by_label('Potravina',exact=True).fill('Test')
 p.get_by_label('Množství',exact=True).fill('2')
 p.locator('#pantry form button').click()
 p.get_by_text('Spotřeba',exact=True).click()
 p.get_by_text('Test · 1 ks',exact=False).wait_for()
 for width in [390,320]:
  p.set_viewport_size(dict(width=width,height=700))
  assert p.eval_on_selector('#pantry','n=>n.scrollWidth<=n.clientWidth')
 p.click('#pantry button:text("Zavřít")')
 p.click('#prefs')
 p.get_by_label('Sytost',exact=True).fill('test')
 p.get_by_text('Uložit profil').click()
 p.get_by_text('Uloženo a ověřeno.').wait_for()
 assert state['preferences']['Sytost']=='test'
 assert not errors,errors
 print('Inventory mobile OK')
