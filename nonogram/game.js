(async () => {
'use strict';
const $=id=>document.getElementById(id);
const board=$('board'), squares=$('squares'), panel=$('panel'), content=$('content');
const sizes=[5,10,15,20,25,30], names={5:'입문',10:'기본',15:'도전',20:'고급',25:'달인',30:'명인'};
const prefix='starlight.nonogram.v1.', memory={};
const icon=id=>'<svg class="ico" aria-hidden="true"><use href="#'+id+'"/></svg>';
const pad=x=>String(x).padStart(2,'0');
const format=ms=>{
  const t=Math.floor(ms/1000);
  return (t>=3600?Math.floor(t/3600)+':':'')+pad(Math.floor(t/60)%60)+':'+pad(t%60);
};
let cloud=null,offline=false;
Arcade.watch(()=>cloud?.account.uid);
if(Arcade.session().uid){
  const shell=document.querySelector('.game');
  shell.inert=true;
  $('connecting').hidden=false;
  try{cloud=await PuzzleSave.open()}catch{offline=true}
  $('connecting').hidden=true;
  shell.inert=false;
}
function read(k) {
  if(cloud)return cloud.values[k]??null;
  if(offline)return memory[k]??null;
  if(Object.hasOwn(memory,k))return memory[k];
  try {return JSON.parse(localStorage.getItem(prefix+k));} catch {return null;}
}
let storageWarning=false;
function write(k,value) {
  if(cloud)return cloud.put(k,value);
  if(offline){memory[k]=value;return}
  try {localStorage.setItem(prefix+k,JSON.stringify(value));delete memory[k];}
  catch {memory[k]=value;storageWarning=true;}
}
let n,index,game,key,marks,inks,albumInk,history,won,elapsed,started,ticking=0,record,mode=1,drag,hover=-1;
let tiles=[],cellStates=[],clues=[],noticeTimer,winTimer,audio,sound=read('audio')!==false,focusCell=0;
const map=$('map'),overview=$('overview'),ctx=overview.getContext('2d');
let zoomed=false,pan=null,originX=0,originY=0,visible=0,cellSize=0,band=0,rules=[];
function beep(type) {
  if(!sound) return;
  try {
    const AudioCtx=window.AudioContext||window.webkitAudioContext;
    if(!audio) audio=new AudioCtx();
    if(audio.state==='suspended') audio.resume().catch(()=>{});
    const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
    const hz=type==='win'?900:type==='mark'?390:type==='erase'?260:640;
    const duration=type==='win'?.42:.09;
    osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(type==='win'?hz*1.8:hz*.65,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.045,t+.007);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);osc.stop(t+duration+.02);
  }catch{}
}
function soundIcon(){
  $('sound').setAttribute('aria-pressed',sound);
  $('sound').title=sound?'효과음 끄기':'효과음 켜기';
  $('sound').innerHTML=icon(sound?'speaker':'mute');
}
$('sound').onclick=()=>{sound=!sound;write('audio',sound);soundIcon();beep('tap');};
soundIcon();
function notice(msg='',ms=2700){
  clearTimeout(noticeTimer);
  $('notice').textContent=msg;
  if(msg) noticeTimer=setTimeout(()=>notice(),ms);
}
function timeNow(){return elapsed+(ticking?performance.now()-ticking:0);}
function showTime(){const label=format(timeNow());if($('time').textContent!==label) $('time').textContent=label;}
function freeze(){elapsed=timeNow();ticking=0;showTime();}
function resume(){if(!ticking&&started&&!won&&!panel.open&&!document.hidden) ticking=performance.now();}
function save() {
  const view=n>=20?{zoomed,x:originX,y:originY}:undefined;
  const colors=inks.some(Boolean)?inks.join(''):'';
  write(key,{marks,colors,albumInk:won?'':albumInk,elapsed:Math.round(timeNow()),started,won,record,view,history:history.slice(-80)});
}
setInterval(showTime,250);
setInterval(()=>{if(ticking&&!drag)save();},5000);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){endDrag();freeze();save();cloud?.flush();}else resume();
});
window.addEventListener('pagehide',()=>{endDrag();freeze();save();cloud?.flush();});
window.addEventListener('pageshow',resume);

