export function validate(r){
  if(!r || typeof r.id!=="string" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(r.id) ||
    !['title','steps','tags','ingredients','notes','photo','updated'].every(k=>typeof r[k]==='string') ||
    !r.title.trim() || r.photo.length>=1500000 || r.servings>1000 || !Number.isInteger(r.rating)||r.rating<0||r.rating>5 ||
    !Number.isInteger(r.servings)||r.servings<1||typeof r.favorite!=='boolean' ||
    !['Snídaně','Svačiny','Obědy','Večeře','Dezerty','Polévky','Pečivo','Ostatní'].includes(r.category) ||
    (r.photo&&!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.photo)) ||
    new TextEncoder().encode(JSON.stringify(r)).length>1900000) throw Error('Neplatný recept nebo příliš velká fotografie.')
  if(r.photo){
    const [type,data]=r.photo.split(',')
    const bytes=atob(data)
    const valid=type.includes('jpeg') ? bytes.startsWith('\xff\xd8\xff') && bytes.endsWith('\xff\xd9')
      : type.includes('png') ? bytes.startsWith('\x89PNG\r\n\x1a\n') && bytes.endsWith('IEND\xaeB\x60\x82')
      : bytes.startsWith('RIFF') && bytes.slice(8,12)==='WEBP' &&
        new DataView(Uint8Array.from(bytes.slice(4,8),c=>c.charCodeAt(0)).buffer).getUint32(0,true)+8===bytes.length
    if(!valid)throw Error('Poškozená fotografie.')
  }
}
export const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export async function reconcile(rows,base,call,choose,progress,trash=[]){
  const local=new Map(rows.map(r=>[r.id,r])), next={...base}, conflicts=[]
  const pending=new Map(trash.filter(t=>t.pending).map(t=>[t.recipe.id,t]))
  // Check the whole snapshot before sending even the first mutation.
  for(const [id,entry] of Object.entries(base)){
    if(!entry.recipe||local.has(id))continue
    const intent=pending.get(id)
    if(!intent||intent.rev!==entry.rev||!intent.operation){
      throw Error('Neúplná místní sbírka. Zápis zastaven. Zvolte Doplnit z cloudu.')
    }
  }
  const heads=await call('')
  if(!heads||Array.isArray(heads)||typeof heads!=='object')throw Error('Chyba seznamu')
  const missing=Object.keys(heads).filter(id=>(base[id]?.rev??0)<heads[id])
  const downloaded=new Map()
  if(missing.length>1){
    progress?.(0,missing.length)
    for(let i=0;i<missing.length;i+=12){
      const ids=missing.slice(i,i+12)
      const batch=await call('/batch?'+new URLSearchParams(ids.map(id=>['id',id])))
      for(const id of ids){
        if(!batch?.[id])throw Error('Neúplná odpověď serveru.')
        downloaded.set(id,batch[id])
      }
      progress?.(downloaded.size,missing.length)
    }
  }
  for(const id of new Set([...local.keys(),...Object.keys(heads),...Object.keys(base)])){
    let {rev,recipe}=base[id]||{rev:0,recipe:null}
    const current=local.get(id)??null
    const dirty=!equal(current,recipe)
    if((heads[id]??0)<rev)throw Error('Chybí historie v D1. Zápis zastaven.')
    if((heads[id]??0)!==rev){
      const remote=downloaded.get(id)??await call('/'+id)
      if(!Number.isSafeInteger(remote.rev)||remote.rev<heads[id])throw Error('Chybná verze')
      if(remote.recipe!==null){
        validate(remote.recipe)
        if(remote.recipe.id!==id)throw Error('Chybné ID')
      }
      rev=remote.rev
      recipe=remote.recipe
      if(dirty&&!equal(current,recipe)){
        const decision=choose?.(current,recipe)
        if(!decision||(!current&&decision!=='cloud')){conflicts.push(current?.title||recipe?.title);continue}
        if(decision==='local') {
          rev=await call('/'+id,{rev,recipe:current})
          recipe=current
        }
      }
      if(recipe)local.set(id,recipe)
      else local.delete(id)
    }else if(dirty){
      if(current)validate(current)
      const change=current?{rev,recipe:current}:{rev,recipe:null,deleteId:pending.get(id).operation}
      rev=await call('/'+id,change)
      recipe=current
    }
    next[id]={rev,recipe}
  }
  const retained=trash.map(t=>{
    const entry=next[t.recipe.id]
    return t.pending && (local.has(t.recipe.id)||entry?.recipe===null)
      ? {...t,pending:false} : t
  })
  return {rows:[...local.values()],base:next,conflicts,trash:retained}
}
