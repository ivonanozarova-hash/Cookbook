// Local HTTP adapter for the real Worker and disposable Wrangler D1.
// Synthetic sessions are injected into the test DB only.
import {createServer} from 'node:https'
import {createHash,randomUUID} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {extname} from 'node:path'
import {getPlatformProxy} from 'wrangler'
import worker from '../worker.js'

const proxy=await getPlatformProxy({configPath:'wrangler.local.toml',persist:false})
const DB=proxy.env.DB
const OWNER='test@example.invalid'
const files=new Set(readdirSync('dist'))
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}
const ASSETS={fetch(req){
  const file=new URL(req.url).pathname.slice(1)||'index.html'
  if(!files.has(file))return new Response(null,{status:404})
  return new Response(readFileSync('dist/'+file),{headers:{'Content-Type':mime[extname(file)]}})
}}
for(const schema of ['migrations/0001','migrations/0002','inventory'])
  await DB.prepare(readFileSync(schema+'.sql','utf8')).run()
const sessions=[]
for(const mode of ['private','private','shared','expired']){
  const value=(mode==='shared'?'shared.':'private.')+randomUUID()
  const hash=createHash('sha256').update(value).digest('base64')
  await DB.prepare('INSERT INTO sessions VALUES(?,?,?,?)')
    .bind(hash,OWNER,Math.floor(Date.now()/1000)+(mode==='expired'?-60:600),randomUUID()).run()
  sessions.push(value)
}
const server=createServer({key:readFileSync(process.argv[2]),cert:readFileSync(process.argv[3])},async(req,res)=>{
  try{
    if(req.headers.host!==new URL(origin).host)throw Error()
    const chunks=[]
    for await(const part of req)chunks.push(part)
    const request=new Request(origin+req.url,{method:req.method,headers:req.headers,
      body:chunks.length?Buffer.concat(chunks):undefined})
    const response=await worker.fetch(request,{DB,OWNER,ASSETS,GOOGLE_CLIENT_ID:'123-test.apps.googleusercontent.com'})
    res.writeHead(response.status,Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  }catch{res.writeHead(500);res.end()}
})
let origin
server.listen(0,'127.0.0.1',()=>{
  origin='https://127.0.0.1:'+server.address().port
  process.stdout.write(JSON.stringify({origin,sessions})+'\n')
})
process.stdin.resume()
process.stdin.on('end',async()=>{server.close();server.closeAllConnections();await proxy.dispose()})
