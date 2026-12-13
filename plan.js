// Shared preflight for user-initiated resource commitments. No model required.
let pendingPlan=null, pilotEngine=null, pilotRecord=null, browserAvailability='unknown'
const historyKey='t0p1.progress.v1'
function historyList(){
 try{let x=JSON.parse(localStorage.getItem(historyKey)||'[]');return Array.isArray(x)?x:[]}catch{return []}
}
function traceStep(task,result,detail){
 recordCheck(task,result,detail)
 try{localStorage.setItem(historyKey,JSON.stringify([{task,result,detail,at:new Date().toISOString()},...historyList()].slice(0,40)))}catch{}
}
async function capacity(){
 try{
  const {quota,usage}=await navigator.storage.estimate()
  if(Number.isFinite(quota)&&Number.isFinite(usage))return {free:Math.max(0,quota-usage),usage}
 }catch{}
 return {free:null,usage:null}
}
function space(x){return x===null?'Unknown':(x/1e9).toFixed(2)+' GB'}
function admission(kind,free){
 if(kind==='qwen'&&gpuStatus!=='Adapter detected')return 'Check graphics first.'
 if(kind==='qwen'&&free!==null&&free<900000000)return 'Less than 0.90 GB of estimated site quota remains. A fresh download may fail. Try browser AI or direct checks instead.'
 if(kind==='browser'&&browserAvailability==='unavailable')return 'Browser AI is unavailable.'
 if(kind==='expand'&&(!engine||pilotEngine!==engine||pilotRecord!==bench||bench?.status!=='Pilot complete'||bench.results.length!==4||bench.results.some(x=>!x.valid)))return 'A clean pilot on this active model is required. Check invalid replies before expanding.'
 if(['pilot','expand'].includes(kind)&&!engine)return 'Activate a model first.'
 return ''
}
function currentScope(){
 return {active:engine,report:bench,provider:modelName(),adapter:gpuStatus,browser:browserAvailability,link:handle}
}
function unchanged(p){
 let scope=currentScope()
 return !busy&&Date.now()-p.created<60000&&Object.keys(scope).every(k=>scope[k]===p.scope[k])
}
async function plan(kind,interval=0){
 if(busy)return
 const p={kind,interval,scope:currentScope(),created:Date.now()}
 pendingPlan=p
 $('info').innerHTML='<h2>Checking available resources…</h2>'
 $('modal').showModal()
 const {free,usage}=await capacity()
 if(pendingPlan!==p||!$('modal').open)return
 p.estimatedFree=free
 const measured=bench?.results?.filter(x=>x.valid).map(x=>x.ms)||[]
 const projected=kind==='expand'&&measured.length===4?' About '+Math.round(avg(measured)*12/1000)+' seconds at pilot speed. Actual time can vary.':''
 const plans={
  qwen:['Run Qwen locally','Choose this for a different local model or a comparison. File checks and Recall search already work without a model.', 'Up to a full new download if uncached. Weights ≈ 869 MB plus other files. Estimated runtime graphics memory ≈ 1.89 GB. Free graphics memory and cache completeness are unknown.', 'Start Qwen'],
  browser:['Use browser AI','Use an existing browser model for drafting. No model is needed to count records or verify a saved note.',browserAvailability==='available'?'Browser reports the model available. It will use memory while active.':'The browser may download several GB. Exact size unknown.','Enable browser AI'],
  pilot:['Test the smallest comparison','Recheck the source-copy and reopened-job cases with and without guidance. Four synthetic answers. No personal notes or imports.', 'Time unknown. Stop after any answer. The previous report will be archived in this browser before starting.','Run 4 answers'],
  expand:['Extend this pilot','Keep the four pilot answers and run six more pairs on the same session. This tests a prompt, not the entire system.', '12 additional answers. No new model download.'+projected,'Run 12 more'],
  watch:['Recheck one linked file','Check every '+interval+' minutes for up to 12 reads in this tab. Unchanged text skips analysis.','Reads up to 2 MB per check. Stops on failure, disconnect or budget limit. No writes.','Start checks']
 }
 const [name,why,cost,label]=plans[kind]
 const block=unchanged(p)?admission(kind,free):'Conditions changed. Close and recheck.'
 const loading=kind==='qwen'||kind==='browser'
 $('info').innerHTML=`<h2>${name}</h2><p>${esc(why)}</p><div class=muted>${esc(cost)}</div>
 ${loading?`<p>Estimated site quota remaining · ${space(free)}<br>Site storage in use · ${space(usage)}</p><small>These are browser estimates for this origin, not physical disk or GPU readings. No new model files have been requested by this check.</small>${kind==='qwen'?'<p>2 GB is a suggested storage buffer. '+(free===null||free<2e9?'That margin is unconfirmed.':'The estimate clears that margin.')+' Browser AI status · '+esc(browserAvailability)+'</p>':''}`:'<p>Active route · '+esc(modelName())+'</p>'}
 <p>${block?esc(block):'Approval expires in 60 seconds. Closing this panel starts nothing.'}</p>
 <div class=line>${block?'':'<button class=primary id=approvePlan>'+label+'</button>'}<button onclick="pendingPlan=null;$('modal').close()">Cancel</button></div>`
 if(!block)$('approvePlan').onclick=()=>executePlan(p)
 else traceStep(name,'Held',block)
}
async function executePlan(p){
 if(pendingPlan!==p||!$('modal').open)return
 $('approvePlan').disabled=true
 const free=p.kind==='qwen'?(await capacity()).free:null
 if(!$('modal').open||pendingPlan!==p)return
 pendingPlan=null
 const reduced=p.kind==='qwen'&&p.estimatedFree!==null&&p.estimatedFree>=2e9&&(free===null||free<2e9)
 const denied=!unchanged(p)||reduced?'Scope changed or approval expired. Check again.':admission(p.kind,free)
 if(denied){$('info').textContent=denied;traceStep(p.kind,'Held',denied);return}
 $('modal').close()
 traceStep(p.kind,'Approved','One bounded operation. Outcome pending.')
 if(p.kind==='watch'){schedule(p.interval);sources();return}
 if(p.kind==='pilot'||p.kind==='expand'){await compareModel(p.kind==='expand');return}
 if(p.kind==='browser')await enableAI()
 else await loadLocal()
 traceStep(p.kind,engine?'Active':'Not active',engine?modelName():statusText)
}
function progressView(){
 const past=historyList(),suite=checks()
 $("view").innerHTML=`<div class=intro><h1>What needs attention?</h1></div><div id=attention>${notice()}</div><button onclick="show(4)">Continue in workspace →</button>
 <article class=lead><span class=tag>Next step</span><h2>${issue?'Resolve the held import':audit?'Review '+esc(audit.name):'Choose a source or start with a thought'}</h2><p>${issue?esc(issue):audit?audit.data.length+' rows · '+audit.dupes.length+' repeats · '+audit.gaps.length+' blanks':'File checks and grouping run without a model. Start AI only for interpretation or drafting.'}</p><button class=primary onclick="show(5)">Open sources</button></article>
 <section><h2>What has been checked?</h2>
 <article><b>1 · Local checks</b><p>${suite.filter(x=>x.pass).length} of ${suite.length} synthetic checks passed. Next, compare a real export against a manual review.</p></article>
 <article><b>2 · Model comparison</b><p>${bench?esc(bench.provider)+' · '+bench.results.length+' answers recorded. Inspect accuracy and elapsed time.':'No report on this browser yet. Start with a four-answer pilot.'}</p></article>
 ${bench?'<article><b>Most recent local result</b><p>'+esc(comparisonSummary(bench.results.filter(r=>!r.guided),bench.results.filter(r=>r.guided)))+'</p><button onclick="show(6)">Inspect results</button></article>':''}
 <details><summary>Limits and remaining checks</summary><article><b>3 · Before connecting accounts</b><p>Still open. Test read-only permissions, revocation, ongoing cost and recovery before background access.</p></article>
 <article><b>4 · Before automatic changes</b><p>Still open. Require a current source check, explicit scope, verified rollback and independent outcome checks.</p></article>
 <article><b>5 · Before promoting lessons</b><p>Still open. Repeat on unfamiliar situations and test counterexamples. Retain failed cases.</p></article></details></section>
 <details><summary>Recent resource decisions</summary><small>Last 40 events saved locally. This is a browser history, not a tamper-proof audit.</small>
 ${past.map(x=>'<article><b>'+esc(x.task)+' · '+esc(x.result)+'</b><p>'+esc(x.detail)+'</p><small>'+esc(x.at)+'</small></article>').join('')||'<p>No resource events recorded here yet.</p>'}</details>`

}
