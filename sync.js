export function validate(r){
  if(!r || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(r.id) ||
    !['title','steps','tags','ingredients','notes','photo','updated'].every(k=>typeof r[k]==='string') ||
    !r.title.trim() || !Number.isInteger(r.rating)||r.rating<0||r.rating>5 ||
    !Number.isInteger(r.servings)||r.servings<1||typeof r.favorite!=='boolean' ||
    !['Snídaně','Svačiny','Obědy','Večeře','Dezerty','Polévky','Pečivo','Ostatní'].includes(r.category) ||
    (r.photo&&!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.photo)) ||
    new TextEncoder().encode(JSON.stringify(r)).length>1900000) throw Error('Neplatný recept nebo příliš velká fotografie.')
}
export const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export async function reconcile(rows,base,call,choose){
  const heads=await call('')
  if(!heads||Array.isArray(heads)||typeof heads!=='object')throw Error('Chyba seznamu')
  const local=new Map(rows.map(r=>[r.id,r])), next={...base}, conflicts=[]
  for(const id of new Set([...local.keys(),...Object.keys(heads),...Object.keys(base)])){
    let {rev,recipe}=base[id]||{rev:0,recipe:null}
    const current=local.get(id)??null
    const dirty=!equal(current,recipe)
    if((heads[id]??0)<rev)throw Error('Chybí historie v D1. Zápis zastaven.')
    if((heads[id]??0)!==rev){
      const remote=await call('/'+id)
      if(!Number.isSafeInteger(remote.rev)||remote.rev<heads[id])throw Error('Chybná verze')
      if(remote.recipe!==null){
        validate(remote.recipe)
        if(remote.recipe.id!==id)throw Error('Chybné ID')
      }
      rev=remote.rev
      recipe=remote.recipe
      if(dirty&&!equal(current,recipe)){
        const decision=choose?.(current,recipe)
        if(!decision){conflicts.push(current?.title||recipe?.title);continue}
        if(decision==='local') {
          rev=await call('/'+id,{rev,recipe:current})
          recipe=current
        }
      }
      if(recipe)local.set(id,recipe)
      else local.delete(id)
    }else if(dirty){
      if(current)validate(current)
      rev=await call('/'+id,{rev,recipe:current})
      recipe=current
    }
    next[id]={rev,recipe}
  }
  return {rows:[...local.values()],base:next,conflicts}
}
