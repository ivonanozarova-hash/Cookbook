import {inventory} from './inventory-api.js'
import {gate} from './auth.js'
import {validate} from './sync.js'
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export async function api(req,db){
  const {pathname,origin}=new URL(req.url)
  if(pathname==='/api/inventory/revision'&&req.method==='GET'){
    const last=await db.prepare('SELECT rev FROM inventory_events ORDER BY rev DESC LIMIT 1').first()
    return reply({rev:last?.rev??0})
  }
  if(pathname==='/api/inventory')return inventory(req,db,reply)
  if(pathname==='/api' && req.method==='GET'){
    const rows=await db.prepare('SELECT id,max(rev) as rev FROM versions GROUP BY id').all()
    return reply(Object.fromEntries(rows.results.map(x=>[x.id,x.rev])))
  }
  if(pathname==='/api/batch' && req.method==='GET'){
    const ids=new URL(req.url).searchParams.getAll('id')
    if(!ids.length||ids.length>12||ids.some(id=>!/^[0-9a-f-]{36}$/i.test(id)))return reply(null,400)
    const marks=ids.map(()=>'?').join(',')
    const rows=await db.prepare(`SELECT v.id,v.rev,v.body FROM versions v
      WHERE v.id IN (${marks}) AND v.rev=(SELECT max(rev) FROM versions WHERE id=v.id)`).bind(...ids).all()
    return reply(Object.fromEntries(rows.results.map(r=>[r.id,{rev:r.rev,recipe:JSON.parse(r.body)}])))
  }
  if(pathname==='/api/trash' && req.method==='GET'){
    const rows=await db.prepare(`SELECT d.id,d.rev,json_extract(v.body,'$.title') AS title
      FROM versions d JOIN versions v ON v.id=d.id AND v.rev=d.rev-1
      WHERE d.body IS NULL AND v.body IS NOT NULL AND d.rev=(
        SELECT MAX(rev) FROM versions WHERE id=d.id)`).all()
    return reply(rows.results)
  }
  const id=pathname.slice(5)
  if(!/^\/api\/[0-9a-f-]{36}$/i.test(pathname)) return reply(null,404)
  if(req.method==='GET'){
    const previous=new URL(req.url).searchParams.get('rev')
    if(previous!==null){
      const rev=Number(previous)
      if(!Number.isSafeInteger(rev)||rev<1)return reply(null,400)
      const old=await db.prepare('SELECT body FROM versions WHERE id=? AND rev=?').bind(id,rev).first()
      return old?.body?reply({rev,recipe:JSON.parse(old.body)}):reply(null,404)
    }
    const row=await db.prepare('SELECT rev,body FROM versions WHERE id=? ORDER BY rev DESC LIMIT 1').bind(id).first()
    return row?reply({rev:row.rev,recipe:JSON.parse(row.body)}):reply(null,404)
  }
  if(req.method!=='PUT'||req.headers.get('Origin')!==origin||req.headers.get('Content-Type')!=='application/json')return reply(null,403)
  if(Number(req.headers.get("Content-Length"))>1950000)return reply(null,413)
  let recipe,rev,body,deleteId
  try{
    ;({recipe,rev,deleteId}=await req.json())
    if(!Number.isSafeInteger(rev)||rev<0)return reply(null,400)
    if(recipe===null && rev>0 && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(deleteId))body=null
    else {validate(recipe);if(recipe.id!==id)throw Error();body=JSON.stringify(recipe)}
  }catch{return reply(null,400)}
  const result=await db.prepare(`INSERT INTO versions(id,rev,body)
    SELECT ?,?,? WHERE COALESCE((SELECT MAX(rev) FROM versions WHERE id=?),0)=?
      AND (?=0 OR EXISTS(SELECT 1 FROM versions WHERE id=? AND rev=? AND body IS NOT NULL))`)
    .bind(id,rev+1,body,id,rev,recipe===null?1:0,id,rev).run()
  return result.meta.changes===1?reply(rev+1):reply(null,409)
}
export default {async fetch(req,env){
  const blocked=await gate(req,env)
  if(blocked)return blocked
  if(new URL(req.url).pathname.startsWith('/api'))return api(req,env.DB)
  const asset=await env.ASSETS.fetch(req)
  const res=new Response(asset.body,asset)
  res.headers.set('Cache-Control','private, no-store')
  res.headers.set('X-Frame-Options','DENY')
  res.headers.set('X-Content-Type-Options','nosniff')
  return res
}}
