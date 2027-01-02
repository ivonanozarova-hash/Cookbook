import worker from './worker.js'

const origin='https://cookbook-inventory-lab.ivonprojekt.workers.dev'
export default {
  async fetch(request,env){
    const blocked=()=>new Response('Testovací prostředí není připravené.',{
      status:503,headers:{'Cache-Control':'private, no-store'}
    })
    if(new URL(request.url).origin!==origin||env.COOKBOOK_ENV!=='inventory'||
      !env.INVENTORY_DB||env.LAB_DB||env.LAB_ARCHIVE||env.DB||env.TEST_DB||!env.ASSETS)return blocked()
    const DB=env.INVENTORY_DB
    let config
    try{
      const {results}=await DB.prepare('SELECT environment,email,client_id FROM inventory_settings LIMIT 2').all()
      if(results.length!==1)return blocked()
      config=results[0]
      if(config.environment!=='cookbook-inventory-lab-v1'||!/^([a-z0-9.]+)@gmail[.]com$/i.test(config.email))return blocked()
    }catch{return blocked()}
    return worker.fetch(request,{DB,ASSETS:env.ASSETS,OWNER:config.email.toLowerCase(),GOOGLE_CLIENT_ID:config.client_id})
  }
}