function cat(){
  const art=[
    '.......................',
    '......w.........w......',
    '.....wow.......wow.....',
    '.....wppw.....wppw.....',
    '..s..wpppwwwwwpppw..s..',
    '.sss.wppwwwwwwwppw.sss.',
    '..s..wwwwwwwwwwwww..s..',
    '....wwwwwwwwwwwwwww....',
    '....wwwnnwwwwwnnwww....',
    '....wwwnnwwwwwnnwww....',
    '....wppwwwwnwwwwppw....',
    '.....wwwswnwnwswww.....',
    '.....owwwwwwwwwwwo.....',
    '......obbbbbbbbbo......',
    '.....wwbbbsysbbbww.....',
    '....wwwwbbbybbbwwww....',
    '....owwo.......owwo....'
  ];
  const colors={w:'#fff6dd',o:'#ddc9ad',p:'#ffa998',s:'#ffdf76',y:'#f79e32',b:'#4e8cf0',n:'#0b2050'};
  let svg='<svg viewBox="0 0 23 18" shape-rendering="crispEdges">';
  art.forEach((r,y)=>[...r].forEach((p,x)=>{if(colors[p])svg+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+colors[p]+'"/>';}));
  $('mascot').innerHTML=svg+'</svg>';
}
cat();

function setMode(v){
  mode=v;
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.mode===mode));
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{setMode(+b.dataset.mode);beep('tap');});

// Stable color indices are independent of the puzzle's 1, 0 and -1 marks.
const palette=[
  ['노랑','#ffda69'],['주황','#ff9d48'],['빨강','#ff656d'],['분홍','#ff94da'],
  ['보라','#bc95ff'],['파랑','#61afff'],['민트','#48e5db'],['초록','#89e66a']
];
const inkIndex=value=>Number.isInteger(value)&&value>=0&&value<palette.length?value:0;
const inkString=(s,length)=>typeof s==='string'&&s.length===length&&/^[0-7]+$/.test(s)?s:'';
let brush=inkIndex(read('brush'));
function showBrush(){
  const [name,color]=palette[brush];
  $('colorPicker').style.setProperty('--paint',color);
  $('colorPicker').title='칠하기 색상 · '+name+' (C)';
  $('colorPicker').setAttribute('aria-label','색상 선택, 현재 '+name);
}
showBrush();
function pickColor(){
  if(drag||pan||panel.open)return;
  const hasPaint=marks.includes(1);
  modal('palette','칠하기 색상',
    '<div class="swatches">'+palette.map(([name,color],i)=>
      '<button data-ink="'+i+'" aria-pressed="'+(i===brush)+'" style="--paint:'+color+'">'+
      '<i class="ink-block" aria-hidden="true"></i>'+name+'</button>').join('')+'</div>'+
    (hasPaint?'<label class="recolor"><input type="checkbox" id="recolor">이미 칠한 칸도 함께 바꾸기</label>':''));
  content.querySelectorAll('[data-ink]').forEach(button=>button.onclick=()=>{
    brush=Number(button.dataset.ink);
    write('brush',brush);showBrush();setMode(1);
    if($('recolor')?.checked){
      const changes=[];
      marks.forEach((v,i)=>{if(v===1)change(i,1,changes,brush);});
      if(changes.length){
        if(!won)remember(changes);
        refreshBoard();save();
      }
    }
    panel.close();beep('tap');
  });
  content.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
}
$('colorPicker').onclick=pickColor;

