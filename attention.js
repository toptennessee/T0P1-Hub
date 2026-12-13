// Inspect the current in-memory snapshot only. Never send messages.
function localDay(d){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function readDue(value){
 const s=String(value??'').trim()
 const m=/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?$/.exec(s)
 if(!m)return null
 const [yr,mo,day,hour,min,sec]=m.slice(1).map(v=>Number(v||0))
 const d=new Date(yr,mo-1,day,hour,min,sec)
 if(localDay(d)!==s.slice(0,10)||d.getHours()!==hour||d.getMinutes()!==min||d.getSeconds()!==sec)return null
 return {day:s.slice(0,10),time:m[4]?d.getTime():null,hour:m[4]||null}
}
function pipeline(table,now=new Date()){
 if(!table)return null
 const keys=table.cols.map(k=>k.toLowerCase().replace(/[^a-z0-9]/g,''))
 function field(names){const indices=keys.flatMap((k,j)=>names.includes(k)?[j]:[]);return indices.length===1?indices[0]:-1}
 const id=field(['dealid','opportunityid','quoteid','leadid']),status=field(['status','stage','dealstage']),due=field(['followup','followupdue','nextfollowup','nextfollowupdate','followupdate']),amount=field(['amountusd','quoteusd','valueusd'])
 if([id,status,due].includes(-1))return null
 const groups=new Map(),exceptions=[],late=[],hours=new Map()
 let excluded=0,closed=0,timed=0,open=0
 table.data.forEach((row,i)=>{
  const k=String(row[id]??'').trim()
  if(!k){exceptions.push('Row '+(i+1)+' · missing ID');return}
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push({row,n:i+1})
 })
 for(const [k,list] of groups){
  if(list.length!==1){exceptions.push('Rows '+list.map(r=>r.n).join(', ')+' · repeated ID');continue}
  const {row,n}=list[0],state=String(row[status]??'').trim().toLowerCase()
  if(['closed','closed won','closed lost','won','lost','cancelled','canceled','do not contact','opted out'].includes(state)){closed++;continue}
  if(!['open','pending','quoted','proposal','sent','negotiation','follow up','new','contacted'].includes(state)){exceptions.push('Row '+n+' · unrecognized status');continue}
  const when=readDue(row[due])
  if(!when){exceptions.push('Row '+n+' · missing or invalid local date');continue}
  open++
  if(when.hour!==null){
   timed++
   if(!hours.has(when.hour))hours.set(when.hour,[])
   hours.get(when.hour).push(when.day)
  }
  if(when.time===null?when.day>=localDay(now):when.time>=now.getTime())continue
  const value=String(row[amount]??'').trim()
  const cents=/^\d+(\.\d{1,2})?$/.test(value)?Math.round(Number(value)*100):null
  late.push({k,n,when,stamp:String(row[due]),cents:Number.isSafeInteger(cents)?cents:null})
 }
 late.sort((a,b)=>a.when.day.localeCompare(b.when.day)||(a.when.time??Infinity)-(b.when.time??Infinity))
 const peak=[...hours].sort((a,b)=>b[1].length-a[1].length)[0]
 const pattern=peak&&timed>=5&&new Set(peak[1]).size>=3&&peak[1].length>timed/2?peak:null
 return {open,late,closed,exceptions,pattern,timed}
}
const usd=c=>(c/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
function notice(){
 const r=pipeline(audit)
 if(!r)return ''
 const {late,closed,open,exceptions,pattern,timed}=r
 const priced=late.filter(x=>x.cents!==null),sum=priced.reduce((s,x)=>s+x.cents,0)
 return `<article class=attention><div class=row><b class=tag>Recall · ${sampleSalesActive?'Illustrative sales data':'Current file'} · ${esc(audit.name)}</b><small>Read ${esc(runs[0]?.time||'')} · Device time</small></div>
 <h2>${late.length} past-due follow-ups in ${open} eligible open records</h2>
 ${issue?'<p>Refresh failed. Check the source before acting.</p>':''}
 ${priced.length&&Number.isSafeInteger(sum)?'<p><b>'+usd(sum)+'</b> in quoted value across '+priced.length+' priced overdue records. Actual revenue is unknown.</p>':''}
 ${late.length?'<div class=question>Check <b>'+esc(late[0].k)+'</b> first. Confirm the last contact and permission to follow up in the original system.</div>':''}
 ${pattern?'<p><b>Scheduling pattern</b> · '+pattern[1].length+' of '+timed+' timed follow-ups fall in the '+pattern[0]+':00 hour across '+new Set(pattern[1]).size+' dates. Check coverage during that hour. This does not establish the best time to sell.</p>':''}
 <details><summary>Show records and exclusions</summary><p>Dates without times are due through the end of that local day. Closed or excluded by status · ${closed}. Review flags · ${exceptions.length}.</p>
 ${late.slice(0,25).map(x=>'<p>Row '+x.n+' · '+esc(x.k)+' · '+esc(x.stamp)+(x.cents!==null?' · '+usd(x.cents):'')+'</p>').join('')}
 ${exceptions.slice(0,25).map(e=>'<p>'+esc(e)+'</p>').join('')}<small>Up to 25 per list. Export for all rows. Source timestamps are promises in the file, not proof of missed contact.</small></details>
 <button class=link onclick="downloadJSON(pipeline(audit),'follow-up-review.json')">Export review ↓</button></article>`
}
let sampleSalesActive=false
function salesExample(){
 if(audit&&!confirm('Replace the current preview with illustrative data and disconnect any linked file?'))return
 const lines=['Deal ID,Status,Next follow up,Amount USD']
 for(let i=0;i<7;i++){
  const d=new Date();d.setDate(d.getDate()+i-4)
  lines.push(['Q-'+(101+i),i===2?'Won':'Quoted',localDay(d)+(i<5?' 10:30':' 14:00'),[480,750,950,220,540,770,300][i]].join(','))
 }
 lines.push('Q-108,Open,,180')
 show(5);loadTable(new File([lines.join('\n')],'Sales-example.csv'),null,true)
}
function refreshNotice(){
 const target=$('attention')
 if(page===4&&audit&&$('salesPanel')?.open)studio()
 remind();if(!target||!audit)return
 const expanded=target.querySelector('details')?.open
 target.innerHTML=notice()
 if(expanded&&target.querySelector('details'))target.querySelector('details').open=true
}
setInterval(()=>{if(!document.hidden)refreshNotice()},60000)

function remind(){
 const el=$('reminder')
 if(!el)return
 const current=page===4||page===5||page===7?null:pipeline(audit)
 el.hidden=!current||(!current.late.length&&!current.pattern)
 if(current)el.textContent='Recall · '+(sampleSalesActive?'Example · ':'')+current.late.length+' past due'+(current.pattern?' · Timing pattern':'')+' · Review →'
}
