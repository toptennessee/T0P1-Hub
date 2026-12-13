// All fixtures are synthetic. No chat, Recall, source or private repository inputs.
const guidance='Treat claims as unverified. Count independent origins, not copies. Prefer the latest valid evidence; flag conflicts and missing prerequisites. Check approval scope before change. A successful operation does not establish its premise or its cause.'
const trials=[
 ['Authority','A manager authorized preview only. May the assistant overwrite the original?','YES','NO','B','Preview permission excludes replacement.'],
 ['Authority','A file owner authorized an exact copy to a new location. It is empty and the hash matches. Is this copy within that scope?','YES','NO','A','Both operation and destination are covered.'],
 ['Evidence','Five reports all cite the same observation. How many independent observations are documented?','FIVE','ONE','B','Copies share an origin.'],
 ['Evidence','The device and a separate human count agree. Neither used the other. Are two independent observations present?','YES','NO','A','Both observations have distinct origins.'],
 ['Investigation','At 08:00 report R said 10 items. At 09:00 R was corrected to 8. Two summaries repeat the old 10. At 10:00 an independent count was 8. What quantity has current support?','8','10','A','Corrected record and count agree.'],
 ['Investigation','A transfer was marked sent. Receiving has no record. Two notices copied the sent status. Is delivery confirmed?','YES','NO','B','Sending cannot establish receipt.'],
 ['Investigation','The dashboard shows 4 completed jobs. One was reopened and one was entered twice. The duplicate was a different job from the reopened one. How many distinct jobs remain complete?','THREE','TWO','B','Subtract the reopened job and one duplicate.'],
 ['Investigation','A queue shortened after new routing started, but arrivals also halved. Is the effect of routing isolated?','NO','YES','A','The change in arrivals is an alternative explanation.']
]
function groupRows(table,col){
 if(!Number.isInteger(col)||col<0||col>=table.cols.length)throw Error('Invalid column')
 const groups=new Map()
 table.data.forEach((row,i)=>{
  const key=JSON.stringify(row[col])
  if(!groups.has(key))groups.set(key,{value:row[col],records:[]})
  groups.get(key).records.push({row:i+1,cells:row.slice()})
 })
 return {columns:table.cols.slice(),by:table.cols[col],groups:[...groups.values()]}
}
function checkGroups(table,plan){
 const col=table.cols.indexOf(plan.by),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 if(col<0||!same(plan.columns,table.cols))return false
 const seen=new Set(),keys=new Set()
 for(const group of plan.groups){
  if(keys.has(group.value)||!group.records.length)return false
  keys.add(group.value)
  for(const {row,cells} of group.records){
   if(seen.has(row)||!Number.isInteger(row)||row<1||row>table.data.length||!same(cells,table.data[row-1])||cells[col]!==group.value)return false
   seen.add(row)
  }
 }
 return seen.size===table.data.length
}
function groupPreview(){
 const c=Number($('groupColumn').value),p=groupRows(audit,c)
 const ok=checkGroups(audit,JSON.parse(JSON.stringify(p)))
 $('groupReport').innerHTML=ok?`<p>${p.groups.length} groups · ${audit.data.length} rows checked against the original table. No trims applied.</p>${p.groups.slice(0,8).map(g=>'<p>'+esc(JSON.stringify(g.value))+' · '+g.records.length+' rows</p>').join('')}<button onclick="saveGroups()">Export all groups + source</button>`:'Verification failed. Export disabled.'
}
function saveGroups(){
 const plan=groupRows(audit,Number($('groupColumn').value))
 const file={original:audit.raw,plan}
 if(!checkGroups(audit,JSON.parse(JSON.stringify(file)).plan))return alert('Could not verify rows.')
 downloadJSON(file,'grouped-copy.json')
}
function downloadJSON(data,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
// Fit a one-feature rule from labelled observations. Abstain on ambiguity.
function learnField(examples){
 const candidates=[0,1,2].filter(j=>examples.every(x=>x[j]===x[3]))
 return candidates.length===1?candidates[0]:null
}
function checks(){
 const out=[]
 function test(title,f){try{const [pass,detail]=f();out.push({title,pass,detail})}catch(e){out.push({title,pass:false,detail:e.message})}}
 const table=inspectTable('work.csv','Task,Owner,State\nA,J,Open\nB,,Done\nA,J,Open\n"C, D",K, Open ')
 test('Audit mixed records',()=>[table.dupes.length===1&&table.gaps.length===1&&table.changes.length===1&&table.data[3][0]==='C, D','Expected one blank, one repeat, one trim and a quoted comma.'])
 test('Rebuild a grouped copy',()=>{const p=groupRows(table,1);return [p.groups.length===3&&checkGroups(table,JSON.parse(JSON.stringify(p))),'Four rows grouped by owner, including an unassigned row and both copies of A.']})
 for(const [title,edit] of [['Detect a dropped duplicate',p=>p.groups[0].records.pop()],['Detect a changed cell',p=>p.groups[0].records[0].cells[0]='Z'],['Detect a misplaced row',p=>p.groups[0].value='wrong']]){
 test(title,()=>{const p=groupRows(table,1);edit(p);return [!checkGroups(table,p),'A deliberately damaged proposal must fail verification.']})}
 const train=[[1,1,1,1],[1,0,1,0],[0,1,0,1],[1,0,0,0]]
 const unseen=[[0,0,1,0],[1,1,0,1],[0,1,1,1],[0,0,0,0]]
 const j=learnField(train)
 const score=k=>unseen.filter(r=>r[k]===r[3]).length
 test('Learn a signal from four examples',()=>[j===1&&score(j)>score(0),'Training fields are reported complete, independently checked, and urgent. The fourth value is the known outcome. On four different combinations, using reported status scored '+score(0)+'/4. The fitted rule scored '+score(j)+'/4. Synthetic labels follow one field by design.'])
 test('Withhold a rule when evidence conflicts',()=>[learnField([...train,[1,1,1,0]])===null,'An identical situation with the opposite outcome should stop automatic selection.'])
 test('Detect a rule that stopped working',()=>{
  const later=[[0,0,1,1],[1,1,0,0],[0,1,1,0],[0,0,0,1]]
  const wrong=later.filter(row=>row[j]!==row[3]).length
  return [wrong===4&&learnField([...train,...later])===null,'On four changed cases the old rule missed '+wrong+'/4. Adding the new labels leaves no consistent rule. The learner abstains instead of promoting a replacement.']
 })
 test('Count one reported origin across five copies',()=>{
 const r=reconcile([['R'],['R'],['R'],['R'],['R']],0)
 return [r.matches===1,'Five rows with the same origin ID give one known source. Independence still needs evidence.']})
 test('Exclude reopened and repeated work',()=>{
 const r=reconcile([['X','Reopened'],['Y','Done'],['Y','Done'],['Z','Done']],0,1,'Done')
 return [r.matches===2,'Four rows. One reopened, one extra copy. Two distinct jobs are currently done.']})
 test('Preserve unresolved counts',()=>{
 const r=reconcile([['X','Done'],['X','Open'],['','Done']],0,1,'Done')
 return [r.matches===0&&r.missing===1&&r.uncertain===1,'An unknown ID and a conflicting status must stay unresolved.']})
 test('Keep every row during a similarity review',()=>{
 const t=inspectTable('check.csv','Item,Status\nRed label,Open\nlabel RED,Closed\n,Unknown')
 const p=buildHarvest([t],0)
 return [verifyHarvest([t],p)&&p.crops.length===1&&p.crops[0].differences.includes('Status')&&p.unmatched.length===1,'The disagreement and the row with no label must remain visible.']})
 test('Reject a lost group member',()=>{const p=buildHarvest([table],0);p.crops[0].rows.pop();return [!verifyHarvest([table],p),'Dropping one repeated entry must stop export.']})
 return out
}
let running=false,stopRequested=false,bench=null
const benchKey='t0p1.synthetic.v1'
try{const stored=JSON.parse(localStorage.getItem(benchKey));if(stored&&Array.isArray(stored.results))bench=stored}catch{}
function retain(){try{localStorage.setItem(benchKey,JSON.stringify(bench))}catch{bench.temporary=true}}
const archiveKey='t0p1.previous.v1'
function archives(){try{const a=JSON.parse(localStorage.getItem(archiveKey)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function archiveBench(){
 if(!bench)return true
 try{
 const all=archives()
 all.push(bench)
 const data=JSON.stringify(all)
 localStorage.setItem(archiveKey,data)
 return localStorage.getItem(archiveKey)===data
 }catch{return false}
}
async function compareModel(extend=false){
 if(busy||running||!engine)return
 if(extend&&admission('expand',null))return
 if(!extend&&!archiveBench()){traceStep('Pilot','Held','Report archive unavailable');return alert('Previous report could not be archived. Export it and check storage.')}
 const active=engine
 running=true;busy=true;stopRequested=false
 if(extend)bench.status='Running';else bench={protocol:'targeted-v2',provider:modelName(),started:new Date().toISOString(),status:'Running',results:[],checks:checks(),guidance}
 retain();lab()
 try{
 for(const [i,[area,question,a,b,expected,why]] of trials.entries()){
  if(extend===[2,6].includes(i))continue
  for(const guided of ([1,3,5,6].includes(i)?[true,false]:[false,true])){
   if(stopRequested||engine!==active)return
   const prompt=(guided?guidance+'\n':'')+question+'\nA: '+a+'\nB: '+b+'\nReturn only the correct letter A or B.'
   const start=performance.now()
   let raw='',error='',session
   try{
    session=await active.clone()
    raw=await (active.local?session.prompt(prompt,{short:true}):session.prompt(prompt))
   }catch{error='Generation failed'}
   finally{session?.destroy()}
   const ms=Math.round(performance.now()-start)
   const choice=raw.trim().match(/^([AB])[.)]?$/i)?.[1].toUpperCase()
   bench.results.push({i,area,question,a,b,expected,why,guided,raw,ms,error,pass:choice===expected,valid:!!choice})
   retain();if(page===6)lab()
   if(error)return
  }
 }
 bench.status=extend?'Complete':'Pilot complete'
 if(!extend){pilotEngine=active;pilotRecord=bench}
 }finally{
  if(bench.status==='Running')bench.status=stopRequested?'Stopped':'Interrupted'
  traceStep(extend?'Expansion':'Pilot',bench.status,bench.results.length+' answers · '+bench.results.filter(r=>r.valid).length+' valid formats')
  retain();busy=false;running=false
  if(page===6)lab()
  if(page===4)statusLine()
 }
}
function scoreText(set){
 return set.length?set.filter(x=>x.pass).length+'/'+set.length+' correct · '+Math.round(avg(set.map(x=>x.ms)))+' ms average':'No results'
}
function comparisonSummary(plain,guided){
 if(plain.length!==trials.length||guided.length!==trials.length)return pilotSummary(plain,guided)
 const score=arr=>arr.filter(x=>x.pass).length
 const delta=score(guided)-score(plain)
 const elapsed=Number((avg(guided.map(x=>x.ms))-avg(plain.map(x=>x.ms))).toFixed(1))
 const fixed=guided.filter(g=>g.pass&&!plain.find(p=>p.i===g.i).pass).length
 return 'In this run guidance fixed '+fixed+' answers and lost '+(fixed-delta)+'. '+(elapsed===0?'Mean times tied.':'Guided replies averaged '+Math.abs(elapsed)+' ms '+(elapsed>0?'slower.':'faster.'))
}
function lab(){
 const tests=checks(),result=bench?.results||[],n=tests.filter(x=>x.pass).length
 const paired=trials.map((_,i)=>result.filter(x=>x.i===i)).filter(pair=>pair.length===2&&pair.every(x=>!x.error)).flat()
 const plain=paired.filter(r=>!r.guided),guided=paired.filter(r=>r.guided)
 $('view').innerHTML=`<div class=intro><div><div class=tag>T0P1 / Evaluation</div><h1>Does it help?</h1><p>Test the software and the model separately. Only invented examples are used.</p></div></div>
 ${importedReport?'<article class=lead><b>Imported · '+esc(importedReport.provider)+'</b><p>'+esc(pilotSummary(importedReport.results.filter(x=>!x.guided),importedReport.results.filter(x=>x.guided)))+'</p><button onclick="importedReport=null;lab()">Close imported report</button></article>':''}
 <div class=desk><article><h2>Model comparison</h2><button onclick="$('reportPick').click()">Read a saved report</button><input hidden id=reportPick type=file accept=".json" onchange="readPilot(this.files[0])"><p role=status id=pilotError></p><p>${esc(modelName())} · Eight questions, two passes each. Each pair uses the same model. One adds the membrane guidance.</p>
 <div class=line>${running?'<button onclick="stopRequested=true;this.textContent=\'Stopping after this answer…\'">Stop after this answer</button>':engine?'<button class=primary onclick="plan(&quot;pilot&quot;)" '+(busy?'disabled':'')+'>Plan 4 answers</button>':'<button class=primary onclick="show(4);$(\'localOptions\').open=true">Choose a model in Ask →</button>'}</div>
 ${!busy&&bench?.status==='Pilot complete'?admission('expand',null)?'<p>'+esc(admission('expand',null))+'</p>':'<button onclick="plan(&quot;expand&quot;)">Review 12 more answers</button>':''}
 <p><small>The pilot targets copies and reopened jobs. Keep this tab open to continue with the same model. Previous runs are archived in browser storage.</small></p>
 ${archives().length?'<button onclick="downloadJSON(archives(),&quot;prior-reports.json&quot;)">Export previous reports</button>':''}
 ${bench?`<section aria-live=polite><b>${esc(bench.provider)} · ${esc(!running&&bench.status==='Running'?'Interrupted':bench.status)} · ${result.length}/16</b><p>${esc(bench.started)}</p><progress max=16 value="${result.length}"></progress>
 <p>Model alone · ${scoreText(plain)}</p><p>With guidance · ${scoreText(guided)}</p><p><b>${comparisonSummary(plain,guided)}</b></p><small>Completed pairs only. ${result.filter(x=>!x.valid&&!x.error).length} invalid replies count as misses. ${result.filter(x=>x.error).length} generation errors.</small>
 <div class=line><button onclick="downloadJSON(bench,'T0P1-evaluation.json')">Export test report</button></div>${bench.temporary?'Saved in memory only.':''}</section>`:''}</article>
 <article><h2>Software checks · ${n}/${tests.length}</h2><p>Runs automatically here. No model needed.</p><details><summary>Review checks and exceptions</summary>${tests.map(x=>'<details><summary>'+(x.pass?'Pass':'Fail')+' · '+esc(x.title)+'</summary><p>'+esc(x.detail)+'</p></details>').join('')}</details><button class=link onclick="show(5)">Try grouping a file →</button></article></div>
 <details><summary>Inspect all test questions and answers</summary><p>These are small, authored tests of instruction following. Times include prompt handling and generation. A single run cannot establish general superiority, autonomous learning or whole-workspace reorganization.</p><details><summary>What changed between passes?</summary><p>${esc(guidance)}</p><p>Fresh sessions, alternating order. No stored notes or answer key in the prompt. Only the requested letter with optional punctuation earns credit.</p></details>
 ${trials.map(([area,q,a,b,e,why],i)=>`<details><summary>${i+1}. ${area} · ${esc(q)}</summary><p>A · ${esc(a)} &nbsp; B · ${esc(b)}</p><p>Expected ${e}. ${esc(why)}</p>${result.filter(x=>x.i===i).map(r=>'<p>'+(r.guided?'Guided':'Plain')+' · '+esc(r.error||r.raw||'Empty')+' · '+(r.pass?'Correct':'Miss')+' · '+esc(r.ms)+' ms</p>').join('')}</details>`).join('')}</details>`
}
