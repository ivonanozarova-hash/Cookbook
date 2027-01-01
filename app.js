import {equal,reconcile,validate} from './sync.js'
'use strict';
const $=id=>document.getElementById(id);
const categories=['Snídaně','Svačiny','Obědy','Večeře','Dezerty','Polévky','Pečivo','Ostatní'];
const store='cookbook.recipes.v1';
let recipes=[], category='Všechny', editing=null, photo='', busy=true, db=null;
const form=$('recipeForm');
function el(tag,txt,cls){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;}
function button(txt,fn,cls='secondary'){const b=el('button',txt,cls);b.type='button';b.onclick=fn;return b;}
function normalize(s){return String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();}
function readLocal(){try{const v=JSON.parse(localStorage.getItem(store)||'[]');if(!Array.isArray(v))throw Error('Neplatná místní data');return v.map(validRecipe);}catch(e){alert('Místní data nelze načíst: '+e.message);return [];}}
function validRecipe(r){if(!r||typeof r.title!=='string'||!r.title.trim()||!categories.includes(r.category))throw Error('Neplatný recept');const val=(x,max=100000)=>String(x??'').slice(0,max);const num=x=>x===''||x==null||!Number.isFinite(Number(x))||Number(x)<0?null:Number(x);return {id:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.id||'')?r.id:crypto.randomUUID(),title:val(r.title,180),category:r.category,servings:Math.min(1000,Math.max(1,Math.round(num(r.servings)||1))),minutes:num(r.minutes),rating:Math.min(5,Math.round(num(r.rating)||0)),kcal:num(r.kcal),protein:num(r.protein),ingredients:val(r.ingredients),steps:val(r.steps),tags:val(r.tags,2000),notes:val(r.notes),favorite:!!r.favorite,photo:typeof r.photo==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.photo)&&r.photo.length<1500000?r.photo:'',updated:val(r.updated,40)||new Date().toISOString()};}

function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open('cookbook-v2',1);req.onupgradeneeded=()=>req.result.createObjectStore('library');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Zavřete ostatní okna kuchařky.'));});}
function readDB(){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('library'), library=tx.objectStore('library')
    const rows=library.get('recipes'), revisions=library.get('base')
    const bin=library.get('trash')
    tx.onabort=()=>reject(tx.error)
    tx.oncomplete=()=>{
      if(rows.result===undefined&&revisions.result!==undefined)return reject(Error('Chybí místní recepty.'))
      resolve([rows.result??[],revisions.result??{},bin.result??[]])
    }
  })
}
async function put(r){await persistLocal([r,...recipes.filter(x=>x.id!==r.id)]);}
async function remove(r){
  if(running)return alert('Probíhá synchronizace. Zkuste to za chvíli.')
  if(busy||!confirm('Přesunout recept „'+r.title+'“ do koše?'))return
  busy=true
  try{
    const entry=base[r.id]
    const item={operation:crypto.randomUUID(),recipe:r,rev:entry?.rev??0,pending:!!entry?.recipe}
    await persistLocal(recipes.filter(x=>x.id!==r.id),base,[item,...trash])
    $('detail').close()
  }catch(e){alert('Přesun se nezdařil: '+e.message)}
  finally{busy=false}
}

async function recover(item){
  if(busy||running)return gitMessage('Počkejte na dokončení synchronizace.')
  const id=item.recipe?.id??item.id
  if(recipes.some(r=>r.id===id))return gitMessage('Recept už existuje. Nebyl přepsán.')
  if(!confirm('Vrátit recept z koše?'))return
  busy=true
  try{
    let nextBase=base
    if(item.recipe){
      if(!trash.includes(item))throw Error('Načtěte koš znovu.')
      // A lost response may mean the server already accepted the deletion.
      if(item.pending){
        if(!navigator.onLine)throw Error('Pro kontrolu poslední revize je potřeba internet.')
        const head=await call('/'+id)
        if(head.rev!==item.rev && head.recipe!==null)throw Error('Recept se změnil. Zvolte Synchronizovat.')
        nextBase={...base,[id]:head}
      }
    }else if(base[id]?.rev!==item.rev||base[id].recipe!==null){
      throw Error('Nejdřív synchronizujte a znovu otevřete koš.')
    }
    const row=item.recipe??(await call('/'+id+'?rev='+(item.rev-1))).recipe
    validate(row)
    if(row.id!==id)throw Error('Nesouhlasí identifikátor.')
    await persistLocal([row,...recipes],nextBase,trash.filter(t=>t!==item))
    $('bin').replaceChildren()
    gitMessage('Recept obnoven v zařízení. Počkejte na synchronizaci.')
  }catch(e){gitMessage('Obnova se nezdařila. '+e.message)}
  finally{busy=false}
}

