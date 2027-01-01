// Each bit in a line pattern represents a filled cell.
(function (root) {
  'use strict';
  const cache = new Map();

  function runs(line) {
    let count=0, result=[];
    for(const v of line) {
      if(v===1) count++;
      else if(count){result.push(count); count=0;}
    }
    if(count) result.push(count);
    return result.length ? result : [0];
  }

  function patterns(n, clues) {
    const key=n+':'+clues.join(',');
    if(cache.has(key)) return cache.get(key);
    const result=[];
    function place(i,start,bits) {
      if(i===clues.length || !clues[i]) { result.push(bits); return; }
      let need=clues.length-1-i;
      for(let k=i;k<clues.length;k++) need+=clues[k];
      for(let p=start;p<=n-need;p++)
        place(i+1,p+clues[i]+1,bits|(((1<<clues[i])-1)<<p));
    }
    place(0,0,0);
    cache.set(key,result);
    return result;
  }

  function puzzle(rows) {
    const n=rows.length;
    const answer=Array.from(rows.join(''), v=>Number(v==='#'));
    const lines=Array.from({length:n*2},(_,k)=>{
      const cells=Array.from({length:n},(_,j)=>k<n ? k*n+j : j*n+k-n);
      const clues=runs(cells.map(i=>answer[i]));
      return {cells,clues,possible:patterns(n,clues)};
    });
    return {n,answer,lines};
  }

  // -1 is an X, 0 is unknown, 1 is paint. Only use visible information.
  function deduce(line,marks) {
    let on=0, off=0, any=0, all=(1<<line.cells.length)-1, count=0;
    line.cells.forEach((i,j)=>{
      if(marks[i]===1) on|=1<<j;
      if(marks[i]===-1) off|=1<<j;
    });
    for(const bits of line.possible) {
      if((bits&on)!==on || (bits&off)!==0) continue;
      count++;
      any|=bits;
      all&=bits;
    }
    const moves=[];
    if(count) line.cells.forEach((i,j)=>{
      if(!marks[i] && ((all&(1<<j)) || !(any&(1<<j))))
        moves.push({i,value:(all&(1<<j))?1:-1});
    });
    return {count,moves};
  }

  function nextHint(board,marks) {
    const error=marks.findIndex((v,i)=>v && (v===1)!==Boolean(board.answer[i]));
    if(error!==-1) return {i:error,value:0,error:true};
    let best=null,score=-1;
    board.lines.forEach((line,k)=>{
      const {count,moves}=deduce(line,marks);
      if(!moves.length) return;
      const fill=moves.find(m=>m.value===1);
      const points=(fill?100:0)+(count===1?30:0)+moves.length;
      if(points>score) {
        best={...(fill||moves[0]),k,count};
        score=points;
      }
    });
    return best;
  }
  function complete(board,marks) {
    return board.answer.every((bit,i)=>bit===Number(marks[i]===1));
  }
  const engine={runs,puzzle,deduce,nextHint,complete};
  if(typeof module!=='undefined') module.exports=engine;
  else root.Logic=engine;
})(globalThis);
