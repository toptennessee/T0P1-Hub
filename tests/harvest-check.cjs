// Run from the repository root with Node 22 or newer.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const ctx={TextDecoder,btoa,atob,confirm:()=>true,avg:a=>a.reduce((x,y)=>x+y,0)/a.length}
vm.createContext(ctx)
for(const name of ['harvest','sources'])vm.runInContext(fs.readFileSync(name+'.js','utf8'),ctx)
async function load(raw,encoding){
 const f=new File([raw],'a.csv'),m=await ctx.decodeTable(f,encoding)
 return {...ctx.inspectTable(f.name,m.raw),...m}
}
;(async()=>{
 const reversed=await load('Action\nAlice pays Bob\nBob pays Alice')
 assert.equal(ctx.buildHarvest([reversed],0).crops.length,0)
 for(const token of ['0.1234567890123456789','1e-9999','1e999','9007199254740993','-0','1.00000000000000001']){
 assert.throws(()=>ctx.inspectTable('j.json','[{"v":'+token+'}]'),/would change/)
 }
 const precise='0.1234567890123456789'
 const raw=JSON.stringify([{v:precise,note:'"1e999"'}])
 const exact={...ctx.inspectTable('j.json',raw),...await ctx.decodeTable(new File([raw],'j.json'))}
 const snapshot=ctx.harvestExport({tables:[exact],plan:ctx.buildHarvest([exact],0),events:[]})
 assert.equal(snapshot.sources[0].original,raw)
 assert.equal(snapshot.plan.unmatched[0].cells[0],precise)
 assert.equal((await load('v\n'+precise)).data[0][0],precise)
 for(const token of ['0.00','1.20','1.2e-7','-12.50','1E+3']){
 const j=ctx.inspectTable('j.json','[{"v":'+token+'}]')
 assert.equal(j.data[0][0],Number(token))
 assert.ok(j.raw.includes(token))
 }
 const a=await load('Task,Value\nA B,1\nA B,1\n,4')
 const b=await load('Task,Value\na  b,2')
 const tables=[a,b],plan=ctx.buildHarvest(tables,0)
 assert.equal(plan.unmatched.length,1)
 assert.equal(plan.crops[0].rows.length,3)
 const session={tables,plan,events:[]}
 assert.equal(ctx.harvestExport(session).view.length,4)
 plan.crops[0].decision='group'
 assert.throws(()=>ctx.harvestExport(session))
 session.events.push({group:1,from:'pending',to:'group'})
 const copy=ctx.harvestExport(session)
 assert.equal(copy.view.length,2)
 assert.equal(copy.view[1].variants.length,2)
 copy.view[1].variants[0].alternatives[0].value='wrong'
 assert.equal(ctx.checkCombined(copy.view,tables),false)
 plan.crops[0].rows.pop()
 assert.throws(()=>ctx.harvestExport(session))
 const j=ctx.inspectTable('j.json','[{"id":1},{"id":1,"v":null}]')
 assert.equal(j.dupes.length,0)
 assert.equal(ctx.buildHarvest([j],0).crops[0].differences[0],'v')
 assert.throws(()=>ctx.inspectTable('b.json','[{"v":1,"v":2}]'))
 assert.throws(()=>ctx.buildHarvest([a,j],0))
 const bad=Buffer.from('Name,Value\nAndré,2','latin1')
 await assert.rejects(load(bad))
 assert.equal((await load(bad,'windows-1252')).data[0][0],'André')
 assert.equal((await load(Buffer.from('\ufeffName,Amount\nA,2','utf16le'))).data[0][1],'2')
 const r=ms=>({i:1,question:'Test?',pass:true,ms})
 assert.match(ctx.pilotSummary([r(100)],[r(120)]),/20.0%/)
 assert.match(ctx.pilotSummary([r(100)],[]),/No complete/)
 console.log('Harvest verification passed')
})()
