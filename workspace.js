// Compose independent suggestions around the same ongoing conversation.
let scenario=null, salesRequested=false, contextTimer
function clearWorkspace(){working=null;scenario=null;salesRequested=false;baseline=null;mix=[50,40,10]}
function draftContext(){clearTimeout(contextTimer);contextTimer=setTimeout(compose,220)}
function compose(){
 if(page!==4||!$('context'))return
 if(scenario?.source&&scenario.source!==audit){scenario=null;$('custom').innerHTML='<p>Source changed. Check the new totals before comparing.</p>'}
 const q=inputText.trim()||turns.at(-1)?.ask||''
 const refs=q&&useNotes?related(q).slice(0,3):[]
 const prompt=topic(q)?.[2]||refs.find(x=>x.n.gap&&!x.n.answer)?.n.gap
 const fields=audit?audit.cols.flatMap((name,i)=>{
 let n=0,sum=0
 for(const row of audit.data){let v=row[i];if(typeof v==='string'&&!v.trim())continue
 if(!['string','number'].includes(typeof v)||!/^\d+(\.\d+)?$/.test(String(v).trim()))return []
 n++;sum+=Number(v)}
 return n&&sum>0&&sum<1e12?[{name,n,sum}]:[]
 }):[]
 const numbers=[...q.matchAll(/(?:^|\s)(\d+(?:\.\d+)?)(?![\d.,]\d)\s+([a-zA-Z]+)\b/g)].filter(m=>+m[1]>0&&+m[1]<1e12).slice(0,4)
 $('context').innerHTML=`${audit?`<article><b>${esc(audit.name)}</b><p>${audit.data.length} rows · ${audit.gaps.length} blank cells · ${audit.dupes.length} exact repeats</p><button class=link onclick="show(5)">Inspect records →</button></article>`:''}
 ${issue?'<p>'+esc(issue)+'</p><button onclick="show(5)">Resolve import</button>':''}
 ${refs.map(({n,why})=>'<details><summary>Recall · '+esc(n.title)+'</summary><p>'+esc(n.lesson)+'</p><small>Related through '+esc(why)+'</small></details>').join('')}
 ${prompt?'<div class=question><small>Question to check</small><p>'+esc(prompt)+'</p></div>':''}
 ${numbers.length||fields.length?'<div class=line><small>Explore a change to</small>'+[...numbers.map(m=>({name:m[2],sum:+m[1]})),...fields].map((x,i)=>'<button class="chip suggested">'+esc(x.name)+' · '+formatValue(x.sum)+(x.n?' total':'')+'</button>').join('')+'</div>':''}`
 const options=[...numbers.map(m=>({name:m[2],sum:+m[1]})),...fields]
 document.querySelectorAll('.suggested').forEach((b,i)=>b.onclick=()=>configureScenario(options[i]))
 const hasSales=salesRequested||!!pipeline(audit)||/\b(sales|quotes?|leads?|conversion)\b/i.test(q)
 if(hasSales&&!$('salesPanel').dataset.shown){$('salesPanel').dataset.shown='1';$('salesPanel').open=true}
 if($('salesPanel').open)studio()
 if(scenario?.source&&scenario.source!==audit){scenario=null;$('custom').innerHTML='<p>Source changed. Check the new totals before comparing.</p>'}
}
const formatValue=x=>x.toLocaleString(undefined,{maximumFractionDigits:4})
function configureScenario(x){
 const initial=x||scenario||{name:'',sum:1}
 $('info').innerHTML=`<h2>Explore a change</h2><form id=setup><label>What are you measuring?<input required id=subject placeholder="Hours, costs, completed tasks…" value="${esc(initial.name)}"></label><label>Starting value<input id=amount type=number min=0.0001 max=1000000000000 step=any required value="${initial.sum}"></label><p>${initial.n?'Sum of '+initial.n+' numeric rows. Check for duplicate records and mixed units before using it.':'This estimates a percentage change to a value you choose.'}</p><button class=primary>Use this starting point</button></form>`
 $('modal').showModal()
 $('setup').onsubmit=e=>{e.preventDefault();const name=$('subject').value.trim();if(!name)return
 scenario={name,sum:Number($('amount').value),delta:0,pin:null,source:initial.n||initial.source?audit:null}
 $('modal').close();drawScenario();$('custom').scrollIntoView({block:'nearest'})}
}
function drawScenario(){
 if(!scenario)return
 const s=scenario
 $('custom').innerHTML=`<section class=mix><div class=row><span class=tag>What if · ${esc(s.name)}</span><button id=changeBase>Change starting point</button></div>
 <div class=bank><div><small>Starting at ${formatValue(s.sum)}</small><h1 id=estimate></h1><p id=compare></p><button class=pin id=comparePin>Pin estimate</button></div>
 <div class=channel style="--tone:#89f1ce"><div class=knob id=flexKnob><div class=disc></div><output id=percent></output></div><label for=change>Percentage change</label><input id=change type=range min=-100 max=100 value="${s.delta}"></div></div>
 <small>Starting value × (1 + change). An assumption, not a prediction.</small><div class=line><button id=include>Include in question</button><button id=hideMix>Remove</button></div></section>`
 function paint(){
 const result=s.sum*(1+s.delta/100)
 $('estimate').textContent=formatValue(result)
 $('percent').textContent=s.delta+'%'
 $('flexKnob').style.setProperty('--angle',s.delta*1.35+'deg')
 $('compare').textContent=s.pin===null?'Difference from start · '+formatValue(result-s.sum):'Pinned '+formatValue(s.pin)+' · Difference '+formatValue(result-s.pin)
 $('comparePin').onclick=()=>{s.pin=result;paint()}
 $('include').onclick=()=>{inputText=(inputText+'\nScenario for '+s.name+': '+s.sum+' changed by '+s.delta+'% gives '+formatValue(result)+'.').trim();$('ask').value=inputText;$('ask').focus();compose()}
 }
 const knob=$('flexKnob'),range=$('change')
 let y,start
 knob.onpointerdown=e=>{knob.setPointerCapture(e.pointerId);y=e.clientY;start=s.delta}
 knob.onpointermove=e=>{if(knob.hasPointerCapture(e.pointerId)){s.delta=Math.max(-100,Math.min(100,Math.round(start+y-e.clientY)));range.value=s.delta;paint()}}
 range.oninput=()=>{s.delta=Number(range.value);paint()}
 $('changeBase').onclick=()=>configureScenario()
 $('hideMix').onclick=()=>{scenario=null;$('custom').innerHTML=''}
 paint()
}
function workspaceTools(){
 return `${intakeTools()}<div class=line><button class=chip onclick="$('attachTable').click()">＋ Add CSV or JSON</button><input hidden type=file id=attachTable accept=".csv,.json" onchange="if(this.files[0]&&(!audit||confirm('Replace the current table and disconnect any monitored file?')))loadTable(this.files[0])"><button class=chip onclick="openResult()">Working copy</button><button class=chip onclick="configureScenario()">＋ What if?</button><button class=chip onclick="show(2)">Recall</button></div>
 <button class=link onclick="keepThought()">Save thought to Recall</button><div id=context></div><div id=attention>${notice()}</div><div id=custom></div><details id=salesPanel ontoggle="salesRequested=this.open;if(this.open)studio()"><summary>Sales scenario</summary><div id=studio></div></details>`
}

function keepThought(){
 const q=inputText.trim()||turns.at(-1)?.ask
 if(!q)return $('ask').focus()
 const gap=topic(q)?.[2]||''
 if(notes.some(n=>n.lesson===q))return alert('This thought is already in Recall.')
 notes.unshift({title:q.slice(0,75),lesson:q,source:'Workspace',date:new Date().toLocaleDateString(),tags:'',gap,answer:'',history:[]})
 if(persist('Save thought'))compose()
}
