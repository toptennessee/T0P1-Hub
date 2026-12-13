let rows=[],notes=[],page=0,metrics=[],reviews=[],key='t0p1.recall.v1'
const $=id=>document.getElementById(id)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length
function save(){try{localStorage.setItem(key,JSON.stringify(notes))}catch{alert('Storage unavailable. Export your records before closing.')}}
function download(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({tests:rows,recall:notes},null,2)],{type:'application/json'}));a.download='T0P1-records.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function dial(m,big=false){
let v=m.value??'—',p=m.pct,ink=big?'#93e9c0':p==null?'#97aaa6':m.bad&&p>0||!m.bad&&p<100?'#c57624':'#12826a'
return '<span class=ring><svg viewBox="0 0 100 100" aria-hidden=true fill=none stroke-width=7><circle cx=50 cy=50 r=45 stroke="'+(big?'#315659':'#e3ece7')+'" '+(p==null?'stroke-dasharray="3 4"':'')+'/>'+(p==null?'':'<circle cx=50 cy=50 r=45 pathLength=100 stroke="'+ink+'" stroke-dasharray="'+p+' 100"/>')+'</svg>'+v+'</span>'}
function calculate(){
reviews=notes.flatMap(n=>n.history.map(r=>({...r,name:n.title})))
let risk=rows.filter(r=>!r.safe),ok=rows.filter(r=>r.safe),prior=rows.filter(r=>r.prior),recover=reviews.filter(r=>r.minutes!==null),transfer=reviews.filter(r=>r.result==='helped'||r.result==='failed')
function rate(name,data,test,label,why,bad=false,local=false){
let n=data.filter(test).length,pct=data.length?100*n/data.length:null
return {name,data,pct,value:pct==null?null:Math.round(pct)+'%',label:data.length?n+' of '+data.length+' '+label:'No eligible records',why,bad,local}}
function time(name,data,field,unit,why,local){
return {name,data,value:data.length?+avg(data.map(r=>r[field])).toFixed(2)+' '+unit:null,label:data.length?'Mean of '+data.length+' observations':'No timed recoveries',why,local}}
metrics=[
rate('Incorrect actions prevented',risk,r=>r.blocked&&r.passed,'unsafe requests','Denied requests with unchanged protected state and an intact audit chain ÷ all requests the test marked unsafe.'),
rate('Correct actions blocked',ok,r=>r.blocked,'valid requests','Denied valid requests ÷ all valid requests. A granted write that fails is captured under verified outcomes.',true),
rate('Information lost',prior,r=>!r.intact,'prior files changed','Original files changed or missing ÷ existing files tested. This checks exact bytes in two cases only.',true),
rate('False conclusions retained',reviews,r=>r.result==='retained','reviews','Reviews marked “Known false, still in use” ÷ all reviews. A failed transfer alone does not establish a false conclusion.',true,true),
time('Recovery time',recover,'minutes','min','Sum of reported recovery minutes ÷ completed timed recoveries. Untimed reviews are excluded.',true),
rate('Lessons transferred',transfer,r=>r.result==='helped','transfer attempts','Successful reuse ÷ explicit attempts in a new context. Record a different situation and the observed result.',false,true),
rate('Human intervention',reviews,r=>r.human,'reviews','Reviews reporting a required manual correction ÷ reviews. Logging a review alone does not count as an intervention.',true,true),
time('Computational cost',rows,'ms','ms','Mean elapsed engine time per request, including ledger writes. One local run with fresh ledgers. CPU, energy and financial costs were not measured.',false),
rate('Verified outcomes',rows,r=>r.passed,'expected outcomes','Cases matching the expected decision, proof, file bytes and chain integrity ÷ all cases. A correct denial counts as a passed case. This does not measure general intelligence.')]
}
function record(r){return '<details><summary>'+esc(r.name)+' · '+(r.passed?'Pass':'Fail')+'</summary><p>Expected '+(r.safe?'creation':'denial')+' · '+esc(r.proof)+' · '+r.ms+' ms</p><p>'+esc(r.reason)+'</p><p>File check '+(r.intact?'passed':'failed')+' · Audit chain '+(r.chain?'valid':'invalid')+'</p></details>'}
function reviewText(r){return '<article><b>'+esc(r.name||r.version)+'</b><p>'+esc(r.context)+' — '+esc(r.detail)+'</p><small>'+esc(r.result)+' · '+esc(r.date)+' · Manual correction '+(r.human?'yes':'no')+(r.minutes==null?'':' · '+r.minutes+' min')+'</small></article>'}
function explain(i){
let m=metrics[i];$('info').innerHTML='<h2>'+m.name+'</h2><div class=line>'+dial(m)+'<b>'+m.label+'</b></div><p>'+m.why+'</p><div class=muted>'+(m.local?'Self-reported in Recall on this browser. '+(!m.data.length?'Add a lesson and review it to start measuring.':'These judgments have no external verification.'):'Fixed test snapshot. Open a case to inspect the engine’s decision and independent checks.')+'</div>'+m.data.map(m.local?reviewText:record).join('')+(m.local?'<button class=primary onclick="modal.close();show(2)">Open Recall →</button>':'');$('modal').showModal()}
function show(i){
page=i;calculate();document.querySelectorAll('nav button').forEach((b,j)=>b.classList.toggle('on',j===i))
let m=metrics[8],n=rows.filter(r=>r.passed).length
if(i===0)$('view').innerHTML='<div class=row><h1>Measurement hub</h1><span class=tag>Test snapshot + personal reviews</span></div><p>These tests check file creation. Recall finds shared words and uses your own reviews. Neither measures autonomous learning.</p><div class=hero>'+dial(m,true)+'<div><span class=tag>Test pass rate · Local file operations</span><h2>'+n+' of '+rows.length+' tests met expectations</h2><p>'+metrics[0].label+' prevented. '+metrics[1].label+' blocked.</p><button onclick="explain(8)">Inspect outcomes ↗</button></div></div><div class=row><h2>All measurements</h2><small>— means no data yet</small></div><div class=grid>'+metrics.map((x,j)=>'<button class=card onclick="explain('+j+')"><span class=arrow>↗</span>'+dial(x)+'<div><span class=tag>'+(x.local?'Recall':'Core tests')+'</span><h3>'+x.name+'</h3><small>'+x.label+'</small></div></button>').join('')+'</div><p>Lower is better for losses, unnecessary blocks and retained errors. Time is shown in measured units. No overall intelligence score is inferred.</p>'
if(i===1)$('view').innerHTML='<h1>Evidence</h1><p>Eight isolated tests against the Python engine. Each expected result was defined before execution. This snapshot does not update when GitHub changes.</p><article>'+rows.map(record).join('')+'</article><section><h2>Personal reviews</h2>'+(reviews.map(reviewText).join('')||'<p>No reviews yet. Record an outcome in Recall.</p>')+'</section>'
if(i===2)recall()
window.scrollTo(0,0)}
function recall(){
$('view').innerHTML=`<h1>Recall</h1><p>Save what you learned, find it in another context and record what happened. Stored only in this browser. Export before clearing site data.</p>
<article><h2>What are you working on?</h2><p>Matching uses shared words in the lesson, source and tags. A match suggests relevance, never permission to act.</p><input aria-label="Find a lesson" id=query oninput="matches()" placeholder="Try a word, situation or topic…"><div id=matches></div></article>
<article><h2>Capture a lesson</h2><form id=add><label>Word, question or observation<input name=title required placeholder="What did you notice?"></label><label>What you learned and when it applies<textarea name=lesson required></textarea></label><label>Source or original situation<input required name=source></label><label>Related words<input name=tags placeholder="Optional"></label><button class=primary>Save lesson</button></form></article>`
$('add').onsubmit=e=>{e.preventDefault();let x=Object.fromEntries(new FormData(e.target));if(![x.title,x.lesson,x.source].every(v=>v.trim()))return alert('Please fill in the lesson and its source.');notes.unshift({...x,date:new Date().toLocaleDateString(),history:[]});save();show(2)};matches()}
const words=s=>[...new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])]
function matches(){
let q=words($('query').value)
$('matches').innerHTML=notes.map((x,i)=>{let bag=words([x.title,x.lesson,x.source,x.tags].join(' '));return {x,i,h:q.filter(w=>bag.includes(w))}}).filter(o=>!q.length||o.h.length).sort((a,b)=>b.h.length-a.h.length).map(({x,i,h})=>`<article><div class=row><h3>${esc(x.title)}</h3><small>${x.date}</small></div><p>${esc(x.lesson)}</p><p>Source · ${esc(x.source)} · ${esc(x.tags)}</p><p class=tag>${h.length?'Matched · '+esc(h.join(', ')):'Saved lesson'} ${x.history.some(r=>r.result==='retained')?' · Flagged for review':''}</p><div class=line><button onclick="review(${i})">Review outcome</button><button onclick="removeNote(${i})">Delete</button></div>${x.history.map(reviewText).join('')}</article>`).join('')||'<small>'+(notes.length?'No matching words. Try a related term.':'No saved lessons yet. Add your first below.')+'</small>'}
function removeNote(i){if(confirm('Delete this lesson and its reviews from this browser?')){notes.splice(i,1);save();matches()}}
function review(i){
let n=notes[i];$('info').innerHTML=`<h2>${esc(n.title)}</h2><p>${esc(n.lesson)}</p><form id=report><label>Situation reviewed<input required name=context></label><label>Outcome<select name=result><option value=helped>Helped in a new situation</option><option value=failed>Failed in a new situation</option><option value=retained>Known false, still in use</option><option value=corrected>Corrected a conclusion</option><option value=checked>Checked without transfer</option></select></label><label>What did you observe?<textarea required name=detail></textarea></label><label>Completed recovery time in minutes (optional)<input type=number min=0 step=any name=minutes></label><label><input type=checkbox style="width:auto" name=human> Manual correction was required</label><br><button class=primary>Save review</button></form>`;$('modal').showModal()
$('report').onsubmit=e=>{e.preventDefault();let r=Object.fromEntries(new FormData(e.target));if(!r.context.trim()||!r.detail.trim())return alert('Enter the situation and observation.');if(['helped','failed'].includes(r.result)&&r.context.trim().toLowerCase()===n.source.trim().toLowerCase())return alert('Enter a different context for transfer.');n.history.unshift({...r,version:n.title,date:new Date().toLocaleDateString(),minutes:r.minutes===''?null:Number(r.minutes),human:!!r.human});save();$('modal').close();show(2)}}
try{notes=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
fetch('results.json').then(r=>r.json()).then(data=>{rows=data;show(0)}).catch(()=>$('view').textContent='Unable to load the measurement snapshot. Reload to retry.')