function startingMarks(){
  const m=Array(n*n).fill(0);
  // A few editable examples for the introductory puzzle.
  if(n===10 && index===0){
    for(const i of [4,5,14,15,23,24,25,26]) m[i]=1;
    for(const i of [2,7,13,16]) m[i]=-1;
  }
  return m;
}
function openGame(size,number,fresh=false){
  if(key){endDrag();freeze();save();}
  clearTimeout(winTimer);
  n=size;index=number;key=n+'-'+index;game=Logic.puzzle(albums[n][index].slice(1));
  let data=cloud?structuredClone(read(key)):read(key);
  record=Number.isFinite(data?.record)?data.record:null;
  albumInk=inkString(data?.won?data.colors:data?.albumInk,n*n);
  if(fresh||!Array.isArray(data?.marks)||data.marks.length!==n*n||data.marks.some(v=>![-1,0,1].includes(v))) data=null;
  marks=data?.marks||startingMarks();
  const colors=inkString(data?.colors,n*n);
  inks=marks.map((v,i)=>v===1?(data?Number(colors[i]||0):brush):0);
  elapsed=Number.isFinite(data?.elapsed)?data.elapsed:0;
  started=Boolean(data?.started);won=Logic.complete(game,marks);ticking=0;
  history=Array.isArray(data?.history)?data.history:[];
  focusCell=0;hover=-1;drag=null;pan=null;
  const smallScreen=matchMedia('(pointer:coarse), (max-width:760px)').matches;
  zoomed=n>=20&&!won&&(data?.view?.zoomed??(smallScreen&&board.clientWidth/n<17));
  originX=Number.isInteger(data?.view?.x)?data.view.x:0;
  originY=Number.isInteger(data?.view?.y)?data.view.y:0;
  map.style.setProperty('--division',500/n+'%');
  overview.width=overview.height=n;
  $('zoom').hidden=n<20;
  if(panel.open) panel.close();
  notice();setMode(1);
  $('dimensions').textContent=n+' × '+n;
  $('level').textContent=(index+1)+'단계';
  board.setAttribute('aria-label',n+' × '+n+' 퍼즐 '+(index+1)+'단계');
  board.style.setProperty('--n',n);
  $('rows').replaceChildren();$('columns').replaceChildren();squares.replaceChildren();
  board.querySelectorAll('.rule').forEach(e=>e.remove());
  rules=[];
  clues=game.lines.map((line,k)=>{
    const elem=document.createElement('div');
    elem.className='clue';
    elem.innerHTML=line.clues.map(v=>'<span>'+v+'</span>').join('');
    $(k<n?'rows':'columns').append(elem);
    return elem;
  });
  tiles=[];cellStates=[];
  for(let row=0;row<n;row++){
    const r=document.createElement('div');
    r.className='row';r.setAttribute('role','row');
    for(let col=0;col<n;col++){
      const t=document.createElement('div');
      t.className='tile';t.id='cell-'+tiles.length;t.setAttribute('role','gridcell');
      r.append(t);tiles.push(t);
    }
    squares.append(r);
  }
  for(let j=0;j<n;j+=5) for(const vertical of [true,false]){
    const line=document.createElement('span');
    line.className='rule'+(j===0?' start':'');
    line.setAttribute('aria-hidden','true');
    line.dataset.id=j;
    line.dataset.vertical=vertical;
    board.append(line);
    rules.push({line,j,vertical});
  }
  board.setAttribute('aria-activedescendant','cell-0');
  layout();refreshBoard();showTime();save();resume();
  write('last',[n,index]);
  try{if(location.search) window.history.replaceState(null,'',location.pathname+location.hash);}catch{}
  if(won) showWin(false);
  else if(zoomed&&!started)notice('왼쪽 위 미니맵이나 숫자를 끌어 이동해요.',3800);
  if(storageWarning) notice('이 브라우저에서는 기록을 저장할 수 없어요.',5200);
}

