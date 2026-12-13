// Keep inference away from the UI thread. No note store or DOM is used here.
const model='Qwen2.5-1.5B-Instruct-q4f32_1-MLC'
let llm
async function answer(text,limit){
 const completion=await llm.chat.completions.create({
   messages:[{role:'user',content:text}],temperature:0.2,max_tokens:limit
 })
 const response=completion.choices[0].message.content?.trim()
 if(!response)throw Error('Empty response')
 return response
}
self.onmessage=async ({data})=>{
 let stage='generation'
 try{
  if(data.start){
   stage='runtime download or integrity check'
   const file=await fetch('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.79/lib/index.js',
     {integrity:'sha256-rfeK2wg6EgIsoJrRYSWUtMO0Tzerlom4JnGiNE8M1gY=',credentials:'omit'})
   if(!file.ok)throw Error()
   const url=URL.createObjectURL(new Blob([await file.arrayBuffer()],{type:'text/javascript'}))
   const lib=await import(url)
   URL.revokeObjectURL(url)
   stage='model download or GPU setup'
   llm=await lib.CreateMLCEngine(model,{initProgressCallback:p=>self.postMessage({progress:p.text})})
   stage='test generation'
   const start=performance.now()
   await answer('Reply with the word ready.',12)
   await llm.resetChat()
   self.postMessage({ready:true,ms:Math.round(performance.now()-start)})
  }else{
   await llm.resetChat()
   self.postMessage({text:await answer(data.prompt,data.short?8:420)})
  }
 }catch{self.postMessage({error:stage})}
}
