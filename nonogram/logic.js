// A line uses one bit per cell. The largest board is 30 by 30.
(function (root) {
  'use strict';
  const cache = new WeakMap();

  function runs(line) {
    let count=0, result=[];
    for(const v of line) {
      if(v===1) count++;
      else if(count){result.push(count); count=0;}
    }
    if(count) result.push(count);
    return result.length ? result : [0];
  }

  function puzzle(rows) {
    const n=rows.length;
    const answer=Array.from(rows.join(''), v=>Number(v==='#'));
    const lines=Array.from({length:n*2},(_,k)=>{
      const cells=Array.from({length:n},(_,j)=>k<n ? k*n+j : j*n+k-n);
      const clues=runs(cells.map(i=>answer[i]));
      return {cells,clues};
    });
    return {n,answer,lines};
  }

  // -1 is an X, 0 is unknown, 1 is paint. Only use visible information.
  function deduce(line,marks) {
    let on=0, off=0;
    line.cells.forEach((i,j)=>{
      if(marks[i]===1) on|=1<<j;
      if(marks[i]===-1) off|=1<<j;
    });
    const last=cache.get(line);
    if(last && last.on===on && last.off===off) return last.result;
    const n=line.cells.length, groups=line.clues[0]===0?[]:line.clues;
    const memo=[],none={count:0,any:0,all:0,done:0},blank={count:1,any:0,all:0,done:0};
    // Summarize the union and intersection of every legal continuation.
    // Only (position, next group) matters. No list of arrangements is stored.
    function suffix(x,g){
      if(g===groups.length) return (on>>>x)?none:blank;
      const len=groups[g],end=x+len;
      if(end>n) return none;
      const id=g*n+x;
      if(memo[id]) return memo[id];
      const gap=(on&(1<<x))?none:suffix(x+1,g);
      const block=((1<<len)-1)<<x;
      if((off&block)||(on&(1<<end))) return memo[id]=gap;
      const tail=suffix(end<n?end+1:end,g+1);
      if(!tail.count) return memo[id]=gap;
      const filled=block|tail.all;
      // One bit per clue, in order. A group is finished only if its cells
      // are painted in every placement consistent with this visible line.
      const done=tail.done|((on&block)===block?1<<g:0);
      return memo[id]={
        count:gap.count+tail.count,
        any:gap.any|block|tail.any,
        all:gap.count?gap.all&filled:filled,
        done:gap.count?gap.done&done:done
      };
    }
    const {count,any,all,done}=suffix(0,0);
    const moves=[];
    if(count) line.cells.forEach((i,j)=>{
      if(!marks[i] && ((all&(1<<j)) || !(any&(1<<j))))
        moves.push({i,value:(all&(1<<j))?1:-1});
    });
    const completed=line.clues.map((len,g)=>len===0?count>0:Boolean(done&(1<<g)));
    const result={count,moves,completed};
    cache.set(line,{on,off,result});
    return result;
  }

  // Derive automatic Xs from the visible counts. Only player marks are saved,
  // so reopening a line cannot erase a manual X or one from the other axis.
  function withAutoX(lines,marks) {
    const visible=marks.slice();
    for(const {cells,clues} of lines){
      const needed=clues.reduce((total,size)=>total+size,0);
      let filled=0;
      for(const i of cells)if(marks[i]===1)filled++;
      if(filled===needed){
        for(const i of cells)if(marks[i]===0)visible[i]=-1;
      }
    }
    return visible;
  }

  function nextHint(board,marks) {
    // Correct a misplaced player mark before considering any Xs it caused.
    const error=marks.findIndex((v,i)=>v && (v===1)!==Boolean(board.answer[i]));
    if(error!==-1) return {i:error,value:0,error:true};
    const visible=withAutoX(board.lines,marks);
    let best=null,score=-1;
    board.lines.forEach((line,k)=>{
      const {count,moves}=deduce(line,visible);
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
  const engine={runs,puzzle,deduce,withAutoX,nextHint,complete};
  if(typeof module!=='undefined') module.exports=engine;
  else root.Logic=engine;
})(globalThis);
