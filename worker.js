import {createRemoteJWKSet,jwtVerify} from 'jose'
import {validate} from './sync.js'
let keys
export async function authorized(req,env,resolve){
  const {TEAM,AUD,OWNER}=env
  const token=req.headers.get('Cf-Access-Jwt-Assertion')
  if(!token || !OWNER || !AUD || !/^[a-z0-9-]+$/.test(TEAM||'')) return false
  const issuer='https://'+TEAM+'.cloudflareaccess.com'
  try {
    const jwks=resolve || (keys ??= createRemoteJWKSet(new URL(issuer+'/cdn-cgi/access/certs')))
    const {payload}=await jwtVerify(token,jwks,{issuer,audience:AUD,algorithms:['RS256'],requiredClaims:['exp','email']})
    return payload.email.toLowerCase()===OWNER.toLowerCase()
  } catch {return false}
}
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export async function api(req,db){
  const {pathname,origin}=new URL(req.url)
  if(pathname==='/api' && req.method==='GET'){
    const rows=await db.prepare('SELECT id,max(rev) as rev FROM versions GROUP BY id').all()
    return reply(Object.fromEntries(rows.results.map(x=>[x.id,x.rev])))
  }
  const id=pathname.slice(5)
  if(!/^\/api\/[0-9a-f-]{36}$/i.test(pathname)) return reply(null,404)
  if(req.method==='GET'){
    const row=await db.prepare('SELECT rev,body FROM versions WHERE id=? ORDER BY rev DESC LIMIT 1').bind(id).first()
    return row?reply({rev:row.rev,recipe:JSON.parse(row.body)}):reply(null,404)
  }
  if(req.method!=='PUT'||req.headers.get('Origin')!==origin||req.headers.get('Content-Type')!=='application/json')return reply(null,403)
  let recipe,rev,body
  try{
    ;({recipe,rev}=await req.json())
    if(!Number.isSafeInteger(rev)||rev<0)return reply(null,400)
    if(recipe===null && rev>0)body=null
    else {validate(recipe);if(recipe.id!==id)throw Error();body=JSON.stringify(recipe)}
  }catch{return reply(null,400)}
  const result=await db.prepare(`INSERT INTO versions(id,rev,body)
    SELECT ?,?,? WHERE COALESCE((SELECT MAX(rev) FROM versions WHERE id=?),0)=?`)
    .bind(id,rev+1,body,id,rev).run()
  return result.meta.changes===1?reply(rev+1):reply(null,409)
}
export default {async fetch(req,env){
  if(!await authorized(req,env))return reply(null,403)
  if(new URL(req.url).pathname.startsWith('/api'))return api(req,env.DB)
  const asset=await env.ASSETS.fetch(req)
  const res=new Response(asset.body,asset)
  res.headers.set('Cache-Control','private, no-store')
  res.headers.set('X-Frame-Options','DENY')
  res.headers.set('X-Content-Type-Options','nosniff')
  return res
}}
