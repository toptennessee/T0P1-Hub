// A bounded routing experiment. No model retries, external calls or automatic writes.
function flightRoute(ask,prior){
 const q=ask.trim().toLowerCase()
 if(/^(please )?(write|draft|rewrite|translate|make|create|summari[sz]e|explain|list|design|build)\b/.test(q))return null
 const finding=/\b(losing money|money (?:is )?missing|missing money|losing cash|money is going|financial leak)\b/.test(q)
 const continuing=prior?.route==='loss'&&!/^(?:new topic|instead|forget that|how |why |what |can you )/.test(q)
 if(!finding&&!continuing){
 if(/^(?:i (?:need help|am stuck|feel stuck|don't know where to start)|help me|something is wrong)[.!? ]*$/.test(q)&&!prior)return {reply:'',gap:'What would you like to be different?',reason:'A goal will help narrow the next step before using the model.'}
 return null
 }
 const options=['Less cash despite steady sales','More work, less profit','Higher expenses','I’m not sure yet']
 const i=/^[1-4]$/.test(q)?Number(q)-1:options.findIndex(x=>x.toLowerCase()===q)
 const paths=[
 ['Compare deposits with payments marked received for the same dates. Check settlement delays and fees before calling a difference a loss.','Which period first showed a gap?'],
 ['Pick two comparable jobs. Subtract materials and paid labor from each price. That shows what remained before overhead.','What changed most between the jobs — price, hours or materials?'],
 ['Compare one expense category across two equal periods. Separate a higher price per item from buying more items.','Which expense increased first?'],
 ['Start with two comparable weeks. Write down money received and money paid out for each. This checks cash movement only.','Which changed more — receipts or payments?']]
 let branch=i
 if(branch<0&&/less cash|bank balance|deposit|unpaid invoice/.test(q))branch=0
 if(branch<0&&/less profit|lower margin|busier/.test(q))branch=1
 if(branch<0&&/higher expenses|expenses (are )?(up|rising)|costs (are )?(up|rising)/.test(q))branch=2
 if(branch<0&&continuing&&/not sure|no idea|don.t know/.test(q))branch=3
 if(branch>=0)return {reply:paths[branch][0],gap:paths[branch][1],reason:'This comparison can distinguish possible explanations. No financial records have been verified.'}
 if(!finding||continuing||/\b(?:why|how|what are|ideas|example|calculate|compare)\b/.test(q)&&!/(?:don.t know|not sure|unsure)/.test(q))return null
 return {route:'loss',reply:'',gap:'What first made you suspect you were losing money?',options,reason:'A lower bank balance and lower profit need different checks. One observation helps choose where to start.'}
}
function flightEcho(input,output){
 const a=input.trim().toLowerCase(),b=output.trim().toLowerCase()
 if(a===b)return true
 if(/\b(repeat|quote|rewrite|translate|paraphrase|rephrase|summari[sz]e|proofread|correct|edit)\b/.test(a))return false
 const keys=x=>words(x).filter(k=>k.length>3)
 const src=keys(a),out=keys(b)
 if(out.length>=5&&out.filter(k=>src.includes(k)).length/out.length>=.75&&!/\d|\b(compare|check|subtract|measure|calculate|try)\b/.test(b))return true
 return /^(?:it sounds like |so |you(?:'re|’re| are| feel| suspect| think| want| seem| need| believe| mentioned)\b)/.test(b)&&!/[?\n]|[.!] +\S|\b(try|check|compare|because|first|could|should|by|step)\b/.test(b)
}
function flightQuestion(ask,prior,refs){
 const candidates=[topic(ask)?.[2],...refs.map(x=>x.open),'What did you notice first?','What did you expect to happen instead?','What could we check to tell the difference?']
 const used=new Set(prior.slice(-3).map(t=>t.gap))
 return candidates.find(q=>q&&!used.has(q)&&!flightEcho(ask,q))||''
}
function takeOption(i){
 if(busy)return
 inputText=turns.at(-1).options[i];$('ask').value=inputText;$('ask').focus()
}
