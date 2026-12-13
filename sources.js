let remaining=0,handle=null, audit=null, timer=null, runs=[], delay=0, reading=false, issue=''
function sources(){
 $('view').innerHTML=`<div class=intro><div><div class=tag>Sources · Read only</div><h1>${audit?'Review your records':'What would you like to check?'}</h1><p>Start with one file. Review possible matches before grouping anything.</p></div></div>
 ${recoveryPanel()}
 <section class=box><div class=line><button class=primary onclick="$('file').click()">${audit?'Replace table':'Open CSV or JSON'}</button><input hidden id=file type=file accept=".csv,.json" onchange="if(this.files[0])loadTable(this.files[0])"><button onclick="sampleTable()">Try four rows</button>${harvestSession?'<button onclick="showHarvest()">Resume grouped snapshot</button>':''}</div>
 <small>Table up to 2 MB · UTF-8 or marked UTF-16. For precise amounts or long IDs, use CSV or quoted JSON text. The original stays unchanged. New tables replace this preview. Comparison reports open separately.</small>
 ${intakeTools()}
 <details ${handle?'open':''}><summary>Link a file or check follow-ups</summary>
 <p>Use Deal ID, Status, Next follow up and optional Amount USD. Replace customer names with IDs. Dates use YYYY-MM-DD with optional HH:MM in local time.</p><button onclick="salesExample()">Try example quotes</button>
 ${window.showOpenFilePicker?'<button onclick="linkTable()">Link local file</button>':''}
  ${handle?`<label>Check for changes<select onchange="const n=Number(this.value);this.value=delay;if(n)plan('watch',n);else{schedule(0);sources()}">${[0,1,15,60].map(n=>'<option value="'+n+'" '+(delay===n?'selected':'')+'>'+(n?'Every '+n+' min':'Manual')+'</option>').join('')}</select></label><button onclick="refreshFile()">Check now</button> <button onclick="unlink()">Disconnect</button><p>${remaining} scheduled reads remaining. Only while this tab stays open. Background tabs may pause.</p>`:'<p>Import an updated export with the same filename to compare runs. Local file linking requires a compatible desktop browser.</p>'}
</details></section>
 <p role=status id=issue></p><div id=attention>${notice()}</div><div id=reportArea></div>`
 if(audit)renderAudit()
}
function unlink(){schedule(0);handle=null;if(page===5)sources()}
function schedule(n){clearInterval(timer);delay=n;remaining=n?12:0
 if(n&&handle)timer=setInterval(async()=>{
 if(reading)return
 const id=timer
 remaining--
 await refreshFile()
 if(timer===id&&remaining<=0){schedule(0);traceStep('Monitor','Stopped','Read limit reached');if(page===5)sources()}
 },n*60000)}
