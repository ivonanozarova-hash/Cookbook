import {apply,empty} from './inventory.js'
export function replay(rows){
  const s=empty()
  for(const [index,row] of rows.entries()){
    if(row.rev!==index+1)throw Error('Neúplná historie')
    apply(s,{...JSON.parse(row.body),operation:row.operation,created:row.created})
  }
  return {...s,rev:rows.length}
}
export async function inventory(req,db,reply){
  if(req.method!=='GET'&&(req.method!=='PUT'||req.headers.get('Origin')!==new URL(req.url).origin||
    req.headers.get('Content-Type')!=='application/json'))return reply(null,403)
  if(+req.headers.get('Content-Length')>800000)return reply(null,413)
  const {results}=await db.prepare('SELECT * FROM inventory_events ORDER BY rev').all()
  const s=replay(results)
  if(req.method==='GET')return reply(s)
  let e,body
  try{
    const bytes=await req.arrayBuffer()
    if(bytes.byteLength>800000)return reply(null,413)
    e=JSON.parse(new TextDecoder().decode(bytes))
    if(typeof e.operation!=='string'||!/^([a-f0-9]{8})-([a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(e.operation))throw Error()
    body=JSON.stringify({type:e.type,id:e.id,value:e.value})
    const old=results.find(r=>r.operation===e.operation)
    if(old)return old.body===body?reply(old.rev):reply(null,409)
    if(e.rev!==s.rev)return reply(null,409)
    apply(s,e)
  }catch{return reply(null,400)}
  const r=await db.prepare('INSERT OR IGNORE INTO inventory_events(rev,operation,body) VALUES(?,?,?)')
    .bind(e.rev+1,e.operation,body).run()
  return r.meta.changes===1?reply(e.rev+1):reply(null,409)
}
