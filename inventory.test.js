import test from 'node:test'
import assert from 'node:assert/strict'
import {getPlatformProxy} from 'wrangler'
import {readFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import {apply,empty,total,convert,shortage,warning,tabs} from './inventory.js'
import {replay} from './inventory-api.js'
import {api} from './worker.js'
import {backup,restore} from './inventory-backup.mjs'
const sql=name=>readFileSync(name+'.sql','utf8')
const food={name:'Test',qty:6,unit:'ks',place:'Spíž',state:'Potvrzeno'}
const event=(type,value,id,rev=0)=>({operation:crypto.randomUUID(),type,value,id,rev})
test('rezervy, odhady, skupiny a převody',()=>{
  assert.equal(shortage(6,5,3),2)
  assert.equal(shortage(null,2),null)
  assert.equal(warning(1,3,1),'Krizová zásoba')
  assert.equal(total([{...food,unit:'kg'},{...food,unit:'g'}],'g'),6006)
  assert.equal(convert(1,'l','ml'),1000)
  assert.throws(()=>convert(1,'ks','g'))
  for(const state of ['Odhad','Neznámé'])assert.equal(total([{...food,state}],'ks'),null)
})
test('D1 – konflikt, historie, odpad, opakování a kontrola původu',async t=>{
  const mf=await getPlatformProxy({configPath:'wrangler.local.toml',persist:false})
  t.after(()=>mf.dispose())
  const db=mf.env.DB
  await db.prepare(sql('inventory')).run()
  const send=(e,Origin='https://test.local')=>api(new Request('https://test.local/api/inventory',
    e?{method:'PUT',headers:{Origin,'Content-Type':'application/json'},body:JSON.stringify(e)}:{}),db)
  const first=event('Nová',food)
  const id=first.operation
  assert.equal((await send(first,'https://other.local')).status,403)
  assert.equal((await send(first)).status,200)
  assert.equal((await send(first)).status,200)
  const race=await Promise.all([1,2].map(()=>send(event('Příjem',2,id,1))))
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
  for(const e of [event('Spotřeba',3,id,2),event('Odpad',1,id,3),event('Oprava',food,id,4)])
    assert.equal((await send(e)).status,200)
  assert.equal((await send(event('Spotřeba',7,id,5))).status,400)
  const s=await (await send()).json()
  assert.deepEqual(s.history.map(h=>h.after),[6,8,5,4,6])
})
test('import, neznámý stav a doručená náhrada',()=>{
  const sheets=Object.fromEntries(tabs.map(k=>[k,[]]))
  sheets[tabs[0]]=[['A','','ks','Spíž','','','Ověřit množství','',''],['B','2','ks','Spíž','','','OK','','']]
  const s=apply(empty(),event('Import',sheets))
  assert.throws(()=>apply(s,event('Import',sheets)))
  assert.throws(()=>apply(s,event('Příjem',1,s.items[0].id)))
  const id=s.items[1].id
  const v={source:'kosik',order:'a',line:'b',confirmed:true,date:'2026-01-01',ordered:5,delivered:3,replacement:'C',unit:'ks'}
  apply(s,event('Doručeno',v,id))
  assert.equal(s.items[1].qty,5)
  assert.throws(()=>apply(s,event('Doručeno',v,id)))
  apply(s,event('Oprava dodávky',{...v,delivered:2},id))
  assert.equal(s.items[1].qty,4)
})
test('záloha do souboru, obnova do nové DB, schéma plánování',()=>{
  const db=new DatabaseSync(':memory:')
  db.exec(sql('migrations/0001')+sql('inventory')+sql('planning'))
  const rows=[event('Nová',food),event('Profil',{Sytost:'test'})]
  rows.forEach((e,j)=>db.prepare('INSERT INTO inventory_events(rev,operation,body) VALUES(?,?,?)').run(j+1,e.operation,JSON.stringify(e)))
  const file=mkdtempSync(tmpdir()+'/stock-')+'/backup.json'
  assert.equal(backup(db,file),2)
  assert.equal(restore(file,file+'.sqlite'),2)
  assert.throws(()=>restore(file,file+'.sqlite'))
  const state=d=>replay(d.prepare('SELECT * FROM inventory_events ORDER BY rev').all())
  assert.deepEqual(state(db),state(new DatabaseSync(file+'.sqlite')))
})
test('částečný profil a kontrola skupin',()=>{
  const s=apply(empty(),event('Profil',{'Denní cíl (kcal)':'',Sytost:'test'}))
  assert.equal(s.preferences.Sytost,'test')
  apply(s,event('Skupina',{name:'A',unit:'kg',min:1}))
  assert.throws(()=>apply(s,event('Nová',{...food,group:'A'})))
})
