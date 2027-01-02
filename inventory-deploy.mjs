import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const name='cookbook-inventory-lab'
export function binding(env){
  if(env.WORKERS_CI_BRANCH!=='dev/inventory'||env.WRANGLER_ENV||
     (env.WRANGLER_CI_OVERRIDE_NAME&&env.WRANGLER_CI_OVERRIDE_NAME!==name))
    throw Error('Nesouhlasí větev nebo Worker.')
  const id=env.INVENTORY_D1_ID
  if(!/^5b541fda-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id))
    throw Error('Zkontrolujte ID testovací D1.')
  return '\n[[d1_databases]]\nbinding = "INVENTORY_DB"\ndatabase_name = "'+name+'"\ndatabase_id = "'+id+'"\n'
}
if(import.meta.main){
  const dry=process.argv[2]==='--dry-run'
  if(!dry&&process.argv[2]!=='--publish-inventory')throw Error('Chybí režim.')
  const env=dry?{WORKERS_CI_BRANCH:'dev/inventory',INVENTORY_D1_ID:'5b541fda-0000-4000-8000-000000000000'}:process.env
  if(!dry&&createHash('sha256').update(env.INVENTORY_D1_ID||'').digest('hex')!=='b4fd3c8bf2a2c54537cebdb5453a81d716ef3d83f3ec080c353951e366c98aeb')throw Error('Nesouhlasí ID databáze.')
  const path='wrangler.inventory.generated.toml'
  writeFileSync(path,readFileSync('wrangler.toml','utf8')+binding(env))
  execFileSync(process.execPath,[resolve('node_modules/wrangler/bin/wrangler.js'),'deploy','--config',path,'--name',name,...(dry?['--dry-run']:[])],{stdio:'inherit'})
}