function layout(){
  if(!game)return;
  const side=board.clientWidth;
  const most=Math.max(...game.lines.map(l=>l.clues.length));
  const scale=n===5?.38:n===10?.54:.65;
  let font=Math.min(n===15?21:25, Math.max(11,side/(n+2.4)*scale), side*.285/(most*1.04+.25));
  band=Math.round(Math.max(side*(n===5?.22:n===10?.18:.14),font*(most*1.07+.26)));
  visible=n;
  if(n>=20){
    // Fit every two-digit clue, reserving enough room for the longest line.
    const width=Math.max(...game.lines.slice(0,n).map(l=>l.clues.join('').length*.64+l.clues.length*.26+.45));
    const units=Math.max(most*1.06+.45,width);
    font=zoomed ? Math.min(20,side*.38/units,side/20) : Math.min(19,side/(n*1.30+units));
    band=Math.ceil(Math.max(zoomed?side*.216:side*.115,font*units));
    if(zoomed)visible=Math.min(n-2,Math.max(5,Math.floor((side-band)/Math.max(26,side/17))));
    if(!zoomed)font=Math.min(font,(side-band)/n*.76);
    $('zoom').innerHTML=icon(zoomed?'zoomOut':'zoomIn')+'<span>'+(zoomed?'전체':'확대')+'</span>';
    $('zoom').title=zoomed?'전체 퍼즐 보기':'퍼즐 확대';
  }
  cellSize=(side-band)/visible;
  board.classList.toggle('zoomed',zoomed);
  board.classList.toggle('compact',cellSize<15);
  board.style.setProperty('--clueW',band+'px');
  board.style.setProperty('--clueH',band+'px');
  board.style.setProperty('--hintFont',font+'px');
  board.style.setProperty('--extent',zoomed?cellSize*n+'px':'100%');
  moveView(originX,originY);
}
function moveView(x,y){
  const clamp=v=>Math.max(0,Math.min(n-visible,Math.round(v)));
  originX=clamp(x);
  originY=clamp(y);
  const dx=-originX*cellSize+'px',dy=-originY*cellSize+'px';
  squares.style.transform='translate('+dx+','+dy+')';
  $('rows').style.transform='translateY('+dy+')';
  $('columns').style.transform='translateX('+dx+')';
  const thickness=cellSize<21?1:2;
  for(const {line,j,vertical} of rules){
    const offset=j?j-(vertical?originX:originY):0;
    line.hidden=!!j&&(offset<=0||offset>=visible);
    const p=band+cellSize*offset-thickness/2;
    line.style.cssText=vertical?'top:0;bottom:0;left:'+p+'px;width:'+thickness+'px':'left:0;right:0;top:'+p+'px;height:'+thickness+'px';
  }
  $('window').style.cssText='width:'+visible/n*100+'%;height:'+visible/n*100+'%;left:'+originX/n*100+'%;top:'+originY/n*100+'%';
}
function reveal(i){
  if(!zoomed)return;
  const x=i%n,y=Math.floor(i/n);
  if(x<originX||x>=originX+visible||y<originY||y>=originY+visible)
    moveView(x-(visible-1)/2,y-(visible-1)/2);
}
new ResizeObserver(layout).observe(board);
$('zoom').onclick=()=>{
  if(drag||pan)return;
  zoomed=!zoomed;
  layout();
  reveal(focusCell);
  save();
  notice(zoomed?'왼쪽 위 미니맵이나 숫자를 끌어 이동해요.':'');
};
function jumpTo(e){
  const rect=map.getBoundingClientRect();
  moveView((e.clientX-rect.left)*n/rect.width-visible/2,(e.clientY-rect.top)*n/rect.height-visible/2);
}
for(const handle of [$('corner'),$('rows'),$('columns')]){
  handle.addEventListener('pointerdown',e=>{
    if(!zoomed||pan||drag||!e.isPrimary||e.button!==0)return;
    e.preventDefault();light(-1);notice();
    handle.setPointerCapture(e.pointerId);
    // Mobile browsers can retarget an edge tap to a nearby clue.
    const corner=$('corner').getBoundingClientRect();
    const inMap=e.clientX<corner.right&&e.clientY<corner.bottom;
    pan={id:e.pointerId,x:e.clientX,y:e.clientY,col:originX,row:originY,inMap};
    if(inMap)jumpTo(e);
  });
  handle.addEventListener('pointermove',e=>{
    if(pan?.id!==e.pointerId)return;
    if(pan.inMap)jumpTo(e);
    else moveView(pan.col+(pan.x-e.clientX)/cellSize,pan.row+(pan.y-e.clientY)/cellSize);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])
    handle.addEventListener(event,e=>{if(pan?.id===e.pointerId){pan=null;save();}});
}
board.addEventListener('wheel',e=>{
  if(!zoomed||e.ctrlKey||drag||pan)return;
  e.preventDefault();light(-1);notice();
  const delta=v=>v?Math.sign(v)*Math.max(1,Math.round(Math.abs(v)/cellSize)):0;
  moveView(originX+delta(e.shiftKey?e.deltaY:e.deltaX),originY+delta(e.shiftKey?0:e.deltaY));
},{passive:false});
function labelCell(i,state){
  const y=Math.floor(i/n),x=i%n,runs=k=>game.lines[k].clues.join(', ');
  return (y+1)+'행 '+(x+1)+'열, '+state+', 가로 '+runs(y)+', 세로 '+runs(n+x);
}
function paintCell(i,value){
  const automatic=value===-1&&marks[i]===0;
  const [name,color]=palette[inks[i]];
  const state=automatic?'자동 X 표시':value===1?name+' 칠함':value===-1?'X 표시':'빈칸';
  if(cellStates[i]===state)return;
  cellStates[i]=state;
  if(n>=20){
    ctx.fillStyle=value===1?color:value===-1?'#6084bc':'#14294d';
    ctx.fillRect(i%n,Math.floor(i/n),1,1);
  }
  if(value===1)tiles[i].style.setProperty('--paint',color);
  else tiles[i].style.removeProperty('--paint');
  tiles[i].classList.toggle('painted',value===1);
  tiles[i].classList.toggle('marked',value===-1);
  tiles[i].classList.toggle('auto-x',automatic);
  tiles[i].setAttribute('aria-label',labelCell(i,state));
}
function refreshBoard(){
  const visibleMarks=Logic.withAutoX(game.lines,marks);
  visibleMarks.forEach((value,i)=>paintCell(i,value));
  game.lines.forEach((line,k)=>{
    const {completed}=Logic.deduce(line,visibleMarks);
    completed.forEach((done,j)=>clues[k].children[j].classList.toggle('done',done));
    clues[k].classList.toggle('done',completed.every(Boolean));
  });
  $('undo').disabled=won||!history.length;
  if(won!==($('hint').dataset.won==='yes')){
    $('hint').dataset.won=won?'yes':'no';
    $('hint').innerHTML=won?icon('next')+'결과':icon('bulb')+'힌트';
  }
  $('stop').disabled=won;
}
function light(i){
  if(hover===i)return;
  hover=i;
  const y=i<0?-1:Math.floor(i/n),x=i%n;
  tiles.forEach((e,k)=>{
    e.classList.toggle('hot',k%n===x||Math.floor(k/n)===y);
    e.classList.toggle('point',k===i);
  });
  clues.forEach((e,k)=>e.classList.toggle('hot',k===y||k===n+x&&i>=0));
}
function change(i,v,changes,color){
  const next=v===1?color:0;
  if(marks[i]===v&&inks[i]===next)return;
  changes.push([i,marks[i],inks[i]]);
  marks[i]=v;inks[i]=next;
}
function remember(changes){
  if(history.length>=200)history.shift();
  history.push(changes);
}
function commit(changes){
  if(!changes.length)return;
  remember(changes);
  started=true;
  won=Logic.complete(game,marks);
  if(won){
    freeze();record=record===null?elapsed:Math.min(record,elapsed);light(-1);
    if(zoomed){zoomed=false;layout();}
    // Let the completing tap finish before placing any buttons under it.
    winTimer=setTimeout(()=>showWin(true),220);
  }else resume();
  refreshBoard();save();
}
function endDrag(){
  if(!drag)return;
  const state=drag;
  drag=null;
  if(state.touch)light(-1);
  commit(state.before);
}
function hit(x,y){
  const viewport=squares.parentElement.getBoundingClientRect();
  if(x<viewport.left||x>=viewport.right||y<viewport.top||y>=viewport.bottom)return -1;
  const rect=squares.getBoundingClientRect();
  const col=Math.floor((x-rect.left)*n/rect.width),row=Math.floor((y-rect.top)*n/rect.height);
  return col<0||col>=n||row<0||row>=n?-1:row*n+col;
}
function startMove(i,tool,event){
  if(i<0||drag||won||panel.open)return;
  notice();const value=marks[i]===tool&&(tool!==1||inks[i]===brush)?0:tool;
  if(value!==marks[i]){started=true;resume();}
  drag={i,value,ink:brush,before:[],pointer:event?.pointerId,touch:event&&event.pointerType!=='mouse',
    startX:event?.clientX,startY:event?.clientY,axis:null};
  focusCell=i;board.setAttribute('aria-activedescendant','cell-'+i);
  change(i,value,drag.before,drag.ink);light(i);refreshBoard();
  beep(value===1?'tap':value===-1?'mark':'erase');
}
board.addEventListener('contextmenu',e=>e.preventDefault());
squares.addEventListener('pointerdown',e=>{
  if(drag||pan||!e.isPrimary||won||e.button>2)return;
  const i=hit(e.clientX,e.clientY);
  if(i<0)return;
  e.preventDefault();
  squares.setPointerCapture(e.pointerId);
  startMove(i,e.button===2?-1:e.button===1?0:mode,e);
});
function extendDrag(e){
  if(won||pan||panel.open||!e.isPrimary||drag.pointer!==e.pointerId)return;
  const dx=Math.abs(e.clientX-drag.startX),dy=Math.abs(e.clientY-drag.startY);
  // Ignore a slight wobble at the edge of the starting cell. Lock when the
  // pointer reaches another cell along its dominant direction.
  if(!drag.axis&&Math.max(dx,dy)<Math.min(cellSize*.35,drag.touch?8:4))return;
  const axis=drag.axis||(dx>=dy?'x':'y');
  const horizontal=axis==='x';
  const rect=squares.getBoundingClientRect();
  const position=horizontal?(e.clientX-rect.left)/rect.width:(e.clientY-rect.top)/rect.height;
  const first=horizontal?originX:originY;
  const target=Math.max(first,Math.min(first+visible-1,Math.floor(position*n)));
  const current=horizontal?drag.i%n:Math.floor(drag.i/n);
  if(target===current)return;
  drag.axis=axis;
  // Stay on the original line and fill skipped cells, including on reversal.
  const step=Math.sign(target-current)*(horizontal?1:n);
  for(let left=Math.abs(target-current);left>0;left--){
    drag.i+=step;
    change(drag.i,drag.value,drag.before,drag.ink);
  }
  light(drag.i);refreshBoard();
}
squares.addEventListener('pointermove',e=>{
  if(won||pan||!e.isPrimary||panel.open)return;
  if(drag)extendDrag(e);
  else if(e.pointerType==='mouse')light(hit(e.clientX,e.clientY));
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])
  squares.addEventListener(event,e=>{
    if(drag?.pointer!==e.pointerId)return;
    if(event==='pointerup')extendDrag(e);
    endDrag();
  });
