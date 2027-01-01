import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {getPlatformProxy} from 'wrangler'
import {generateKeyPair,SignJWT} from 'jose'
import {gate,identity} from './auth.js'
import worker,{api} from './worker.js'
import {reconcile,equal} from './sync.js'
import {migrate,snapshot,preflight} from './migration.js'
const origin='https://example.org'
test('Google: owner, signature, nonce, session, origin and logout',async t=>{
  assert.equal((await worker.fetch(new Request(origin),{})).status,503)
  const mf=await getPlatformProxy({configPath:'wrangler.local.toml',persist:false})
  t.after(()=>mf.dispose())
  const env={GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com',OWNER:'a@example.org',DB:mf.env.DB}
  await env.DB.prepare(readFileSync('migrations/0002.sql','utf8')).run()
  const {privateKey,publicKey}=await generateKeyPair('RS256')
  const page=await gate(new Request(origin),env)
  const nonceCookie=page.headers.get('set-cookie').split(';')[0]
  const nonce=nonceCookie.split('=')[1]
  assert((await page.text()).includes(nonce))
  const sign=(extra={})=>new SignJWT({email:env.OWNER,email_verified:true,nonce,...extra})
    .setProtectedHeader({alg:'RS256'}).setIssuedAt().setSubject('test').setExpirationTime('5m')
    .setAudience(env.GOOGLE_CLIENT_ID).setIssuer('https://accounts.google.com').sign(privateKey)
  const token=await sign()
  assert(await identity(token,env,nonce,publicKey))
  assert(!await identity(token,env,'wrong',publicKey))
  assert(!await identity(token,{...env,OWNER:'other'},nonce,publicKey))
  assert(!await identity(token,{...env,GOOGLE_CLIENT_ID:'other'},nonce,publicKey))
  assert(!await identity(await sign({email_verified:false}),env,nonce,publicKey))
  assert(!await identity(token,env,nonce,(await generateKeyPair('RS256')).publicKey))
  const request=(path,cookie,from=origin)=>new Request(origin+path,{
    headers:{Cookie:cookie,Origin:from,'Content-Type':'application/json'},
    ...(path.startsWith('/auth/')?{method:'POST',body:JSON.stringify({personal:true,credential:token})}:{})
  })
  assert.equal((await gate(request('/api',''),env)).status,401)
  for(const path of ['/api/inventory','/api/'+crypto.randomUUID(),'/api/batch','/sw.js'])assert.equal((await worker.fetch(request(path,''),env)).status,401)
  assert.equal((await gate(request('/auth/google',nonceCookie,'https://other.example'),env,publicKey)).status,403)
  const login=await gate(request('/auth/google',nonceCookie),env,publicKey)
  assert.equal(login.status,204)
  const cookie=login.headers.get('set-cookie').split(';')[0]
  assert.equal(await gate(request('/api',cookie),env),null)
  const second=await gate(new Request(origin),env)
  const otherNonce=second.headers.get('set-cookie').split(';')[0]
  const mobile=await gate(new Request(origin+'/auth/google',{
    method:'POST',headers:{Origin:origin,Cookie:otherNonce,'Content-Type':'application/json'},
    body:JSON.stringify({personal:true,credential:await sign({nonce:otherNonce.split('=')[1]})})
  }),env,publicKey)
  const other=mobile.headers.get('set-cookie').split(';')[0]
  assert.notEqual(cookie,other)
  await env.DB.prepare(readFileSync('migrations/0001.sql','utf8')).run()
  const device=c=>async(path,body)=>{
    const req=new Request(origin+'/api'+path,{headers:{Cookie:c,Origin:origin,'Content-Type':'application/json'},
      ...(body?{method:'PUT',body:JSON.stringify(body)}:{})})
    const res=await worker.fetch(req,env)
    assert.equal(res.status,200)
    return res.json()
  }
  const row={id:crypto.randomUUID(),title:'Test',category:'Obědy',rating:2,servings:1,steps:'',tags:'',ingredients:'',notes:'',favorite:false,photo:'',updated:'2026'}
  const challenge=(await gate(new Request(origin),env)).headers.get('set-cookie').split(';')[0]
  const guest=await gate(new Request(origin+'/auth/google',{
    method:'POST',headers:{Origin:origin,Cookie:challenge,'Content-Type':'application/json'},
    body:JSON.stringify({credential:await sign({nonce:challenge.split('=')[1]})})
  }),env,publicKey)
  assert.match(guest.headers.get('set-cookie'),/Max-Age=900;/)
  const guestCookie=guest.headers.get('set-cookie').split(';')[0]
  assert.equal((await worker.fetch(request('/api',guestCookie),env)).status,200)
  assert.equal((await worker.fetch(new Request(origin+'/api/'+row.id,{
    method:'PUT',headers:{Origin:origin,Cookie:guestCookie,'Content-Type':'application/json'},
    body:JSON.stringify({rev:0,recipe:row})
  }),env)).status,403)
  assert.equal((await worker.fetch(new Request(origin+"/api/inventory",{method:"PUT",headers:{Cookie:guestCookie,Origin:origin}}),env)).status,403)
  const end=request('/auth/logout',guestCookie)
  end.headers.set('Accept','application/json')
  assert.equal((await gate(end,env)).status,204)
  assert.equal((await gate(request('/api',guestCookie),env)).status,401)
  const desktop=await reconcile([row],{},device(cookie))
  const phone=await reconcile([],{},device(other))
  assert.deepEqual(phone.rows,desktop.rows)
  const changed={...phone.rows[0],rating:5,notes:'Z mobilu'}
  await reconcile([changed],phone.base,device(other))
  assert.deepEqual((await reconcile(desktop.rows,desktop.base,device(cookie))).rows,[changed])
  assert.equal((await gate(request('/auth/logout',cookie),env)).status,303)
  assert.equal((await gate(request('/api',cookie),env)).status,401)
  assert.equal(await gate(request('/api',other),env),null)
})
test('D1 migration, retry, sync, conflicts, deletion and history',async t=>{
  const mf=await getPlatformProxy({configPath:'wrangler.local.toml',persist:false})
  t.after(()=>mf.dispose())
  const db=mf.env.DB
  await db.prepare(readFileSync('migrations/0001.sql','utf8')).run()
  async function call(path,body,from=origin){
    const res=await api(new Request(origin+'/api'+path,body?{method:'PUT',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),db)
    if(!res.ok)throw Error(String(res.status))
    return res.json()
  }
  const rows=process.env.CHECK_FILE?JSON.parse(readFileSync(process.env.CHECK_FILE)):Array.from({length:160},(_,i)=>({
    id:crypto.randomUUID(),title:'Test '+i,category:'Obědy',rating:4,servings:2,steps:'',tags:'',ingredients:'',notes:'č',favorite:false,photo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',updated:'2026'
  }))
  const file=(name,value)=>({name,text:()=>JSON.stringify(value)})
  const files=[file('manifest.json',{version:1,ids:rows.map(r=>r.id)}),...rows.map(r=>file(r.id+'.json',r))]
  await assert.rejects(migrate(files.slice(0,-1),call))
  assert.deepEqual(await call(''),{})
  await migrate(files,call)
  await migrate(files,call)
  const requests=[],progress=[]
  const a=await reconcile([],{},path=>{requests.push(path);return call(path)},null,(n,total)=>progress.push([n,total]))
  assert.equal(requests.length,15)
  assert.deepEqual(progress.at(-1),[160,160])
  await assert.rejects(call('/batch?id=invalid'),/400/)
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
  await assert.rejects(reconcile(rows.slice(1),b.base,call),/Neúplná/)
  await assert.rejects(call(path,{rev:2,recipe:null}),/400/)
  assert.deepEqual(await call('/trash'),[])
  const intent={operation:crypto.randomUUID(),pending:true,rev:2,recipe:b.base[recipe.id].recipe}
  const del=(entry,send=call)=>reconcile(rows.slice(1),b.base,send,null,null,[entry])
  await assert.rejects(del({...intent,rev:1}),/Neúplná/)
  await assert.rejects(del(intent,async (url,body)=>{
    const value=await call(url,body)
    if(body)throw Error('offline')
    return value
  }),/offline/)
  const retry=await del(intent)
  assert.equal(retry.trash[0].pending,false)
  assert.deepEqual(await call('/trash'),[{id:recipe.id,rev:3,title:recipe.title}])
  assert.equal((await reconcile(b.rows,b.base,call)).rows.length,159)
  assert.equal((await db.prepare('select count(*) n from versions').first()).n,162)
  const old=await call(path+'?rev=2')
  assert.deepEqual(old.recipe,intent.recipe)
  await assert.rejects(call(path,{rev:3,recipe:null,deleteId:crypto.randomUUID()}),/409/)
  await call(path,{rev:3,recipe:old.recipe})
  assert.deepEqual(await call('/trash'),[])
  assert.deepEqual(await call(path),{rev:4,recipe:intent.recipe})
  assert.deepEqual(await call(path+'?rev=1'),{rev:1,recipe})
  const conflict=await reconcile(rows.slice(1),b.base,call,()=> 'local',null,[intent])
  assert.equal(conflict.conflicts.length,1)
  assert.equal((await call(path)).rev,4)
})

test('snapshot, broken photos, interrupted migration, offline change',async()=>{
  const rows=Array.from({length:160},(_,i)=>({id:crypto.randomUUID(),title:'R'+i,category:'Obědy',rating:5,servings:1,steps:'',tags:'',ingredients:'',notes:'č',favorite:true,photo:'',updated:'2026'}))
  const files=[{name:'manifest.json',text:()=>JSON.stringify({version:1,ids:rows.map(r=>r.id)})},
    ...rows.map(r=>({name:r.id+'.json',text:()=>JSON.stringify(r)}))]
  const copy=await snapshot(files)
  assert.deepEqual(JSON.parse(JSON.stringify(copy)).recipes,rows)
  assert.equal(copy.checksums[rows[0].id].recipe.length,64)
  rows[0].photo='data:image/png;base64,AAAA'
  await assert.rejects(snapshot(files),/fotografie/)
  rows[0].photo=''
  const db=new Map()
  async function call(path,body){
    if(!path)return Object.fromEntries([...db.keys()].map(id=>[id,1]))
    const id=path.slice(1)
    if(body){assert(!db.has(id));db.set(id,body.recipe)}
    return {recipe:db.get(id)}
  }
  const extra={...rows[0],id:crypto.randomUUID(),title:'Jiný'}
  db.set(extra.id,extra)
  await assert.rejects(migrate(files,call),/další recepty/)
  assert.equal(db.size,1)
  extra.title='Test 2'
  const original=structuredClone(extra)
  await assert.rejects(migrate(files,call,undefined,[{...original,notes:'odlišné'}]),/liší/)
  await assert.rejects(migrate(files,call,undefined,[{...original,id:crypto.randomUUID()}]),/liší/)
  const plan=await preflight(rows,call,[original])
  assert.equal(plan.add,160)
  assert.equal(db.size,1)
  await assert.rejects(migrate(files,call,n=>{if(n===3)throw Error('offline')},[original]),/offline/)
  assert.equal(db.size,4)
  await migrate(files,call,undefined,[original])
  await migrate(files,call,undefined,[original])
  assert.deepEqual([...db.values()],[original,...rows])
  await assert.rejects(reconcile(rows,{},async()=>{throw Error('offline')}),/offline/)
  assert.deepEqual(rows,copy.recipes)
})

test('incomplete local list stops all writes, even before an unrelated edit',async()=>{
  const id=crypto.randomUUID()
  const row={id,title:'Test',category:'Obědy',rating:5,servings:1,steps:'',tags:'',ingredients:'',notes:'',favorite:true,photo:'',updated:'2026'}
  const other=crypto.randomUUID()
  const base={[id]:{rev:1,recipe:row},[other]:{rev:1,recipe:{...row,id:other}}}
  const writes=[]
  const call=async(path,body)=>{
    if(body)writes.push(body)
    return {[id]:1,[other]:1}
  }
  for(const rows of [[],[{...row,notes:'změna'}]]){
    await assert.rejects(reconcile(rows,base,call),/Neúplná/)
  }
  assert.deepEqual(writes,[])
})
