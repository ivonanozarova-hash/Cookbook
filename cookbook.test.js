import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {getPlatformProxy} from 'wrangler'
import {generateKeyPair,SignJWT} from 'jose'
import worker,{api,authorized} from './worker.js'
import {reconcile,equal} from './sync.js'
import {migrate} from './migration.js'
const origin='https://example.org'
test('Access checks signature, audience and owner',async()=>{
  assert.equal((await worker.fetch(new Request(origin),{})).status,403)
  const {privateKey,publicKey}=await generateKeyPair('RS256')
  const env={TEAM:'test',OWNER:'a@example.org',AUD:'cook'}
  const token=await new SignJWT({email:env.OWNER}).setProtectedHeader({alg:'RS256'}).setExpirationTime('1m').setAudience(env.AUD).setIssuer('https://test.cloudflareaccess.com').sign(privateKey)
  const req=new Request(origin,{headers:{'Cf-Access-Jwt-Assertion':token}})
  assert(await authorized(req,env,publicKey))
  assert(!await authorized(req,{...env,AUD:'other'},publicKey))
  assert(!await authorized(req,{...env,OWNER:'b'},publicKey))
  assert(!await authorized(req,env,(await generateKeyPair('RS256')).publicKey))
})
test('D1 migration, retry, sync, conflicts, deletion and history',async t=>{
  const mf=await getPlatformProxy({persist:false})
  t.after(()=>mf.dispose())
  const db=mf.env.DB
  await db.prepare(readFileSync('migrations/0001.sql','utf8')).run()
  async function call(path,body,from=origin){
    const res=await api(new Request(origin+'/api'+path,body?{method:'PUT',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),db)
    if(!res.ok)throw Error(String(res.status))
    return res.json()
  }
  const rows=process.env.CHECK_FILE?JSON.parse(readFileSync(process.env.CHECK_FILE)):Array.from({length:160},(_,i)=>({
    id:crypto.randomUUID(),title:'Test '+i,category:'Obědy',rating:4,servings:2,steps:'',tags:'',ingredients:'',notes:'č',favorite:false,photo:'data:image/png;base64,AAAA',updated:'2026'
  }))
  const file=(name,value)=>({name,text:()=>JSON.stringify(value)})
  const files=[file('manifest.json',{version:1,ids:rows.map(r=>r.id)}),...rows.map(r=>file(r.id+'.json',r))]
  await assert.rejects(migrate(files.slice(0,-1),call))
  assert.deepEqual(await call(''),{})
  await migrate(files,call)
  await migrate(files,call)
  const a=await reconcile([],{},call)
  assert.equal(a.rows.length,160)
  assert(rows.every(r=>equal(a.base[r.id].recipe,r)))
  const recipe=rows[0],path='/'+recipe.id
  await assert.rejects(call(path,{rev:1,recipe},'https://other.example'),/403/)
  await call(path,{rev:1,recipe:{...recipe,notes:'remote'}})
  await assert.rejects(call(path,{rev:1,recipe}),/409/)
  const dirty=rows.map(r=>r===recipe?{...r,notes:'local'}:r)
  assert.equal((await reconcile(dirty,a.base,call)).conflicts.length,1)
  const b=await reconcile(rows,a.base,call)
  assert.equal(b.base[recipe.id].recipe.notes,'remote')
  await reconcile(rows.slice(1),b.base,call)
  assert.equal((await reconcile(b.rows,b.base,call)).rows.length,159)
  assert.equal((await db.prepare('select count(*) n from versions').first()).n,162)
})