$('showBin').onclick=async()=>{
  const list=$('bin')
  list.replaceChildren()
  function add(item,label){
    const line=el('div',undefined,'actions')
    line.append(el('span',label),button('Obnovit',()=>recover(item)))
    list.append(line)
  }
  for(const item of trash){
    if(!recipes.some(r=>r.id===item.recipe.id))add(item,item.recipe.title+' · místní kopie')
  }
  try{
    const deleted=await call('/trash')
    for(const item of deleted){
      if(!recipes.some(r=>r.id===item.id))add(item,item.title+' · cloud')
    }
    if(!list.childElementCount)list.append(el('p','Koš je prázdný.'))
  }catch{list.append(el('p','Cloudový koš není dostupný.'))}
}

function filterNumber(id){const input=$(id);if(!input||input.value.trim()===''||!Number.isFinite(input.valueAsNumber)||input.valueAsNumber<0)return null;return input.valueAsNumber;}
function filterTerms(value){return [...new Set(normalize(value).split(/[,;\n]+/).map(x=>x.trim().replace(/\s+/g,' ')).filter(Boolean))];}
function currentFilters(){return {minKcal:filterNumber('minKcal'),maxKcal:filterNumber('maxKcal'),minProtein:filterNumber('minProtein'),maxProtein:filterNumber('maxProtein'),include:filterTerms($('includeIngredients')?.value||''),exclude:filterTerms($('excludeIngredients')?.value||''),mode:$('ingredientMode')?.value||'all',allowUnknown:!!$('allowUnknown')?.checked};}
function hasRange(lo,hi){return lo!==null||hi!==null;}
function matchesRange(value,lo,hi,allowUnknown){if(!hasRange(lo,hi))return true;if(value==null||!Number.isFinite(value))return allowUnknown;return (lo===null||value>=lo)&&(hi===null||value<=hi);}
function matchesFilters(r,f){if(!matchesRange(r.kcal,f.minKcal,f.maxKcal,f.allowUnknown)||!matchesRange(r.protein,f.minProtein,f.maxProtein,f.allowUnknown))return false;const ing=normalize(r.ingredients).replace(/\s+/g,' ');if(f.include.length&&(f.mode==='any'?!f.include.some(t=>ing.includes(t)):!f.include.every(t=>ing.includes(t))))return false;return !f.exclude.some(t=>ing.includes(t));}
function compareKnown(a,b,descending=false){if(a==null)return b==null?0:1;if(b==null)return -1;return descending?b-a:a-b;}
function render(){const q=normalize($('search').value).trim(),f=currentFilters();const invalid=(f.minKcal!==null&&f.maxKcal!==null&&f.minKcal>f.maxKcal)||(f.minProtein!==null&&f.maxProtein!==null&&f.minProtein>f.maxProtein);const active=[hasRange(f.minKcal,f.maxKcal),hasRange(f.minProtein,f.maxProtein),f.include.length>0,f.exclude.length>0].filter(Boolean).length;if($('filterBadge'))$('filterBadge').textContent=active?' ('+active+')':'';if($('filterError'))$('filterError').textContent=invalid?'Dolní hranice nesmí být vyšší než horní.':'';let list=invalid?[]:recipes.filter(r=>(category==='Všechny'||(category==='Oblíbené'?r.favorite:r.category===category))&&normalize([r.title,r.ingredients,r.tags,r.notes].join(' ')).includes(q)&&matchesFilters(r,f));const sort=$('sort').value;list.sort((a,b)=>sort==='name'?a.title.localeCompare(b.title,'cs'):sort==='rating'?b.rating-a.rating:sort==='time'?compareKnown(a.minutes,b.minutes):sort==='kcal'?compareKnown(a.kcal,b.kcal):sort==='protein'?compareKnown(a.protein,b.protein,true):b.updated.localeCompare(a.updated));$('categories').replaceChildren(...['Všechny','Oblíbené',...categories].map(c=>{const b=button(c,()=>{category=c;render();},c===category?'active':'');b.setAttribute('aria-pressed',String(c===category));return b;}));$('count').textContent=list.length+' / '+recipes.length+' receptů';const root=$('recipes');root.replaceChildren();if(!list.length){const empty=el('div',undefined,'empty');empty.append(el('h2',recipes.length?'Nic nenalezeno':'Tvoje kuchařka začíná tady'),el('p',recipes.length?'Zkus jinou kategorii, vyhledávání nebo uprav filtry.':'Ulož si první oblíbený recept.'));if(!recipes.length)empty.append(button('+ Přidat recept',()=>edit(),''));root.append(empty);return;}
for(const r of list){const card=el('article',undefined,'recipe');if(r.photo){const img=el('img',undefined,'cover');img.src=r.photo;img.alt=r.title;card.append(img);}else card.append(el('div',({Snídaně:'☕',Dezerty:'🍰',Polévky:'🥣',Pečivo:'🥐'})[r.category]||'🍴','cover placeholder'));const c=el('div',undefined,'recipeContent');c.append(el('span',r.category,'eyebrow'),el('h2',r.title),el('div',[r.minutes!=null?r.minutes+' min':'',r.kcal!=null?r.kcal+' kcal / porci':'',r.protein!=null?r.protein+' g bílkovin':''].filter(Boolean).join(' · '),'meta'),el('div','★'.repeat(r.rating)+(r.favorite?'  ♥':''),'eyebrow'),el('div',r.tags,'tags'));const actions=el('div',undefined,'actions');actions.append(button('Otevřít',()=>detail(r),''),button(r.favorite?'♥':'♡',async()=>{if(busy)return;busy=true;try{await put({...r,favorite:!r.favorite,updated:new Date().toISOString()});}catch(e){alert(e.message);}finally{busy=false;}}));if(shared)actions.lastChild.remove();c.append(actions);card.append(c);root.append(card);}}
function edit(r){editing=r||null;photo=r?.photo||'';form.reset();$('editorTitle').textContent=r?'Upravit recept':'Nový recept';$('editorError').textContent='';$('editCategory').replaceChildren(...categories.map(c=>{const o=el('option',c);o.value=c;return o;}));if(r)for(const k of ['title','category','servings','minutes','rating','kcal','protein','ingredients','steps','tags','notes'])form.elements[k].value=r[k]??'';form.elements.favorite.checked=!!r?.favorite;showPhoto();$('editor').showModal();}
function showPhoto(){$('photoPreview').hidden=!photo;if(photo)$('photoPreview').src=photo;else $('photoPreview').removeAttribute('src');}
$('photo').onchange=async()=>{const f=$('photo').files[0];if(!f)return;$('save').disabled=true;try{if(f.size>25000000)throw Error('Fotografie je příliš velká.');const url=URL.createObjectURL(f);try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,1000/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);photo=canvas.toDataURL('image/jpeg',.72);form.elements.removePhoto.checked=false;showPhoto();}finally{URL.revokeObjectURL(url);}}catch(e){$('editorError').textContent='Fotografii nelze načíst: '+e.message;}finally{$('save').disabled=false;}};
form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('save').disabled=true;$('editorError').textContent='';try{const raw=Object.fromEntries(new FormData(form));const r=validRecipe({...raw,id:editing?.id||crypto.randomUUID(),favorite:form.elements.favorite.checked,photo:form.elements.removePhoto.checked?'':photo,updated:new Date().toISOString()});validate(r);await put({...editing,...r});$('editor').close();}catch(e){$('editorError').textContent='Uložení se nezdařilo: '+e.message;}finally{busy=false;$('save').disabled=false;}};
function detail(r){$('detailTitle').textContent=r.title;const body=$('detailBody');body.replaceChildren();if(r.photo){const img=el('img',undefined,'detailPhoto');img.src=r.photo;img.alt=r.title;body.append(img);}body.append(el('p',[r.category,r.minutes!=null?r.minutes+' min':'',r.kcal!=null?r.kcal+' kcal / porci':'',r.protein!=null?r.protein+' g bílkovin / porci':'','★'.repeat(r.rating)].filter(Boolean).join(' · '),'meta'));const controls=el('div',undefined,'servingControls'), portions=el('input');portions.type='number';portions.min=1;portions.max=1000;portions.value=r.servings;portions.setAttribute('aria-label','Počet porcí');controls.append(el('span','Počet porcí'),portions);body.append(controls);const ing=el('section',undefined,'detailSection');body.append(ing);
function ingredients(){const ratio=Math.max(1,Math.min(1000,Number(portions.value)||r.servings))/r.servings;ing.replaceChildren(el('h3','Suroviny'));for(const line of r.ingredients.split('\n').filter(x=>x.trim())){const scaled=line.replace(/^(\d+(?:[.,]\d+)?)(?=\s|[a-zA-Z])/,m=>String(Math.round(Number(m.replace(',','.'))*ratio*100)/100).replace('.',','));const label=el('label',undefined,'checkline'),cb=el('input');cb.type='checkbox';label.append(cb,el('span',scaled));ing.append(label);}}
portions.onchange=ingredients;ingredients();const steps=el('section',undefined,'detailSection');steps.append(el('h3','Postup'));r.steps.split('\n').filter(x=>x.trim()).forEach((line,i)=>{const label=el('label',undefined,'checkline'),cb=el('input');cb.type='checkbox';label.append(cb,el('span',(i+1)+'. '+line));steps.append(label);});body.append(steps);if(r.notes)body.append(el('h3','Poznámky'),el('p',r.notes,'detailSection'));const actions=el('div',undefined,'actions');actions.append(button('Upravit',()=>{$('detail').close();edit(r);},''),button('Smazat',()=>remove(r)));if(!shared)body.append(actions);$('detail').showModal();}
$('add').onclick=()=>edit();$('search').oninput=render;$('sort').onchange=render;$('settings').onclick=()=>{$('accountError').textContent='';status();$('account').showModal();};document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('export').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({version:1,recipes},null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download='cookbook-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$('import').onchange=async()=>{const f=$('import').files[0];if(!f)return;if(busy){$('import').value='';return;}busy=true;try{if(f.size>350000000)throw Error('Soubor je příliš velký');const parsed=JSON.parse(await f.text()), incoming=Array.isArray(parsed)?parsed:parsed.recipes;if(!Array.isArray(incoming))throw Error('Neplatná záloha');const byId=new Map();for(const raw of incoming){const r={...raw,...validRecipe(raw)};
if((raw.id&&raw.id!==r.id)||(raw.photo&&raw.photo!==r.photo)||byId.has(r.id))throw Error('Zkontrolujte ID a fotografie.');
validate(r);
if([...recipes,...byId.values()].some(x=>x.id!==r.id&&normalize(x.title.trim())===normalize(r.title.trim()))&&!confirm('Stejný název s jiným ID: '+r.title+'. Pokračovat?'))return;
byId.set(r.id,r);}const existing=new Set(recipes.map(r=>r.id));const fresh=[...byId.values()].filter(r=>!existing.has(r.id));let count=0;const next=recipes.map(r=>{const added=byId.get(r.id);if(!r.photo&&added?.photo){count++;return {...r,photo:added.photo,updated:new Date().toISOString()};}return r;});if(!fresh.length&&!count){$('accountError').textContent='Sbírka již obsahuje všechny recepty a dostupné fotografie.';return;}if(!confirm('Přidat '+fresh.length+' nových receptů a doplnit '+count+' chybějících fotografií? Stávající recepty a vlastní fotografie zůstanou zachovány.'))return;await persistLocal([...next,...fresh]);$('accountError').textContent='Přidáno '+fresh.length+' receptů, doplněno '+count+' fotografií.';}catch(e){$('accountError').textContent='Import se nezdařil: '+e.message;}finally{busy=false;$('import').value='';}};