squares.addEventListener('pointerleave',()=>{if(!drag)light(-1);});
window.addEventListener('blur',()=>{pan=null;endDrag();light(-1);});
function undo(){
  if(drag||won||!history.length)return;
  notice();
  const changes=history.pop();
  reveal(changes[0][0]);
  for(const [i,value,color] of changes.reverse()){
    marks[i]=value;inks[i]=value===1?inkIndex(color):0;
  }
  refreshBoard();save();beep('erase');
}
$('undo').onclick=undo;
$('hint').onclick=()=>{
  if(drag)return;
  if(won){showWin(false);return;}
  const h=Logic.nextHint(game,marks);
  if(!h)return;
  reveal(h.i);
  const changes=[];
  change(h.i,h.value,changes,brush);
  commit(changes);
  if(won)return;
  const cell=tiles[h.i];
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    cell.animate([{outline:'3px solid #fff099',outlineOffset:'-3px'},{outline:'3px solid transparent',outlineOffset:'-3px'}],{duration:900,iterations:2});
  const loc=(Math.floor(h.i/n)+1)+'행 '+(h.i%n+1)+'열';
  if(h.error)notice(loc+'의 잘못된 표시를 지웠어요.');
  else{
    const line=(h.k%n+1)+(h.k<n?'행':'열');
    notice(line+'에서 이 칸은 꼭 '+(h.value===1?'칠해야 해요.':'비워야 해요.'));
  }
  beep('tap');
};
board.addEventListener('focus',()=>{if(!won){reveal(focusCell);light(focusCell);}});
board.addEventListener('blur',()=>light(-1));
document.addEventListener('keydown',e=>{
  if(panel.open||drag||e.altKey||won)return;
  if(e.ctrlKey||e.metaKey){
    if(e.key.toLowerCase()==='z'){e.preventDefault();undo();}
    return;
  }
  if(e.key.toLowerCase()==='c'){e.preventDefault();pickColor();return;}
  if(['1','2','3'].includes(e.key))setMode([1,-1,0][Number(e.key)-1]);
  if(document.activeElement!==board)return;
  let x=focusCell%n,y=Math.floor(focusCell/n);
  if(e.key==='ArrowDown')y++;
  else if(e.key==='ArrowUp')y--;
  else if(e.key==='ArrowLeft')x--;
  else if(e.key==='ArrowRight')x++;
  else if([' ','Enter','x','X','Delete','Backspace'].includes(e.key)){
    e.preventDefault();
    if(e.repeat)return;
    startMove(focusCell,e.key.toLowerCase()==='x'?-1:['Delete','Backspace'].includes(e.key)?0:mode);
    endDrag();return;
  }else return;
  e.preventDefault();
  if(x>=0&&x<n&&y>=0&&y<n)focusCell=y*n+x;
  reveal(focusCell);board.setAttribute('aria-activedescendant','cell-'+focusCell);light(focusCell);
});

