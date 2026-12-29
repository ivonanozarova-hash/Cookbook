import worker from './worker.js'

export default {
  async fetch(request,env){
    if(env.COOKBOOK_ENV!=='preview'||!env.TEST_DB||env.DB){
      return new Response('Testovací databáze není správně připojena.',{status:503})
    }
    return worker.fetch(request,{...env,DB:env.TEST_DB})
  }
}
