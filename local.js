const localName='Qwen2.5 1.5B Instruct · 4-bit'
let worker=null, waiting=null, gpuStatus='Not checked',browserState='Checking browser AI…', modelMessage='',timerID
function modelName(){return engine?(engine.local?localName:'Browser AI'):'Rules only'}
function updateLocal(){
 if(page!==4)return
 $('qstatus').textContent=modelMessage||gpuStatus
 $('loadModel').hidden=!!worker||!!engine||gpuStatus!=='Adapter detected'
 $('checkGPU').disabled=busy||!!engine
 $('release').hidden=!engine&&!worker
 $('release').disabled=busy&&!worker
 $('release').textContent=busy?'Cancel and stop':'Stop model'
}
async function checkGraphics(){
 if(busy||engine)return
 busy=true;modelMessage='';gpuStatus='Checking graphics…';statusLine()
 try{
 const adapter=await navigator.gpu?.requestAdapter()
 gpuStatus=adapter?'Adapter detected':'No WebGPU adapter available. Try browser AI or use rules.'
 }catch{gpuStatus='GPU check failed. Browser AI and rules remain separate options.'}
 recordCheck('Graphics',gpuStatus,'No model downloaded during this check.')
 busy=false;statusLine()
}
function releaseModel(reason='Model stopped. Cached files may remain on this device.'){
 clearTimeout(timerID)
 if(worker)worker.terminate()
 else engine?.destroy?.()
 worker=null;engine=null
 const pending=waiting;waiting=null
 statusText=browserState;modelMessage=reason;testResult=reason
 if(pending)pending.reject(Error(reason))
 else busy=false
 recordCheck('Local model','Stopped',reason)
 statusLine()
}
function requestLocal(task){
 return new Promise((resolve,reject)=>{
  if(waiting||!worker)return reject(Error('Model not available'))
  waiting={resolve,reject}
  clearTimeout(timerID)
  timerID=setTimeout(()=>releaseModel('Timed out. Try again or select browser AI.'),task.start?1200000:180000)
  worker.postMessage(task)
 })
}
async function loadLocal(){
 if(busy||engine||worker||gpuStatus!=='Adapter detected')return
 testResult='';busy=true;modelMessage='Loading WebLLM…';statusText='Preparing Qwen…'
 try{
  worker=new Worker('./local-worker.js?v=8',{type:'module'})
  statusLine()
  worker.onerror=()=>releaseModel('Worker failed. Check browser support and reload.')
  worker.onmessage=({data})=>{
   if(data.error)return releaseModel('Could not finish '+data.error+'. Check free storage, connection and GPU support.')
   if(data.progress){modelMessage=data.progress;updateLocal();return}
   clearTimeout(timerID)
   const pending=waiting;waiting=null
   pending?.resolve(data)
  }
  const check=await requestLocal({start:true})
  if(!check.ready)throw Error()
  engine={local:true,clone:async()=>({destroy(){},prompt:async (prompt,opts)=>(await requestLocal({prompt,short:opts?.short===true})).text})}
  modelMessage='Test response generated in '+check.ms+' ms. Speed varies by prompt.'
  statusText=localName+' · Running on this device'
  recordCheck('Qwen','Generated text',modelMessage)
 }catch{if(worker)releaseModel('Model unavailable. Try again.');else statusText=browserState}
 finally{busy=false;statusLine()}
}
function localPanel(){
 return `<details id=localOptions><summary>Start Qwen · check graphics and review download</summary>
 <p><b>Qwen2.5 1.5B Instruct</b> · An existing open-weight model. Runs in this tab via WebLLM. Check compatibility before downloading.</p>
 <p>About 869 MB of weights plus runtime files. Check storage and graphics limits before starting. Downloads use jsDelivr, GitHub and Hugging Face. These hosts receive download requests. Prompts are processed locally.</p>
 <p>Stop any active model to switch. A cached copy may be reused next time.</p>
 <div class=line><button id=checkGPU onclick="checkGraphics()">Check graphics</button><button hidden id=loadModel class=primary onclick="plan('qwen')">Review Qwen plan</button></div>
 <p id=qstatus role=status></p></details>`
}
