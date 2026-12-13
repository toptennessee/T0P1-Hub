// Experimental grouping of source references. A match is never an admission or a count of origins.
let harvestSession=null,heldSource=null,retrySource=null
function tableBytes(bytes){
 let s=''
 for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return btoa(s)
}
async function decodeTable(file,encoding=''){
 if(!file.size||file.size>2000000)throw Error('Choose a nonempty table up to 2 MB.')
 const b=new Uint8Array(await file.arrayBuffer())
 if(!/\.(csv|json)$/i.test(file.name)||b[0]===80&&b[1]===75||b[0]===37&&b[1]===80||b[0]===208&&b[1]===207)throw Error('For a document or Excel workbook choose Read a document. For a table export it as CSV or JSON.')
 const bom=b[0]===255&&b[1]===254?'utf-16le':b[0]===254&&b[1]===255?'utf-16be':b[0]===239&&b[1]===187&&b[2]===191?'utf-8':''
 const codec=bom||encoding||'utf-8'
 let raw
 try{raw=new TextDecoder(codec,{fatal:true}).decode(b)}catch{throw Error('Cannot read this as '+codec+'. Check the encoding or export a UTF-8 CSV.')}
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(raw))throw Error('Binary data or unsupported encoding. Check the file type and encoding.')
 if(encoding&&!bom&&!confirm('Read as '+codec+'? Check this preview for incorrect characters before continuing.\n\n'+raw.slice(0,400)))throw Error('Encoding not confirmed.')
 return {raw,codec,originalBase64:tableBytes(b)}
}
function holdSource(message,file){
 if(audit)heldSource={audit,runs,sampleSalesActive}
 audit=null;runs=[];sampleSalesActive=false;retrySource=file&&/\.(json|csv)$/i.test(file.name)?file:null
 schedule(0);handle=null;issue=message
}
function restoreSource(){
 if(!heldSource||reading)return
 ;({audit,runs,sampleSalesActive}=heldSource)
 heldSource=retrySource=null;issue='';sources()
}
function recoveryPanel(){
 if(!issue)return ''
 return `<article class=hold><b>No current table</b><p>${esc(issue)}</p>
 ${retrySource?'<label>Retry with a known encoding<select id=encoding><option value="windows-1252">Windows-1252</option><option value="utf-16le">UTF-16 LE</option><option value="utf-16be">UTF-16 BE</option></select></label> <button onclick="loadTable(retrySource,null,false,$(\'encoding\').value)">Check preview</button>':''}
 ${heldSource?'<p>The previous table is paused. Its results are excluded until you reopen it.</p><button id=restoreSource onclick="restoreSource()">Reopen '+esc(heldSource.audit.name)+'</button>':''}</article>`
}
function harvestKey(v){
 if(v==null||String(v).trim()==='')return null
 if(typeof v!=='string')return JSON.stringify([typeof v,v])
 const s=v.normalize('NFC').toLowerCase().trim().replace(/\s+/g,' ')
 // Sort words only in letter-only phrases. Preserve punctuation and numeric identifiers.
 return JSON.stringify(['text',/^[\p{L}]+(?: [\p{L}]+)+$/u.test(s)?s.split(' ').sort().join(' '):s])
}
function buildHarvest(tables,col){
 const cols=tables[0].cols
 if(!Number.isInteger(col)||!cols[col]||tables.some(t=>JSON.stringify(t.cols)!==JSON.stringify(cols)))throw Error('Use the same column names in the same order. No mapping was assumed.')
 const map=new Map(),unmatched=[]
 tables.forEach((t,source)=>t.data.forEach((cells,j)=>{
 const ref={source:source+1,row:j+1,cells:cells.slice(),absent:t.absent?.[j]||[]},key=harvestKey(cells[col])
 if(key===null){unmatched.push(ref);return}
 if(!map.has(key))map.set(key,[])
 map.get(key).push(ref)
 }))
 const crops=[]
 for(const rows of map.values()){
 if(rows.length<2){unmatched.push(...rows);continue}
 const differences=cols.filter((_,i)=>rows.some(r=>r.cells[i]!==rows[0].cells[i]||r.absent.includes(i)!==rows[0].absent.includes(i)))
 crops.push({rows,differences,decision:'pending'})
 }
 return {by:cols[col],crops,unmatched}
}
function verifyHarvest(tables,plan){
 try{
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const baseline=buildHarvest(tables,tables[0].cols.indexOf(plan.by))
 if(!equal(baseline.unmatched,plan.unmatched)||plan.crops.length!==baseline.crops.length)return false
 return baseline.crops.every((g,i)=>{
 const p=plan.crops[i]
 return ['pending','group','separate'].includes(p.decision)&&equal(p.rows,g.rows)&&equal(p.differences,g.differences)
 })
 }catch{return false}
}
function startHarvest(fromNotes=false){
 const t=fromNotes?{name:'Recall snapshot',raw:JSON.stringify(notes),cols:['Title','Lesson','Source','Gap','Answer','Review history','Standing'],data:notes.map(n=>[n.title,n.lesson,n.source,n.gap,n.answer,JSON.stringify(n.history),heldNote(n)?'Held from automatic use':'Unverified'])}:audit
 if(!t||!t.data.length)return
 if(harvestSession&&harvestSession.tables[0]===t)return showHarvest()
 if(harvestSession&&!confirm('Replace the current grouping review? Export first to keep its decisions.'))return
 harvestSession={tables:[t],fromNotes,col:0,index:0,events:[],plan:buildHarvest([t],0)}
 showHarvest()
}
function changeHarvest(s,tables,col){
 if(s!==harvestSession)return
 const plan=buildHarvest(tables,col)
 if(s.events.length&&!confirm('Changing the source or field starts a new review. Export first to keep decisions.'))return showHarvest()
 Object.assign(s,{tables,col,plan,index:0,events:[]});showHarvest()
}
function harvestExport(s){
 const copy=JSON.parse(JSON.stringify({version:1,scope:'Source snapshot only. No originals changed. Grouping does not verify identity.',sources:s.tables.map(t=>({name:t.name,columns:t.cols,original:t.raw,encoding:t.codec,originalBase64:t.originalBase64})),plan:s.plan,events:s.events}))
 if(!verifyHarvest(s.tables,copy.plan)||copy.sources.some((x,i)=>x.original!==s.tables[i].raw||x.originalBase64!==s.tables[i].originalBase64))throw Error('Reconstruction failed. Export held.')
 const decisions=copy.plan.crops.map(()=> 'pending')
 for(const event of copy.events){
 if(decisions[event.group-1]!==event.from)throw Error('Decision history mismatch.')
 decisions[event.group-1]=event.to
 }
 if(copy.plan.crops.some((g,i)=>g.decision!==decisions[i]))throw Error('Missing grouping decision.')
 for(const [i,src] of copy.sources.entries()){
 if(src.originalBase64){
 const decoded=new TextDecoder(src.encoding,{fatal:true}).decode(Uint8Array.from(atob(src.originalBase64),c=>c.charCodeAt(0)))
 if(decoded!==src.original||JSON.stringify(inspectTable(src.name,decoded).data)!==JSON.stringify(s.tables[i].data))throw Error('Source replay failed.')
 }
 }
 copy.view=combinedView(copy.plan,s.tables[0].cols)
 if(!checkCombined(copy.view,s.tables))throw Error('Combined view failed reconstruction.')
 return copy
}
function showHarvest(){
 const s=harvestSession,{plan,tables,index}=s,groups=plan.crops,g=groups[index],cols=tables[0].cols
 const total=tables.reduce((a,t)=>a+t.data.length,0)
 const ok=verifyHarvest(tables,plan)
 const linked=groups.filter(x=>x.decision==='group')
 $('info').innerHTML=`<div class=tag>Harvest · Snapshot review</div><h2>What belongs together?</h2>
 <p>${tables.map((t,i)=>esc((i+1)+' · '+t.name)).join(' / ')}</p>
 <label>Compare by <select id=matchField>${cols.map((c,i)=>'<option value="'+i+'">'+esc(c)+'</option>').join('')}</select></label>
 ${!s.fromNotes&&tables.length===1?'<details><summary>Compare a second table</summary><p>Same columns and order required. Both originals stay intact.</p><input type=file accept=".csv,.json" id=otherTable></details>':''}
 <p>${groups.length} possible groups · ${plan.unmatched.length} ungrouped rows · ${ok?total+' of '+total+' rows accounted for':'Verification failed'}</p>
 <small>Case, spacing and word order can suggest a match. A match says nothing about independent origins. Differences remain visible even when grouped.</small>
 ${g?`<article><b>Group ${index+1} of ${groups.length} · ${g.rows.length} entries</b><p>${g.differences.length?'Differences to check · '+esc(g.differences.join(', ')):'Identical displayed values. Check whether these are distinct events.'}</p>
 <div class=scroll><table><thead><tr><th>Source / row</th>${cols.map(c=>'<th>'+esc(c)+'</th>').join('')}</tr></thead><tbody>${g.rows.slice(0,50).map(r=>'<tr><th>'+r.source+' / '+r.row+'</th>'+r.cells.map((x,i)=>'<td>'+esc(r.absent.includes(i)?'missing':JSON.stringify(x))+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
 ${g.rows.length>50?'<p>Only 50 shown. Grouping held. Export the full review.</p>':''}
 <p>Decision · ${esc(g.decision)}</p><div class=line><button id=combine ${!ok||g.rows.length>50?'disabled':''}>Group references</button><button id=apart>Keep separate</button><button id=resetMatch>Undo decision</button></div></article>
 <div class=line><button id=prevMatch ${!index?'disabled':''}>Previous</button><button id=nextMatch ${index+1>=groups.length?'disabled':''}>Next</button></div>`:'<p>No matches on this field. Try another field or leave these entries separate.</p>'}
 <p>${groups.filter(x=>x.decision==='pending').length} pending · ${groups.filter(x=>x.decision==='group').length} grouped · ${groups.filter(x=>x.decision==='separate').length} separate</p>
 <p><b>Combined view · ${total-linked.reduce((n,x)=>n+x.rows.length-1,0)} entries</b> from ${total} source rows. ${linked.filter(x=>x.differences.length).length} linked groups keep alternative values.</p>
 <button class=primary id=saveHarvest ${ok?'':'disabled'}>Export review + originals</button> <button id=discardHarvest>Clear review</button><p><small>Private download includes all source data. Decisions last in this tab until cleared. The export links approved groups in a combined view. Source and row numbers start at 1. No rows are deleted or counted as independent evidence.</small></p><p role=status id=matchIssue></p>`
 if(!$('modal').open)$('modal').showModal()
 $('matchField').value=s.col
 $('matchField').onchange=e=>changeHarvest(s,tables,+e.target.value)
 if($('otherTable'))$('otherTable').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 const target=$('matchIssue')
 try{const meta=await decodeTable(file);if(target.isConnected&&$('modal').open)changeHarvest(s,[tables[0],{...inspectTable(file.name,meta.raw),...meta}],s.col)}
 catch(err){target.textContent=err.message+' The review still uses the first table only.'}
 }
 if(g){
 const decide=decision=>{recordCheck('Grouping',decision,'Only the snapshot view changed.');s.events.push({group:index+1,from:g.decision,to:decision,at:new Date().toISOString()});g.decision=decision;showHarvest()}
 $('combine').onclick=()=>decide('group');$('apart').onclick=()=>decide('separate');$('resetMatch').onclick=()=>decide('pending')
 $('prevMatch').onclick=()=>{s.index--;showHarvest()};$('nextMatch').onclick=()=>{s.index++;showHarvest()}
 }
 $('saveHarvest').onclick=()=>{try{downloadJSON(harvestExport(s),'group-review.json');recordCheck('Grouping','Export prepared','Verified original text, membership and combined view.');$('matchIssue').textContent='Reconstruction passed. Download requested.'}catch(e){$('matchIssue').textContent=e.message}}
 $('discardHarvest').onclick=()=>{if(confirm('Discard this review and its decisions?')){harvestSession=null;$('modal').close();show(page)}}
}
let importedReport=null
function pilotSummary(plain,guided){
 const rows=plain.flatMap(p=>{
 const match=guided.filter(g=>g.i===p.i)
 if(match.length!==1||plain.filter(x=>x.i===p.i).length!==1)return []
 const g=match[0]
 return [g,p].every(x=>!x.error&&typeof x.pass==='boolean'&&Number.isFinite(x.ms)&&x.ms>=0)&&p.question===g.question&&p.expected===g.expected&&p.a===g.a&&p.b===g.b?[[p,g]]:[]
 })
 if(!rows.length)return 'No complete matching pairs yet.'
 const score=k=>rows.filter(r=>r[k].pass).length
 const mean=k=>avg(rows.map(r=>r[k].ms))
 const diff=mean(1)-mean(0)
 return rows.length+' matched questions · Alone '+score(0)+'/'+rows.length+' in '+mean(0).toFixed(0)+' ms on average · Guided '+score(1)+'/'+rows.length+' in '+mean(1).toFixed(0)+' ms. '+(diff?'Guidance took '+Math.abs(diff).toFixed(0)+' ms '+(diff>0?'longer':'less')+(mean(0)?' ('+Math.abs(100*diff/mean(0)).toFixed(1)+'%)':'')+'.':'Mean times tied.')+' '+(score(0)===score(1)?'Same accuracy on these pairs. ':'')+'One run cannot establish a general advantage.'
}
function openPilot(r){
 if(typeof r?.provider!=='string'||!Array.isArray(r.results)||r.results.length>100||!r.results.every(x=>x&&Number.isInteger(x.i)&&typeof x.question==='string'&&typeof x.guided==='boolean'&&typeof x.pass==='boolean'))throw Error('Unrecognized comparison report.')
 importedReport=r
 const result=pilotSummary(r.results.filter(x=>!x.guided),r.results.filter(x=>x.guided))
 $('info').innerHTML='<div class=tag>Imported comparison · Reported results</div><h2>'+esc(r.provider)+'</h2><p>'+esc(result)+'</p><p>Uses the imported scores. Unmatched pairs and errors are excluded. No model ran and the current benchmark was not replaced.</p><button onclick="$(\'modal\').close();show(6)">Open Evaluate</button>'
 if(!$('modal').open)$('modal').showModal()
}
async function readPilot(file){
 if(!file)return
 try{const meta=await decodeTable(file);if(page!==6)return;openPilot(JSON.parse(meta.raw));lab()}
 catch(e){if($('pilotError'))$('pilotError').textContent=e.message}
}
// One entry for each explicitly grouped set. All other rows remain individual entries.
function combinedView(plan,cols){
 const entries=[]
 const single=r=>entries.push({kind:'original',refs:[[r.source,r.row]]})
 plan.unmatched.forEach(single)
 for(const group of plan.crops){
 if(group.decision!=='group'){group.rows.forEach(single);continue}
 const shared=[],variants=[]
 cols.forEach((field,i)=>{
 const choices=new Map()
 for(const r of group.rows){
 const value=r.absent?.includes(i)?{absent:true}:{value:r.cells[i]},key=JSON.stringify(value)
 if(!choices.has(key))choices.set(key,{...value,refs:[]})
 choices.get(key).refs.push([r.source,r.row])
 }
 if(choices.size===1)shared.push({field,...choices.values().next().value})
 else variants.push({field,alternatives:[...choices.values()]})
 })
 entries.push({kind:'linked',refs:group.rows.map(r=>[r.source,r.row]),shared,variants})
 }
 return entries
}
function checkCombined(view,tables){
 const seen=new Set()
 for(const entry of view){
 for(const [source,row] of entry.refs){
 const t=tables[source-1],id=source+'/'+row
 if(!t?.data[row-1]||seen.has(id))return false
 seen.add(id)
 if(entry.kind!=='linked')continue
 for(let i=0;i<t.cols.length;i++){
 const field=t.cols[i]
 const choices=[...entry.shared.filter(c=>c.field===field),...entry.variants.filter(c=>c.field===field).flatMap(c=>c.alternatives)]
 const matched=choices.filter(c=>c.refs.some(([s,r])=>s===source&&r===row))
 if(matched.length!==1||!!matched[0].absent!==!!t.absent?.[row-1]?.includes(i)||(!matched[0].absent&&matched[0].value!==t.data[row-1][i]))return false
 }
 }
 }
 return seen.size===tables.reduce((n,t)=>n+t.data.length,0)
}