function gitMessage(t){if(!locked)$('accountError').textContent=t;}
$('persist').onclick=async()=>{try{const ok=await navigator.storage?.persist?.();gitMessage(ok?'Prohlížeč povolil trvalejší úložiště. Zálohy jsou stále důležité.':'Prohlížeč trvalé úložiště nepotvrdil. Pravidelně zálohujte.');}catch(e){gitMessage(e.message);}};
for(const id of ['minKcal','maxKcal','minProtein','maxProtein','includeIngredients','excludeIngredients','ingredientMode','allowUnknown']){const field=$(id);if(field){field.addEventListener('input',render);field.addEventListener('change',render);}}
function resetFilters(){for(const id of ['minKcal','maxKcal','minProtein','maxProtein','includeIngredients','excludeIngredients'])if($(id))$(id).value='';if($('ingredientMode'))$('ingredientMode').value='all';if($('allowUnknown'))$('allowUnknown').checked=false;render();}
if($('resetFilters'))$('resetFilters').onclick=resetFilters;
if($('quickLight'))$('quickLight').onclick=()=>{resetFilters();$('maxKcal').value=400;render();};
if($('quickProtein'))$('quickProtein').onclick=()=>{resetFilters();$('minProtein').value=25;render();};
if($('quickBalanced'))$('quickBalanced').onclick=()=>{resetFilters();$('maxKcal').value=500;$('minProtein').value=25;render();};

