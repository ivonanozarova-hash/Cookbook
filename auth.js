import {createRemoteJWKSet,jwtVerify} from 'jose'

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const sid='__Host-cookbook'
const nonce='__Host-google'
const ttl=7*86400
function cookie(req,name){
  return (req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)
}
function setCookie(name,value,age){
  return name+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax'
}
const random=()=>crypto.randomUUID()+crypto.randomUUID()
async function digest(key){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
}
function result(status,headers={}){
  return new Response(null,{status,headers:{'Cache-Control':'private, no-store',...headers}})
}
function loginPage(env){
  const challenge=random()
  const scriptNonce=crypto.randomUUID()
  const html=`<!doctype html><html lang="cs"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>Přihlášení · Moje kuchařka</title>
  <style>body{margin:0;background:#fbf6ee;color:#552134;font:17px system-ui;display:grid;place-items:center;min-height:96vh}main{padding:24px}h1{font:42px Georgia}small{letter-spacing:.13em}#button{margin:32px 0}</style>
  <main><small>COOKBOOK / OSOBNÍ SBÍRKA</small><h1>Moje kuchařka.</h1>
  <p>Přihlas se svým účtem Google.</p><label><input id="personal" type="checkbox"> Moje zařízení – povolit úpravy a offline kopii</label>
  <p>Na sdíleném zařízení nechte políčko prázdné. Recepty budou jen ke čtení po dobu 15 minut. Po použití se odhlaste.</p><div id="button"></div>
  <p id="message" role="status">Načítám přihlášení…</p><a href="/">Zkusit znovu</a></main>
  <script nonce="${scriptNonce}">
  localStorage.setItem('cookbook.device','signed-out')
  const message=document.getElementById('message')
  window.onload=()=>{
    if(!window.google){message.textContent='Přihlášení se nepodařilo načíst.';return}
    google.accounts.id.initialize({client_id:'${env.GOOGLE_CLIENT_ID}',nonce:'${challenge}',auto_select:false,
      callback:async ({credential})=>{
        try{
          const personal=document.getElementById('personal').checked
          const until=Date.now()+(personal?604800000:900000)
          const res=await fetch('/auth/google',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({credential,personal})})
          if(res.ok){
            localStorage.setItem('cookbook.device',JSON.stringify({personal,until}))
            return location.replace('/')
          }
          message.textContent='Přístup zamítnut. Zkontroluj účet a zkus to znovu.'
        }catch{message.textContent='Zkontroluj připojení k internetu.'}
      }})
    google.accounts.id.renderButton(document.getElementById('button'),{theme:'outline',size:'large',locale:'cs'})
    message.textContent=''
  }
  </script><script async src="https://accounts.google.com/gsi/client"></script></html>`
  return new Response(html,{headers:{
    'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
    'Set-Cookie':setCookie(nonce,challenge,600),
    'Cross-Origin-Opener-Policy':'same-origin-allow-popups',
    'Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+scriptNonce+"' https://accounts.google.com/gsi/client; style-src 'unsafe-inline' https://accounts.google.com/gsi/style; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; img-src data: https://*.googleusercontent.com; frame-ancestors 'none'; base-uri 'none'"
  }})
}
export async function identity(token,env,challenge,resolve=keys){
  if(!challenge || typeof token!=='string'||token.length>8192)return false
  try{
    const {payload}=await jwtVerify(token,resolve,{
      algorithms:['RS256'],issuer:['https://accounts.google.com','accounts.google.com'],
      audience:env.GOOGLE_CLIENT_ID,requiredClaims:['sub','exp','iat','email','nonce'],maxTokenAge:'10m'
    })
    return payload.nonce===challenge && payload.email_verified===true &&
      payload.email.toLowerCase()===env.OWNER.toLowerCase() &&
      (!payload.azp||payload.azp===env.GOOGLE_CLIENT_ID)
  }catch{return false}
}
export async function gate(req,env,resolve){
  const {pathname,origin}=new URL(req.url)
  if(!env.OWNER||!env.DB||!/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID))return result(503)
  const session=cookie(req,sid)
  const now=Math.floor(Date.now()/1000)
  if(pathname.startsWith('/auth/')){
    if(req.method!=='POST'||req.headers.get('Origin')!==origin)return result(403)
    if(pathname==='/auth/logout'){
      if(session)await env.DB.prepare('DELETE FROM sessions WHERE hash=?').bind(await digest(session)).run()
      if(req.headers.get('Accept')==='application/json')return result(204,{'Set-Cookie':setCookie(sid,'',0)})
      return result(303,{'Set-Cookie':setCookie(sid,'',0),Location:'/'})
    }
    if(pathname!=='/auth/google'||req.headers.get('Content-Type')!=='application/json')return result(400)
    if(Number(req.headers.get("Content-Length"))>12000)return result(413)
    const data=await req.json().catch(()=>null)
    const challenge=cookie(req,nonce)
    if(!await identity(data?.credential,env,challenge,resolve))return result(403)
    const personal=data.personal===true
    const age=personal?ttl:900
    const value=(personal?'private.':'shared.')+random()
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
      env.DB.prepare('INSERT INTO sessions(hash,owner,expires,challenge) VALUES(?,?,?,?)')
        .bind(await digest(value),env.OWNER,now+age,await digest(challenge))
    ])
    const res=result(204,{'Set-Cookie':setCookie(sid,value,age)})
    res.headers.append('Set-Cookie',setCookie(nonce,'',0))
    return res
  }
  if(session && await env.DB.prepare('SELECT 1 FROM sessions WHERE hash=? AND owner=? AND expires>?')
    .bind(await digest(session),env.OWNER,now).first()){
    if(!session.startsWith('private.') && req.method!=='GET')return result(403)
    return null
  }
  return req.method==='GET' && ['/','/index.html'].includes(pathname)?loginPage(env):result(401)
}