function modal(kind,title,html){
  clearTimeout(winTimer);
  freeze();notice();light(-1);
  panel.className=kind;
  $('heading').textContent=title;
  content.innerHTML=html;
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
}
$('close').onclick=()=>panel.close();
panel.addEventListener('close',resume);
panel.addEventListener('pointerdown',e=>{
  if(e.target!==panel)return;
  const rect=panel.getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) panel.close();
});
const btn=(id,text,primary=true)=>'<button id="'+id+'" class="'+(primary?'mainbtn':'subbtn')+'">'+text+'</button>';
$('switcher').onclick=()=>{
  modal('switch','별빛오락실','<div class="links"><a href="../arcade/">'+icon('grid')+'별빛오락실 홈'+icon('next')+'</a><a href="../watersort/"> '+icon('flask')+'별빛 물약실'+icon('next')+'</a><a href="../">'+icon('menu')+'내 웹앱 모음'+icon('next')+'</a></div>');
};
$('help').onclick=()=>{
  modal('help','게임 방법',
    '<p>칸을 칠해 숨은 그림을 찾아보세요. 위쪽 숫자는 세로, 왼쪽 숫자는 가로로 이어서 칠할 칸 수예요.</p>'+
    '<div class="example"><span>2 &nbsp; 1</span><i class="tile painted"></i><i class="tile painted"></i><i class="tile marked"></i><i class="tile painted"></i></div>'+
    '<p><b>2 1</b>이면 두 칸을 칠하고 <b>한 칸 이상</b> 비운 뒤 한 칸을 칠해요. 어느 묶음을 완성했는지 정해지면 해당 숫자에 빗금이 그어져요.</p>'+
    '<p>가로나 세로 한 줄에 숫자의 합만큼 칠하면 남은 칸에 <b>X</b>가 자동으로 표시돼요. 위치가 틀려도 표시되며, 칠한 칸을 지우면 그 줄의 자동 X도 사라져요.</p>'+
    '<p>가로나 세로로 끌면 처음 정한 한 줄만 칠해져요. 오른쪽 클릭은 X예요.</p>'+
    '<p><b>색상</b>에서 원하는 색을 골라요. 칠한 칸을 다른 색으로 누르면 색이 바뀌고, 같은 색으로 누르면 지워져요. 어떤 색을 써도 정답은 같아요.</p>'+
    (n>=20?'<p><b>확대</b>하면 칸이 커져요. 왼쪽 위 미니맵을 누르거나 숫자를 끌면 다른 곳으로 이동해요. <b>전체</b>를 누르면 한눈에 볼 수 있어요.</p>':'')+
    (n===10&&index===0?'<p>첫 퍼즐은 몇 칸을 미리 표시해 뒀어요. 10이 적힌 가로줄을 모두 칠해 보세요.</p>':'')+
    '<details><summary>키보드 조작과 기록 저장</summary><p>'+$('keys').textContent+'</p><p>시간은 첫 조작부터 흘러요. 로그인하면 두 게임을 같은 계정으로 이어 할 수 있어요. 비회원 기록은 이 브라우저에만 남아요.</p></details>'+
    btn('gotit','퍼즐 풀기'));
  $('gotit').onclick=()=>panel.close();
};
$('stop').onclick=()=>{
  modal('center paused','일시 정지','<p>'+n+' × '+n+' &nbsp; · &nbsp; '+(index+1)+'단계 &nbsp; · &nbsp; '+format(elapsed)+'</p>'+btn('go','이어하기'));
  $('go').onclick=()=>panel.close();
};
$('restart').onclick=()=>{
  modal('center','다시하기','<p>이 단계의 칸과 시간을 초기화할까요?<br>도감과 최고 기록은 그대로 남아요.</p><div class="pair">'+btn('cancel','취소',false)+btn('again','다시하기')+'</div>');
  $('cancel').onclick=()=>panel.close();
  $('again').onclick=()=>openGame(n,index,true);
};