async function refreshFile(){if(!handle||reading)return;let h=handle;try{let f=await h.getFile();if(handle===h)await loadTable(f,h,false,'',true)}catch{if(handle!==h)return;holdSource('File access lost. Link the file again.');if(page===5)sources();else refreshNotice()}}
async function linkTable(){try{const [h]=await window.showOpenFilePicker({multiple:false});await loadTable(await h.getFile(),h)}catch(e){if(e.name!=='AbortError'){holdSource('Cannot link this file. Use the import control instead.');if(page===5)sources()}}}
function sampleTable(){loadTable(new File(['Task,Owner,Status\nReview notes,Jade, Open \nCheck source,,Pending\nReview notes,Jade, Open \nApprove changes,Sam,Done'],'Sample.csv'))}
function csvRows(s){
 let out=[],r=[],v='',quoted=false,closed=false
 for(let i=0;i<s.length;i++){
 let c=s[i]
 if(r.length>100||out.length>10001)throw Error('Table exceeds import limits.')
 if(quoted){if(c==='"'){if(s[i+1]==='"'){v+='"';i++}else{quoted=false;closed=true}}else v+=c;continue}
 if(closed&&!['\r','\n',','].includes(c))throw Error('Check CSV quotation marks.')
 if(c==='"'){if(v)throw Error('Unexpected quote in CSV.');quoted=true}
 else if(c===','||c==='\n'||c==='\r'){r.push(v);v='';closed=false;if(c!==','){out.push(r);r=[];if(c==='\r'&&s[i+1]==='\n')i++}}
 else v+=c
 }
 if(quoted)throw Error('Unclosed quotation mark.')
 if(v||r.length||closed)out.push([...r,v])
 return out
}
// Compare decimal values before and after JSON serialization without rounding the input.
function decimalKey(token){
 const [mantissa,exp='0']=token.toLowerCase().split('e')
 const [whole,frac='']=mantissa.replace(/^-/,'').split('.')
 const digits=(whole+frac).replace(/^0+/,'')
 if(!digits)return '0'
 const significant=digits.replace(/0+$/,'')
 return (token.startsWith('-')?'-':'')+significant+'e'+(Number(exp)-frac.length+digits.length-significant.length)
}
function checkedRecords(raw){
 // Capture tokens even in browsers without JSON reviver context.source.
 const tokens=raw.matchAll(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)
 for(const [token] of tokens){
 if(token.startsWith('"'))continue
 const v=Number(token)
 if(!Number.isFinite(v)||Object.is(v,-0)||(Number.isInteger(v)&&!Number.isSafeInteger(v))||decimalKey(token)!==decimalKey(String(v))){
 throw Error('A number would change during import. Keep the original and export that column as quoted text or CSV. No rounded preview was created.')
 }
 }
 return JSON.parse(raw)
}
function inspectTable(name,raw){
 let data,cols,absent
 if(/\.json$/i.test(name)){
 let objs=checkedRecords(raw)
 if(!Array.isArray(objs)||!objs.every(o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.values(o).every(v=>typeof v==='string'||typeof v==='boolean'||typeof v==='number'||v===null)))throw Error('Use flat JSON records with text, numbers, booleans or null. Export numeric identifiers as text to preserve precision.')
 const keys=raw.match(/"(?:[^"\\]|\\.)*"\s*:/g)||[]
 if(keys.length!==objs.reduce((sum,o)=>sum+Object.keys(o).length,0))throw Error('Repeated JSON field names would hide values. Use unique field names.')
 cols=[...new Set(objs.flatMap(Object.keys))]
 if(cols.length>100||objs.length>10000)throw Error('Limit is 100 columns and 10,000 records.')
 if(cols.length*objs.length>100000)throw Error('Use up to 100,000 cells.')
 absent=objs.map(o=>cols.flatMap((k,i)=>Object.hasOwn(o,k)?[]:[i]))
 data=objs.map(o=>cols.map(k=>Object.hasOwn(o,k)?o[k]:null))
 }else if(/\.csv$/i.test(name)){[cols,...data]=csvRows(raw);if(cols?.length===1&&/[;\t]/.test(cols[0]))throw Error('This may be a tab or semicolon export. Save as comma-separated CSV.')}
 else throw Error('Choose CSV or JSON.')
 if(data.length*(cols?.length||0)>100000)throw Error("Use a smaller table of up to 100,000 cells.")
 if(!cols?.length||!data.length||cols.some(k=>!k.trim())||new Set(cols).size!==cols.length||cols.length>100||data.length>10000||data.some(r=>r.length!==cols.length))throw Error('Use unique, named columns and equal row widths. Limit 100 columns and 10,000 records.')
 let gaps=[],dupes=[],changes=[],seen=new Map(),norm=data.map((r,i)=>{
 let id=JSON.stringify([r,absent?.[i]])
 if(seen.has(id))dupes.push([i+1,seen.get(id)]);else seen.set(id,i+1)
 return r.map((v,j)=>{let clean=typeof v==='string'?v.trim():v
 if(clean===''||clean==null)gaps.push([i+1,cols[j]])
 if(clean!==v)changes.push([i+1,cols[j],v,clean])
 return clean})
 })
 return {name,cols,data,norm,gaps,dupes,changes,raw,absent}
}
async function loadTable(file,h=null,sample=false,encoding='',refresh=false){
 if(reading)return;reading=true
 try{
 const meta=await decodeTable(file,encoding),raw=meta.raw
 if(refresh&&handle!==h)return
 if(/\.json$/i.test(file.name)&&raw.trimStart().startsWith('{')){
 const report=JSON.parse(raw)
 if(report?.provider&&Array.isArray(report.results)){openPilot(report);return}
 }
 if(h&&h===handle&&audit?.originalBase64===meta.originalBase64&&audit.name===file.name){issue='';traceStep('Audit','Reused','Source bytes unchanged.');return}
 const a={...inspectTable(file.name,raw),...meta}
 if(heldSource&&!confirm('Replace the paused preview of '+heldSource.audit.name+' with '+file.name+'? Originals stay unchanged.'))return
 retrySource=null;heldSource=null
 if(h!==handle||!h)schedule(0)
 handle=h
 if(audit?.name!==a.name||JSON.stringify(audit.cols)!==JSON.stringify(a.cols))runs=[]
 audit=a;sampleSalesActive=sample;issue='';traceStep('Audit','Read only',a.data.length+' rows inspected. No source writes.');runs.unshift({time:new Date().toLocaleString(),rows:a.data.length,gaps:a.gaps.length,duplicates:a.dupes.length,edits:a.changes.length});runs=runs.slice(0,30)
 }catch(e){if(refresh&&h!==handle)return;traceStep('Audit','Held','No file changes.');holdSource(file.name+' · '+(e instanceof SyntaxError?'Check JSON formatting.':e.message),file)}
 finally{reading=false;if(page===5)sources();else if(page===4){compose();refreshNotice()}else if(page===7)progressView();else remind()}
}
function renderAudit(){
 const a=audit
 const groups=[['Blank cells',a.gaps,'Check whether each field is required. No values invented.'],['Repeated rows',a.dupes,'Exact matches shown as row and first occurrence. All copies retained.'],['Proposed trims',a.changes,'Remove outer spaces only. Review before exporting.']]
 $('reportArea').innerHTML=`<section class=row><h2>${esc(a.name)} · ${a.data.length} rows</h2><small>${esc(a.codec)} · ${esc(runs[0].time)}</small></section>
 <article class=lead><h2>${a.dupes.length?'Review repeated rows':a.gaps.length?'Check missing values':'Compare related records'}</h2><p>${a.dupes.length} exact repeats · ${a.gaps.length} empty cells · ${a.changes.length} spacing edits suggested. All ${a.data.length} rows kept.</p><button class=primary onclick="startHarvest()">Review similar rows</button> <button onclick="openResult()">Compare two columns</button><p><small>Choose a field or add a second table. Compare differences and export a reversible grouping.</small></p></article>
 <details><summary>Inspect blank cells, repeats and spacing</summary><div class=grid>${groups.map(([title,items,desc])=>`<article><span class=tag>${title}</span><h1>${items.length}</h1><p>${desc}</p><details><summary>Inspect findings</summary>${items.slice(0,30).map(r=>'<p>Row '+r[0]+' · '+esc(JSON.stringify(r.slice(1)))+'</p>').join('')||'None'}${items.length>30?'First 30 shown. Export for all findings.':''}</details></article>`).join('')}</div>
 </details><details><summary>Preview table and export</summary><article><p>First 10 rows · Blank values and duplicates kept. Row numbers exclude headers.</p><div style="overflow:auto"><table style="text-align:left;border-spacing:16px;white-space:pre"><thead><tr>${a.cols.map(k=>'<th>'+esc(k)+'</th>').join('')}</tr></thead><tbody>${a.norm.slice(0,10).map(r=>'<tr>'+r.map(v=>'<td>'+(v==null||v===''?'—':esc(v))+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
 <div class=line><button class=primary onclick="exportAudit()">Export proposal + original ↓</button><button onclick="askAudit()">Ask about counts →</button><button onclick="audit=null;runs=[];issue='';unlink()">Clear preview</button></div><p><small>Ask copies only the counts into a draft. The export includes source data. Keep it private.</small></p></article></details>
 <details><summary>Count distinct IDs and check conflicting status</summary>${keyTools(a)}</details><details><summary>Organize a copy by exact values</summary><article><p>Group rows by a field. Original row numbers stay attached so you can reconstruct the table.</p><label>Group by<select id=groupColumn onchange="groupPreview()">${a.cols.map((name,i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('')}</select></label><button onclick="groupPreview()">Preview &amp; verify</button><div id=groupReport></div></article></details>
 <details><summary>Run history · This tab</summary>${runs.map(x=>'<p>'+esc(x.time)+' · '+x.rows+' rows · '+x.gaps+' blanks · '+x.duplicates+' repeats · '+x.edits+' trims</p>').join('')}</details>`
}
function askAudit(){let x=runs[0];inputText+='\nMy table has '+x.rows+' rows, '+x.gaps+' blank cells, '+x.duplicates+' repeated rows and '+x.edits+' possible whitespace edits. What should I check before changing anything?';show(4)}
function exportAudit(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({...audit,runs})],{type:'application/json'}));a.download='review-proposal.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}

