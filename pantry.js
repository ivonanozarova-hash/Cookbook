import {apply,places,states,units,profile,total,warning,tabs,reviewUnits,fromSheets} from './inventory.js'

export function pantry(call,shared){
  const box=document.getElementById('pantry')
  let data,busy=false,page='stock',ticket=0
  function node(tag,text='',parent=box){
    const n=document.createElement(tag)
    n.textContent=text
    parent.append(n)
    return n
  }
  function actions(parent){
    const row=node('div','',parent)
    row.className='actions'
    return row
  }
  function btn(label,fn,parent,primary=false){
    const b=node('button',label,parent)
    b.type='button'
    if(!primary)b.className='secondary'
    b.onclick=fn
    return b
  }
  function field(parent,label,value,kind='text'){
    const wrap=node('label',label,parent)
    const input=node(Array.isArray(kind)?'select':'input','',wrap)
    if(Array.isArray(kind)){
      for(const opt of kind)node('option',opt,input)
    }else{
      input.type=kind
      if(kind==='number'){input.min='0';input.step='any';input.inputMode='decimal'}
    }
    if(value!=null)input.value=value
    return ()=>kind==='number'?(input.value===''?null:input.valueAsNumber):input.value.trim()
  }
  function notice(msg){box.querySelector('[role=alert]').textContent=msg}
  function head(title){
    box.replaceChildren()
    const bar=actions()
    btn('Zavřít',()=>box.close(),bar)
    btn('Načíst znovu',()=>load(page),bar)
    node('h2',title)
    node('p').role='alert'
    box.scrollTop=0
  }
  async function load(view){
    if(busy)return
    page=view
    const t=++ticket
    head(view==='prefs'?'Soukromý profil':'Domácí zásoby')
    if(!box.open)box.showModal()
    notice('Načítám…')
    try{
      const latest=await call('/inventory')
      if(t!==ticket)return
      data=latest
      render()
    }catch{if(t===ticket)notice('Načtení selhalo. Zkontrolujte připojení a přihlášení.')}
  }
  async function save(type,value,id){
    if(busy||shared)return
    const event={type,value,id,operation:crypto.randomUUID(),rev:data.rev}
    try{apply(structuredClone(data),event)}catch(e){notice(e.message);return}
    busy=true
    box.inert=true
    try{
      const rev=await call('/inventory',event)
      const latest=await call('/inventory')
      if(latest.rev<rev)throw Error()
      data=latest
      render()
      notice('Uloženo a ověřeno.')
    }catch{notice('Zápis nelze potvrdit. Před opakováním načtěte stav a zkontrolujte historii.')}
    finally{busy=false;box.inert=false}
  }
  function editor(i={}){
    head(i.id?'Opravit potravinu':'Nová potravina')
    const form=node('form')
    const fields={
      name:field(form,'Potravina',i.name),
      qty:field(form,'Množství',i.qty,'number'),
      unit:field(form,'Jednotka',i.unit,i.id?[i.unit]:units),
      state:field(form,'Přesnost',i.state,states),
      place:field(form,'Umístění',i.place,places),
      category:field(form,'Kategorie',i.category),
      until:field(form,'Spotřebovat do',i.until,'date'),
      pack:field(form,'Balení',i.open?'Otevřené':'Zavřené',['Zavřené','Otevřené']),
      min:field(form,'Minimum',i.min,'number'),
      critical:field(form,'Krizová mez',i.critical,'number'),
      group:field(form,'Společná skupina',i.group,['',...data.groups.map(g=>g.name),...(i.group?[i.group]:[])])
    }
    node('button','Uložit',form)
    form.onsubmit=e=>{
      e.preventDefault()
      const v=Object.fromEntries(Object.entries(fields).map(([k,get])=>[k,get()]))
      v.open=v.pack==='Otevřené'
      delete v.pack
      if(v.state===states[2])v.qty=null
      save(i.id?'Oprava':'Nová',v,i.id)
    }
    btn('Zpět',render)
  }
  function group(g={}){
    head('Společné minimum')
    const name=field(box,'Název skupiny',g.name,g.name?[g.name]:'text')
    const unit=field(box,'Jednotka',g.unit,units)
    const min=field(box,'Minimum',g.min,'number')
    const critical=field(box,'Krizová mez',g.critical,'number')
    btn('Uložit',()=>save('Skupina',{name:name(),unit:unit(),min:min(),critical:critical()}))
    btn('Zpět',render)
  }
  function preview(){
    const file=node('input')
    file.type='file'
    file.accept='.json'
    file.onchange=async()=>{
      try{
        const f=file.files[0]
        if(!f||f.size>780000)throw Error('Zkontrolujte soubor a velikost.')
        const v=JSON.parse(await f.text())
        const items=fromSheets(v)
        head('Náhled migrace')
        for(const t of tabs)node('p',t+' · '+v[t].length)
        node('p','Pouze zásoby změní stav. Ostatní listy se uchovají jako archiv.')
        for(const warning of reviewUnits(v))node('p',warning)
        for(const i of items)node('p',describe(i))
        btn('Potvrdit import',()=>{if(confirm('Máte ověřenou obnovitelnou zálohu a ukončené zápisy v tabulce?'))save('Import',v)})
        btn('Zrušit',render)
      }catch(e){notice(e instanceof SyntaxError?'Neplatný JSON':e.message)}
    }
  }
  function describe(i){return [i.name,(i.qty??'?')+' '+i.unit,i.state,i.place,i.category,i.group,i.open?'Otevřené':'',i.until].filter(Boolean).join(' · ')}
  function render(){
    if(page==='prefs'){
      head('Soukromý profil')
      const fields=profile.map((k,j)=>[k,field(box,k,data.preferences[k],j<5?'number':'text')])
      if(!shared)btn('Uložit profil',()=>save('Profil',Object.fromEntries(fields.map(([k,get])=>[k,String(get()??'')]))))
      else box.querySelectorAll('input').forEach(n=>n.disabled=true)
      return
    }
    head('Domácí zásoby')
    const bar=actions()
    if(!shared){
      btn('+ Potravina',()=>editor(),bar,true)
      btn('+ Skupina',()=>group(),bar)
    }
    for(const g of data.groups){
      const q=total(data.items.filter(i=>i.group===g.name),g.unit)
      const row=node('p',g.name+' · '+(q??'?')+' '+g.unit+' · min. '+(g.min??'–')+' '+warning(q,g.min,g.critical))
      if(!shared)btn('Upravit',()=>group(g),row)
    }
    if(!data.items.length){
      node('p','Zatím tu nejsou žádné potraviny.')
      if(!shared&&!data.sheets){node('h3','Přenos tabulky z JSON');preview()}
    }
    const search=node('input')
    search.type='search'
    search.placeholder='Potravina, místo nebo skupina'
    const list=node('section')
    const today=new Date()
    const day=Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())
    for(const i of [...data.items].sort((a,b)=>(a.until||'z').localeCompare(b.until||'z'))){
      const card=node('article','',list)
      node('strong',describe(i),card)
      const days=(Date.parse(i.until)-day)/86400000
      const msg=[warning(i.state===states[0]?i.qty:null,i.min,i.critical),days<0?'Po datu spotřeby':days<=3?'Brzy vyprší':''].filter(Boolean)
      if(msg.length)node('p',msg.join(' · '),card).role='alert'
      if(shared)continue
      const row=actions(card)
      if(i.qty!==null){
        const qty=field(card,'Pohyb ('+i.unit+')',i.unit==='ks'?1:null,'number')
        card.append(row)
        for(const type of ['Spotřeba','Příjem','Odpad'])btn(type,()=>save(type,qty(),i.id),row,type==='Spotřeba')
      }
      btn('Opravit',()=>editor(i),row)
    }
    search.oninput=()=>{for(const n of list.children)n.hidden=!n.firstChild.textContent.toLowerCase().includes(search.value.toLowerCase())}
    const history=node('details')
    node('summary','Historie pohybů',history)
    for(const h of [...data.history].reverse())node('p',h.at+' UTC · '+h.name+' · '+h.type+' '+(h.before??'?')+' → '+(h.after??'?')+' '+h.unit+' · '+h.state,history)
    if(data.sheets)for(const t of tabs){
      const d=node('details')
      node('summary','Archiv · '+t,d)
      for(const row of data.sheets[t])node('p',row.join(' · '),d)
    }
  }
  // Keep drafts intact when another device saves while this dialog is open.
  setInterval(async()=>{
    if(!box.open||!box.isConnected||document.hidden||busy||!data)return
    const previous=data
    try{
      const latest=await call('/inventory/revision')
      if(previous===data&&latest.rev>previous.rev&&!busy)
        notice('Na jiném zařízení došlo ke změně. Před zápisem načtěte stav znovu.')
    }catch{if(box.open&&box.isConnected&&!busy)notice('Stav nelze ověřit. Zkontrolujte připojení.')}
  },60000)
  for(const id of ['stock','prefs'])document.getElementById(id).onclick=()=>load(id)
}
