import {DatabaseSync} from 'node:sqlite'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {replay} from './inventory-api.js'
const digest=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex')
const read=db=>db.prepare('SELECT rev,operation,created,body FROM inventory_events ORDER BY rev').all()
export function backup(db,file){
  const rows=read(db)
  replay(rows)
  writeFileSync(file,JSON.stringify({rows,sha256:digest(rows)}),{flag:'wx',mode:0o600})
  return rows.length
}
export function restore(file,target){
  const {rows,sha256}=JSON.parse(readFileSync(file))
  if(digest(rows)!==sha256)throw Error('Poškozená záloha')
  replay(rows)
  writeFileSync(target,'',{flag:'wx',mode:0o600})
  const db=new DatabaseSync(target)
  try{
    db.exec(readFileSync(new URL('./inventory.sql',import.meta.url),'utf8'))
    db.exec('BEGIN')
    const put=db.prepare('INSERT INTO inventory_events(rev,operation,created,body) VALUES(?,?,?,?)')
    for(const r of rows)put.run(r.rev,r.operation,r.created,r.body)
    if(digest(read(db))!==sha256)throw Error('Neshoda obnovy')
    db.exec('COMMIT')
    return rows.length
  }finally{db.close()}
}
if(import.meta.main){
  const [mode,src,out]=process.argv.slice(2)
  if(mode==='backup')console.log(backup(new DatabaseSync(src,{readOnly:true}),out))
  else if(mode==='restore')console.log(restore(src,out))
  else throw Error('backup | restore')
}
