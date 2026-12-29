import test from 'node:test'
import assert from 'node:assert/strict'
import {config} from './staging.mjs'
import lab from './lab-worker.js'
import {getPlatformProxy} from 'wrangler'
import {readFileSync} from 'node:fs'
test('lab deploy allows only its own branch and distinct named D1',()=>{
  const db={name:'cookbook-lab',uuid:crypto.randomUUID()}
  const ci={WORKERS_CI_BRANCH:'dev/isolated-staging'}
  for(const env of [{},{WORKERS_CI_BRANCH:'main'},{...ci,WRANGLER_CI_OVERRIDE_NAME:'cookbook'}]){
    assert.throws(()=>config([db],env))
  }
  for(const list of [[],[db,db],[{...db,name:'cookbook'}],[{...db,uuid:'ff565de9-b13c-4e9c-980a-0f4484c78793'}]]){
    assert.throws(()=>config(list,ci))
  }
  const dest=config([db],ci)
  assert.equal(dest.name,'cookbook-lab')
  assert.deepEqual(dest.d1_databases,[{binding:'LAB_DB',database_name:db.name,database_id:db.uuid}])
  assert.equal(dest.assets.run_worker_first,true)
  assert.equal(dest.preview_urls,false)
})
test('lab requires matching address, binding and database marker before authentication',async t=>{
  const proxy=await getPlatformProxy({configPath:'wrangler.local.toml',persist:false})
  t.after(()=>proxy.dispose())
  const db=proxy.env.DB
  const get=(host='cookbook-lab',opts={},path='/api')=>lab.fetch(
    new Request('https://'+host+'.ivonprojekt.workers.dev'+path),
    {LAB_DB:db,ASSETS:{},COOKBOOK_ENV:'lab',...opts})
  assert.equal((await get()).status,503)
  for(const f of ['migrations/0001.sql','migrations/0002.sql','lab-settings.sql']){
    await db.prepare(readFileSync(f,'utf8')).run()
  }
  assert.equal((await get()).status,503)
  await db.prepare("INSERT INTO lab_settings VALUES('cookbook-lab-v1','example@gmail.com','123-abc.apps.googleusercontent.com')").run()
  for(const invalid of [{TEST_DB:db},{DB:db},{LAB_DB:null},{COOKBOOK_ENV:'production'}]){
    assert.equal((await get(undefined,invalid)).status,503)
  }
  assert.equal((await get('cookbook')).status,503)
  assert.equal((await get()).status,401)
  assert.equal((await get(undefined,{},'/')).status,200)
  assert.equal((await db.prepare('SELECT COUNT(*) n FROM versions').first()).n,0)
})
