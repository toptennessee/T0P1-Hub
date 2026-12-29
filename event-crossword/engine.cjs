(function(root){
'use strict';
function normalizeAnswer(s){return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'')}
function parseRows(rows){const entries=[],errors=[],seen=new Set();rows.forEach((r,i)=>{const raw=String(r.answer||'').trim(),clue=String(r.clue||'').trim();if(!raw&&!clue)return;const word=normalizeAnswer(raw);if(word.length<2||word.length>22||!clue){errors.push('Clue '+(i+1)+': enter a clue and an answer of 2–22 letters or digits.');return}if(seen.has(word)){errors.push('Clue '+(i+1)+': duplicate answer '+word+'.');return}seen.add(word);entries.push({word,clue,id:i});});return{entries,errors}}
const key=(x,y)=>x+','+y;
const cell=(g,x,y)=>g.get(key(x,y));
function canPlace(g,w,x,y,dir){const dx=dir==='across'?1:0,dy=1-dx;if(cell(g,x-dx,y-dy)||cell(g,x+dx*w.length,y+dy*w.length))return 0;let crosses=0;for(let i=0;i<w.length;i++){const xx=x+dx*i,yy=y+dy*i,c=cell(g,xx,yy);if(c){if(c.letter!==w[i]||c[dir])return 0;crosses++;}else if(cell(g,xx-dy,yy-dx)||cell(g,xx+dy,yy+dx))return 0;}return crosses}
function add(g,e,x,y,dir){const dx=dir==='across'?1:0,dy=1-dx;for(let i=0;i<e.word.length;i++){const k=key(x+dx*i,y+dy*i);const c=g.get(k)||{letter:e.word[i],x:x+dx*i,y:y+dy*i};c[dir]=true;g.set(k,c)}return {...e,x,y,dir}}
function bounds(g){const cs=[...g.values()];if(!cs.length)return {minX:0,minY:0,width:0,height:0};const xs=cs.map(c=>c.x),ys=cs.map(c=>c.y),minX=Math.min(...xs),minY=Math.min(...ys);return{minX,minY,width:Math.max(...xs)-minX+1,height:Math.max(...ys)-minY+1}}
function tryLayout(entries,seed){const order=entries.slice().sort((a,b)=>b.word.length-a.word.length||a.id-b.id);if(seed){let n=seed;for(let i=order.length-1;i>0;i--){n=(n*1664525+1013904223)>>>0;const j=n%(i+1);[order[i],order[j]]=[order[j],order[i]]}}
 const g=new Map(),placed=[],pending=order.slice();if(!pending.length)return {g,placed,unplaced:[]};placed.push(add(g,pending.shift(),0,0,'across'));let progress=true;
 while(pending.length&&progress){progress=false;for(let i=0;i<pending.length;i++){const e=pending[i],candidates=[],b=bounds(g);for(const c of g.values()){for(let j=0;j<e.word.length;j++)if(e.word[j]===c.letter){for(const dir of ['across','down']){if(c[dir])continue;const x=c.x-(dir==='across'?j:0),y=c.y-(dir==='down'?j:0),cross=canPlace(g,e.word,x,y,dir);if(!cross)continue;const maxX=Math.max(b.minX+b.width-1,x+(dir==='across'?e.word.length-1:0)),maxY=Math.max(b.minY+b.height-1,y+(dir==='down'?e.word.length-1:0)),width=maxX-Math.min(b.minX,x)+1,height=maxY-Math.min(b.minY,y)+1;
 candidates.push({x,y,dir,score:cross*90-width*height-Math.abs(width-height)*2});}}}
 if(candidates.length){candidates.sort((a,b)=>b.score-a.score);const c=candidates[0];placed.push(add(g,e,c.x,c.y,c.dir));pending.splice(i--,1);progress=true;}
 }}
 return {g,placed,unplaced:pending};
}
function layout(entries,seed=0){let best=null;for(let i=0;i<24;i++){const a=tryLayout(entries,(seed+i)*193+ (i===0&&seed===0?-193*0:1));const b=bounds(a.g);const score=a.placed.length*100000-b.width*b.height*10-Math.abs(b.width-b.height);if(!best||score>best.score){best={...a,...b,score}}}
 const starts=new Map();const sorted=best.placed.slice().sort((a,b)=>a.y-b.y||a.x-b.x);let num=0;for(const w of sorted){let k=key(w.x,w.y);if(!starts.has(k))starts.set(k,++num);w.number=starts.get(k)}
 return {...best,placed:sorted,cells:[...best.g.values()].map(c=>({...c,number:starts.get(key(c.x,c.y))||null}))};}
const api={normalizeAnswer,parseRows,layout,canPlace,bounds};if(typeof module!=='undefined')module.exports=api;else root.Crossword=api;
})(typeof globalThis!=='undefined'?globalThis:this);
