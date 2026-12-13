// From repository root with jsdom 24 installed, run node tests/route-check.cjs. All data is synthetic.
const fs=require('fs'),assert=require('assert'),{JSDOM}=require('jsdom')
const w=new JSDOM(fs.readFileSync('index.html','utf8'),{url:'https://example.org',runScripts:'dangerously'}).window
w.scrollTo=w.HTMLElement.prototype.scrollIntoView=()=>{}
w.fetch=async()=>({json:async()=>[]})
w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
w.HTMLDialogElement.prototype.close=function(){this.open=false}
let script=w.document.createElement("script");script.textContent=([...w.document.scripts].map(x=>fs.readFileSync(x.src.split('/').pop().split('?')[0],'utf8')).join('\n')+`
;(async()=>{
const check=(v,name)=>{if(!v)throw Error(name)}
const send=async s=>{inputText=s;await respond();return turns.at(-1)}
let prompt=''
for(const active of [false,true]){
 turns.length=0
 engine=active?{clone:async()=>({destroy(){},prompt:async p=>{prompt=p;return 'Check the record.'}})}:null
 for(const [s,k] of [['What can you do without AI?','capabilities'],['the chat box','chat'],['you are repeating','repair'],['What features are available with AI off?','capabilities'],['Is Qwen working?','model'],['Stop asking questions','repair']]){
 const t=await send(s)
 check(!t.calls&&!t.gap&&t.intent===k,k)
 }
 const t=await send('What is the capital of France?')
 check(active?t.ai:t.tool==='retry','request routing')
}
for(const result of ['retained','corrected','failed']){
 turns.length=0
 notes=[{title:'Cobalt',lesson:'Test claim 847',source:'Test',history:[],gap:'',answer:''}]
 await send('Check cobalt')
 check(prompt.includes('Test claim 847'),'positive control')
 notes[0].history.unshift({result,context:'test',detail:'review'})
 const t=await send('Check cobalt again')
 check(!prompt.includes('Test claim 847')&&!t.refs.length&&!t.count,'hold '+result)
 check(related('cobalt',true).length===1,'manual retrieval')
}
console.log('Routing and Recall checks passed')
setTimeout(()=>window.close(),30)
})()`)
w.document.body.append(script)
