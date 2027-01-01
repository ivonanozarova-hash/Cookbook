// LAB versions are append-only. A missing sequence or rewind stops the copy.
const fingerprint=async row=>{
  const bytes=new TextEncoder().encode(JSON.stringify([row.seq,row.id,row.rev,row.body,row.saved]))
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
}
async function bindings(env){
  const {LAB_DB:source,LAB_ARCHIVE:target}=env
  if(env.COOKBOOK_ENV!=='lab'||env.DB||env.TEST_DB||!source||!target||source===target)
    throw Error('Invalid archive bindings')
  const marker=await source.prepare("SELECT environment FROM lab_settings").all()
  if(marker.results.length!==1||marker.results[0].environment!=='cookbook-lab-v1')
    throw Error('Invalid source')
  if(await target.prepare("SELECT 1 FROM sqlite_schema WHERE name IN ('versions','sessions','lab_settings')").first())
    throw Error('Archive must be isolated')
  return {source,target}
}
export async function archive(env){
  const {source,target}=await bindings(env)
  const {last,count}=await target.prepare('SELECT COALESCE(MAX(seq),0) last, COUNT(*) count FROM lab_archive_v1').first()
  const {end,total}=await source.prepare('SELECT COALESCE(MAX(rowid),0) AS end,COUNT(*) total FROM versions').first()
  if(end!==total||last!==count||last>end||!end)throw Error('Missing or incomplete history')
  if(last){
    const row=await source.prepare('SELECT rowid seq,id,rev,body,saved FROM versions WHERE rowid=?').bind(last).first()
    const old=await target.prepare('SELECT * FROM lab_archive_v1 WHERE seq=?').bind(last).first()
    if(await fingerprint(row)!==old.digest||await fingerprint(old)!==old.digest)
      throw Error('History mismatch')
  }
  if(last===end && await target.prepare('SELECT 1 FROM lab_complete_v1 WHERE through_seq=?').bind(end).first())return 0
  // Bound memory and subrequests. Even a large individual photo can advance.
  const sizes=await source.prepare('SELECT length(CAST(body AS BLOB)) n FROM versions WHERE rowid>? AND rowid<=? ORDER BY rowid LIMIT 12').bind(last,end).all()
  let bytes=0,n=0
  for(const size of sizes.results){
    bytes+=size.n??0
    if(n && bytes>500000)break
    n++
  }
  const until=last+n
  if(n){
    const rows=await source.prepare('SELECT rowid seq,id,rev,body,saved FROM versions WHERE rowid>? AND rowid<=? ORDER BY rowid').bind(last,until).all()
    if(rows.results.length!==n)throw Error('Incomplete source read')
    const statements=[]
    for(const row of rows.results){
      if(row.seq!==last+statements.length+1)throw Error('History gap')
      statements.push(target.prepare('INSERT INTO lab_archive_v1 VALUES (?,?,?,?,?,?)')
        .bind(row.seq,row.id,row.rev,row.body,row.saved,await fingerprint(row)))
    }
    await target.batch(statements)
    const saved=await target.prepare('SELECT * FROM lab_archive_v1 WHERE seq>? AND seq<=? ORDER BY seq').bind(last,until).all()
    if(saved.results.length!==n)throw Error('Incomplete backup')
    for(const row of saved.results)if(await fingerprint(row)!==row.digest)throw Error('Backup mismatch')
  }
  if(until===end){
    const {active}=await source.prepare('SELECT COUNT(*) active FROM versions v WHERE rowid<=? AND body IS NOT NULL AND rev=(SELECT MAX(rev) FROM versions WHERE id=v.id AND rowid<=?)').bind(end,end).first()
    await target.prepare('INSERT INTO lab_complete_v1(through_seq,recipe_count) VALUES(?,?) ON CONFLICT DO NOTHING').bind(end,active).run()
  }
  return n
}

// Separate checkpoint: each inventory revision is an atomic, replayable command.
export async function archiveInventory(env){
  const {source,target}=await bindings(env)
  if(!await source.prepare("SELECT 1 FROM sqlite_schema WHERE name='inventory_events'").first())return 0
  const head=async db=>db.prepare('SELECT coalesce(max(rev),0) rev,count(*) n FROM inventory_events').first()
  const src=await head(source),dst=await head(target)
  if(src.rev!==src.n||dst.rev!==dst.n||dst.rev>src.rev)throw Error('Missing inventory events')
  const rows=async (db,start,end)=>(await db.prepare(
    'SELECT rev,operation,created,body FROM inventory_events WHERE rev BETWEEN ? AND ? ORDER BY rev'
  ).bind(start,end).all()).results
  const verify=async (expected,start,end)=>{
    const actual=await rows(target,start,end)
    if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Inventory mismatch')
  }
  if(dst.rev)await verify(await rows(source,dst.rev,dst.rev),dst.rev,dst.rev)
  if(dst.rev===src.rev)return 0
  const end=Math.min(src.rev,dst.rev+3)
  const next=await rows(source,dst.rev+1,end)
  if(next.length!==end-dst.rev)throw Error('Incomplete inventory')
  await target.batch(next.map(r=>target.prepare(
    'INSERT INTO inventory_events(rev,operation,created,body) VALUES(?,?,?,?)'
  ).bind(r.rev,r.operation,r.created,r.body)))
  await verify(next,dst.rev+1,end)
  return next.length
}