function miniature(size,j){
  const [title,...rows]=albums[size][j];
  const saved=read(size+'-'+j),colors=inkString(saved?.won?saved.colors:saved?.albumInk,size*size);
  const paths=palette.map(()=>'');
  rows.forEach((r,y)=>[...r].forEach((c,x)=>{
    if(c==='#')paths[colors[y*size+x]||0]+='M'+x+' '+y+'h1v1h-1z';
  }));
  return '<svg class="mini" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges" role="img" aria-label="'+title+'">'+
    paths.map((d,i)=>d?'<path fill="'+palette[i][1]+'" d="'+d+'"/>':'').join('')+'</svg>';
}
function selectSize(size){
  const album=albums[size],saved=album.map((_,j)=>read(size+'-'+j));
  const count=saved.filter(s=>s?.record!=null).length;
  modal('album','단계 선택',
    '<div class="tabs">'+sizes.map(a=>'<button class="tab" data-size="'+a+'" aria-pressed="'+(size===a)+'">'+names[a]+' <span>'+a+' × '+a+'</span></button>').join('')+'</div>'+
    '<div class="albumhead">그림 도감 <span>'+count+' / '+album.length+'</span></div>'+
    '<div class="choices">'+album.map(([name],j)=>{
      const d=saved[j],collected=d?.record!=null,playing=d?.started&&!d.won,here=size===n&&j===index;
      const label=(j+1)+'단계'+(collected?' '+name+' · 최고 기록 '+format(d.record):'')+(playing?' · 이어하기':'');
      return '<button class="album-item'+(playing?' playing':'')+'" aria-current="'+here+'" data-number="'+j+'" title="'+label+'" aria-label="'+label+'">'+
        (collected?miniature(size,j)+'<span class="smallnum">'+(j+1)+'</span>':(j+1))+'</button>';
    }).join('')+'</div><p class="legend">'+(saved.some(d=>d?.started&&!d.won)?'<span style="color:#79f6e2">●</span> 풀던 단계 &nbsp; · &nbsp; ':'')+'완성한 그림을 눌러 기록을 보세요.</p>');
  content.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{selectSize(+b.dataset.size);content.querySelector('[aria-pressed=true]').focus();});
  content.querySelectorAll('[data-number]').forEach(b=>b.onclick=()=>openGame(size,+b.dataset.number));
}
$('levels').onclick=$('size').onclick=()=>selectSize(n);

