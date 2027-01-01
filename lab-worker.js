import {archive,archiveInventory} from './archive.js'
import worker from './worker.js'

const origin='https://cookbook-lab.ivonprojekt.workers.dev'
export default {
  async scheduled(event,env){
    try{await archive(env)}finally{await archiveInventory(env)}
  },
  async fetch(request,env){
    const blocked=()=>new Response('Testovací prostředí není připravené.',{
      status:503,headers:{'Cache-Control':'private, no-store'}
    })
    if(new URL(request.url).origin!==origin||env.COOKBOOK_ENV!=='lab'||
      !env.LAB_DB||env.DB||env.TEST_DB||!env.ASSETS)return blocked()
    const DB=env.LAB_DB
    let config
    try{
      const {results}=await DB.prepare('SELECT environment,email,client_id FROM lab_settings LIMIT 2').all()
      if(results.length!==1)return blocked()
      config=results[0]
      if(config.environment!=='cookbook-lab-v1'||!/^([a-z0-9.]+)@gmail[.]com$/i.test(config.email))return blocked()
    }catch{return blocked()}
    return worker.fetch(request,{DB,ASSETS:env.ASSETS,OWNER:config.email.toLowerCase(),GOOGLE_CLIENT_ID:config.client_id})
  }
}
