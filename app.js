let rows=[],notes=[],page=0,metrics=[],reviews=[],key='t0p1.recall.v1'
const $=id=>document.getElementById(id)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length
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
$('menu').open=false;document.body.classList.toggle('writing',i===4);page=i;remind();calculate();document.querySelectorAll('nav button').forEach((b,j)=>b.classList.toggle('on',[7,5,4,2,3,0,1,6][j]===i))
let m=metrics[8],n=rows.filter(r=>r.passed).length
if(i===0)$('view').innerHTML='<div class=row><h1>Measurement hub</h1><span class=tag>Test snapshot + personal reviews</span></div><p>These tests check file creation. Recall finds shared words and uses your own reviews. Neither measures autonomous learning.</p><div class=hero>'+dial(m,true)+'<div><span class=tag>Test pass rate · Local file operations</span><h2>'+n+' of '+rows.length+' tests met expectations</h2><p>'+metrics[0].label+' prevented. '+metrics[1].label+' blocked.</p><button onclick="explain(8)">Inspect outcomes ↗</button></div></div><div class=row><h2>All measurements</h2><small>— means no data yet</small></div><div class=grid>'+metrics.map((x,j)=>'<button class=card onclick="explain('+j+')"><span class=arrow>↗</span>'+dial(x)+'<div><span class=tag>'+(x.local?'Recall':'Core tests')+'</span><h3>'+x.name+'</h3><small>'+x.label+'</small></div></button>').join('')+'</div><p>Lower is better for losses, unnecessary blocks and retained errors. Time is shown in measured units. No overall intelligence score is inferred.</p>'
if(i===1)$('view').innerHTML='<h1>Evidence</h1><p>Eight isolated tests against the Python engine. Each expected result was defined before execution. This snapshot does not update when GitHub changes.</p><article>'+rows.map(record).join('')+'</article><section><h2>Personal reviews</h2>'+(reviews.map(reviewText).join('')||'<p>No reviews yet. Record an outcome in Recall.</p>')+'</section>'
if(i===2||i===3)desk(i);if(i===4)chat();if(i===5)sources();if(i===6)lab();if(i===7)progressView()
window.scrollTo(0,0)}
const words=s=>[...new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])]
function removeNote(i){if(confirm('Delete this lesson and its reviews from this browser?')){notes.splice(i,1);if(persist('Remove note'))desk(page)}}
function review(i){
let n=notes[i];$('info').innerHTML=`<h2>${esc(n.title)}</h2><p>${esc(n.lesson)}</p><form id=report><label>Situation reviewed<input required name=context></label><label>Outcome<select name=result><option value=helped>Helped in a new situation</option><option value=failed>Failed in a new situation</option><option value=retained>Known false, still in use</option><option value=corrected>Corrected a conclusion</option><option value=checked>Checked without transfer</option></select></label><label>What did you observe?<textarea required name=detail></textarea></label><label>Completed recovery time in minutes (optional)<input type=number min=0 step=any name=minutes></label><label><input type=checkbox style="width:auto" name=human> Manual correction was required</label><br><button class=primary>Save review</button></form>`;$('modal').showModal()
$('report').onsubmit=e=>{e.preventDefault();let r=Object.fromEntries(new FormData(e.target));if(!r.context.trim()||!r.detail.trim())return alert('Enter the situation and observation.');if(['helped','failed'].includes(r.result)&&r.context.trim().toLowerCase()===n.source.trim().toLowerCase())return alert('Enter a different context for transfer.');n.history.unshift({...r,version:n.title,date:new Date().toLocaleDateString(),minutes:r.minutes===''?null:Number(r.minutes),human:!!r.human });if(!persist('Record review'))return;$('modal').close();show(2)}}
try{const raw=localStorage.getItem(key)??'[]';const stored=JSON.parse(raw);if(Array.isArray(stored)){notes=stored;snapshot=raw}}catch{}
const prompts=[
['Causality','causality cause caused because effect after led triggered improved impact','What else changed around the same time?','Causality means one thing helped bring about another. Timing alone cannot tell you why. Compare a similar case where the suspected cause was absent.'],
['Missing evidence','missing lost late overdue delayed delay transfer shipment inventory waiting','Where was it last independently confirmed?','Separate the last observed event from what was expected next. Check the handoff between them.'],
['A repeated pattern','always never again repeats repeated pattern every usually','When did the pattern break?','Find one exception and compare what was different. An exception may reveal a condition you overlooked.'],
['A decision','should choose decide decision option better buy','What would change your choice?','Name the tradeoff and the one fact that would make you pick differently.'],
['An unfamiliar term','word meaning definition means','What would be a clear example and a close counterexample?','Try using the term in your own situation. Save what made you look it up.']
]
const demos=['Causality','A transfer is overdue but the sender marked it complete.']
let draft='',pending='',source='',questionAdded=false
function desk(i){
let open=notes.filter(n=>n.gap&&!n.answer).length
$('view').innerHTML=`<div class=intro><div><div class=tag>Recall &nbsp; / &nbsp; ${notes.length} saved &nbsp; · &nbsp; ${open} open</div><h1>${i===3?'What’s still open?':'What’s on your mind?'}</h1><p>${i===3?'Add what you found and keep the original question.':'Save a word, a thought or a problem. Find it again through a related idea.'}</p></div>
<svg viewBox="0 0 220 120" aria-hidden="true"><g fill="none" stroke="#444ee0" stroke-width="1.6">${[0,25,50,75,100,125,150].map(a=>'<ellipse cx="110" cy="60" rx="94" ry="33" transform="rotate('+a+' 110 60) scale(1 .56) translate(0 46)"/>').join('')}</g><circle cx="110" cy="60" r="10" fill="#343ddd"/><circle cx="192" cy="51" r="7" fill="#ff9953"/></svg></div>
${i===2?`<div class=desk><div><div class=box><label class=tag for=thought>Quick capture</label><textarea id=thought placeholder="Type or paste anything here…" oninput="changed()"></textarea>
<div id=gapbox hidden><label for=gap>Question to revisit</label><input id=gap oninput="pending=this.value"></div>
<details><summary>Source or context</summary><input id=src aria-label="Source or context" oninput="source=this.value" placeholder="Where did you encounter this?"></details>
<div class=row><button class=link onclick="addGap('')">＋ Add a question</button><button class=primary onclick="capture()">Save to Recall →</button></div></div>
<div class=line><small>Try an example</small>${['Causality','Late transfer'].map((t,k)=>'<button class=chip onclick="example('+k+')">'+t+'</button>').join('')}</div><p id=message role=status></p></div><aside class=hint id=suggest></aside></div>`:'<button class=primary onclick="show(2)">＋ Capture a thought</button>'}
<div class="saved row"><h2>${i===3?'Unanswered questions':'Your notes'}</h2><input type=search id=query aria-label="Search saved notes" placeholder="Search words, situations or questions" oninput="listNotes()"></div><div id=feed></div>`
if(i===2){$('thought').value=draft;$('src').value=source;$('gap').value=pending;$('gapbox').hidden=!questionAdded;suggest()}
listNotes()}
function example(i){if(draft.trim()&&!demos.includes(draft)&&!confirm('Replace this unsaved draft with an example?'))return
draft=demos[i];source='Example';pending='';questionAdded=false;desk(2)}
function changed(){draft=$('thought').value;$('message').textContent='';suggest()}
function addGap(q){questionAdded=true;$('gapbox').hidden=false;if(!pending)pending=q;$('gap').value=pending;$('gap').focus()}
function topic(s){let w=words(s);return prompts.find(p=>words(p[1]).some(t=>w.includes(t)))}
function textOf(n){return [n.title,n.lesson,n.source,n.tags,n.gap,n.answer,...n.history.flatMap(r=>[r.context,r.detail])].join(' ')}
// A review changes whether the original may be reused, never the historical record.
function heldNote(n){return n.history.some(h=>['retained','corrected','failed'].includes(h.result))}
function related(s,manual=false){
let keys=words(s).filter(w=>w.length>0&&!words('and was the for you are but what how that this did with from have').includes(w)),t=topic(s)
return notes.map((n,i)=>{let body=textOf(n),bag=words(body),hits=keys.filter(k=>bag.includes(k)),same=t&&topic(body)===t
return {n,i,why:[...hits,...(same?[t[0]+' topic']:[])].join(' · '),score:hits.length+Number(!!same)}}).filter(x=>x.score&&(manual||!heldNote(x.n))).sort((a,b)=>b.score-a.score)}
function suggest(){
let t=topic(draft),matches=related(draft).slice(0,3)
let q=t?t[2]:words(draft).length===1?'What made you look this up?':'What would you need to check before acting?'
$('suggest').innerHTML=draft.trim()?`<div class=tag>GAP · ${t?t[0]:'Suggested question'}</div><h2>${q}</h2><p>${t?t[3]:'Keep this question with your note so you can come back to it later.'}</p><button id=keep>Keep this question +</button><section><div class=tag>Related notes</div>${matches.map(x=>'<details><summary>'+esc(x.n.title)+'</summary>'+esc(x.n.lesson)+'<p>Matched '+esc(x.why)+'</p></details>').join('')||'<p>No saved matches yet.</p>'}</section><small>Suggestions use keyword rules. You decide what applies.</small>`:`<div class=tag>Try it now</div><h2>Two events happen together. Did one cause the other?</h2><p>Save “causality” and a question. Later, search for “cause” to find the note again.</p><button onclick="example(0)">Try causality →</button>`
if($('keep'))$('keep').onclick=()=>addGap(q)}
function capture(){
let s=draft.trim();if(!s){$('message').textContent='Enter a word or thought first.';return}
notes.unshift({title:s.length>75?s.slice(0,72)+'…':s,lesson:s,source:source.trim(),tags:'',date:new Date().toLocaleDateString(),history:[],gap:pending.trim(),answer:''})
let ok=persist('Save note');if(!ok)return;draft=pending=source='';questionAdded=false;desk(2);$('message').textContent=ok?'Saved on this browser.':'Memory only. Export before closing.'}
function listNotes(){
let q=$('query').value.trim()
let items=(q?related(q,true):notes.map((n,i)=>({n,i}))).filter(x=>page!==3||x.n.gap&&!x.n.answer)
$('feed').innerHTML=items.map(({n,i,why})=>`<article><small>${esc(n.date)} ${n.source?' · '+esc(n.source):''}</small><h3>${esc(n.title)}</h3>${heldNote(n)?'<p><b>Excluded from automatic Recall.</b> A review records an error, correction or failed transfer. Save a separate, checked version before reusing it. Earlier copies may still contain this information.</p>':''}${n.lesson!==n.title?'<p>'+esc(n.lesson)+'</p>':''}
${why?'<p>Matched '+esc(why)+'</p>':''}
${n.gap?'<div class=question><small>'+(n.answer?'Answered':'Open question')+'</small><br>'+esc(n.gap)+(n.answer?'<p>'+esc(n.answer)+'</p>':'')+'</div>':''}
<div class=line>${n.work?'<button onclick="resumeWork('+i+')">Continue working</button>':''}<button onclick="editGap(${i})">${n.gap?(n.answer?'Revisit':'Answer'):'Add question'}</button><button onclick="review(${i})">Review outcome</button><button class=link onclick="removeNote(${i})">Delete</button></div>${n.history.map(reviewText).join('')}</article>`).join('')||'<p class=empty>'+(q?'No matches. Try another word.':page===3?'No open questions. Keep a suggested question when saving a thought.':'Your first saved thought will appear here.')+'</p>'}
function editGap(i){let n=notes[i];$('info').innerHTML=`<h2>${esc(n.title)}</h2><form id=resolve><label>Question<input required id=question value="${esc(n.gap||'')}"></label><label>What did you find? Leave blank to keep open.<textarea id=answer>${esc(n.answer||'')}</textarea></label><button class=primary>Save changes</button></form>`;$('modal').showModal();$('resolve').onsubmit=e=>{e.preventDefault();n.revisions=[...(n.revisions||[]),{gap:n.gap,answer:n.answer,time:new Date().toISOString()}];n.gap=$('question').value.trim();n.answer=$('answer').value.trim();if(!persist('Update question'))return;$('modal').close();desk(page)}}
fetch('results.json').then(r=>r.json()).then(data=>{rows=data;if(page<2)show(page)}).catch(()=>{if(page<2)$('view').textContent='Test data unavailable. Recall still works.'})
const turns=[]
let engine=null, statusText='Checking for on-device AI…', busy=false, inputText='',useNotes=true
let testResult=''
async function testAIResponse(){
 if(!engine||busy)return
 const active=engine,label=modelName(),start=performance.now()
 busy=true;testResult='Testing '+label+'…';statusLine()
 let session,timer
 try{
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new DOMException('Timeout','TimeoutError')),30000)})
 const run=async()=>{
 session=await active.clone()
 if(!busy||engine!==active){session.destroy();throw Error()}
 const prompt='Reply with one word. Name a fruit.'
 return (await session.prompt(prompt,active.local?{short:true}:{})).trim()
 }
 const result=await Promise.race([run(),timeout])
 if(!result)throw Error()
 testResult=label+' replied in '+Math.round(performance.now()-start)+' ms · “'+result.slice(0,100)+'”'
 }catch(e){
 if(engine===active)releaseModel(label+' test failed ('+e.name+'). Restart the model and try again.')
 }finally{
 clearTimeout(timer);busy=false;statusLine();session?.destroy?.()
 }
}
function statusLine(){
 if(page!==4)return
 updateLocal();$('state').textContent=engine?modelName()+' active · Refresh ends this session':busy?statusText:'AI off · '+statusText
 $('modeLabel').textContent=engine?(engine.local?'● Qwen':'● Browser AI'):worker?'Loading Qwen…':'AI off · Start'
 if(turns.at(-1)?.tool==='retry'&&$('intentAction'))$('intentAction').textContent=engine?'Retry with AI':'Model controls'
 $('testAI').hidden=!engine
 $('testAI').disabled=busy
 $('testReport').textContent=testResult
 $('enable').hidden=!!engine||!window.LanguageModel||statusText.startsWith('Unavailable')
 $('enable').disabled=busy
 $('send').disabled=busy
 $('send').textContent=busy?'Working…':engine?'Continue ↑':'Continue without AI ↑'
 $('ask').disabled=busy
}
async function detect(){
 try{
 const a=window.LanguageModel?await LanguageModel.availability():'unavailable'
 browserAvailability=a;statusText=a==='unavailable'?'Unavailable on this device · Rules only':a==='available'?'Browser AI available':'Rules only · Enabling AI may download several GB'
 }catch{statusText='Unavailable in this browser · Rules only'}
 browserState=statusText;statusLine()
}
async function enableAI(){
 if(busy||engine)return
 testResult='';busy=true;statusText='Loading local model…';statusLine()
 try{
 engine=await LanguageModel.create({monitor(m){m.addEventListener('downloadprogress',e=>{statusText='Loading model · '+Math.round(e.loaded*100)+'%';statusLine()})}})
 statusText='On-device AI ready · No external actions'
 }catch{statusText='Could not start the local model · Rules only'}
 busy=false;statusLine()
}
let visibleDraft=true
function chat(){
 const last=turns.at(-1),i=turns.length-1
 const draft=turns.slice(working?.through||0).findLast(t=>t.draft)

 $('view').innerHTML=`<div class="talk quiet">
 ${working&&!last?'<div class=row><small>Continuing · '+esc(working.title)+'</small><button onclick="if(!busy&&confirm(\'Clear the working copy? Unsaved edits will be lost.\')){clearWorkspace();inputText=\'\';chat()}">Start over</button></div>':''}
 ${last?`<div class=row><details class=past><summary>Conversation · ${turns.length}</summary>${turns.map((t,j)=>`<section><b>${esc(t.ask)}</b><p>${esc(t.reply)}</p>${esc(t.gap)}<p><small>${esc(t.ai?t.provider:t.calls?'AI response held':'No AI')} · ${t.elapsed} ms</small></p><button onclick="saveTurn(${j})" ${t.saved?'disabled':''}>${t.saved?'Saved':'Save to Recall'}</button></section>`).join('')}</details><button class=link onclick="if(!busy&&confirm('Clear this conversation and unsaved working copy? Saved notes stay in Recall.')){turns.length=0;inputText='';visibleDraft=true;clearWorkspace();chat()}">Start over</button></div>`:''}
 <div id=conversation aria-live=polite>
 ${draft?`<details class=paper ${visibleDraft?'open':''} ontoggle="if(this.isConnected)visibleDraft=this.open"><summary>Working draft · ${draft.ai?'AI generated':'Your notes'}</summary><div class=reply>${esc(draft.draft)}</div><button class=link onclick="navigator.clipboard.writeText(this.previousElementSibling.textContent).then(()=>this.textContent='Copied',()=>this.textContent='Select the draft to copy')">Copy draft</button></details>`:''}
 ${last?`<section class=step><small>${last.direct?'App check':last.ai?esc(last.provider):last.calls?'AI response held':'Local rules · No AI'}</small>
 ${last.ai&&last.draft?'':`<div class=reply>${esc(last.reply)}</div>`}
 ${last.gap?`<h1>${esc(last.gap)}</h1>`:''}
 ${last.tool?'<button class=chip id=intentAction onclick="handleIntent(turns.at(-1).tool)">'+esc(({copy:'Open working copy',tools:'Show tools',model:'Model controls',retry:engine?'Retry with AI':'Model controls'})[last.tool])+'</button>':''}
 ${last.publicCheck?'<button class=primary onclick="factPanel()">Review a public topic</button>':''}
 ${last.options?'<div class=line>'+last.options.map((o,i)=>'<button class=chip onclick="takeOption('+i+')">'+esc(o)+'</button>').join('')+'</div><small>AI suggestions · Choose one or answer in your own words.</small>':''}
 <details><summary>Why this step?</summary><p>${esc(last.reason)}</p><small>${last.calls} model requests · ${last.elapsed} ms · ${last.count} earlier turns sent</small></details>
 ${last.refs.length?`<details><summary>Related notes · ${last.refs.length}</summary>${last.refs.map(r=>'<p>'+esc(r.title)+' · '+esc(r.why)+'</p>').join('')}</details>`:''}</section>`:'<h1 id=welcome>What’s on your mind?</h1>'}</div>
 <div class=box><textarea aria-label="Your message" id=ask placeholder="${last?last.gap?'Answer or take this somewhere else…':last.direct?'Write a new request…':'What would you change?':'A few words are enough…'}" oninput="inputText=this.value;draftContext()" onkeydown="if(!event.isComposing&&event.key==='Enter'&&!event.shiftKey){event.preventDefault();respond()}">${esc(inputText)}</textarea>
 <div class=row><button class=link id=modeLabel aria-controls=models onclick="$('models').hidden=!$('models').hidden;this.setAttribute('aria-expanded',!$('models').hidden)"></button><button class=primary id=send onclick="respond()"></button></div></div>
 ${last?.tool==='copy'?'':last||working||audit?'<div class=line><button class=link onclick="openResult()">'+(working?'Open working copy':audit?'Review result & compare columns':'Use what we have')+'</button></div>':''}
 <section id=models ${worker&&!engine?'':'hidden'}>
  <p>Qwen and Browser AI generate replies on this device. Neither automatically searches the web. Refreshing stops the active model.</p>
 <div class=line><small id=state></small><button id=enable class=chip onclick="plan('browser')">Review browser AI</button><button hidden id=testAI onclick="testAIResponse()">Test AI</button><button hidden id=release onclick="releaseModel()">Stop model</button></div>
 ${localPanel()}
 <small role=status id=testReport></small>

 <small>Saved notes stay in this browser.</small></section>
 <details id=extras><summary>Files, public facts &amp; Recall</summary>
 <label><input type=checkbox ${useNotes?'checked':''} onchange="useNotes=this.checked;compose()"> Include related Recall notes</label>
 ${workspaceTools()}
 <small>Chat stays in this tab. Imported tables are checked separately. AI uses recent conversation, up to 1,200 characters of your working copy or latest draft and, when enabled, up to three matching notes. Start over to remove prior context.</small></details></div>`
 statusLine();compose();drawScenario();if(window.paintLook&&(previewLook||publishedLook))paintLook(previewLook||publishedLook)
}
async function respond(){
 if(busy||!inputText.trim())return
 const prior=turns.at(-1),raw=inputText.trim()
 const ask=raw
 const intent=workspaceIntent(ask,prior,!!engine)
 const publicCheck=!intent&&needsPublicCheck(ask)
 const direct=intent?[intent.reply,'']:publicCheck?['Choose a public topic to check. Nothing from this conversation will be filled in.','']:ask.includes('[Unverified source ·')?null:directAnswer(ask),state=direct?null:investigation(ask,turns.slice(working?.through||0))
 const refs=!direct&&useNotes?related(ask).filter(x=>x.why.split(' · ').some(w=>w.length>=4&&!/^(some|like|this|they|would|could|your|there|were|where|when|want|need|what|help|more|have|about|with|from|that|just)$/i.test(w))).slice(0,3).map(({n,why})=>({title:n.title,body:[n.lesson,n.gap,n.answer].filter(Boolean).join(' · ').slice(0,600),why,open:n.answer?'':n.gap})):[]
 let gap='',reply='',reason='',calls=0,ai=false,draft='',history=[],options
 const wantsDraft=/\b(write|draft|make|build|plan|design|create|compose|rewrite|revise|generate|prepare|produce)\b/i.test(ask)||!!(prior?.gap&&prior.wantsDraft&&!direct)
 const boundary=turns.findLastIndex(t=>t.refs.some(r=>notes.some(n=>heldNote(n)&&n.title===r.title)))
 const recent=turns.slice(Math.max(working?.through||0,boundary+1)).filter(t=>!t.intent).slice(-3)
 const previous=recent.findLast(t=>t.draft)
 const brief=(boundary<0?working?.body.slice(-1200):'')||previous?.draft.slice(0,1000)||'' 
 busy=true;statusLine();$('conversation').classList.add('waiting')
 const started=performance.now(),provider=modelName()
 if(direct){[reply,gap]=direct;reason=intent?intent.reason:publicCheck?'External lookup requires a separate topic and approval.':'Read from this tab using a built-in check.'}
 else if(engine){
 try{
 let session=await engine.clone()
 try{
 history=recent.map(t=>[t.ask.slice(0,500),((t===previous&&!working?.body?'':t.reply)+' '+t.gap+(t.options?' Suggested choices: '+t.options.join(' | '):'')).trim().slice(0,700)])
 const instruction=flightPrompt(state,wantsDraft)
 calls++
 const output=(await session.prompt(guidance+' '+instruction+' '+JSON.stringify({history,notes:refs.map(x=>({title:x.title,body:x.body})),brief,current:ask}))).trim()
 if(!output)throw Error()
 const result=flightRead(output,state,turns)
 ;({reply,gap,options,ai,reason}=result)
 if(ai&&!gap&&(wantsDraft||brief&&/\b(change|shorter|longer|adjust|add|remove|replace|update|edit|revise)\b/i.test(ask)))draft=reply
 }finally{session.destroy()}
 }catch(e){gap='';reply=provider+' could not answer ('+e.name+'). '+(engine?'Click the model name, then Test AI.':'Open AI off · Start to restart the model.')}
 }
 else{
 gap=state.fallback.gap
 reply=state.fallback.reply
 reason='Local rules · '+state.fallback.why
 }
 if(!reason)reason='The model did not complete this request.'
 if(boundary>=0&&!direct)reason+=' Earlier context and the working copy were withheld because a previously used note has an adverse review.'
 recordCheck('Ask',direct?'Direct check':ai?'Model response':calls?'Held':'Guided check',reason)
 turns.push({intent:intent?.kind,tool:intent?.tool,publicCheck,wantsDraft,draft,provider,reason,calls,options,focus:state?.focus,elapsed:Math.round(performance.now()-started),direct:!!direct,ask,refs,reply,gap,ai,count:calls?history.length:0});busy=false;inputText=''
 if(page===4){chat();$('conversation').scrollIntoView({block:'nearest'});$('ask').focus({preventScroll:true})}
}
function saveTurn(i){
 let t=turns[i];if(t.saved)return
 const note={title:t.ask.slice(0,75),lesson:t.ask+'\n\n'+(t.direct?'App observation':t.ai?'AI draft':'Rule suggestion')+' · Unverified\n'+t.reply,source:'Ask T0P1',date:new Date().toLocaleDateString(),gap:t.gap,answer:'',history:[],tags:''}
 notes.unshift({...note,origin:{provider:t.direct?'app':t.ai?t.provider:'rules',time:new Date().toISOString(),related:t.refs.map(r=>r.title)}})
 if(persist('Save reply')){t.saved=true;chat()}
}
show(4);detect()
