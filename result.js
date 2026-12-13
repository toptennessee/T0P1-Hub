// One working copy per conversation. Only explicit saves enter Recall.
let working=null
function pairedChange(a,b,table){
 if(a===b)throw Error('Choose two different columns.')
 const units=x=>{
  const m=String(x).trim().match(/^([+-]?)(\d+)(?:\.(\d{1,6}))?$/)
  if(!m||m[2].length>24)return null
  return BigInt(m[2]+(m[3]||'').padEnd(6,'0'))*(m[1]==='-'?-1n:1n)
 }
 const fmt=n=>(n<0n?'-':'')+((n<0n?-n:n)/1000000n).toString()+('.'+String((n<0n?-n:n)%1000000n).padStart(6,'0')).replace(/0+$/,'').replace(/^\.$/,'')
 let left=0n,right=0n,net=0n,count=0,lower=0,higher=0,largest=null,skipped=[]
 table.norm.forEach((r,i)=>{
  const x=units(r[a]),y=units(r[b])
  if(x===null||y===null){skipped.push(i+1);return}
  const d=y-x
  count++;left+=x;right+=y;net+=d
  if(d<0n)lower++
  if(d>0n)higher++
  const size=d<0n?-d:d
  if(size&&(!largest||size>largest.size))largest={size,d,row:i+1}
 })
 if(!count)throw Error('No complete pairs. Use plain numbers with up to six decimal places.')
 if(net!==right-left)throw Error('The totals did not reconcile.')
 return [table.name+' · '+count+' of '+table.data.length+' records compared',
 table.cols[a]+' total '+fmt(left)+' → '+table.cols[b]+' total '+fmt(right),
 'Net change '+fmt(net)+' · '+lower+' lower · '+higher+' higher · '+(count-lower-higher)+' unchanged',
 largest?'Largest absolute change at data row '+largest.row+' ('+fmt(largest.d)+'). Check that row against the original record.':'All complete pairs match.',
 skipped.length?'Excluded '+skipped.length+' incomplete or unsupported pairs. Data rows '+skipped.slice(0,10).join(', ')+(skipped.length>10?'…':''):'',
 table.dupes.length?table.dupes.length+' repeated rows in source. Repeats were not removed.':'',
 'Check that both columns cover comparable units and periods. Differences alone do not establish a cause.'].filter(Boolean).join('\n')
}
function openResult(){
 if(busy)return
 const latest=turns.at(-1)
 if(!working)working={title:turns[0]?.ask.slice(0,75)||inputText.slice(0,75)||'Working notes',body:turns.length?'':inputText,through:0}
 const additions=turns.slice(working.through)
 if(additions.length){
 const parts=additions.map((t,j)=>{
 const prev=turns[working.through+j-1]
 return (prev?.gap?'Asked · '+prev.gap+'\n':'')+'You · '+t.ask+(t.reply?'\n'+(t.ai?'AI suggestion · ':t.direct?'App check · ':'Local guidance · ')+t.reply:'')
 })
 working.body+=[working.body?'\n\n':'',parts.join('\n\n'),latest.gap?'\n\nOpen question · '+latest.gap:''].join('')
 working.through=turns.length
 }
 const table=audit&&!issue?audit:null
 const choices=table?.cols.map((c,i)=>'<option value="'+i+'">'+esc(c)+'</option>').join('')
 $('info').innerHTML=`<h2>Working copy</h2><label>Title<input id=workTitle maxlength=120 value="${esc(working.title)}"></label>
 <label>Your editable result<textarea id=workBody style="min-height:32vh">${esc(working.body)}</textarea></label>
 ${table&&table.cols.length>1?`<details><summary>Compare two columns · ${esc(table.name)}</summary><p>Use matching units. Each row must contain both values. Only plain numbers with up to six decimals are included.</p><label>From <select id=fromCol>${choices}</select></label> <label>To <select id=toCol>${choices}</select></label><button id=computePair>Add comparison</button></details>`:''}
 <p><small>Save a new version in this browser. The original file stays separate. Your next AI prompt includes up to the last 1,200 characters of this copy. Saved text can resurface in Recall.</small></p>
 <div class=line><button class=primary id=saveWork>Save version</button><button id=exportWork>Download text</button></div><p role=status id=workStatus></p>`
 function sync(){
 working.title=$('workTitle').value;working.body=$('workBody').value
 $('workStatus').textContent='';$('saveWork').disabled=false
 }
 $('workTitle').oninput=$('workBody').oninput=sync
 if($('computePair')){
 $('toCol').value='1'
 $('computePair').onclick=()=>{
 try{
 if(table!==audit||issue)throw Error('The source changed. Reopen this working copy.')
 const report=pairedChange(+$('fromCol').value,+$('toCol').value,table)
 if(!$('workBody').value.includes(report))$('workBody').value+='\n\n'+report
 sync();$('workBody').scrollTop=$('workBody').scrollHeight
 $('workStatus').textContent='Comparison added. Review the included and excluded records.'
 }catch(e){$('workStatus').textContent=e.message}
 }
 }
 $('saveWork').onclick=()=>{
 sync()
 if(!working.body.trim()||!working.title.trim())return $('workStatus').textContent='Add a title and some text first.'
 notes.unshift({title:working.title,lesson:working.body,date:new Date().toLocaleString(),source:'Working copy',tags:'',gap:'',answer:'',history:[],work:true})
 if(persist('Save working copy')){$('saveWork').disabled=true;$('workStatus').textContent='Saved in Recall. Open it there to continue or review the outcome.'}
 }
 $('exportWork').onclick=()=>{
 sync();const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([working.title+'\n\n'+working.body],{type:'text/plain'}))
 link.download='T0P1-result.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
 $('modal').showModal()
}
function resumeWork(i){
 if(busy)return
 if((working||turns.length||inputText)&&!confirm('Replace the current workspace? Unsaved edits and chat will be lost. Saved versions stay in Recall.'))return
 const n=notes[i]
 clearWorkspace();turns.length=0;inputText=''
 working={title:n.title,body:n.lesson,through:0}
 show(4);openResult()
}