let base={}, trash=[], timer, running=false
const deviceKey='cookbook.device'
const stamp=localStorage.getItem(deviceKey)
let device={}
try{device=JSON.parse(stamp)||{}}catch{}
const shared=device.personal!==true
let locked=false
function validDevice(){
  return !locked && stamp===localStorage.getItem(deviceKey) &&
    Number.isFinite(device.until) && device.until>Date.now()
}
function lock(){
  if(locked)return
  locked=true
  clearTimeout(timer)
  selection=null
  db?.close()
  recipes=[]
  base={}
  trash=[]
  photo=''
  editing=null
  document.body.replaceChildren(el('h2','Kuchařka je zamčená.'),
    button('Pokračovat k přihlášení',()=>location.replace('/')))
}
async function logout(){
  if(!shared && !locked && (busy||running))return gitMessage('Počkejte na dokončení synchronizace a zkuste odhlášení znovu.')
  if(!locked && !shared){
    const changed=recipes.some(r=>!equal(r,base[r.id]?.recipe))||
      trash.some(t=>t.pending)||Object.values(base).some(b=>b.recipe&&!recipes.some(r=>r.id===b.recipe.id))
    if(changed&&!confirm('Některé změny nejsou v cloudu. Zůstanou v tomto prohlížeči. Přesto odhlásit?'))return
  }
  localStorage.setItem(deviceKey,'logout-pending')
  lock()
  document.body.replaceChildren(el('h2','Dokončuji odhlášení…'))
  try{
    const res=await fetch('/auth/logout',{method:'POST',headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)})
    if(res.status!==204)throw Error()
    localStorage.setItem(deviceKey,'signed-out')
    location.replace('/')
  }catch{
    document.body.replaceChildren(el('h2','Zařízení je zamčené. Odhlášení na serveru vyžaduje internet.'),
      button('Dokončit odhlášení',logout))
  }
}
$('logout').onsubmit=e=>{e.preventDefault();logout()}
window.addEventListener('storage',e=>{if(e.key===deviceKey||e.key===null)lock()})
window.addEventListener('pageshow',()=>{if(!validDevice())lock()})
document.addEventListener('visibilitychange',()=>{if(!validDevice())lock()})
function status(){
  $('accountStatus').textContent=shared?'Sdílené zařízení · pouze čtení. Po použití se odhlaste.':'Moje zařízení · offline kopie zůstává po odhlášení v prohlížeči. Chraňte zařízení zámkem.'
}
function scheduleSync(){
  clearTimeout(timer)
  timer=setTimeout(()=>sync(),1000)
}
async function persistLocal(next,newBase=base,newTrash=trash){
  if(!validDevice()||shared)throw Error('Zápis není povolen.')
  const active=new Set(next.map(r=>r.id))
  newTrash=newTrash.map(t=>t.pending&&active.has(t.recipe.id)?{...t,pending:false}:t)
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('library','readwrite'), lib=tx.objectStore('library')
    const old=lib.get('recipes'), previous=lib.get('base')
    const bin=lib.get('trash')
    bin.onsuccess=()=>{
      if(!equal(bin.result??[],trash))return tx.abort()
      if(!equal(old.result??[],recipes)||!equal(previous.result??{},base))return tx.abort()
      lib.put(next,'recipes')
      lib.put(newBase,'base')
      lib.put(newTrash,'trash')
    }
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error||Error('Jiná karta změnila sbírku. Obnovte stránku.'))
  })
  if(locked)return
  recipes=next
  trash=newTrash
  base=newBase
  render()
  scheduleSync()
}
async function call(path,body){
  if(!validDevice()){lock();throw Error('Zamčeno')}
  if(shared&&body)throw Error('Pouze čtení.')
  const res=await fetch('/api'+path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000),
    ...(body?{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
  if(!validDevice()){lock();throw Error('Zamčeno')}
  if(res.status===401){localStorage.setItem(deviceKey,'signed-out');lock()}
  if(res.status===401)throw Error('Přihlášení vypršelo. Obnov stránku a přihlas se znovu.')
  if(!res.ok)throw Error(res.status===409?'Souběžná změna, zkuste znovu.':'HTTP '+res.status+' – ověřte přihlášení.')
  return res.json()
}
function decide(a,b){
  const describe=r=>r?r.title+' · '+r.updated+' · '+r.rating+' ★ · '+r.notes.slice(0,120):'smazáno'
  if(!a)return confirm('Recept byl mezitím změněn. Vrátit jej z cloudu? Pro smazání jej pak znovu přesuňte do koše.')?'cloud':null
  const value=prompt('Konflikt. M = místní, C = cloud. Zrušit ponechá obě verze.\nM: '+describe(a)+'\nC: '+describe(b))
  return value==='M'?'local':value==='C'?'cloud':null
}
async function sync(mode){
  if(!validDevice())return lock()
  if(shared){
    if(running)return
    running=true
    try{
      const data=await reconcile([],{},call)
      if(!validDevice())return lock()
      recipes=data.rows
      render()
      $('status').textContent='Sdílené zařízení · pouze čtení'
    }catch{if(!locked)$('status').textContent='Připojte se k internetu.'}
    finally{running=false}
    return
  }
  if(busy||running||$('editor').open||$('detail').open||!db){if(mode)gitMessage('Vyčkejte na dokončení synchronizace.');return}
  running=true
  const report=t=>{if(locked)return;$('status').textContent=t;gitMessage(t)}
  report('Synchronizuji…')
  const snapshot=recipes
  try{
    if(mode==='restore'){
      const remote=await reconcile([],{},call)
      const map=new Map(remote.rows.map(r=>[r.id,r]))
      const rows=snapshot.map(r=>{
        const other=map.get(r.id)
        map.delete(r.id)
        return !r.photo&&other?.photo?{...r,photo:other.photo}:r
      })
      if(!confirm('Doplnit chybějící recepty a fotografie?'))return
      if(snapshot!==recipes||busy)throw Error('Sbírka se změnila.')
      await persistLocal([...rows,...map.values()])
      scheduleSync()
      return
    }
    const result=await reconcile(snapshot,base,call,mode==='manual'?decide:null,(done,total)=>{
      report('Načítám recepty · '+done+' / '+total)
      if(!snapshot.length)$('count').textContent='Načítám sbírku…'
    },trash)
    if(locked)return
    if(snapshot!==recipes||busy||$('editor').open||$('detail').open)throw Error('Probíhá úprava.')
    if(!equal(trash,result.trash)||!equal(base,result.base)||!equal(snapshot,result.rows))await persistLocal(result.rows,result.base,result.trash)
    report(result.conflicts.length?'Konflikt ('+result.conflicts.length+') · Účet a záloha → Synchronizovat':'Synchronizováno · '+new Date().toLocaleTimeString('cs'))
  }catch(e){report('Nesynchronizováno · '+e.message+' · místní kopie zachována')}
  finally{running=false}
}
$('sync').onclick=()=>sync('manual')
$('restore').onclick=()=>sync('restore')
async function init(){
  try{
    if(!validDevice()){
      lock()
      if(stamp===localStorage.getItem(deviceKey))await logout()
      return
    }
    setTimeout(lock,Math.min(device.until-Date.now(),604800000))
    if(shared){
      for(const id of ['add','import','export','restore','persist','showBin','verify','migrate','phoneBackup'])$(id).disabled=true
      status()
      busy=false
      await sync()
      return
    }
    db=await openDB()
    ;[recipes,base,trash]=await readDB()
    if(!validDevice())return lock()
    recipes.forEach(validate)
    render()
    status()
    busy=false
    sync()
    window.addEventListener('online',scheduleSync)
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleSync()})
    setInterval(()=>{if(!document.hidden)sync()},60000)
    if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn)
  }catch(e){if(!locked)$('status').textContent='Úložiště nedostupné: '+e.message}
}

