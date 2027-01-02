import test from 'node:test'
import assert from 'node:assert/strict'
import {binding} from './inventory-deploy.mjs'
import lab from './inventory-worker.js'
import {getPlatformProxy} from 'wrangler'
import {readFileSync} from 'node:fs'
test('inventory deploy rejects original LAB, wrong branch and missing database',()=>{
  const env={WORKERS_CI_BRANCH:'dev/inventory',INVENTORY_D1_ID:'5b541fda-0000-4000-8000-000000000000'}
  assert.match(binding(env),/INVENTORY_DB/)
  for(const override of [{WORKERS_CI_BRANCH:'main'},{WORKERS_CI_BRANCH:'dev/isolated-staging'},
    {WRANGLER_CI_OVERRIDE_NAME:'cookbook-lab'},{INVENTORY_D1_ID:''}])
    assert.throws(()=>binding({...env,...override}))
})
test('inventory requires matching address, binding and database marker before authentication',async t=>{
  const proxy=await getPlatformProxy({configPath:'wrangler.local.toml',persist:false})
  t.after(()=>proxy.dispose())
  const db=proxy.env.DB
  const get=(host='cookbook-inventory-lab',opts={},path='/api/inventory')=>lab.fetch(
    new Request('https://'+host+'.ivonprojekt.workers.dev'+path),
    {INVENTORY_DB:db,ASSETS:{},COOKBOOK_ENV:'inventory',...opts})
  assert.equal((await get()).status,503)
  for(const f of ['migrations/0001.sql','migrations/0002.sql','inventory-settings.sql','inventory.sql']){
    await db.prepare(readFileSync(f,'utf8')).run()
  }
  assert.equal((await get()).status,503)
  await db.prepare("INSERT INTO inventory_settings VALUES('cookbook-inventory-lab-v1','example@gmail.com','123-abc.apps.googleusercontent.com')").run()
  for(const invalid of [{LAB_DB:db},{TEST_DB:db},{DB:db},{INVENTORY_DB:null},{COOKBOOK_ENV:'production'}]){
    assert.equal((await get(undefined,invalid)).status,503)
  }
  assert.equal((await get('cookbook')).status,503)
  assert.equal((await get()).status,401)
  assert.equal((await get(undefined,{},'/')).status,200)
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM versions').first()).n,0)
})
