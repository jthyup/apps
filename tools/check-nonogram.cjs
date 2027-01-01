// node tools/check-nonogram.cjs
// Independent test: enumerate runs in a single line, without consulting the picture.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const logic=require('../nonogram/logic.js');
const albums=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../nonogram/puzzles.js'),'utf8')+'\nalbums');
function patterns(n,clues){
  if(!clues[0])return [0];
  const out=[];
  function place(group,first,mask){
    if(group===clues.length){out.push(mask);return;}
    const available=n-clues.slice(group).reduce((a,b)=>a+b,0)-(clues.length-group-1);
    for(let k=first;k<=available;k++){
      const width=clues[group];
      place(group+1,k+width+1,mask|(((1<<width)-1)<<k));
    }
  }
  place(0,0,0);
  return out;
}
function verify(board,label){
  const {n,lines,answer}=board;
  const candidates=lines.map(line=>patterns(n,line.clues));
  const marks=Array(n*n).fill(0);
  let remaining=marks.length, rounds=0;
  while(remaining){
    const previous=remaining;
    for(const [k,line] of lines.entries()){
      let yes=0,no=0;
      line.cells.forEach((i,p)=>{
        if(marks[i]===1)yes|=1<<p;
        if(marks[i]===-1)no|=1<<p;
      });
      const valid=candidates[k]=candidates[k].filter(bits=>(bits&yes)===yes&&!(bits&no));
      assert(valid.length>0,label+' contradictory clues');
      let any=0,all=valid[0];
      for(const bits of valid){any|=bits;all&=bits;}
      const forced=[];
      line.cells.forEach((i,p)=>{
        if(marks[i])return;
        if(all&(1<<p))forced.push({i,value:1});
        if(!(any&(1<<p)))forced.push({i,value:-1});
      });
      assert.deepEqual(logic.deduce(line,marks),{count:valid.length,moves:forced},label);
      for(const {i,value} of forced){marks[i]=value;remaining--;}
    }
    rounds++;
    assert(remaining<previous,label+' stalled with '+remaining+' unknown cells');
  }
  assert.deepEqual(marks.map(x=>+(x===1)),answer,label);
  // Also play one hint at a time, checking that the chosen move follows from its clue.
  marks.fill(0);
  let steps=0;
  while(!logic.complete(board,marks)){
    const h=logic.nextHint(board,marks);
    assert(h&&!h.error&&marks[h.i]===0&&++steps<=n*n,label);
    assert(logic.deduce(lines[h.k],marks).moves.some(m=>m.i===h.i&&m.value===h.value),label);
    marks[h.i]=h.value;
  }
  return rounds;
}
const seen=new Set();
for(const n of [5,10,15,20,25,30]){
  assert.equal(albums[n].length,20);
  let longest=0;
  for(const [name,...rows] of albums[n]){
    assert.equal(rows.length,n,name);
    assert(rows.every(row=>row.length===n&&/^[.#]+$/.test(row)),name);
    assert(!seen.has(rows.join('')),name);
    seen.add(rows.join(''));
    const puzzle=logic.puzzle(rows);
    longest=Math.max(longest,verify(puzzle,n+' '+name));
  }
  console.log(n+'x'+n+': verified 20, max '+longest+' passes');
}
console.log('All '+seen.size+' puzzles solved from blank grids, no guesses.');
