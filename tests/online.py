"""Run from repository root after npm run build. No live accounts."""
import json, subprocess, tempfile
from playwright.sync_api import sync_playwright

temp=tempfile.TemporaryDirectory()
key,cert=temp.name+'/key',temp.name+'/cert'
subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-keyout',key,'-out',cert],check=True,stderr=subprocess.DEVNULL)
server=subprocess.Popen(['node','tests/online.mjs',key,cert],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
try:
    config=json.loads(server.stdout.readline())
    url=config['origin']
    api=url+'/api/inventory'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
        errors=[]
        def client(index):
            ctx=browser.new_context(ignore_https_errors=True,viewport={'width':390,'height':844})
            ctx.add_cookies([dict(name='__Host-cookbook',value=config['sessions'][index],
                                  url=url,secure=True,httpOnly=True,sameSite='Lax')])
            ctx.add_init_script("localStorage.setItem('cookbook.device',JSON.stringify({personal:true,until:Date.now()+600000}))")
            return ctx
        for ctx in (browser.new_context(ignore_https_errors=True),client(3)):
            for path in (api,api+'/revision'):
                assert ctx.request.get(path).status==401
        a,b,guest=[client(i) for i in range(3)]
        assert guest.request.put(api,data={},headers={'Origin':url}).status==403
        assert a.request.put(api,data={},headers={'Origin':'https://other.invalid'}).status==403
        def revision():
            r=b.request.get(api+'/revision')
            assert r.status==200 and 'no-store' in r.headers['cache-control']
            return r.json()
        assert revision()=={'rev':0}
        def open_page(ctx):
            p=ctx.new_page()
            p.set_default_timeout(8000)
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.goto(url)
            p.click('#stock')
            p.get_by_text('+ Potravina',exact=True).click()
            return p
        p,q=open_page(a),open_page(b)
        for page in [p,q]:
            page.get_by_label('Potravina',exact=True).fill('Test')
            page.get_by_label('Množství',exact=True).fill('3')
            page.locator('#pantry form button').click()
            if page==p:
                p.get_by_text('Test · 3 ks',exact=False).wait_for()
        q.get_by_text('Zápis nelze potvrdit.',exact=False).wait_for()
        assert revision()=={'rev':1}
        q.get_by_text('Načíst znovu').click()
        q.get_by_text('Test · 3 ks',exact=False).wait_for()
        b.set_offline(True)
        q.get_by_text('Spotřeba',exact=True).click()
        q.get_by_text('Zápis nelze potvrdit.',exact=False).wait_for()
        b.set_offline(False)
        assert revision()=={'rev':1}
        q.get_by_text('Načíst znovu').click()
        q.get_by_text('Spotřeba',exact=True).click()
        q.get_by_text('Test · 2 ks',exact=False).wait_for()
        for page in [p,q]:
            page.locator('#pantry').get_by_text('Zavřít').click()
            page.click('#prefs')
            field=page.get_by_label('Sytost',exact=True)
            if page==p:
                field.fill('test')
                page.get_by_text('Uložit profil').click()
                page.get_by_text('Uloženo a ověřeno.').wait_for()
            else:
                assert field.input_value()=='test'
        assert revision()=={'rev':3}
        for page in [p,q]:
            assert page.evaluate("caches.keys().then(async names=>(await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).every(r=>!r.url.includes('/api'))))).every(Boolean))")
        assert a.request.post(url+'/auth/logout',headers={'Origin':url,'Accept':'application/json'}).status==204
        assert a.request.get(api).status==401 and b.request.get(api).status==200
        assert not errors,errors
        print('HTTPS + D1 OK: 2 browser contexts, conflict, offline, profile, access, logout')
        browser.close()
finally:
    server.stdin.close()
    server.wait(timeout=15)
    temp.cleanup()
