// node tools/check-nonogram.cjs
// Independent test: enumerate runs in a single line, without consulting the picture.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const logic=require('../nonogram/logic.js');
const albums=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../nonogram/puzzles.js'),'utf8')+'\nalbums');
// The total alone triggers Xs, even when separate groups have been joined.
const line={cells:[0,1,2,3,4],clues:[2,1]};
const wrong=Object.freeze([1,1,1,0,-1]);
assert.deepEqual(logic.withAutoX([line],wrong),[1,1,1,-1,-1]);
assert.deepEqual(logic.withAutoX([line],[1,1,0,0,-1]),[1,1,0,0,-1]);
assert.deepEqual(logic.withAutoX([line],[1,1,1,1,0]),[1,1,1,1,0]);
assert.deepEqual(logic.withAutoX([{cells:[0,1],clues:[0]}],[0,0]),[-1,-1]);
function checkClues(clues,pattern,expected){
  const marks=Array.from(pattern,c=>c==='#'?1:c==='x'?-1:0);
  const line={cells:marks.map((_,i)=>i),clues};
  assert.deepEqual(logic.deduce(line,marks).completed,expected,clues+' '+pattern);
}
checkClues([4,2],'...##...##',[false,true]);
checkClues([4,2],'...##...#.',[false,false]);
checkClues([4,2],'..####..##',[true,true]);
checkClues([2,4],'##...##...',[true,false]);
checkClues([2,2],'##........',[true,false]);
checkClues([2,2],'........##',[false,true]);
checkClues([2,2],'....##....',[false,false]);
checkClues([2,2],'....##..xx',[false,true]);
checkClues([1,2,1],'..x##x..',[false,true,false]);
checkClues([0],'.....',[true]);
checkClues([0],'....#',[false]);
checkClues([1,1],'##...',[false,false]);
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
      // Check each ordered group against all remaining line patterns.
      const completed=line.clues.map(()=>true);
      for(const bits of valid){
        let pos=0;
        for(let g=0;g<line.clues.length;g++){
          while(pos<n&&!(bits&(1<<pos)))pos++;
          const end=pos+line.clues[g];
          for(;pos<end;pos++)if(!(yes&(1<<pos)))completed[g]=false;
        }
      }
      assert.deepEqual(logic.deduce(line,marks),{count:valid.length,moves:forced,completed},label);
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
    const visible=logic.withAutoX(lines,marks);
    for(let i=0;i<marks.length;i++){
      if(visible[i]!==marks[i])assert(marks[i]===0 && visible[i]===-1 && !answer[i],label);
    }
    const h=logic.nextHint(board,marks);
    assert(h&&!h.error&&visible[h.i]===0&&++steps<=n*n,label);
    assert(logic.deduce(lines[h.k],visible).moves.some(m=>m.i===h.i&&m.value===h.value),label);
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
