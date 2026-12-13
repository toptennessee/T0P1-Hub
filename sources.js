let handle=null, audit=null, timer=null, runs=[], delay=0, reading=false, issue=''
function sources(){
 $('view').innerHTML=`<div class=intro><div><div class=tag>T0P1 / Source audit</div><h1>What needs attention?</h1><p>Bring in a table. Find gaps, inspect changes and export a proposed cleanup.</p></div></div>
 <div class=desk><div class=box><h2>Choose a source</h2><p>Use a CSV export from a spreadsheet or Notion, or a JSON array of records. Up to 2 MB. Data stays in this tab.</p>
 <input id=file type=file accept=".csv,.json" aria-label="Import CSV or JSON" onchange="if(this.files[0])loadTable(this.files[0])">
 <div class=line>${window.showOpenFilePicker?'<button onclick="linkTable()">Link local file</button>':''}<button class=primary onclick="sampleTable()">Try sample data →</button></div>
 <p><small>Import replaces the current preview. Your original file is never edited.</small></p></div>
 <aside class=hint><span class=tag>Repeat checks</span><h2>${handle?'Linked · '+esc(handle.name):'Manual import'}</h2>
 ${handle?`<label>Check for changes<select onchange="schedule(Number(this.value))">${[0,1,15,60].map(n=>'<option value="'+n+'" '+(delay===n?'selected':'')+'>'+(n?'Every '+n+' min':'Manual')+'</option>').join('')}</select></label><button onclick="refreshFile()">Check now</button> <button onclick="unlink()">Disconnect</button><p>Only while this tab stays open. Background tabs may pause.</p>`:'<p>Import an updated export with the same filename to compare runs. Local file linking requires a compatible desktop browser.</p>'}
 <small>Direct account sync and offline schedules are unavailable.</small></aside></div>
 <p role=status id=issue>${esc(issue)}</p><div id=reportArea></div>`
 if(audit)renderAudit()
}
function unlink(){schedule(0);handle=null;if(page===5)sources()}
function schedule(n){clearInterval(timer);delay=n;if(n&&handle)timer=setInterval(refreshFile,n*60000)}
async function refreshFile(){if(!handle||reading)return;let h=handle;try{let f=await h.getFile();if(handle===h)await loadTable(f,h)}catch{schedule(0);issue='File access lost. Link the file again.';if(page===5)sources()}}
async function linkTable(){try{const [h]=await window.showOpenFilePicker({multiple:false});await loadTable(await h.getFile(),h)}catch(e){if(e.name!=='AbortError')$('issue').textContent='Cannot link this file. Use the import control instead.'}}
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
function inspectTable(name,raw){
 let data,cols
 if(/\.json$/i.test(name)){
 let objs=JSON.parse(raw,(k,v,ctx)=>{
 if(typeof v!=='number')return v
 if(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v)))throw Error('Export large numeric identifiers as text.')
 return v
 })
 if(!Array.isArray(objs)||!objs.every(o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.values(o).every(v=>typeof v==='string'||typeof v==='boolean'||typeof v==='number'||v===null)))throw Error('Use flat JSON records with text, numbers, booleans or null. Export numeric identifiers as text to preserve precision.')
 cols=[...new Set(objs.flatMap(Object.keys))]
 if(cols.length>100||objs.length>10000)throw Error('Limit is 100 columns and 10,000 records.')
 data=objs.map(o=>cols.map(k=>Object.hasOwn(o,k)?o[k]:null))
 }else if(/\.csv$/i.test(name)){[cols,...data]=csvRows(raw)}
 else throw Error('Choose CSV or JSON.')
 if(data.length*(cols?.length||0)>100000)throw Error("Use a smaller table of up to 100,000 cells.")
 if(!cols?.length||!data.length||cols.some(k=>!k.trim())||new Set(cols).size!==cols.length||cols.length>100||data.length>10000||data.some(r=>r.length!==cols.length))throw Error('Use unique, named columns and equal row widths. Limit 100 columns and 10,000 records.')
 let gaps=[],dupes=[],changes=[],seen=new Map(),norm=data.map((r,i)=>{
 let id=JSON.stringify(r)
 if(seen.has(id))dupes.push([i+1,seen.get(id)]);else seen.set(id,i+1)
 return r.map((v,j)=>{let clean=typeof v==='string'?v.trim():v
 if(clean===''||clean==null)gaps.push([i+1,cols[j]])
 if(clean!==v)changes.push([i+1,cols[j],v,clean])
 return clean})
 })
 return {name,cols,data,norm,gaps,dupes,changes,raw}
}
async function loadTable(file,h=null){
 if(reading)return;reading=true
 try{
 if(file.size>2000000)throw Error('Choose a file under 2 MB.')
 let raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
 let a=inspectTable(file.name,raw)
 if(h!==handle||!h)schedule(0)
 handle=h
 if(audit?.name!==a.name||JSON.stringify(audit.cols)!==JSON.stringify(a.cols))runs=[]
 audit=a;issue='';recordCheck('Audit','Read only',a.data.length+' rows inspected. No source writes.');runs.unshift({time:new Date().toLocaleString(),rows:a.data.length,gaps:a.gaps.length,duplicates:a.dupes.length,edits:a.changes.length});runs=runs.slice(0,30)
 }catch(e){recordCheck('Audit','Failed','No file changes.');issue='Import failed. '+(e instanceof SyntaxError?'Check JSON formatting.':e.message)+(audit?' Showing the previous successful audit.':'');if(h)schedule(0)}
 finally{reading=false;if(page===5)sources()}
}
function renderAudit(){
 const a=audit
 const groups=[['Blank cells',a.gaps,'Check whether each field is required. No values invented.'],['Repeated rows',a.dupes,'Exact matches shown as row and first occurrence. All copies retained.'],['Proposed trims',a.changes,'Remove outer spaces only. Review before exporting.']]
 $('reportArea').innerHTML=`<section class=row><h2>${esc(a.name)} · ${a.data.length} rows</h2><small>${esc(runs[0].time)}</small></section><div class=grid>${groups.map(([title,items,desc])=>`<article><span class=tag>${title}</span><h1>${items.length}</h1><p>${desc}</p><details><summary>Inspect findings</summary>${items.slice(0,30).map(r=>'<p>Row '+r[0]+' · '+esc(JSON.stringify(r.slice(1)))+'</p>').join('')||'None'}${items.length>30?'First 30 shown. Export for all findings.':''}</details></article>`).join('')}</div>
 <article><h2>Proposed table</h2><p>First 10 rows · Blank values and duplicates kept. Row numbers exclude headers.</p><div style="overflow:auto"><table style="text-align:left;border-spacing:16px;white-space:pre"><thead><tr>${a.cols.map(k=>'<th>'+esc(k)+'</th>').join('')}</tr></thead><tbody>${a.norm.slice(0,10).map(r=>'<tr>'+r.map(v=>'<td>'+(v==null||v===''?'—':esc(v))+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
 <div class=line><button class=primary onclick="exportAudit()">Export proposal + original ↓</button><button onclick="askAudit()">Ask about counts →</button><button onclick="audit=null;runs=[];issue='';unlink()">Clear preview</button></div><p><small>Ask copies only the counts into a draft. The export includes source data. Keep it private.</small></p></article>
 <article><h2>Organize a copy</h2><p>Group rows by a field. Original row numbers stay attached so you can reconstruct the table.</p><label>Group by<select id=groupColumn onchange="groupPreview()">${a.cols.map((name,i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('')}</select></label><button onclick="groupPreview()">Preview &amp; verify</button><div id=groupReport></div></article>
 <article><h3>Run history · This tab</h3>${runs.map(x=>'<p>'+esc(x.time)+' · '+x.rows+' rows · '+x.gaps+' blanks · '+x.duplicates+' repeats · '+x.edits+' trims</p>').join('')}</article>`
}
function askAudit(){let x=runs[0];inputText+='\nMy table has '+x.rows+' rows, '+x.gaps+' blank cells, '+x.duplicates+' repeated rows and '+x.edits+' possible whitespace edits. What should I check before changing anything?';show(4)}
function exportAudit(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({...audit,runs})],{type:'application/json'}));a.download='review-proposal.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
