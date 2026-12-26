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
function readDB(){return new Promise((resolve,reject)=>{const req=db.transaction('library').objectStore('library').get('recipes');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function persistLocal(next){if(!db)throw Error('Místní úložiště není dostupné.');await new Promise((resolve,reject)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put(next,'recipes');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Zápis zrušen'));});recipes=next;render();scheduleSync();}
function status(){$('githubBackup').textContent='Synchronizovat s GitHubem';$('githubRestore').textContent='Doplnit z GitHubu';if(!activeToken)$('status').textContent='Místní úložiště';$('accountStatus').textContent='Recepty jsou uložené v tomto zařízení. Pravidelně je zálohujte.';}
async function put(r){await persistLocal([r,...recipes.filter(x=>x.id!==r.id)]);}
async function remove(r){if(busy||!confirm('Opravdu smazat recept „'+r.title+'“?'))return;busy=true;try{await persistLocal(recipes.filter(x=>x.id!==r.id));$('detail').close();}catch(e){alert('Smazání se nezdařilo: '+e.message);}finally{busy=false;}}
function filterNumber(id){const input=$(id);if(!input||input.value.trim()===''||!Number.isFinite(input.valueAsNumber)||input.valueAsNumber<0)return null;return input.valueAsNumber;}
function filterTerms(value){return [...new Set(normalize(value).split(/[,;\n]+/).map(x=>x.trim().replace(/\s+/g,' ')).filter(Boolean))];}
function currentFilters(){return {minKcal:filterNumber('minKcal'),maxKcal:filterNumber('maxKcal'),minProtein:filterNumber('minProtein'),maxProtein:filterNumber('maxProtein'),include:filterTerms($('includeIngredients')?.value||''),exclude:filterTerms($('excludeIngredients')?.value||''),mode:$('ingredientMode')?.value||'all',allowUnknown:!!$('allowUnknown')?.checked};}
function hasRange(lo,hi){return lo!==null||hi!==null;}
function matchesRange(value,lo,hi,allowUnknown){if(!hasRange(lo,hi))return true;if(value==null||!Number.isFinite(value))return allowUnknown;return (lo===null||value>=lo)&&(hi===null||value<=hi);}
function matchesFilters(r,f){if(!matchesRange(r.kcal,f.minKcal,f.maxKcal,f.allowUnknown)||!matchesRange(r.protein,f.minProtein,f.maxProtein,f.allowUnknown))return false;const ing=normalize(r.ingredients).replace(/\s+/g,' ');if(f.include.length&&(f.mode==='any'?!f.include.some(t=>ing.includes(t)):!f.include.every(t=>ing.includes(t))))return false;return !f.exclude.some(t=>ing.includes(t));}
function compareKnown(a,b,descending=false){if(a==null)return b==null?0:1;if(b==null)return -1;return descending?b-a:a-b;}
function render(){const q=normalize($('search').value).trim(),f=currentFilters();const invalid=(f.minKcal!==null&&f.maxKcal!==null&&f.minKcal>f.maxKcal)||(f.minProtein!==null&&f.maxProtein!==null&&f.minProtein>f.maxProtein);const active=[hasRange(f.minKcal,f.maxKcal),hasRange(f.minProtein,f.maxProtein),f.include.length>0,f.exclude.length>0].filter(Boolean).length;if($('filterBadge'))$('filterBadge').textContent=active?' ('+active+')':'';if($('filterError'))$('filterError').textContent=invalid?'Dolní hranice nesmí být vyšší než horní.':'';let list=invalid?[]:recipes.filter(r=>(category==='Všechny'||(category==='Oblíbené'?r.favorite:r.category===category))&&normalize([r.title,r.ingredients,r.tags,r.notes].join(' ')).includes(q)&&matchesFilters(r,f));const sort=$('sort').value;list.sort((a,b)=>sort==='name'?a.title.localeCompare(b.title,'cs'):sort==='rating'?b.rating-a.rating:sort==='time'?compareKnown(a.minutes,b.minutes):sort==='kcal'?compareKnown(a.kcal,b.kcal):sort==='protein'?compareKnown(a.protein,b.protein,true):b.updated.localeCompare(a.updated));$('categories').replaceChildren(...['Všechny','Oblíbené',...categories].map(c=>{const b=button(c,()=>{category=c;render();},c===category?'active':'');b.setAttribute('aria-pressed',String(c===category));return b;}));$('count').textContent=list.length+' / '+recipes.length+' receptů';const root=$('recipes');root.replaceChildren();if(!list.length){const empty=el('div',undefined,'empty');empty.append(el('h2',recipes.length?'Nic nenalezeno':'Tvoje kuchařka začíná tady'),el('p',recipes.length?'Zkus jinou kategorii, vyhledávání nebo uprav filtry.':'Ulož si první oblíbený recept.'));if(!recipes.length)empty.append(button('+ Přidat recept',()=>edit(),''));root.append(empty);return;}
for(const r of list){const card=el('article',undefined,'recipe');if(r.photo){const img=el('img',undefined,'cover');img.src=r.photo;img.alt=r.title;card.append(img);}else card.append(el('div',({Snídaně:'☕',Dezerty:'🍰',Polévky:'🥣',Pečivo:'🥐'})[r.category]||'🍴','cover placeholder'));const c=el('div',undefined,'recipeContent');c.append(el('span',r.category,'eyebrow'),el('h2',r.title),el('div',[r.minutes!=null?r.minutes+' min':'',r.kcal!=null?r.kcal+' kcal / porci':'',r.protein!=null?r.protein+' g bílkovin':''].filter(Boolean).join(' · '),'meta'),el('div','★'.repeat(r.rating)+(r.favorite?'  ♥':''),'eyebrow'),el('div',r.tags,'tags'));const actions=el('div',undefined,'actions');actions.append(button('Otevřít',()=>detail(r),''),button(r.favorite?'♥':'♡',async()=>{if(busy)return;busy=true;try{await put({...r,favorite:!r.favorite,updated:new Date().toISOString()});}catch(e){alert(e.message);}finally{busy=false;}}));c.append(actions);card.append(c);root.append(card);}}
function edit(r){editing=r||null;photo=r?.photo||'';form.reset();$('editorTitle').textContent=r?'Upravit recept':'Nový recept';$('editorError').textContent='';$('editCategory').replaceChildren(...categories.map(c=>{const o=el('option',c);o.value=c;return o;}));if(r)for(const k of ['title','category','servings','minutes','rating','kcal','protein','ingredients','steps','tags','notes'])form.elements[k].value=r[k]??'';form.elements.favorite.checked=!!r?.favorite;showPhoto();$('editor').showModal();}
function showPhoto(){$('photoPreview').hidden=!photo;if(photo)$('photoPreview').src=photo;else $('photoPreview').removeAttribute('src');}
$('photo').onchange=async()=>{const f=$('photo').files[0];if(!f)return;$('save').disabled=true;try{if(f.size>25000000)throw Error('Fotografie je příliš velká.');const url=URL.createObjectURL(f);try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(1,1000/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);photo=canvas.toDataURL('image/jpeg',.72);form.elements.removePhoto.checked=false;showPhoto();}finally{URL.revokeObjectURL(url);}}catch(e){$('editorError').textContent='Fotografii nelze načíst: '+e.message;}finally{$('save').disabled=false;}};
form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('save').disabled=true;$('editorError').textContent='';try{const raw=Object.fromEntries(new FormData(form));const r=validRecipe({...raw,id:editing?.id||crypto.randomUUID(),favorite:form.elements.favorite.checked,photo:form.elements.removePhoto.checked?'':photo,updated:new Date().toISOString()});await put(r);$('editor').close();}catch(e){$('editorError').textContent='Uložení se nezdařilo: '+e.message;}finally{busy=false;$('save').disabled=false;}};
function detail(r){$('detailTitle').textContent=r.title;const body=$('detailBody');body.replaceChildren();if(r.photo){const img=el('img',undefined,'detailPhoto');img.src=r.photo;img.alt=r.title;body.append(img);}body.append(el('p',[r.category,r.minutes!=null?r.minutes+' min':'',r.kcal!=null?r.kcal+' kcal / porci':'',r.protein!=null?r.protein+' g bílkovin / porci':'','★'.repeat(r.rating)].filter(Boolean).join(' · '),'meta'));const controls=el('div',undefined,'servingControls'), portions=el('input');portions.type='number';portions.min=1;portions.max=1000;portions.value=r.servings;portions.setAttribute('aria-label','Počet porcí');controls.append(el('span','Počet porcí'),portions);body.append(controls);const ing=el('section',undefined,'detailSection');body.append(ing);
function ingredients(){const ratio=Math.max(1,Math.min(1000,Number(portions.value)||r.servings))/r.servings;ing.replaceChildren(el('h3','Suroviny'));for(const line of r.ingredients.split('\n').filter(x=>x.trim())){const scaled=line.replace(/^(\d+(?:[.,]\d+)?)(?=\s|[a-zA-Z])/,m=>String(Math.round(Number(m.replace(',','.'))*ratio*100)/100).replace('.',','));const label=el('label',undefined,'checkline'),cb=el('input');cb.type='checkbox';label.append(cb,el('span',scaled));ing.append(label);}}
portions.onchange=ingredients;ingredients();const steps=el('section',undefined,'detailSection');steps.append(el('h3','Postup'));r.steps.split('\n').filter(x=>x.trim()).forEach((line,i)=>{const label=el('label',undefined,'checkline'),cb=el('input');cb.type='checkbox';label.append(cb,el('span',(i+1)+'. '+line));steps.append(label);});body.append(steps);if(r.notes)body.append(el('h3','Poznámky'),el('p',r.notes,'detailSection'));const actions=el('div',undefined,'actions');actions.append(button('Upravit',()=>{$('detail').close();edit(r);},''),button('Smazat',()=>remove(r)));body.append(actions);$('detail').showModal();}
$('add').onclick=()=>edit();$('search').oninput=render;$('sort').onchange=render;$('settings').onclick=()=>{$('accountError').textContent='';status();$('account').showModal();};document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('export').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({version:1,recipes},null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download='cookbook-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$('import').onchange=async()=>{const f=$('import').files[0];if(!f)return;if(busy){$('import').value='';return;}busy=true;try{if(f.size>100000000)throw Error('Soubor je příliš velký');const parsed=JSON.parse(await f.text()), incoming=Array.isArray(parsed)?parsed:parsed.recipes;if(!Array.isArray(incoming))throw Error('Neplatná záloha');const byId=new Map();for(const raw of incoming){const r=validRecipe(raw);if(!byId.has(r.id))byId.set(r.id,r);}const existing=new Set(recipes.map(r=>r.id));const fresh=[...byId.values()].filter(r=>!existing.has(r.id));let count=0;const next=recipes.map(r=>{const added=byId.get(r.id);if(!r.photo&&added?.photo){count++;return {...r,photo:added.photo,updated:new Date().toISOString()};}return r;});if(!fresh.length&&!count){$('accountError').textContent='Sbírka již obsahuje všechny recepty a dostupné fotografie.';return;}if(!confirm('Přidat '+fresh.length+' nových receptů a doplnit '+count+' chybějících fotografií? Stávající recepty a vlastní fotografie zůstanou zachovány.'))return;await persistLocal([...next,...fresh]);$('accountError').textContent='Přidáno '+fresh.length+' receptů, doplněno '+count+' fotografií.';}catch(e){$('accountError').textContent='Import se nezdařil: '+e.message;}finally{busy=false;$('import').value='';}};

const encoder=new TextEncoder(), decoder=new TextDecoder();
function gitMessage(t){$('accountError').textContent=t;}
async function gitContext(token){const base='https://api.github.com/repos/ivonanozarova-hash/Cookbook-data';async function api(path,method='GET',body){const r=await fetch(base+path,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',redirect:'error'});if(!r.ok){let msg='HTTP '+r.status;try{const e=await r.json();msg+=': '+e.message;}catch{}throw Error(msg);}return r.json();}
const repo=await api('');if(repo.private!==true||repo.full_name.toLowerCase()!=='ivonanozarova-hash/cookbook-data')throw Error('Zálohovací repozitář musí být soukromý Cookbook-data.');const branch=repo.default_branch;const ref=await api('/git/ref/heads/'+encodeURIComponent(branch));const head=ref.object.sha;const commit=await api('/git/commits/'+head);const root=await api('/git/trees/'+commit.tree.sha);if(root.truncated)throw Error('Příliš velký repozitář.');const entry=root.tree.find(x=>x.path==='backup');if(entry&&entry.type!=='tree')throw Error('Cesta backup není složka.');const previous=entry?await api('/git/trees/'+entry.sha):null;if(previous?.truncated)throw Error('Příliš velká záloha.');return {api,branch,head,root:commit.tree.sha,entry,previous};}
async function blobText(api,sha){const b=await api('/git/blobs/'+sha);if(b.encoding!=='base64')throw Error('Nepodporovaný formát zálohy.');return decoder.decode(Uint8Array.from(atob(b.content.replace(/\s/g,'')),c=>c.charCodeAt(0)));}
async function gitHash(content){const b=encoder.encode(content),h=encoder.encode('blob '+b.length+'\0'),all=new Uint8Array(h.length+b.length);all.set(h);all.set(b,h.length);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',all)),n=>n.toString(16).padStart(2,'0')).join('');}
async function backup(g,merged=null){const {api,branch,head,root,entry,previous}=g;if(!merged&&!confirm('Uložit aktuální sbírku ('+recipes.length+' receptů) jako novou zálohu? Starší verze zůstane v historii GitHubu. Pokud máte novější recepty v jiném zařízení, nejprve je exportujte nebo obnovte.'))return;const old=new Set((previous?.tree||[]).filter(x=>x.type==='blob').map(x=>x.sha));const entries=[];const snapshot=(merged||recipes).slice().sort((a,b)=>a.id.localeCompare(b.id));const files=[...snapshot.map(r=>({path:r.id+'.json',content:JSON.stringify(r)})),{path:'manifest.json',content:JSON.stringify({version:1,ids:snapshot.map(r=>r.id)})}];let i=0;for(const f of files){gitMessage('Připravuji zálohu '+(++i)+' / '+files.length);const sha=await gitHash(f.content);if(!old.has(sha)){const b=await api('/git/blobs','POST',{content:f.content,encoding:'utf-8'});if(b.sha!==sha)throw Error('Nesouhlasí kontrolní součet souboru.');}entries.push({path:f.path,mode:'100644',type:'blob',sha});}
const tree=await api('/git/trees','POST',{tree:entries});if(entry?.sha===tree.sha){gitMessage('Záloha je již aktuální.');return;}const next=await api('/git/trees','POST',{base_tree:root,tree:[{path:'backup',mode:'040000',type:'tree',sha:tree.sha}]});const c=await api('/git/commits','POST',{message:'Cookbook backup '+new Date().toISOString(),tree:next.sha,parents:[head]});await api('/git/refs/heads/'+encodeURIComponent(branch),'PATCH',{sha:c.sha,force:false});gitMessage('Záloha dokončena: '+snapshot.length+' receptů.');}

const syncKey='cookbook.sync.v7',tokenKey='cookbook.token.v7';
let activeToken='',syncTimer=null,autoRunning=false,initializing=true;
function readSetting(k){try{return localStorage.getItem(k)||'';}catch{return '';}}
function setSetting(k,v){if(v)localStorage.setItem(k,v);else localStorage.removeItem(k);}
function syncStatus(t){$('status').textContent=t;gitMessage(t);}
function scheduleSync(delay=1800){if(!activeToken||initializing||autoRunning)return;clearTimeout(syncTimer);syncTimer=setTimeout(()=>runAuto(),delay);}
function fingerprint(r){return gitHash(JSON.stringify(r));}
async function hashes(list){return Object.fromEntries(await Promise.all(list.map(async r=>[r.id,await fingerprint(r)])));}
function planSync(local,remote,base,lh,rh){
 const l=new Map(local.map(r=>[r.id,r])),r=new Map(remote.map(r=>[r.id,r])),out=[],conflicts=[];
 for(const id of new Set([...l.keys(),...r.keys(),...Object.keys(base)])){
  const a=l.get(id),b=r.get(id),old=base[id];
  if(a&&b){
   if(lh[id]===rh[id])out.push(a);
   else if(old&&lh[id]===old)out.push(b);
   else if(old&&rh[id]===old)out.push(a);
   else if(JSON.stringify({...a,photo:'',updated:''})===JSON.stringify({...b,photo:'',updated:''})&&(!a.photo||!b.photo))out.push(a.photo?a:b);
   else conflicts.push((a||b).title);
  }else if(a||b){
   if(old)conflicts.push((a||b).title+' (chybí v jedné sbírce)');
   else out.push(a||b);
  }
 }
 return {out,conflicts};
}
async function runAuto(){
 if(!activeToken||initializing||autoRunning)return;
 if(busy||$('editor').open||$('detail').open){scheduleSync(3000);return;}
 if(!navigator.onLine){syncStatus('Offline – změny jsou místní');return;}
 autoRunning=true;busy=true;
 $('githubBackup').disabled=$('githubRestore').disabled=true;
 try{
  syncStatus('Synchronizuji…');
  const g=await gitContext(activeToken),local=recipes.slice(),remote=await readRemote(g);
  const base=JSON.parse(readSetting(syncKey)||'{}');
  const lh=await hashes(local),rh=await hashes(remote),p=planSync(local,remote,base,lh,rh);
  if(p.conflicts.length){syncStatus('Pozor: rozdílné verze / smazání: '+p.conflicts.slice(0,5).join(', ')+'. Automatický zápis zastaven.');return;}
  if(JSON.stringify(await readDB())!==JSON.stringify(local))throw Error('Místní sbírka se změnila v jiném okně. Obnovte stránku.');
  await backup(g,p.out);
  if(JSON.stringify(await readDB())!==JSON.stringify(local))throw Error('Místní sbírka se změnila během synchronizace. Obnovte stránku.');
  await persistLocal(p.out);
  setSetting(syncKey,JSON.stringify(await hashes(p.out)));
  syncStatus('Synchronizováno · '+p.out.length+' receptů · '+new Date().toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'}));
 }catch(e){syncStatus('Synchronizace nedokončena: '+e.message+'; místní data zachována.');}
 finally{autoRunning=false;busy=false;$('githubBackup').disabled=$('githubRestore').disabled=false;}
}
function setupAuto(){
 const area=el('div');const remember=el('input');remember.type='checkbox';remember.id='rememberGitToken';
 const label=el('label',undefined,'inline');label.append(remember,document.createTextNode(' Zapamatovat token v tomto prohlížeči (pouze vlastní zařízení)'));
 const hint=el('p','Token je uložen v úložišti webu, nikoli v systémové klíčence. Použijte omezený token jen pro Cookbook-data. Bez zaškrtnutí platí připojení jen do zavření stránky.','muted');
 const connect=button('Zapnout automatickou synchronizaci',async()=>{
  const t=$('githubToken').value.trim()||activeToken;
  if(!t.startsWith('github_pat_')){gitMessage('Nejprve vložte GitHub token.');return;}
  if(remember.checked&&!confirm('Uložit přístupový token do úložiště tohoto prohlížeče? Kód webu k němu bude mít přístup. Pouze na vlastním zařízení.'))return;
  try{await gitContext(t);setSetting(tokenKey,remember.checked?t:'');activeToken=t;$('githubToken').value='';await runAuto();}catch(e){gitMessage('Připojení se nezdařilo: '+e.message);}
 },'');
 const disconnect=button('Odpojit a zapomenout token',()=>{activeToken='';clearTimeout(syncTimer);setSetting(tokenKey,'');remember.checked=false;$('githubToken').value='';syncStatus('Místní úložiště – odpojeno');});
 area.append(label,hint,connect,disconnect);$('githubToken').closest('label').after(area);
 activeToken=readSetting(tokenKey);remember.checked=!!activeToken;
 window.addEventListener('online',()=>scheduleSync(0));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleSync(500);});
 for(const id of ['editor','detail'])$(id).addEventListener('close',()=>scheduleSync());
 initializing=false;if(activeToken)scheduleSync(300);
}

async function readRemote(g){
 if(!g.previous)return [];
 const entries=new Map(g.previous.tree.filter(x=>x.type==='blob').map(x=>[x.path,x.sha]));
 if(!entries.has('manifest.json'))throw Error('Záloha nemá manifest.');
 const m=JSON.parse(await blobText(g.api,entries.get('manifest.json')));
 if(m.version!==1||!Array.isArray(m.ids)||new Set(m.ids).size!==m.ids.length)throw Error('Neplatný formát zálohy');
 const local=new Map(recipes.map(r=>[r.id,r])),loaded=[];
 for(const id of m.ids){
 if(typeof id!=='string'||!entries.has(id+'.json'))throw Error('Záloha není úplná.');
 gitMessage('Kontroluji '+(loaded.length+1)+' / '+m.ids.length);
 const cached=local.get(id),sha=entries.get(id+'.json');
 const r=cached&&await gitHash(JSON.stringify(cached))===sha?cached:validRecipe(JSON.parse(await blobText(g.api,sha)));
 if(r.id!==id)throw Error('Nesouhlasí ID receptu.');loaded.push(r);}
 return loaded;
}
function mergeCollections(local,remote){
 const result=new Map(local.map(r=>[r.id,r]));let added=0,photos=0;const conflicts=[];
 for(const r of remote){const l=result.get(r.id);if(!l){result.set(r.id,r);added++;continue;}
 const comparable=x=>JSON.stringify({...x,photo:'',updated:''});
 if(comparable(l)!==comparable(r)||(l.photo&&r.photo&&l.photo!==r.photo))conflicts.push(l.title);
 if(!l.photo&&r.photo){result.set(r.id,{...l,photo:r.photo});photos++;}
 }return {recipes:[...result.values()],added,photos,conflicts};
}
async function synchronize(g){
 const remote=await readRemote(g),m=mergeCollections(recipes,remote);
 if(m.conflicts.length&&!confirm('Rozdílné verze '+m.conflicts.length+' receptů: '+m.conflicts.slice(0,8).join(', ')+'. Zachovat místní verze a uložit je na GitHub? Původní vzdálené verze zůstanou v historii. Zrušit = bez změn.')){gitMessage('Synchronizace zrušena.');return;}
 if(!confirm('Sloučit sbírky na '+m.recipes.length+' receptů? Do tohoto zařízení přibude '+m.added+' receptů a '+m.photos+' fotografií. Smazání se mezi zařízeními nepřenáší.')){gitMessage('Synchronizace zrušena.');return;}
 await backup(g,m.recipes);
 await persistLocal(m.recipes);
 setSetting(syncKey,JSON.stringify(await hashes(m.recipes)));
 gitMessage('Synchronizováno: '+m.recipes.length+' receptů v tomto zařízení i na GitHubu.');
}
async function restore(g){
 if(!g.previous)throw Error('Zatím není vytvořena žádná záloha.');
 const m=mergeCollections(recipes,await readRemote(g));
 if(!confirm('Doplnit '+m.added+' receptů a '+m.photos+' fotografií? Místní recepty a hodnocení zůstanou zachovány.'))return;
 await persistLocal(m.recipes);gitMessage('Doplněno '+m.added+' receptů a '+m.photos+' fotografií.');
}
async function gitAction(fn){if(busy)return;const field=$('githubToken'),token=field.value.trim()||activeToken;if(!token.startsWith('github_pat_')){gitMessage('Vložte fine-grained token určený pouze pro Cookbook-data.');return;}busy=true;field.value='';$('githubBackup').disabled=$('githubRestore').disabled=true;try{gitMessage('Ověřuji soukromý repozitář…');await fn(await gitContext(token));}catch(e){gitMessage('Operace nedokončena: '+e.message+'. Místní recepty zůstávají zachovány.');}finally{busy=false;$('githubBackup').disabled=$('githubRestore').disabled=false;}}
$('githubBackup').onclick=()=>gitAction(synchronize);$('githubRestore').onclick=()=>gitAction(restore);
$('persist').onclick=async()=>{try{const ok=await navigator.storage?.persist?.();gitMessage(ok?'Prohlížeč povolil trvalejší úložiště. Zálohy jsou stále důležité.':'Prohlížeč trvalé úložiště nepotvrdil. Pravidelně zálohujte.');}catch(e){gitMessage(e.message);}};
async function init(){try{db=await openDB();const saved=await readDB();if(saved===undefined){const old=JSON.parse(localStorage.getItem(store)||'[]');if(!Array.isArray(old))throw Error('Neplatná původní data');await persistLocal(old.map(validRecipe));}else{recipes=saved.map(validRecipe);render();}status();busy=false;setupAuto();}catch(e){$('status').textContent='Úložiště nedostupné: '+e.message;alert('Kuchařku nelze načíst. Vaše původní data nebyla smazána.');}if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline cache:',e));}
for(const id of ['minKcal','maxKcal','minProtein','maxProtein','includeIngredients','excludeIngredients','ingredientMode','allowUnknown']){const field=$(id);if(field){field.addEventListener('input',render);field.addEventListener('change',render);}}
function resetFilters(){for(const id of ['minKcal','maxKcal','minProtein','maxProtein','includeIngredients','excludeIngredients'])if($(id))$(id).value='';if($('ingredientMode'))$('ingredientMode').value='all';if($('allowUnknown'))$('allowUnknown').checked=false;render();}
if($('resetFilters'))$('resetFilters').onclick=resetFilters;
if($('quickLight'))$('quickLight').onclick=()=>{resetFilters();$('maxKcal').value=400;render();};
if($('quickProtein'))$('quickProtein').onclick=()=>{resetFilters();$('minProtein').value=25;render();};
if($('quickBalanced'))$('quickBalanced').onclick=()=>{resetFilters();$('maxKcal').value=500;$('minProtein').value=25;render();};
init();