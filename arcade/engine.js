'use strict';
// Pure puzzle generators. A level number recreates the same board on another device.
const Puzzles=(()=>{
function rng(seed){
  let a=0x7abc159;
  for(const c of String(seed))a=Math.imul(a^c.charCodeAt(0),16777619);
  return ()=>{a=(Math.imul(1664525,a)+1013904223)>>>0;return a/4294967296};
}
function shuffle(items,r=Math.random){
  const a=items.slice();
  for(let i=a.length-1;i;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
const range=n=>Array.from({length:n},(_,i)=>i);
function around(i,n,diagonal=false){
  const x=i%n,y=Math.floor(i/n),out=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if(!dx&&!dy||!diagonal&&dx&&dy||x+dx<0||x+dx>=n||y+dy<0||y+dy>=n)continue;
    out.push(i+dy*n+dx);
  }
  return out;
}
const row=i=>Math.floor(i/9),col=i=>i%9,box=i=>Math.floor(i/27)*3+Math.floor(col(i)/3);
function solutionCount(input){
  const board=input.slice(),a=Array(9).fill(0),b=a.slice(),c=a.slice();
  const toggle=(i,bit)=>{a[row(i)]^=bit;b[col(i)]^=bit;c[box(i)]^=bit};
  const possible=i=>511&~(a[row(i)]|b[col(i)]|c[box(i)]);
  for(let i=0;i<81;i++)if(board[i]){
    const v=1<<(board[i]-1);
    if(!(possible(i)&v))return 0;
    toggle(i,v);
  }
  let solutions=0;
  function search(){
    let pick=-1,choices=0,size=10;
    for(let i=0;i<81;i++)if(!board[i]){
      const mask=possible(i);
      if(!mask)return;
      let count=0;
      for(let m=mask;m;m&=m-1)count++;
      if(count<size){size=count;choices=mask;pick=i;if(count===1)break}
    }
    if(pick<0){solutions++;return}
    board[pick]=1;
    for(let m=choices;m&&solutions<2;m&=m-1){
      const bit=m&-m;
      toggle(pick,bit);search();toggle(pick,bit);
    }
    board[pick]=0;
  }
  search();return solutions;
}
function sudoku(level,mode){
  const r=rng('s'+mode+'-'+level),triples=()=>shuffle([0,1,2],r).flatMap(t=>shuffle([0,1,2],r).map(i=>3*t+i));
  const rows=triples(),cols=triples(),nums=shuffle(range(9),r);
  const answer=rows.flatMap(y=>cols.map(x=>nums[(y*3+Math.floor(y/3)+x)%9]+1));
  const start=answer.slice();
  let left=[38,46,54][mode];
  for(const i of shuffle(range(81),r)){
    start[i]=0;
    if(solutionCount(start)!==1)start[i]=answer[i];
    else if(!--left)break;
  }
  return {answer,start};
}
function gems(n,count,first,seed){
  const safe=new Set([first,...around(first,n,true)]);
  const traps=shuffle(range(n*n).filter(i=>!safe.has(i)),rng('g'+seed+':'+first)).slice(0,count);
  return range(n*n).map(i=>traps.includes(i)?-1:around(i,n,true).filter(v=>traps.includes(v)).length);
}
function flood(board,n,start,open,flags){
  const todo=[start];
  while(todo.length){
    const i=todo.pop();
    if(open[i]||flags[i]||board[i]===-1)continue;
    open[i]=1;
    if(!board[i])todo.push(...around(i,n,true));
  }
}
// Backbite moves mix a complete path without leaving holes. Cut it into star pairs.
function links(level,mode){
  const r=rng('l'+mode+'-'+level),n=5+mode,colors=4+mode;
  let best,quality=-Infinity;
  for(let trial=0;trial<32;trial++){
    const path=range(n*n).map(i=>Math.floor(i/n)%2?i+n-1-2*(i%n):i);
    for(let k=0;k<n*n*3;k++){
      if(r()<.5)path.reverse();
      const near=around(path[0],n).filter(i=>path[1]!==i);
      const index=path.indexOf(near[Math.floor(r()*near.length)]);
      path.splice(0,index,...path.slice(0,index).reverse());
    }
    const sizes=Array(colors).fill(4);
    for(let k=colors*4;k<n*n;k++)sizes[Math.floor(r()*colors)]++;
    const lines=sizes.map(len=>path.splice(0,len));
    const score=lines.reduce((q,line)=>{
      const a=line[0],b=line.at(-1),d=Math.abs(a%n-b%n)+Math.abs(Math.floor(a/n)-Math.floor(b/n));
      return q+(d<2?-10:d)+Number(line.some((i,k)=>k>1&&i-line[k-1]!==line[k-1]-line[k-2]));
    },0);
    if(score>quality){quality=score;best=lines}
  }
  return {n,lines:best};
}
const shapes=[
  ['1'],['11'],['111'],['1111'],['11111'],['11','11'],['10','11'],
  ['100','111'],['111','010'],['110','011'],['01','11','10'],['111','111'],['100','100','111']
];
function deal(r=Math.random){
  return range(3).map(()=>{
    let shape=shapes[Math.floor(r()*shapes.length)];
    for(let k=Math.floor(r()*4);k>0;k--)shape=range(shape[0].length).map(i=>shape.map(s=>s[i]).reverse().join(''));
    return {shape,tone:1+Math.floor(r()*6)};
  });
}
function fit(board,piece,i){
  if(!piece||i<0||i>=64)return null;
  const cells=[];
  for(let y=0;y<piece.shape.length;y++)for(let x=0;x<piece.shape[y].length;x++){
    if(piece.shape[y][x]!=='1')continue;
    const k=i+y*8+x;
    if(i%8+x>=8||k>=64||board[k])return null;
    cells.push(k);
  }
  return cells;
}
function place(board,piece,i){
  const cells=fit(board,piece,i);
  if(!cells)return null;
  for(const k of cells)board[k]=piece.tone;
  const lines=[];
  for(let j=0;j<8;j++)for(const line of [range(8).map(x=>j*8+x),range(8).map(y=>y*8+j)])
    if(line.every(k=>board[k]))lines.push(line);
  for(const k of lines.flat())board[k]=0;
  return lines;
}
const directions=n=>[-n,-1,1,n];
function shift(state,d){
  let {p,crates,walls}=state;
  const next=p+d;
  if(walls.includes(next))return null;
  const push=crates.includes(next);
  if(push&&(walls.includes(next+d)||crates.includes(next+d)))return null;
  return {p:next,crates:push?crates.map(k=>k===next?k+d:k):crates.slice()};
}
// Reverse a series of legal pulls starting from a solved warehouse.
function warehouse(level,mode){
  const n=6+mode,r=rng('w'+mode+'-'+level);
  const edge=range(n*n).filter(i=>i<n||i>=n*(n-1)||i%n===0||i%n===n-1);
  let best,quality=-1;
  for(let t=0;t<42;t++){
    const interior=shuffle(range(n*n).filter(i=>!edge.includes(i)),r);
    const walls=edge.concat(interior.splice(0,mode+1));
    let p=interior.pop();
    const goals=interior.slice(0,mode+1),crates=goals.slice(),moves=[];
    let last=0;
    for(let j=0;j<40+mode*20;j++){
      const free=d=>!walls.includes(p+d)&&!crates.includes(p+d);
      const steps=directions(n).filter(free);
      if(!steps.length)break;
      const pull=steps.filter(d=>crates.includes(p-d));
      const pool=pull.length&&r()<.86?pull:steps.filter(d=>d!==-last);
      const d=pool.length?pool[Math.floor(r()*pool.length)]:steps[0];
      const k=crates.indexOf(p-d),drag=k>=0&&pull.includes(d);
      moves.push({d:-d,drag});
      if(drag)crates[k]=p;
      p+=d;last=d;
      if(!drag||crates.some(i=>goals.includes(i)))continue;
      const cost=crates.reduce((q,i)=>q+Math.min(...goals.map(g=>Math.abs(g%n-i%n)+Math.abs(Math.floor(g/n)-Math.floor(i/n)))),0);
      const score=cost*100-j;
      if(score>quality){quality=score;best={n,p,walls,crates:crates.slice(),goals,route:moves.map(m=>m.d).reverse()}}
    }
  }
  if(!best)return warehouse(level+307,mode);
  return best;
}
function route(state,limit=50000){
  const {n,goals,walls}=state,seen=new Set(),q=[{p:state.p,crates:state.crates,first:0}];
  for(let head=0;head<q.length&&head<limit;head++){
    const node=q[head];
    for(const d of directions(n)){
      const next=shift({...node,walls},d);
      if(!next)continue;
      const key=next.p+'-'+next.crates.sort((a,b)=>a-b).join('.');
      if(seen.has(key))continue;
      seen.add(key);next.first=node.first||d;
      if(next.crates.every(k=>goals.includes(k)))return next.first;
      if(next.crates.some(k=>!goals.includes(k)&&(walls.includes(k+1)||walls.includes(k-1))&&(walls.includes(k+n)||walls.includes(k-n))))continue;
      q.push(next);
    }
  }
  return 0;
}
return {rng,shuffle,range,around,sudoku,solutionCount,gems,flood,links,deal,fit,place,shift,warehouse,route};
})();
if(typeof module!=='undefined')module.exports=Puzzles;
