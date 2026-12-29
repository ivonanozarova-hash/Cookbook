import worker from './worker.js'

export default {
  async fetch(request,env){
    if(env.COOKBOOK_ENV!=='preview'||!env.TEST_DB||env.DB){
      return new Response('Testovací databáze není správně připojena.',{status:503})
    }
    const DB=env.TEST_DB
    let {OWNER,GOOGLE_CLIENT_ID}=env
    if(!OWNER&&!GOOGLE_CLIENT_ID){
      const unavailable=message=>new Response(message,{status:503,headers:{'Cache-Control':'private, no-store'}})
      try{
        const table=await DB.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='preview_login'").first()
        if(!table)return unavailable('Testovací databáze je připojena. Čekám na nastavení přihlášení.')
        const {results}=await DB.prepare('SELECT email, client_id FROM preview_login LIMIT 2').all()
        if(results.length!==1||!/^([a-z0-9.]+)@gmail[.]com$/i.test(results[0].email)){
          return unavailable('Zkontrolujte nastavení účtu testovací kuchařky.')
        }
        OWNER=results[0].email.toLowerCase()
        GOOGLE_CLIENT_ID=results[0].client_id
      }catch{
        return unavailable('Nastavení testovací kuchařky nelze načíst.')
      }
    }
    return worker.fetch(request,{...env,DB,OWNER,GOOGLE_CLIENT_ID})
  }
}
