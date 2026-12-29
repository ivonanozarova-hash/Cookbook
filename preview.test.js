import test from 'node:test'
import assert from 'node:assert/strict'
import preview from './preview-worker.js'
test('preview rejects absent or ambiguous bindings and anonymous clients',async()=>{
  const request=new Request('https://test.example/api')
  const env={COOKBOOK_ENV:'preview',TEST_DB:{},OWNER:'user@example.org',GOOGLE_CLIENT_ID:'123-abc.apps.googleusercontent.com'}
  for(const override of [{TEST_DB:null},{DB:{}},{COOKBOOK_ENV:'production'}]){
    assert.equal((await preview.fetch(request,{...env,...override})).status,503)
  }
  assert.equal((await preview.fetch(request,env)).status,503)
})

import {getPlatformProxy} from 'wrangler'
test('preview D1 login only accepts a single configured owner',async t=>{
  const mf=await getPlatformProxy({configPath:'wrangler.local.toml',persist:false})
  t.after(()=>mf.dispose())
  const db=mf.env.DB
  const get=(path='/')=>preview.fetch(new Request('https://test.example'+path),{COOKBOOK_ENV:'preview',TEST_DB:db})
  assert.match(await (await get()).text(),/připojena/)
  const sql="CREATE TABLE IF NOT EXISTS preview_login AS SELECT 'test@gmail.com' AS email, '123-abc.apps.googleusercontent.com' AS client_id"
  await db.prepare(sql).run()
  await db.prepare(sql).run()
  const page=await get()
  assert.equal(page.status,200)
  const html=await page.text()
  assert(!html.includes('test@gmail.com'))
  assert(html.includes('123-abc.apps.googleusercontent.com'))
  assert.equal((await get('/api')).status,401)
  await db.prepare('INSERT INTO preview_login SELECT * FROM preview_login').run()
  assert.equal((await get()).status,503)
})
