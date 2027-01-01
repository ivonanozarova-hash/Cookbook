// Offline only, using a local SQLite copy of the archive. No network or database writes.
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {validate} from './sync.js'

export function restore(db,seq){
  const point=seq===undefined
    ? db.prepare('SELECT * FROM lab_complete_v1 ORDER BY through_seq DESC LIMIT 1').get()
    : db.prepare('SELECT * FROM lab_complete_v1 WHERE through_seq=?').get(seq)
  if(!point)throw Error('No complete backup')
  const recipes=new Map(),versions=new Map()
  let count=0
  for(const row of db.prepare('SELECT * FROM lab_archive_v1 WHERE seq<=? ORDER BY seq').iterate(point.through_seq)){
    const {seq,id,rev,body,saved,digest}=row
    const actual=createHash('sha256').update(JSON.stringify([seq,id,rev,body,saved])).digest('hex')
    if(actual!==digest||seq!==++count||rev!==(versions.get(id)??0)+1)throw Error('Damaged archive')
    versions.set(id,rev)
    if(body===null)recipes.delete(id)
    else {
      const recipe=JSON.parse(body)
      if(recipe.id!==id)throw Error('ID mismatch')
      validate(recipe)
      recipes.set(id,recipe)
    }
  }
  if(count!==point.through_seq||recipes.size!==point.recipe_count)throw Error('Incomplete archive')
  return {version:1,recipes:[...recipes.values()]}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [, ,input,output,seq]=process.argv
  const db=new DatabaseSync(input,{readOnly:true})
  const copy=restore(db,seq===undefined?undefined:Number(seq))
  db.close()
  writeFileSync(output,JSON.stringify(copy),{flag:'wx',mode:0o600})
  console.log('Restored:',copy.recipes.length)
}
