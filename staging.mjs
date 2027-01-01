import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const name='cookbook-lab'
const labBackup='enabled'
function guard(env){
  if(env.WORKERS_CI_BRANCH!=='dev/isolated-staging'||env.WRANGLER_ENV||
     (env.WRANGLER_CI_OVERRIDE_NAME && env.WRANGLER_CI_OVERRIDE_NAME!==name)){
    throw Error('Nesouhlasí větev nebo cíl testovacího sestavení.')
  }
}
export function config(databases,env){
  guard(env)
  const matches=databases.filter(d=>d.name===name)
  const id=matches[0]?.uuid
  if(matches.length!==1||!(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))||
    /^(8b8c07db-|ff565de9-|00000000-)/i.test(id)||databases.filter(d=>d.uuid===id).length!==1){
    throw Error('Chybí jednoznačná samostatná D1 cookbook-lab.')
  }
  const target={name,main:'lab-worker.js',compatibility_date:'2026-06-01',workers_dev:true,preview_urls:false,
    assets:{directory:'./dist',binding:'ASSETS',run_worker_first:true},
    vars:{COOKBOOK_ENV:'lab'},d1_databases:[{binding:'LAB_DB',database_name:name,database_id:id}]}
  if(env.LAB_BACKUP==='enabled'){
    const archive=databases.filter(d=>d.name==='cookbook-lab-archive')
    const uuid=archive[0]?.uuid
    if(archive.length!==1||!(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(uuid))||
       /^(8b8c07db-|ff565de9-|00000000-)/i.test(uuid)||databases.filter(d=>d.uuid===uuid).length!==1)
      throw Error('Chybí samostatná D1 pro zálohu LAB.')
    target.d1_databases.push({binding:'LAB_ARCHIVE',database_name:archive[0].name,database_id:uuid})
    target.triggers={crons:['*/5 * * * *']}
  }
  return target
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const dry=process.argv[2]==='--dry-run'
  if(!dry&&process.argv[2]!=='--publish-lab')throw Error('Zadejte režim.')
  if(!dry)guard(process.env)
  const cli=resolve('node_modules/wrangler/bin/wrangler.js')
  const run=(args,stdio='inherit')=>execFileSync(process.execPath,[cli,...args],{stdio,encoding:'utf8'})
  const db=dry?[{name,uuid:'11111111-1111-4111-8111-111111111111'},{name:'cookbook-lab-archive',uuid:'22222222-2222-4222-8222-222222222222'}]:
    JSON.parse(run(['d1','list','--json'],'pipe'))
  const env=dry?{WORKERS_CI_BRANCH:'dev/isolated-staging'}:process.env
  const target=config(db,{...env,LAB_BACKUP:env.LAB_BACKUP??labBackup})
  const path='wrangler.generated.json'
  writeFileSync(path,JSON.stringify(target))
  run(['deploy','--config',path,'--name',name,...(dry?['--dry-run']:[])])
}
