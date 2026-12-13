const siteRepo='https://github.com/toptennessee/T0P1-Hub'
let publishedLook,previewLook
function paintLook(x){
 const style=document.documentElement.style
 style.setProperty('--surface',x.background)
 style.setProperty('--action',x.accent)
 style.setProperty('--measure',x.width+'px')
 const title=$('welcome')
 if(title)title.textContent=x.heading
}
async function readLook(){
 try{
 const r=await fetch('./appearance.json',{cache:'no-store'})
 const x=await r.json()
 if(!r.ok||typeof x.heading!=='string'||!/^#[0-9a-f]{6}$/i.test(x.background)||!/^#[0-9a-f]{6}$/i.test(x.accent)||![540,680,820].includes(x.width))return
 publishedLook=x;if(!previewLook)paintLook(x)
 }catch{}
}
function designSite(){
 $('menu').open=false
 if(!publishedLook){alert('Site settings could not load. Check your connection and retry.');readLook();return}
 const x=previewLook||publishedLook
 $('info').innerHTML=`<h2>Shape this space</h2><p>Try “make it warmer and narrower” or “change the heading to Start anywhere”. This edits the workspace design only.</p>
 <form id=designForm><label>Describe a change<input id=designWords maxlength=150 autocomplete=off></label>
 <label>Opening question<input id=designTitle required maxlength=90 value="${esc(x.heading)}"></label>
 <label>Paper<select id=paper><option value="#f4f3ee">Linen</option><option value="#faf1e3">Warm</option><option value="#ffffff">White</option><option value="#edf4f5">Cool</option></select></label>
 <label>Button<select id=accent><option value="#086c60">Green</option><option value="#314b87">Blue</option><option value="#644377">Purple</option><option value="#293131">Graphite</option></select></label>
 <label>Width<select id=measure><option value=540>Narrow</option><option value=680>Regular</option><option value=820>Wide</option></select></label>
 <p id=designError role=status></p><button class=primary>Preview here</button></form>
 ${previewLook?'<button id=undoLook>Undo preview</button><button id=submitLook>Review for GitHub</button>':''}`
 $('paper').value=x.background;$('accent').value=x.accent;$('measure').value=x.width
 $('designForm').onsubmit=e=>{
 e.preventDefault()
 const raw=$('designWords').value.trim()
 let next={heading:$('designTitle').value.trim(),background:$('paper').value,accent:$('accent').value,width:Number($('measure').value)}
 const title=raw.match(/(?:heading|title|question)\s+(?:to\s+)?["“]?(.+?)["”]?$/i)
 if(title)next.heading=title[1]
 const q=raw.slice(0,title?.index??raw.length).toLowerCase()
 const terms={warm:['background','#faf1e3'],cool:['background','#edf4f5'],white:['background','#ffffff'],linen:['background','#f4f3ee'],green:['accent','#086c60'],blue:['accent','#314b87'],purple:['accent','#644377'],graphite:['accent','#293131'],narrow:['width',540],wide:['width',820],regular:['width',680]}
 let match=false
 for(const [word,[key,value]] of Object.entries(terms))if(q.includes(word)){next[key]=value;match=true}
 if(!next.heading||next.heading.length>90||raw&&!match&&!title){$('designError').textContent='Choose from the controls below the description or try a shorter heading.';return}
 previewLook=next;paintLook(next);$('modal').close();$('designBar').hidden=false;$('previewHeading').textContent=next.heading
 }
 if(previewLook){
 $('undoLook').onclick=()=>{previewLook=null;paintLook(publishedLook);$('designBar').hidden=true;$('modal').close()}
 $('submitLook').onclick=()=>{
 const body=JSON.stringify(previewLook)
 const url=siteRepo+'/issues/new?title='+encodeURIComponent('Workspace appearance proposal')+'&body='+encodeURIComponent(body)
 $('info').innerHTML='<h2>Review public settings</h2><p>Only the settings below go into the public GitHub issue. Check the heading for private information. Submit as toptennessee to request a review branch. Publishing requires a separate merge into gh-pages.</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(body)+'</pre><a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">Open GitHub proposal ↗</a>'
 }
 }
 $('modal').showModal()
}
readLook()
