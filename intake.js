// Public lookup accepts only a new, deliberately entered topic. Never build it from session state.
function publicTopic(raw){
 const q=raw.trim().replace(/\s+/g,' ')
 if(!/^[\p{L}][\p{L} '-]{1,69}$/u.test(q)||q.split(' ').length>7||/\b(i|me|our|mine|we|my|your|password|email|address|phone|account|client|customer)\b/i.test(q))throw Error('Use a general public topic of up to seven words. Leave out names, numbers and private details.')
 return q
}
function factPanel(){
 if(busy)return
 $('info').innerHTML=`<h2>Check a public fact</h2><p>Enter a general topic such as “cash flow”. Leave out names and sensitive details. The filter cannot recognize every identifier.</p><form id=topicForm autocomplete=off><label>Public topic<input id=publicWords maxlength=70 required spellcheck=false></label><button class=primary>Review request</button></form><div id=reviewRequest role=status></div>`
 $('modal').showModal()
 const panel=$('reviewRequest')
 $('publicWords').oninput=()=>panel.replaceChildren()
 $('topicForm').onsubmit=e=>{
 e.preventDefault()
 let q
 try{q=publicTopic($('publicWords').value)}catch(err){panel.textContent=err.message;return}
 const google='https://www.google.com/search?q='+encodeURIComponent(q)
 panel.innerHTML=`<p>Only this topic will be sent</p><strong>${esc(q)}</strong><p>No chat, notes or files are attached. Sites receive network details including your IP. Google may also associate a visit with your account.</p><button id=fetchTopic>Look up on Wikipedia</button> <a href="${esc(google)}" target="_blank" rel="noreferrer noopener">Open Google Search ↗</a><p><small>For Google AI Mode, switch tabs on Google if available. Google results stay there.</small></p><div id=citation></div>`
 const target=$('citation')
 $('fetchTopic').onclick=async()=>{
 $('fetchTopic').disabled=true
 target.textContent='Checking Wikipedia…'
 try{
 const url='https://en.wikipedia.org/w/api.php?action=query&origin=*&format=json&prop=extracts&exintro=1&explaintext=1&redirects=1&titles='+encodeURIComponent(q)
 const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error()
 const page=Object.values((await res.json()).query.pages)[0]
 if(!Number.isSafeInteger(page.pageid)||!page.extract?.trim())throw Error()
 const link='https://en.wikipedia.org/?curid='+page.pageid
 const stamp=new Date().toISOString()
 const excerpt=page.extract.trim().slice(0,900)
 target.innerHTML=`<p class=tag>Internet · Wikipedia · One source</p><a href="${link}" target="_blank" rel="noreferrer noopener">${esc(page.title)} ↗</a><p>${esc(excerpt)}${page.extract.trim().length>900?'…':''}</p><small>Retrieved ${esc(stamp)} · Wikipedia contributors · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel=noreferrer>CC BY-SA</a>. Check the original before relying on this excerpt.</small><p><button id=useFact>Add cited excerpt to message</button></p>`
 target.querySelector('button').onclick=()=>stageExcerpt('Wikipedia contributors, '+page.title+' · '+link+' · CC BY-SA · '+stamp,excerpt)
 }catch{target.textContent='No source retrieved. Check the title or try another topic. Nothing was added.'}
 }
 }
}
function stageExcerpt(source,text){
 if(page!==4){$('modal').close();show(4)}
 else $('modal').close()
 inputText+=(inputText?'\n\n':'')+'[Unverified source · '+source+']\n'+text+'\n[End source]\n'
 $('ask').value=inputText;$('ask').focus()
}
async function pinnedResource(path,hash){
 const res=await fetch('https://cdn.jsdelivr.net/npm/'+path,{credentials:'omit',referrerPolicy:'no-referrer',integrity:'sha256-'+hash,signal:AbortSignal.timeout(30000)})
 if(!res.ok)throw Error('Reader download failed.')
 const prefix=path.endsWith('pdf.worker.min.mjs')?'Uint8Array.prototype.toHex ??= function(){return Array.from(this,x=>x.toString(16).padStart(2,"0")).join("")};\n':''
 return URL.createObjectURL(new Blob([prefix,await res.arrayBuffer()],{type:'text/javascript'}))
}
let pdfReader,zipReader
async function readPDF(bytes){
 if(!pdfReader){
 const root='pdfjs-dist@5.4.624/build/'
 const main=await pinnedResource(root+'pdf.min.mjs','XxF3F1eQ3PW1sKiIIF8TK+ppDDUZTkYTCZ1CGhZCPQs=')
 const lib=await import(main)
 lib.GlobalWorkerOptions.workerSrc=await pinnedResource(root+'pdf.worker.min.mjs','9JlRWg3JPZd4fWk6dSGKQ5Z1cZKD9WgSBnwDbcrh+NU=')
 pdfReader=lib
 }
 const job=pdfReader.getDocument({data:bytes,isEvalSupported:false,useWasm:false,stopAtErrors:true,enableXfa:false})
 const chunks=[]
 try{
 const pdf=await job.promise
 if(pdf.numPages>120)throw Error('Split PDFs longer than 120 pages.')
 let length=0
 for(let n=1;n<=pdf.numPages;n++){
 const p=await pdf.getPage(n)
 const text=(await p.getTextContent()).items.map(t=>(t.str||'')+(t.hasEOL?'\n':' ')).join('').trim()
 length+=text.length
 if(length>1500000)throw Error('Split this PDF into smaller sections.')
 chunks.push(['Page '+n,text]);p.cleanup()
 }
 return [chunks,'Text layer only. Images, tables and reading order may differ from the original.']
 }finally{await job.destroy()}
}
async function readOffice(bytes,ext){
 if(!zipReader)zipReader=await pinnedResource('fflate@0.8.2/umd/index.js','w7NPLp9edNTX1k4BysegwBlUxsQGQU1CGFx7U9aHXd8=')
 const files=await new Promise((resolve,reject)=>{
 const src=URL.createObjectURL(new Blob([`importScripts("${zipReader}");onmessage=e=>{let total=0;postMessage(fflate.unzipSync(e.data,{filter:x=>{
 if(!/^(word\\/document|ppt\\/slides\\/slide[0-9]+|xl\\/(sharedStrings|worksheets\\/sheet[0-9]+))\\.xml$/.test(x.name))return false
 total+=x.originalSize;if(total>12000000)throw Error();return true}}))}`],{type:'text/javascript'}))
 const w=new Worker(src)
 const finish=(f,v)=>{clearTimeout(timer);w.terminate();URL.revokeObjectURL(src);f(v)}
 const timer=setTimeout(()=>finish(reject,Error('Office reader timed out.')),10000)
 w.onmessage=e=>finish(resolve,e.data)
 w.onerror=()=>finish(reject,Error('Invalid or oversized Office archive.'))
 w.postMessage(bytes,[bytes.buffer])
 })
 const list=(el,name)=>Array.from(el.getElementsByTagNameNS('*',name))
 function xml(path){
 const s=new TextDecoder('utf-8',{fatal:true}).decode(files[path])
 if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('Unsupported XML declarations.')
 const doc=new DOMParser().parseFromString(s,'application/xml')
 if(list(doc,'parsererror').length)throw Error('Unreadable XML.')
 return doc
 }
 const text=el=>list(el,'t').map(n=>n.textContent).join('')
 const paths=Object.keys(files).filter(p=>p.startsWith(({docx:'word/',pptx:'ppt/',xlsx:'xl/worksheets/'})[ext])).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
 if(!paths.length)throw Error('The contents do not match this Office extension.')
 const shared=files['xl/sharedStrings.xml']?list(xml('xl/sharedStrings.xml'),'si').map(text):[]
 const chunks=paths.map(path=>{
 const doc=xml(path)
 if(ext!=='xlsx')return [path,list(doc,'p').map(text).join('\n')]
 return [path,list(doc,'row').map(row=>list(row,'c').map(c=>{
 let v=list(c,'v')[0]?.textContent??''
 if(c.getAttribute('t')==='s')v=shared[v]??'�'
 if(c.getAttribute('t')==='inlineStr')v=text(c)
 return (c.getAttribute('r')||'?')+'='+v+(list(c,'f').length?' [formula cache]':'')
 }).join(' | ')).join('\n')]
 })
 return [chunks,ext==='xlsx'?'Raw cells including hidden sheets. Dates may be serial numbers. Formulas are not recalculated.':'Body text only. Check layout, images, headers and embedded objects separately.']
}
async function extractLocal(file){
 if(!file.size||file.size>10000000)throw Error('Choose a nonempty file under 10 MB.')
 const bytes=new Uint8Array(await file.arrayBuffer()),ext=file.name.toLowerCase().split('.').pop()
 const sig=String.fromCharCode(...bytes.slice(0,5))
 let sections,warning
 if(ext==='pdf'&&sig==='%PDF-')[sections,warning]=await readPDF(bytes)
 else if((ext==='png'&&sig.startsWith('\x89PNG'))||(['jpg','jpeg'].includes(ext)&&sig.startsWith('\xff\xd8\xff'))){sections=[['Image','']];warning='Select Read image text to try English OCR.'}
 else if(['docx','xlsx','pptx'].includes(ext)&&sig.startsWith('PK\x03\x04'))[sections,warning]=await readOffice(bytes,ext)
 else if(['txt','md','json','csv','tsv','log','xml','yaml','yml','srt'].includes(ext)&&!bytes.includes(0)&&!sig.startsWith('%PDF-')&&!sig.startsWith('PK\x03\x04')){
 const t=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
 if(ext==='json')JSON.parse(t)
 if(ext==='csv')csvRows(t)
 sections=[['Original text',t]];warning='Decoded as UTF-8. Formatting may change in the preview.'
 }else throw Error('Unsupported file or mismatched format. Use a text export for scans and older file types.')
 const blank=sections.filter(x=>!x[1].trim()).map(x=>x[0])
 const size=sections.reduce((n,x)=>n+x[1].length,0)
 if(!sections.length||blank.length===sections.length&&!['pdf','png','jpg','jpeg'].includes(ext))throw Error('No readable text. This may need OCR. No text added.')
 if(size>1500000)throw Error('Limit is 1.5 million extracted characters. Split the document.')
 const suspect=sections.some(x=>/[\u0000-\u0008\uFFFD]/.test(x[1]))
 return {sections,warning,blank,size,suspect,ext}
}
function filePanel(){
 if(busy)return
 $('info').innerHTML=`<h2>Read a document</h2><p>Text PDFs, DOCX, PPTX, XLSX and UTF-8 text including CSV, JSON and Markdown. Up to 10 MB. PNG, JPEG and scanned PDF pages support optional English OCR.</p><small>Processed in this tab. PDF and Office readers download from jsDelivr, which receives network details. No document is uploaded. Preview before adding text.</small><input id=docInput aria-label="Choose document" type=file><div id=docPreview role=status></div>`
 $('modal').showModal()
 const picker=$('docInput'),out=$('docPreview')
 picker.onchange=async()=>{
 const file=picker.files[0];if(!file)return
 picker.disabled=true;out.textContent='Reading locally…'
 try{
 const {sections,warning,blank,size,suspect,ext}=await extractLocal(file)
 if(!out.isConnected)return
 out.innerHTML=`<p>1 · Opened ${esc(ext.toUpperCase())} · ${file.size} bytes</p><p>2 · ${sections.length-blank.length}/${sections.length} sections contain text · ${size} characters. ${blank.length?'No embedded text in '+esc(blank.slice(0,10).join(', '))+'. ':''}${suspect?'Possible damaged characters. ':''}${esc(warning)}</p><label>3 · Compare with the original<select id=part>${sections.map(([name],i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('')}</select></label>${['pdf','png','jpg','jpeg'].includes(ext)?'<p><button id=ocr>Read image text · English</button><br><small>Optional local OCR · about 7 MB of reader files on first use. Check the result against the image. Accuracy varies.</small></p>':''}<textarea aria-label="Extracted text" id=excerpt readonly style="min-height:25vh"></textarea><p>Select up to 3,000 characters or use the displayed section if shorter. Check numbers and names before adding.</p><button id=attachDoc>Use checked text</button><small id=docWarning></small>`
 const box=$('excerpt'),part=$('part')
 part.onchange=()=>{box.value=sections[+part.value][1];box.setSelectionRange(0,0);$('docWarning').textContent=''}
 part.onchange()
 let ocrLabel=''
 const selectPart=part.onchange
 part.onchange=()=>{ocrLabel='';selectPart()}
 const ocr=$('ocr'),attach=$('attachDoc'),msg=$('docWarning')
 if(ocr)ocr.onclick=async()=>{
 ocr.disabled=part.disabled=attach.disabled=picker.disabled=true
 msg.textContent='Reading the image…'
 try{
 const {text,score}=await recognizeImage(await picture(file,+part.value))
 ocrLabel=' · English OCR';box.value=text;box.setSelectionRange(0,0)
 const original=sections[+part.value][1].trim()
 const numbers=t=>JSON.stringify(t.match(/[+-]?\d+(?:[.,]\d+)*/g)||[])
 const compare=original?(numbers(original)!==numbers(text)?'Numeric mismatch. Compare both readings before using this. ':original.replace(/\s+/g,' ')===text.replace(/\s+/g,' ')?'Both readings agree after spacing. ':'The two readings differ. '):'No embedded text to compare. '
 msg.textContent=compare+'OCR confidence signal '+score+'/100. This is not measured accuracy. Check every critical value.'
 if(original){
 const details=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('p')
 summary.textContent='Show embedded text';body.textContent=original;details.append(summary,body);msg.append(details)
 }
 }catch(e){msg.textContent=e.message}
 finally{ocr.disabled=part.disabled=attach.disabled=picker.disabled=false}
 }
 $('attachDoc').onclick=()=>{
 const s=box.value.slice(box.selectionStart,box.selectionEnd)||box.value
 if(!s.trim()||s.length>3000)return $('docWarning').textContent=' Select a nonempty passage under 3,001 characters.'
 stageExcerpt(file.name+' · '+sections[+part.value][0]+ocrLabel,s)
 }
 }catch(e){out.textContent='Held · '+e.message}
 finally{picker.disabled=false}
 }
}
function intakeTools(){
 return '<div class=line><button class=chip onclick="filePanel()">Read a document</button><button class=chip onclick="factPanel()">Check a public fact</button></div>'
}
let ocrAssets
async function recognizeImage(blob){
 const bitmap=await createImageBitmap(blob)
 const canvas=document.createElement('canvas')
 try{
 if(bitmap.width*bitmap.height>16000000)throw Error('Crop the image below 16 megapixels first.')
 canvas.width=bitmap.width;canvas.height=bitmap.height
 const c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(bitmap,0,0)
 }finally{bitmap.close()}
 const png=await new Promise(resolve=>canvas.toBlob(resolve))
 const image=new Uint8Array(await png.arrayBuffer())
 if(!ocrAssets)ocrAssets=await Promise.all([
 pinnedResource('tesseract.js-core@6.0.0/tesseract-core-lstm.wasm.js','d1o1328q4QDgJglEPmvVyvzQeYPdYXVFTKSkMqdzBoc='),
 pinnedResource('@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz','RbTLNGckrBd08cNvQvGCuIe82yjr5j5v/5CsQfP8/5E=')])
 const [core,lang]=ocrAssets
 const data=await new Response((await fetch(lang)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const script=URL.createObjectURL(new Blob([`importScripts("${core}")
 onmessage=async e=>{
 try{
 const m=await TesseractCore(),api=new m.TessBaseAPI()
 m.FS.writeFile('/eng.traineddata',new Uint8Array(e.data.data))
 if(api.Init('/','eng',1)!==0)throw Error()
 m.FS.writeFile('/input',e.data.image)
 if(api.SetImageFile(1,0)===1)throw Error()
 const text=api.GetUTF8Text().trim()
 postMessage({text,score:api.MeanTextConf()})
 }catch{postMessage(null)}
 }`],{type:'text/javascript'}))
 return new Promise((resolve,reject)=>{
 const w=new Worker(script)
 const done=x=>{clearTimeout(t);w.terminate();URL.revokeObjectURL(script);if(x?.text)resolve(x);else reject(Error('No usable OCR text. Try a clearer crop.'))}
 const t=setTimeout(()=>done(null),60000)
 w.onerror=()=>done(null);w.onmessage=e=>done(e.data);w.postMessage({image,data},[image.buffer,data])
 })
}
async function picture(file,index){
 if(!/\.pdf$/i.test(file.name))return file
 const task=pdfReader.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useWasm:false,enableXfa:false})
 try{
 const p=await (await task.promise).getPage(index+1)
 const original=p.getViewport({scale:1})
 const viewport=p.getViewport({scale:Math.min(2,2800/Math.max(original.width,original.height))})
 const c=document.createElement('canvas');c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height)
 await p.render({canvasContext:c.getContext('2d'),viewport}).promise
 return await new Promise(resolve=>c.toBlob(resolve))
 }finally{await task.destroy()}
}