function showWin(celebrate){
  if(celebrate)beep('win');
  const next=albums[n].findIndex((_,j)=>j>index&&read(n+'-'+j)?.record==null);
  const earlier=albums[n].findIndex((_,j)=>j<index&&read(n+'-'+j)?.record==null);
  const target=next<0?earlier:next;
  modal('win center',celebrate?'그림 완성!':'완성한 그림',
    '<div class="prize">'+miniature(n,index)+'</div><h3>'+albums[n][index][0]+'</h3>'+
    '<p>'+n+' × '+n+' &nbsp; · &nbsp; '+(index+1)+'단계</p>'+
    '<p class="result">'+icon('clock')+format(elapsed)+' <span>최고 기록 '+format(record)+'</span></p>'+
    btn('forward',target===-1?'그림 도감 열기':target===index+1?'다음 단계 '+icon('next'):(target+1)+'단계 풀기')+
    '<div class="pair">'+btn('replay','다시 풀기',false)+btn('view','그림 보기',false)+'</div>');
  $('forward').onclick=()=>target===-1?selectSize(n):openGame(n,target);
  $('replay').onclick=()=>openGame(n,index,true);
  $('view').onclick=()=>panel.close();
}
function importGuest(){
  let total=0;
  for(const size of sizes)for(let j=0;j<albums[size].length;j++){
    const k=size+'-'+j,prior=read(k);
    if(prior?.started||prior?.record!=null)continue;
    let d;
    try{d=JSON.parse(localStorage.getItem(prefix+k))}catch{}
    if(!d||!(d.started||d.record!=null)||!Array.isArray(d.marks)||d.marks.length!==size*size||d.marks.some(v=>![-1,0,1].includes(v)))continue;
    const view={zoomed:!!d.view?.zoomed,x:Number(d.view?.x)||0,y:Number(d.view?.y)||0};
    cloud.values[k]={marks:d.marks,colors:inkString(d.colors,size*size),albumInk:inkString(d.albumInk,size*size),
      elapsed:Number(d.elapsed)||0,record:Number.isFinite(d.record)?d.record:null,started:true,won:!!d.won,history:[],view};
    total++;
  }
  if(total){
    cloud.queue();
    key=null;openGame(n,index);
  }else panel.close();
  notice(total?total+'개 단계의 기록을 가져왔어요.':'가져올 새 기록이 없어요.');
}
function profileMenu(){
  if(offline){
    modal('center','계정 연결 확인','<p>기록을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요. 이 상태에서 플레이한 내용은 저장되지 않아요.</p>'+btn('retry','다시 시도')+btn('drop','로그아웃하고 비회원으로 하기',false));
    $('retry').onclick=()=>location.reload();
    $('drop').onclick=signOut;
    return;
  }
  if(!cloud){location.href='../watersort/?account=nonogram';return}
  if(cloud.conflict){
    modal('center','이어갈 기록 선택','<p>다른 기기에서도 네모로직을 플레이했어요. 선택한 쪽의 전체 네모로직 기록이 남고 다른 쪽은 사라져요.</p>'+btn('remote','서버 기록 사용')+btn('local','이 기기 기록 사용',false));
    $('remote').onclick=()=>cloud.useRemote();
    $('local').onclick=async()=>{if(await cloud.useLocal())panel.close();else profileMenu()};
    return;
  }
  modal('center','별빛오락실 계정','<h3 id="player"></h3><p id="syncStatus" role="status"></p>'+
    btn('sync','지금 저장')+btn('bring','비회원 기록 가져오기',false)+btn('hall','별빛오락실 홈',false)+btn('logout','로그아웃',false));
  $('player').textContent=cloud.account.name;
  $('syncStatus').textContent=cloud.status;
  $('sync').onclick=async()=>{save();cloud.queue();await cloud.flush();if(cloud.conflict)profileMenu()};
  $('bring').onclick=()=>{
    modal('center','네모로직 기록 가져오기','<p>내 계정에서 아직 시작하지 않은 단계만 이 브라우저의 비회원 기록으로 채워요. 공용 기기라면 본인 기록인지 확인해 주세요.</p>'+btn('accept','가져오기')+btn('cancel','취소',false));
    $('accept').onclick=importGuest;
    $('cancel').onclick=profileMenu;
  };
  $('hall').onclick=()=>leave('../arcade/');
  $('logout').onclick=signOut;
}
async function signOut(){
  if(cloud){save();if(!await cloud.flush()){profileMenu();return}}
  try{await Arcade.logout();if(cloud)cloud.closed=true;location.reload()}
  catch{modal('center','로그아웃 실패','<p>연결을 확인하고 다시 시도해 주세요.</p>')}
}
async function leave(href){
  save();
  if(await cloud.flush())location.href=href;
  else profileMenu();
}
$('login').onclick=profileMenu;
if(cloud){
  $('login').querySelector('span').textContent=cloud.account.name;
  cloud.state(cloud.conflict?'저장 기록 확인 필요':cloud.status,!!cloud.conflict);
  content.addEventListener('click',e=>{
    const link=e.target.closest('.links a');
    if(!link||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    leave(link.href);
  });
}

const query=new URLSearchParams(location.search),last=read('last');
let size=sizes.includes(Number(query.get('size')))?Number(query.get('size')):sizes.includes(last?.[0])?last[0]:10;
let level=query.has('level')?Number(query.get('level'))-1:size===last?.[0]?last[1]:0;
openGame(size,Number.isInteger(level)&&albums[size][level]?level:0);
if(offline||cloud?.conflict)profileMenu();
})();
