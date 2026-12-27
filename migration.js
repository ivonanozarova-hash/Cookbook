import {validate,equal} from './sync.js'
export async function migrate(files,call,progress=()=>{}){
  const paths=new Map(Array.from(files,f=>[f.name,f]))
  const manifest=JSON.parse(await paths.get('manifest.json').text())
  const {ids}=manifest
  if(manifest.version!==1||!Array.isArray(ids)||ids.length!==160||new Set(ids).size!==ids.length||files.length!==paths.size)throw Error('Očekávám 160 různých ID a jedinečné názvy souborů.')
  const rows=[]
  for(const id of ids){
    const row=JSON.parse(await paths.get(id+'.json').text())
    validate(row)
    if(row.id!==id)throw Error('ID nesouhlasí.')
    rows.push(row)
  }
  const heads=await call('')
  if(Object.keys(heads).some(id=>!ids.includes(id)))throw Error('Cíl obsahuje další recepty.')
  async function check(row){
    if(!equal((await call('/'+row.id)).recipe,row))throw Error('Rozdíl v cíli. Nic se nepřepíše.')
  }
  for(const row of rows)if(heads[row.id])await check(row)
  for(const [i,row] of rows.entries()){
    if(!heads[row.id])await call('/'+row.id,{rev:0,recipe:row})
    await check(row)
    progress(i+1)
  }
  return rows
}
