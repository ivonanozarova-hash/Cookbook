export const units=['ks','g','kg','ml','l','balení','sklenice','plechovka']
export const places=['Lednice','Mrazák','Spíž','Ostatní']
export const states=['Potvrzeno','Odhad','Neznámé']
export const profile=['Denní cíl (kcal)','Hlavní jídla (kcal)','Volná rezerva (kcal)','Bílkoviny (g)','Vláknina (g)','Sytost','Objem porcí','Oblíbená jídla','Neoblíbená jídla','Snídaně','Obědy','Večeře','Svačiny','Spotřebiče','Vaření na více dní','Dny mimo domov','Pravidla minimálních zásob']
export const tabs=['Domácí zásoby','Jídelníček','Nákupní seznam','Historie nákupů','Historie spotřeby','Nastavení']
function check(ok,msg='Zkontrolujte údaje a jednotky.'){if(!ok)throw Error(msg)}
function amount(n){check(Number.isFinite(n)&&n>=0&&n<=1e9);return n}
function word(s){check(typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=200);return s}
function date(s){check(/^\d{4}-\d\d-\d\d$/.test(s)&&new Date(s).toISOString().startsWith(s))}
const scale=u=>u==='kg'||u==='l'?1000:1
export function convert(n,u,v){
  const base=x=>({kg:'g',l:'ml'})[x]||x
  check(units.includes(u)&&units.includes(v)&&base(u)===base(v),'Neslučitelné jednotky.')
  return amount(n)*scale(u)/scale(v)
}
export function shortage(stock,min,plan=0){return stock===null?null:Math.max(0,plan+min-stock)}
export function total(items,unit){
  const values=items.map(i=>convert(i.qty??0,i.unit,unit))
  return items.some(i=>i.state!==states[0])?null:values.reduce((a,b)=>a+b,0)
}
export function warning(q,min,critical){
  return q===null?'Ověřit množství':critical!=null&&q<=critical?'Krizová zásoba':q===0?'Vyčerpáno':q<min?'Pod minimem':''
}
export function empty(){return {items:[],groups:[],preferences:{},orders:[],history:[],sheets:null}}
function validate(i){
  word(i.name)
  check(places.includes(i.place)&&states.includes(i.state)&&units.includes(i.unit))
  if(i.state===states[2])check(i.qty===null)
  else amount(i.qty)
  if(i.until)date(i.until)
  for(const key of ['group','category','until'])if(i[key]!=null)check(typeof i[key]==='string')
  for(const key of ['group','category'])if(i[key])word(i[key])
  if(i.open!=null)check(typeof i.open==='boolean')
  limits(i)
}
function limits(i){
  if(i.min!=null)amount(i.min)
  if(i.critical!=null)check(amount(i.critical)<=(i.min??Infinity),'Krizová mez přesahuje minimum.')
}
function number(s){
  if(!s?.trim())return null
  const v=s.trim().replace(',','.')
  check(/^\d+(\.\d+)?$/.test(v),'Nejasné množství.')
  return amount(Number(v))
}
export function reviewUnits(sheets){
  const issues=[]
  for(const [index,column] of [[2,2],[3,4],[4,3]]){
    const tab=tabs[index]
    sheets[tab].forEach((row,j)=>{
      if(!units.includes(row[column]))issues.push(tab+' · položka '+(j+1)+' · jednotka k ověření')
    })
  }
  return issues
}
export function fromSheets(sheets){
  check(Object.keys(sheets).length===tabs.length)
  for(const t of tabs){
    check(Array.isArray(sheets[t]),'Chybí list '+t)
    for(const row of sheets[t])check(Array.isArray(row)&&row.length===[9,10,7,7,6,3][tabs.indexOf(t)]&&row.every(s=>typeof s==='string'))
  }
  return sheets[tabs[0]].map(([name,n,unit,place,d,min,status],index)=>{
    try{
      const qty=status==='Ověřit množství'?null:number(n)
      const parts=d?.replaceAll(' ','').split('.')
      const until=parts?.length===3?[parts[2],parts[1].padStart(2,'0'),parts[0].padStart(2,'0')].join('-'):d
      const i={name:name.trim(),qty,unit,place:place||'Ostatní',until,min:number(min),
        state:qty===null?states[2]:['OK','Vyčerpáno'].includes(status)?states[0]:states[1]}
      check(status!=='Vyčerpáno'||qty===0)
      validate(i)
      return i
    }catch{throw Error('Zkontrolujte položku č. '+(index+1)+' v zásobách.')}
  })
}
// Apply only to a disposable projection. The immutable event is the single write.
export function apply(s,e){
  const {type,id,value:v}=e
  const item=s.items.find(x=>x.id===id)
  const log=(i,before)=>s.history.push({type,at:e.created,id:i.id,name:i.name,before,after:i.qty,unit:i.unit,state:i.state})
  function add(data,key){
    validate(data)
    const i={...data,id:key}
    s.items.push(i)
    log(i,null)
  }
  if(type==='Profil'){
    check(v&&Object.keys(v).every(k=>profile.includes(k)&&typeof v[k]==='string'&&v[k].length<=2000))
    for(const k of profile.slice(0,5))number(v[k])
    s.preferences=v
  }else if(type==='Import'){
    check(!s.sheets&&!s.items.length,'Import vyžaduje prázdné zásoby.')
    fromSheets(v).forEach((i,j)=>add(i,e.operation+'-'+j))
    s.sheets=v
  }else if(type==='Skupina'){
    word(v.name);limits(v);check(units.includes(v.unit))
    s.groups=s.groups.filter(g=>g.name!==v.name).concat(v)
  }else if(type==='Nová')add(v,e.operation)
  else{
    check(item,'Chybí potravina.')
    const before=item.qty
    if(type==='Oprava'){
      check(item.unit===v.unit)
      validate(v)
      Object.assign(item,v,{id})
    }else{
      check(before!==null,'Nejprve opravte neznámé množství.')
      let delta
      if(type==='Doručeno'||type==='Oprava dodávky'){
        check(v.confirmed===true&&v.source==='kosik')
        word(v.order);word(v.line);date(v.date)
        if(v.replacement)word(v.replacement)
        if(v.packSize!=null){amount(v.packSize);check(units.includes(v.packUnit))}
        const old=s.orders.find(x=>x.order===v.order&&x.line===v.line)
        check(old?type==='Oprava dodávky'&&old.id===id:type==='Doručeno','Zkontrolujte historii dodávky.')
        delta=convert(v.delivered,v.unit,item.unit)-(old?convert(old.delivered,old.unit,item.unit):0)
        s.orders=s.orders.filter(x=>x!==old).concat({...v,id})
      }else{
        check(['Příjem','Spotřeba','Odpad'].includes(type)&&amount(v)>0)
        delta=type==='Příjem'?v:-v
      }
      item.qty=amount(Math.round((before+delta)*1e9)/1e9)
    }
    log(item,before)
  }
  for(const g of s.groups)total(s.items.filter(i=>i.group===g.name),g.unit)
  return s
}
