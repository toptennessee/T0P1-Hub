const E=require('./engine.cjs'),assert=require('node:assert/strict');
const sample=['PARIS','COFFEE','JAZZ','PIZZA','SUMMER','MILO','DANCE','ROSES','BEACH','CAKE'].map(answer=>({answer,clue:'Sample clue'}));
const entries=E.parseRows(sample).entries;const l=E.layout(entries);
assert.equal(l.placed.length,10);assert.equal(l.unplaced.length,0);
assert.equal(E.normalizeAnswer("Café au lait!"),'CAFEAULAIT');
assert.equal(E.parseRows([{answer:'A',clue:'X'}]).errors.length,1);
assert.equal(E.parseRows([{answer:'DOG',clue:'A'},{answer:'dog',clue:'B'}]).errors.length,1);
assert.equal(E.layout(E.parseRows([{answer:'AAA',clue:'A'},{answer:'BBB',clue:'B'}]).entries).unplaced.length,1);
for(const w of l.placed){assert.ok(w.number>0);for(let i=0;i<w.word.length;i++){const x=w.x+(w.dir==='across'?i:0),y=w.y+(w.dir==='down'?i:0),c=l.g.get(x+','+y);assert.equal(c.letter,w.word[i]);assert.equal(c[w.dir],true)}}
assert.equal(E.layout(entries).score,l.score);
console.log('7 checks passed; all placed words and numbering verified.');
