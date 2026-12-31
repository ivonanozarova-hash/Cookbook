import {validate,equal} from './sync.js'
export async function inspect(files){
  const paths=new Map(Array.from(files,f=>[f.name,f]))
  const manifest=JSON.parse(await paths.get('manifest.json').text())
  const {ids}=manifest
  if(manifest.version!==1||!Array.isArray(ids)||ids.length!==160||new Set(ids).size!==ids.length||files.length!==paths.size||[...paths.keys()].filter(k=>k.endsWith(".json")).length!==ids.length+1)throw Error('Očekávám 160 různých ID a jedinečné názvy souborů.')
  const rows=[]
  for(const id of ids){
    const row=JSON.parse(await paths.get(id+'.json').text())
    validate(row)
    if(row.id!==id)throw Error('ID nesouhlasí.')
    rows.push(row)
  }
  return rows
}

async function hash(text){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
}

export async function snapshot(files){
  const recipes=await inspect(files)
  const checksums={}
  for(const row of recipes){
    if(row.photo && typeof createImageBitmap==='function'){
      const image=await createImageBitmap(await (await fetch(row.photo)).blob())
      image.close()
    }
    checksums[row.id]={recipe:await hash(JSON.stringify(row)),photo:row.photo?await hash(row.photo):null}
  }
  return {version:1,recipes,checksums}
}

export async function preflight(rows,call,preserve=[]){
  const ids=new Set(rows.map(r=>r.id))
  const heads=await call('')
  const extra=Object.keys(heads).filter(id=>!ids.has(id))
  if(extra.length!==preserve.length||extra.length>1)throw Error('Cíl obsahuje další recepty. Zkontrolujte zálohu LAB.')
  for(const id of extra){
    const saved=preserve.find(r=>r.id===id)
    const {recipe}=await call('/'+id)
    if(!saved||!recipe||!equal(saved,recipe))throw Error('Zkušební recept se liší. Zápis zastaven.')
    validate(recipe)
  }
  let existing=0
  for(const row of rows){
    if(!Object.hasOwn(heads,row.id))continue
    if(!equal((await call('/'+row.id)).recipe,row))throw Error('Rozdíl v cíli. Nic se nepřepíše.')
    existing++
  }
  return {heads,existing,add:rows.length-existing}
}

export async function migrate(files,call,progress=()=>{},preserve=[]){
  const rows=await inspect(files)
  const {heads}=await preflight(rows,call,preserve)
  async function check(row){
    if(!equal((await call('/'+row.id)).recipe,row))throw Error('Rozdíl v cíli. Nic se nepřepíše.')
  }
  for(const [i,row] of rows.entries()){
    if(!heads[row.id])await call('/'+row.id,{rev:0,recipe:row})
    await check(row)
    progress(i+1)
  }
  for(const saved of preserve)await check(saved)
  return rows
}