import {migrate,snapshot,preflight} from './migration.js?v=9'
let selection
$('phoneBackup').onchange=$('migrate').onchange=async e=>{
  if(shared||busy||running)return gitMessage('Počkejte na synchronizaci.')
  $('plan').textContent=''
  let files=Array.from(e.target.files)
  e.target.value=''
  selection=null
  if(!files.length||busy||running)return gitMessage('Počkejte na synchronizaci a vyberte složku znovu.')
  busy=true
  try{
    if(e.target.id==='phoneBackup'){
      if(files.length!==1||files[0].size>350000000)throw Error('Zkontrolujte velikost exportu.')
      const data=JSON.parse(await files[0].text())
      if(data.version!==1||!Array.isArray(data.recipes))throw Error('Neplatný export.')
      const file=(name,value)=>({name,text:()=>JSON.stringify(value)})
      files=[file('manifest.json',{version:1,ids:data.recipes.map(r=>r.id)}),
        ...data.recipes.map(r=>file(r.id+'.json',r))]
    }
    const copy=await snapshot(files)
    const sourceIds=new Set(copy.recipes.map(r=>r.id))
    const preserve=recipes.filter(r=>!sourceIds.has(r.id))
    if(trash.some(t=>t.pending)||recipes.some(r=>!equal(base[r.id]?.recipe,r))||
       Object.values(base).some(b=>b.recipe&&!recipes.some(r=>r.id===b.recipe.id))){
      throw Error('Nejdřív dokončete synchronizaci LAB.')
    }
    const plan=await preflight(copy.recipes,call,preserve)
    const blob=new Blob([JSON.stringify(copy)],{type:'application/json'})
    const link=el('a')
    link.href=URL.createObjectURL(blob)
    link.download='cookbook-snapshot.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
    selection={files,preserve,local:recipes}
    $('plan').textContent='Kontrola bez zápisu · přidat '+plan.add+' · shodné '+plan.existing+' · zachovat v LAB '+preserve.length+' · '+copy.recipes.length+' receptů · bez fotografie '+copy.recipes.filter(r=>!r.photo).length+' · '+Math.ceil(blob.size/1e6)+' MB. Uložte soukromě a vyberte stažený snapshot.'
  }catch(err){if(!locked)$('plan').textContent='Kontrola selhala. Zkontrolujte soubor a synchronizaci LAB.'}
  finally{busy=false}
}
$('verify').onchange=async e=>{
  const file=e.target.files[0], files=selection?.files
  e.target.value=''
  if(shared||!files||!file||busy||running)return gitMessage('Nejprve dokončete kontrolu složky a synchronizaci.')
  busy=true
  try{
    const copy=await snapshot(files)
    if(!equal(copy,JSON.parse(await file.text())))throw Error('Kopie nesouhlasí.')
    if(selection.local!==recipes)throw Error('Sbírka se změnila. Opakujte kontrolu.')
    const {preserve}=selection
    const label=preserve.length?'Zachovat v LAB „'+preserve[0].title+'“. ':''
    if(!confirm(label+'Kopie ověřena. Přenést do zkušební D1 včetně receptů bez fotografie ('+copy.recipes.filter(r=>!r.photo).length+')?'))return
    const rows=await migrate(files,call,n=>{if(!locked)$('plan').textContent='Ověřeno '+n+' / 160'},preserve)
    selection=null
    if(!recipes.length&&!Object.keys(base).length)await persistLocal(rows)
    scheduleSync()
    gitMessage('Ověřeno všech 160 receptů.')
  }catch(err){gitMessage('Přenos zastaven: '+err.message)}
  finally{busy=false}
}

init()

import {pantry} from './pantry.js'
if(!locked)pantry(call,shared)
