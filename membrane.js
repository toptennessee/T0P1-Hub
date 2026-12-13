// Browser subset. No private repository access or model-controlled writes.
let snapshot='[]', receipts=[]
function recordCheck(action,result,detail){
 receipts.unshift({action,result,detail,time:new Date().toLocaleTimeString()})
 receipts.length=Math.min(receipts.length,30)
}
function persist(action){
 const proposed=JSON.stringify(notes)
 try{
  const actual=localStorage.getItem(key)??'[]'
  if(actual!==snapshot)throw Error('The stored notes changed. Reload before editing to avoid overwriting another tab.')
  localStorage.setItem(key,proposed)
  if(localStorage.getItem(key)!==proposed)throw Error('Readback did not match. Check stored notes before trying again.')
  snapshot=proposed
  recordCheck(action,'Verified','The stored copy matched the proposed change.')
  return true
 }catch(e){
  notes=JSON.parse(snapshot)
  recordCheck(action,'Unconfirmed',e.message)
  alert('Could not confirm this change. '+e.message)
  return false
 }
}
function diagnostics(){
 $('info').innerHTML=`<h2>This device</h2><p>${esc(statusText)}</p>
 <div class=muted><b>Browser reports</b><p>Logical processors available · ${navigator.hardwareConcurrency||'Unknown'}<br>Approximate memory · ${navigator.deviceMemory?navigator.deviceMemory+' GiB (rounded and capped)':'Unknown'}<br>WebGPU interface · ${navigator.gpu?'Present · '+esc(gpuStatus):'Unavailable'}<br>Local file linking · ${window.showOpenFilePicker?'Available with permission':'Use manual import'}</p></div>
 <p>These hints cannot identify your exact hardware or guarantee that a model will fit. Nothing here is sent to a server.</p>
 <h3>Recent checks in this tab</h3>${receipts.map(x=>'<p><b>'+esc(x.action)+' · '+esc(x.result)+'</b><br>'+esc(x.detail)+' · '+esc(x.time)+'</p>').join('')||'<p>No checks recorded yet.</p>'}`
 $('modal').showModal()
}
function directAnswer(s){
 const q=s.toLowerCase()
 if(/(edit|modify|change|write|deploy|update|rewrite|push).{0,40}(code|github|website|site|page|repo)|access.{0,20}(github|repo|account)/.test(q))
 return ['Use Tools → Edit this site to preview appearance settings and request a GitHub review branch. Chat cannot deploy code or access accounts.','What change do you want to describe?']
 if(/^(?:hey[, ]+)?(?:what are you|what model(?: are you(?: using)?)?|who created you|which model(?: is active| are you using)?|are you (?:local|a local model|an? ai|running locally)|who (?:are you|made you)|what can you do|is (?:the |my )?(?:local (?:ai|model)|ai|qwen) (?:on|active|working|running))\s*[?.!]*$/i.test(q.trim()))
 return [engine?.local?'T0P1 is running '+localName+' locally through WebLLM. T0P1 handles retrieval and checks. This answer used the active session state.':'You are using T0P1 Hub. '+(engine?'A browser language model session is active.':'No model session is active here. '+statusText+'.')+' The site uses the browser’s LanguageModel interface. Chrome can provide Gemini Nano. The exact model version and license are not reported here. This answer came from the app’s configuration. Use Check this device for hardware hints.','What task do you want to run on this device?']
 if(/^(?:(?:run (?:an? )?)?audit|(?:(?:check|audit|inspect|summarize|show) )?(?:my table|these rows|my file|imported file|this table|this file|my data)|how many (?:rows|duplicates|blank cells) (?:are )?in (?:my|this|the) (?:file|table|data))[?.! ]*$/.test(q)){
 if(!audit)return ['There is no active table in this tab. Choose Check a file and import a CSV or JSON export.','Which table would you like to check?']
 let a=audit
 return ['The last successful import has '+a.data.length+' rows, '+a.gaps.length+' blank cells, '+a.dupes.length+' exact repeated rows and '+a.changes.length+' proposed trims. '+(issue?'The latest import failed. These results may be stale. ':'')+(a.gaps.length?'First, check whether “'+a.gaps[0][1]+'” is required in row '+a.gaps[0][0]+'. ':'')+(a.dupes.length?'Compare rows '+a.dupes[0][0]+' and '+a.dupes[0][1]+' before assuming either should be removed. ':'')+'Open Sources to inspect the proposal. Your file is unchanged.','Which fields must each record contain?']
 }
}
