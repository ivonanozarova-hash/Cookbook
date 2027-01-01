import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {getPlatformProxy} from 'wrangler'
import {archive,archiveInventory} from './archive.js'
import {restore} from './restore-lab.mjs'
import {config} from './staging.mjs'

test('backup is opt-in and requires its own database',()=>{
  const ci={WORKERS_CI_BRANCH:'dev/isolated-staging'}
  const db={name:'cookbook-lab',uuid:crypto.randomUUID()}
  const other={name:'cookbook-lab-archive',uuid:crypto.randomUUID()}
  assert.equal(config([db,other],ci).triggers,undefined)
  ci.LAB_BACKUP='enabled'
  assert.throws(()=>config([db],ci))
  assert.throws(()=>config([db,{...other,uuid:db.uuid}],ci))
  assert.deepEqual(config([db,other],ci).triggers.crons,['*/5 * * * *'])
})

test('interruption, complete checkpoints, offline restore and damage detection',async t=>{
  async function database(){
    const proxy=await getPlatformProxy({configPath:'wrangler.local.toml',persist:false})
    t.after(()=>proxy.dispose())
    return proxy.env.DB
  }
  const source=await database(),target=await database()
  const env={LAB_DB:source,LAB_ARCHIVE:target,COOKBOOK_ENV:'lab'}
  for(const path of ['migrations/0001.sql','lab-settings.sql'])await source.prepare(readFileSync(path,'utf8')).run()
  await source.prepare("INSERT INTO lab_settings VALUES('cookbook-lab-v1','dummy','dummy')").run()
  const schema=readFileSync('lab-archive.sql','utf8')
  for(const sql of schema.split(';').filter(s=>s.trim()))await target.prepare(sql).run()
  await assert.rejects(archive({...env,LAB_ARCHIVE:source}))
  await assert.rejects(archive({...env,COOKBOOK_ENV:'production'}))
  for(const db of [source,target])await db.prepare(readFileSync("inventory.sql","utf8")).run()
  await source.prepare("INSERT INTO inventory_events(rev,operation,body) VALUES(1,?,?)").bind(crypto.randomUUID(),JSON.stringify({type:"Profil",value:{}})).run()
  assert.equal(await archiveInventory(env),1)
  assert.equal(await archiveInventory(env),0)
  assert.deepEqual(await source.prepare("SELECT * FROM inventory_events").first(),await target.prepare("SELECT * FROM inventory_events").first())
  const rows=Array.from({length:13},(_,i)=>({id:crypto.randomUUID(),title:'Test '+i,category:'Obědy',rating:5,servings:1,steps:'',tags:'',ingredients:'',notes:'poznámka',favorite:true,photo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',updated:'2026'}))
  function insert(r,rev,body){return source.prepare('INSERT INTO versions(id,rev,body) VALUES(?,?,?)').bind(r.id,rev,body)}
  await source.batch(rows.map(r=>insert(r,1,JSON.stringify(r))))
  assert.equal(await archive(env),12)
  assert.equal(await target.prepare('SELECT * FROM lab_complete_v1').first(),null)
  assert.equal(await archive(env),1)
  assert.equal(await archive(env),0)
  const blank={...rows[2],notes:'',rating:0,photo:''}
  await source.batch([insert(rows[2],2,null),insert(rows[2],3,JSON.stringify(blank)),insert(rows[0],2,null)])
  await archive(env)
  const db=new DatabaseSync(':memory:')
  db.exec(schema)
  for(const table of ['lab_archive_v1','lab_complete_v1']){
    for(const row of (await target.prepare('SELECT * FROM '+table).all()).results){
      db.prepare('INSERT INTO '+table+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')').run(...Object.values(row))
    }
  }
  assert.deepEqual(restore(db,13).recipes,rows)
  const latest=restore(db).recipes
  assert.equal(latest.length,12)
  assert.deepEqual(latest.find(r=>r.id===blank.id),blank)
  assert(!latest.some(r=>r.id===rows[0].id))
  db.exec('UPDATE lab_archive_v1 SET body=NULL WHERE seq=2')
  assert.throws(()=>restore(db),/Damaged/)
  db.close()
})