// Counts declared identifiers only. Repeated IDs do not independently prove lineage.
function reconcile(rows,idCol,statusCol=-1,completed=''){
 const states=new Map()
 let missing=0
 for(const row of rows){
  const id=row[idCol]
  if(id==null||String(id).trim()===''){missing++;continue}
  if(!states.has(id))states.set(id,new Set())
  states.get(id).add(statusCol<0?'present':row[statusCol])
 }
 let matches=0,uncertain=0
 for(const values of states.values()){
  const state=[...values][0]
  if(values.size!==1||state==null||String(state).trim()==='')uncertain++
  else if(statusCol<0||String(state)===completed)matches++
 }
 return {matches,missing,uncertain,distinct:states.size}
}
function countKeys(){
 const id=Number($('idCol').value),state=Number($('stateCol').value),goal=$('doneValue').value
 if(state===id||state>=0&&!goal.trim())return $('counts').textContent='Choose a separate status field and enter the exact status to count.'
 const r=reconcile(audit.data,id,state,goal)
 $('counts').textContent=r.matches+(state<0?' distinct known IDs':' distinct IDs with status “'+goal+'”')+' across '+audit.data.length+' rows. '+r.missing+' rows lack IDs. '+r.uncertain+' IDs have missing or conflicting statuses. These are excluded pending review. A distinct ID alone cannot prove independent evidence.'
}
function keyTools(a){
 const choices=a.cols.map((x,i)=>'<option value="'+i+'">'+esc(x)+'</option>').join('')
 return `<article><h2>Count once per ID</h2><p>Choose the original observation ID to count sources, or a job ID and its current status to count completed work. Exact matches only.</p><div onchange="$('counts').textContent=''"><label>Identifier<select id=idCol>${choices}</select></label><label>Status field<select id=stateCol><option value="-1">All statuses</option>${choices}</select></label><label>Status to include (optional)<input id=doneValue placeholder="Done"></label></div><button onclick="countKeys()">Check distinct records</button><p id=counts role=status></p></article>`
}
