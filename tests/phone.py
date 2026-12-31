# Run from dist. Only synthetic recipes, with the API intercepted.
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,json,uuid
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
def row(i):
 return dict(id=str(uuid.uuid4()),title='R'+str(i),category='Obědy',rating=4,servings=2,minutes=None,kcal=None,protein=None,steps='',tags='',ingredients='2 g',notes='č',favorite=True,photo='',updated='2026')
rows=[row(i) for i in range(160)]
extra=dict(row(161),title='Test 2')
db={extra['id']:extra}
writes=[]
def api(route):
 key=route.request.url.split('/')[-1]
 if key=='api':return route.fulfill(json={k:1 for k in db})
 if route.request.method=='PUT':
  assert key not in db
  db[key]=route.request.post_data_json['recipe']
  writes.append(key)
  return route.fulfill(json=1)
 route.fulfill(json=dict(rev=1,recipe=db[key]))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 p=b.new_page(viewport={'width':390,'height':844},service_workers='block')
 p.add_init_script("localStorage.setItem('cookbook.device',JSON.stringify({personal:true,until:Date.now()+600000}))")
 p.route('**/api**',api)
 p.goto('http://127.0.0.1:'+str(server.server_port))
 p.wait_for_function("document.querySelector('#status').textContent.includes('Synchronizováno')")
 p.click('#settings')
 p.get_by_text('První přenos do LAB').click()
 with p.expect_download(timeout=10000) as dl:
  p.set_input_files('#phoneBackup',dict(name='phone.json',mimeType='application/json',buffer=json.dumps(dict(version=1,recipes=rows)).encode()))
 assert 'přidat 160 · shodné 0 · zachovat v LAB 1' in p.inner_text('#plan')
 assert not writes
 p.once('dialog',lambda d:d.dismiss())
 p.set_input_files('#verify',dl.value.path())
 p.wait_for_function('!window.document.querySelector("#verify").value')
 p.wait_for_timeout(500)
 assert not writes
 p.once('dialog',lambda d:d.accept())
 p.set_input_files('#verify',dl.value.path())
 p.wait_for_function("document.querySelector('#plan').textContent.includes('160 / 160')",timeout=30000)
 assert len(writes)==160 and db=={r['id']:r for r in [extra,*rows]}
 print('phone JSON preview, cancel, verify and preserve OK')
