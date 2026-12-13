let mix=[50,40,10],baseline=null,scopeID='',pool=0
const channels=[['Reply rate','%',100,'#89f1ce'],['Win rate after reply','%',100,'#ffca85'],['Minutes per quote',' min',60,'#b9b7ff']]
function project(amount,count,[reply,win,mins]){
 const replies=count*reply/100,orders=replies*win/100
 return {replies,orders,cents:Math.round(amount*reply*win/10000),minutes:count*mins}
}
function studio(){
 const el=$('studio')
 if(!el)return
 const sales=pipeline(audit)
 if(audit&&!sales){delete el.dataset.scope;el.innerHTML='<article>Sales estimates paused. This file needs a deal ID, status and follow-up date. <button onclick="show(5)">Review source</button></article>';return}
 const prices=sales?sales.late.map(x=>x.cents).filter(x=>x!==null):Array(20).fill(50000)
 const total=prices.reduce((s,x)=>s+x,0)
 if(!prices.length||!Number.isSafeInteger(total)){delete el.dataset.scope;el.innerHTML='<article>No eligible priced overdue quotes to model. Check Amount USD and follow-up dates.</article>';return}
 const id=JSON.stringify([sales?runs[0]?.time:'demo',prices]);if(el.dataset.scope===id)return;el.dataset.scope=id
 if(scopeID!==id){baseline=null;scopeID=id}
 pool=prices.length
 el.innerHTML=`<div class="row headline"><div><div class=tag>Sales studio &nbsp; / &nbsp; Scenario planning</div><h1>What could follow-up be worth?</h1></div><button class=primary onclick="show(5)">Use your data ↗</button></div>
 <div class=mix><div class=row><span class=tag>${!sales||sampleSalesActive?'Illustrative data':'Imported snapshot'} · ${pool} quotes · ${usd(total)}</span><small>Local calculation · No AI calls</small></div>
 <div class=bank><div aria-live=polite><small>Estimated sales value</small><div id=readout></div><div id=segments aria-hidden=true>${'<span></span>'.repeat(32)}</div><small id=share></small><p id=activity></p><p id=difference></p></div>
 <div class=knobs>${channels.map(([label,unit,max,color],i)=>`<div class=channel style="--tone:${color}"><div class=knob id=k${i} aria-hidden=true>
 <svg viewBox="0 0 160 160"><g fill=none transform="rotate(135 80 80)"><circle cx=80 cy=80 r=67 pathLength=100 stroke="#829e96" stroke-dasharray="0.45 1.55" stroke-width=7/><path d="M 147 80 A 67 67 0 0 1 80 147" stroke="#162f2c" stroke-width=10 transform="rotate(270 80 80)"/><circle id=arc${i} cx=80 cy=80 r=60 pathLength=100 stroke="${color}" stroke-linecap=round stroke-width=3/></g></svg>
 <div class=disc></div><output id=o${i}></output></div><label for=r${i}>${label}</label><input id=r${i} type=range min=0 max=${max} value=${mix[i]}></div>`).join('')}</div></div>
 <div class="row mixline"><small>Drag a dial up or down. The rates are your assumptions.</small><div class=line><button id=resetMix>Reset</button><button class=pin id=pinMix>Pin for comparison</button></div></div>
 <details><summary>Show the math and limits</summary><p id=mathMix></p><p>${sales?(sales.late.length-pool)+' overdue records without usable prices excluded.':'Example only · 20 quotes at $500 each.'} Assumes every included quote gets a follow-up, identical probabilities across quotes and full quoted price on a win. Fractional counts are averages. No profit, actual sales or causal lift is measured.</p></details></div>`
 function draw(){
 const x=project(total,pool,mix)
 mix.forEach((v,i)=>{
 const f=v/channels[i][2]
 $('r'+i).value=v
 $('k'+i).style.setProperty('--angle',(270*f-135)+'deg')
 $('arc'+i).setAttribute('stroke-dasharray',(75*f)+' 100')
 $('o'+i).textContent=v+channels[i][1]
 })
 $('readout').textContent=usd(x.cents)
 $('share').textContent=(mix[0]*mix[1]/100).toFixed(1)+'% of quote value'
 Array.from($('segments').children).forEach((e,i)=>e.classList.toggle('lit',i<Math.round(32*mix[0]*mix[1]/10000)))
 $('activity').textContent=x.replies.toFixed(1)+' replies · '+x.orders.toFixed(1)+' wins · '+x.minutes+' minutes'
 $('mathMix').textContent=usd(total)+' × '+mix[0]+'% replying × '+mix[1]+'% winning after reply = '+usd(x.cents)+'. Time = '+pool+' × '+mix[2]+' minutes.'
 $('difference').textContent=baseline?'Pinned '+usd(baseline.cents)+' at '+baseline.settings.join(' / ')+' · Change '+usd(x.cents-baseline.cents)+' and '+(x.minutes-baseline.minutes)+' min':''
 $('pinMix').textContent=baseline?'Replace pinned scenario':'Pin for comparison'
 }
 channels.forEach(([label,unit,max],i)=>{
 const knob=$('k'+i),slider=$('r'+i)
 slider.oninput=()=>{mix[i]=Number(slider.value);draw()}
 let start,value
 knob.onpointerdown=e=>{knob.setPointerCapture(e.pointerId);start=e.clientY;value=mix[i]}
 knob.onpointermove=e=>{if(knob.hasPointerCapture(e.pointerId)){mix[i]=Math.min(max,Math.max(0,Math.round(value+(start-e.clientY)*max/140)));draw()}}
 })
 $('pinMix').onclick=()=>{baseline={...project(total,pool,mix),settings:mix.map((x,i)=>x+channels[i][1])};draw()}
 $('resetMix').onclick=()=>{mix=[50,40,10];baseline=null;draw()}
 draw()
}
