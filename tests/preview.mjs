// Only for a private Codex preview. Never bundled with the Worker.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {getPlatformProxy} from 'wrangler'
import {api} from '../worker.js'
const host=process.env.CODEX_PREVIEW_HOST
if(!host?.endsWith('--3000--preview.chatgpt.site'))throw Error('Private preview required')
const origin='https://'+host
const {env:{DB}}=await getPlatformProxy({configPath:'wrangler.local.toml',persist:{path:'.wrangler/cookbook-demo'}})
await DB.prepare(readFileSync('migrations/0001.sql','utf8').replace('CREATE TABLE','CREATE TABLE IF NOT EXISTS')).run()
if(!(await DB.prepare('SELECT 1 FROM versions LIMIT 1').first())){
 const recipe={id:crypto.randomUUID(),title:'Jablečná kaše',category:'Snídaně',servings:2,minutes:10,kcal:null,protein:null,ingredients:'100 g ovesných vloček\n300 ml mléka\n1 jablko',steps:'Povař vločky v mléce.\nVmíchej nastrouhané jablko.',favorite:false,rating:4,tags:'ovesné vločky',notes:'Zkušební recept',photo:'',updated:new Date().toISOString()}
 await DB.prepare('INSERT INTO versions(id,rev,body) VALUES(?,1,?)').bind(recipe.id,JSON.stringify(recipe)).run()
}
const types={'index.html':'text/html','app.js':'text/javascript','sync.js':'text/javascript','migration.js':'text/javascript','style.css':'text/css','icon.svg':'image/svg+xml','manifest.webmanifest':'application/manifest+json'}
createServer(async(req,res)=>{
 try{
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; worker-src 'none'")
  const path=new URL(req.url,origin).pathname
  if(path.startsWith('/api')){
   let size=0,parts=[]
   for await(const part of req){if((size+=part.length)>1950000)return res.writeHead(413).end();parts.push(part)}
   const response=await api(new Request(origin+path+new URL(req.url,origin).search,{method:req.method,headers:req.headers,body:size?Buffer.concat(parts):undefined}),DB)
   return res.writeHead(response.status,{'Content-Type':'application/json'}).end(Buffer.from(await response.arrayBuffer()))
  }
  const file=path==='/'?'index.html':path.slice(1)
  if(!Object.hasOwn(types,file))return res.writeHead(404).end()
  let content=readFileSync('dist/'+file,'utf8')
  if(file==='index.html')content=content.replace('COOKBOOK / TESTOVACÍ VERZE','TEST · POUZE ZKUŠEBNÍ DATA').replace('<details><summary>První přenos','<details hidden><summary>První přenos').replace('Přihlášení přes Google','Testovací databáze').replace('<form method="post" action="/auth/logout">','<form hidden method="post" action="/auth/logout">')
  if(file==='app.js')content=content.replace('cookbook-v2','cookbook-demo-v1').replace("if('serviceWorker' in navigator)","if(false)")
  res.writeHead(200,{'Content-Type':types[file]+'; charset=utf-8'}).end(content)
 }catch{res.writeHead(500).end()}
}).listen(3000,'0.0.0.0')
