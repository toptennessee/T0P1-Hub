const E=require('./engine.cjs'),D=require('./data.json'),A=require('node:assert/strict');let n=0;
function test(name,fn){fn();console.log('PASS',name);n++}
const q={model:'PE800',type:'any',width:0,height:0,rotate:false,budget:0,thickness:0,heavy:false,availability:false};
test('exact links count 30; family provenance 7',()=>{A.equal(D.products.filter(p=>!p.conditional).reduce((n,p)=>n+p.models.length,0),30);A.equal(D.products.filter(p=>p.conditional).reduce((n,p)=>n+p.models.length,0),7)});
test('PE800 has 4 source-listed SKUs and one family',()=>{let r=E.evaluate(D,q);A.equal(r.matches.length,4);A.equal(r.review.length,1);A.equal(r.matches.find(x=>x.p.id==='SA444').source,D.products.find(p=>p.id==='SA444').sources.PE800)});
test('PE770 does not infer SAMF180N',()=>A.ok(E.evaluate(D,{...q,model:'PE770'}).excluded.some(x=>x.p.id==='SAMF180N')));
test('5x7 magnetic under $200 excludes narrower OEM; variant remains review',()=>{let r=E.evaluate(D,{...q,type:'magnetic',width:5,height:7,budget:200});A.deepEqual(r.matches.map(x=>x.p.id),['LM6']);A.ok(r.review.some(x=>x.p.id==='SA444MK'))});
test('stock requirement never claims unknown availability',()=>{let r=E.evaluate(D,{...q,availability:true});A.equal(r.matches.length,0);A.ok(r.excluded.some(x=>x.p.id==='LM6'))});
test('thickness constraint excludes stated 2mm limit',()=>{let r=E.evaluate(D,{...q,thickness:3});A.ok(r.excluded.some(x=>x.p.id==='SAMF180N'));A.equal(r.matches.length,0)});
test('not inferred family model',()=>A.ok(E.evaluate(D,{...q,model:'NS2850D'}).excluded.some(x=>x.p.id==='SA444MK')));
test('unknown model',()=>A.equal(E.evaluate(D,{...q,model:'OTHER'}).unknown,true));
console.log(n+' checks passed');
