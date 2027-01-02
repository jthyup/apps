'use strict';
(()=>{
const {range,around,shuffle}=Puzzles;
const cell=(i,cls,body,label,extra='')=>`<button data-act="cell" data-val="${i}" aria-label="${label}" class="${cls}" ${extra}>${body}</button>`;
const pos=(i,n)=>Math.floor(i/n)+1+'행 '+(i%n+1)+'열';
const levels=['쉬움','보통','어려움'];
const undoButton=(r,btn)=>btn('undo','되돌리기','',r.history.length?'':'disabled');
function remember(r,data){
  r.history.push(structuredClone(data));
  if(r.history.length>50)r.history.shift();
}
GameModules.sudoku=({g,stage,grid,btn,msg,draw,beep,finish,save})=>{
  let r,sel;
  const peers=(i,j)=>Math.floor(i/9)===Math.floor(j/9)||i%9===j%9||Math.floor(i/27)===Math.floor(j/27)&&Math.floor(i%9/3)===Math.floor(j%9/3);
  function input(k,hint=false){
    if(r.start[sel])return msg('처음부터 있던 숫자는 바꿀 수 없어요.','bad');
    if(r.memo&&k&&!hint&&r.values[sel])return msg('메모는 빈칸에만 할 수 있어요. 숫자를 바꾸려면 메모를 꺼 주세요.');
    r.moves++;remember(r,{values:r.values,notes:r.notes,sel});
    if(r.memo&&k&&!hint&&!r.values[sel]){
      r.notes[sel]^=1<<k;
    }else{
      r.values[sel]=k;r.notes[sel]=0;
      if(k)r.notes.forEach((v,i)=>{if(peers(i,sel))r.notes[i]&=~(1<<k)});
    }
    beep();draw();save();msg(hint?'선택한 칸의 정답을 채웠어요.':'같은 줄과 굵은 칸 안의 숫자를 확인해요.');
    if(r.values.every(Boolean)){
      if(r.values.every((v,i)=>v===r.answer[i]))finish('스도쿠 완성!',r.moves+'번 입력하고 모든 칸을 채웠어요.');
      else msg('빨간색으로 표시된 중복 숫자를 고쳐 보세요.','bad');
    }
  }
  function action(a,v){
    if(a==='cell'){sel=+v;draw();msg(pos(sel,9)+'을 선택했어요.');return}
    if(a==='num'||a==='erase'||a==='hint'){
      if(a==='hint'&&r.answer[sel]===r.values[sel])sel=r.values.findIndex((k,i)=>k!==r.answer[i]);
      if(sel<0)return;
      input(a==='hint'?r.answer[sel]:+v,a==='hint');return;
    }
    if(a==='memo')r.memo=!r.memo;
    if(a==='undo'&&r.history.length){const old=r.history.pop();sel=old.sel;r.values=old.values;r.notes=old.notes}
    save();draw();msg(r.memo?'메모 모드 · 빈칸에 후보 숫자를 적어요.':'숫자 입력 모드');
  }
  return {
    modes:levels,help:'가로와 세로, 굵은 선 안의 3×3 칸에 1부터 9까지 한 번씩 넣으세요. 빈칸을 누른 뒤 아래 숫자를 선택해요. 메모를 켜면 작은 후보 숫자를 적을 수 있어요.',
    create(l,m){const data=Puzzles.sudoku(l,m);return {...data,values:data.start.slice(),notes:Array(81).fill(0),moves:0,history:[]}},
    enter(){r=g.round;sel=r.values.indexOf(0);if(sel<0)sel=0},
    tip:()=> '빈칸을 누르고 아래에서 숫자를 고르세요.',
    bar:()=>'<span>빈칸 '+r.values.filter(v=>!v).length+'</span>',
    draw(){
      stage.innerHTML=grid(9,r.values.map((v,i)=>{
        const conflict=v&&r.values.some((x,j)=>x===v&&i!==j&&peers(i,j));
        const notes=r.notes[i]?'<small>'+range(9).map(k=>'<i>'+((r.notes[i]>>(k+1))&1?k+1:'')+'</i>').join('')+'</small>':'';
        return cell(i,[r.start[i]?'given':'',peers(i,sel)?'peer':'',v&&v===r.values[sel]?'same':'',i===sel?'selected':'',conflict?'wrong':''].join(' '),v||notes,pos(i,9)+' '+(v||'빈칸'));
      }).join(''),'sudoku')+'<div class="digits">'+range(9).map(i=>btn('num',i+1,i+1)).join('')+'</div>';
    },
    tools:()=>btn('memo','메모','','aria-pressed="'+!!r.memo+'"')+btn('erase','지우기')+undoButton(r,btn)+btn('hint','힌트'),
    key(e){if(/^[1-9]$/.test(e.key))action('num',e.key);else if(['Backspace','Delete','0'].includes(e.key))action('erase','');
      else if(e.key.startsWith('Arrow')){
        e.preventDefault();
        const next=sel+({ArrowUp:-9,ArrowDown:9,ArrowLeft:-1,ArrowRight:1}[e.key]||0);
        if(around(sel,9).includes(next)){sel=next;draw()}
      }},
    action
  };
};
GameModules.gem=({g,stage,grid,btn,msg,draw,beep,finish,save,level})=>{
  let r,timer,heldCell=null;
  const flag='<svg viewBox="0 0 24 24"><path d="M6 21V3l13 5-13 5M3 21h8" fill="#ff9b9d"/></svg>';
  const gem='<svg viewBox="0 0 24 24"><path d="M2 9 7 3h10l5 6-10 12Z" fill="#50d4dd"/><path d="M2 9h20M8 9l4 12 4-12-4-6Z"/></svg>';
  function mark(i){
    if(!r.board||r.open[i]||r.ended)return;
    if(!r.flags[i]&&r.flags.filter(Boolean).length>=r.count)return msg('깃발을 하나 회수해 주세요.');
    r.flags[i]=+!r.flags[i];beep();draw();save();
  }
  function reveal(i){
    if(r.ended||r.flags[i])return;
    if(!r.board)r.board=Puzzles.gems(r.n,r.count,i,r.seed);
    if(r.open[i]){
      if(!r.board[i])return;
      const near=around(i,r.n,true);
      if(near.filter(k=>r.flags[k]).length!==r.board[i])return msg('주변 깃발 수를 맞추면 한 번에 열 수 있어요.');
      for(const k of near)if(!r.flags[k]&&!r.open[k]){
        if(r.board[k]===-1){i=k;break}
        Puzzles.flood(r.board,r.n,k,r.open,r.flags);
      }
    }
    if(r.board[i]===-1){
      r.ended=true;draw();beep('no');
      finish('함정에 걸렸어요','새 판에서 다시 보석을 찾아보세요.',{win:false});return;
    }
    Puzzles.flood(r.board,r.n,i,r.open,r.flags);draw();save();beep();
    if(r.open.filter(Boolean).length===r.n*r.n-r.count)finish('보석을 모두 찾았어요!',r.count+'개의 함정을 전부 피했어요.');
    else msg('숫자는 주위 여덟 칸에 있는 함정 수예요.');
  }
  function hold(el){
    clearTimeout(timer);
    if(!el||!r.board||heldCell===el.dataset.val)return;
    heldCell=el.dataset.val;mark(+heldCell);
  }
  stage.oncontextmenu=e=>{e.preventDefault();hold(e.target.closest('[data-act=cell]'))};
  stage.onpointerdown=e=>{
    if(!e.isPrimary)return;
    clearTimeout(timer);heldCell=null;
    if(e.pointerType==='mouse'||!r.board)return;
    const el=e.target.closest('[data-act=cell]');
    if(el)timer=setTimeout(()=>hold(el),480);
  };
  for(const event of ['pointerup','pointercancel','pointerleave'])stage.addEventListener(event,()=>clearTimeout(timer));
  return {
    modes:['6 × 6','8 × 8','10 × 10'],
    help:'함정이 없는 칸을 모두 열면 성공이에요. 첫 칸은 안전해요. 숫자는 주변 여덟 칸에 있는 함정의 수예요. 길게 누르거나 깃발을 선택해 함정을 표시하세요. 깃발 수가 맞을 때 숫자를 누르면 이웃 칸이 열려요.',
    create(l,m){const n=6+2*m;return {n,count:[5,10,17][m],seed:Math.random(),flags:Array(n*n).fill(0),open:Array(n*n).fill(0)}},
    enter(){r=g.round;clearTimeout(timer);heldCell=null;if(!r.board)r.flagging=false},
    tip:()=>r.board?'숫자는 주위 여덟 칸에 있는 함정 수예요.':'먼저 한 칸을 열어 보세요. 첫 칸은 안전해요.',
    bar:()=>'<span>깃발 '+r.flags.filter(Boolean).length+' / '+r.count+'</span>',
    draw(){
      stage.innerHTML=grid(r.n,r.open.map((v,i)=>{
        const k=r.board?.[i],show=v||r.ended&&k===-1;
        return cell(i,show?'opened num'+k:r.flags[i]?'flagged':'covered',show?(k===-1?'✹':k||gem):r.flags[i]?flag:'',pos(i,r.n)+' '+(show?k||'보석':r.flags[i]?'깃발':'닫힘'));
      }).join(''),'mines');
    },
    tools:()=>btn('dig','열기','','aria-pressed="'+!r.flagging+'"')+btn('flag','깃발','',r.board?'aria-pressed="'+!!r.flagging+'"':'disabled'),
    action(a,v,e){
      if(a==='cell'){
        if(v!==heldCell||e.detail===0)(r.flagging?mark:reveal)(+v);
        heldCell=null;return;
      }
      r.flagging=a==='flag';draw();save();msg(r.flagging?'함정으로 의심되는 칸에 깃발을 꽂아요.':'안전한 칸을 열어 보세요.');
    }
  };
};
const hues=['#68eacf','#ffc857','#ff80a0','#7fc4ff','#d7a5ff','#c7ef74'];
GameModules.link=({g,stage,grid,btn,msg,draw,beep,finish,save})=>{
  let r,current=-1,held=false;
  const firstLast=line=>[line[0],line.at(-1)];
  const endpoint=i=>r.lines.findIndex(l=>firstLast(l).includes(i));
  function connected(k){
    const path=r.paths[k];
    return path.length>1&&firstLast(r.lines[k]).includes(path.at(-1));
  }
  function verify(){
    if(!r.paths.every((l,k)=>connected(k)))return;
    if(r.paths.flat().length===r.n*r.n)finish('별자리를 완성했어요!',r.lines.length+'쌍의 별을 빈칸 없이 연결했어요.');
    else msg('모든 칸을 지나야 해요. 별을 다시 눌러 길을 바꿔 보세요.');
  }
  function choose(i){
    if(!g.round)return;
    const k=endpoint(i);
    if(k<0&&!held){
      const tip=r.paths.findIndex((line,j)=>line.at(-1)===i&&!connected(j));
      if(tip>=0){current=tip;draw();msg('여기서 길을 이어 보세요.');return}
    }
    if(current>=0&&!connected(current)){
      const path=r.paths[current],end=path.at(-1);
      if(end===i)return;
      if(around(end,r.n).includes(i)&&(k<0||k===current)&&i!==path[0]){
        const j=path.indexOf(i),used=r.paths.findIndex(line=>line.includes(i));
        if(j>=0)path.splice(j+1);
        else{
          if(used>=0)return;
          path.push(i);
        }
        if(connected(current)){beep('good');current=-1}
        draw();save();verify();return;
      }
    }
    if(k<0||held&&current<0)return;
    remember(r,r.paths);r.paths[k]=[i];current=k;beep();draw();save();msg('같은 기호까지 가로세로로 이어요.');
  }
  function at(e){const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-act=cell]');return t?+t.dataset.val:-1}
  stage.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    const i=at(e);if(i<0)return;
    e.preventDefault();stage.setPointerCapture(e.pointerId);choose(i);held=true;
  };
  stage.onpointermove=e=>{
    if(!held||current<0||!e.isPrimary||!g.round)return;
    const i=at(e);if(i<0)return;
    const end=r.paths[current].at(-1),delta=i-end;
    if(delta&&(i%r.n===end%r.n||Math.floor(i/r.n)===Math.floor(end/r.n))){
      const step=Math.sign(delta)*(Math.abs(delta)>=r.n?r.n:1);
      for(let j=end+step;j!==i+step&&current>=0;j+=step){
        if(endpoint(j)>=0&&endpoint(j)!==current)break;
        const k=current;choose(j);if(current!==k||r.paths[k].at(-1)!==j)break;
      }
    }
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=()=>held=false;
  return {
    modes:['5 × 5','6 × 6','7 × 7'],help:'같은 색과 기호의 별 두 개를 가로세로로 이으세요. 길은 서로 겹칠 수 없고 모든 칸을 지나야 해요. 별을 누르고 끌거나 한 칸씩 누르세요. 시작점을 다시 누르면 그 길을 바꿀 수 있어요.',
    create(l,m){const board=Puzzles.links(l,m);return {...board,history:[],paths:board.lines.map(()=>[])}},
    enter(){r=g.round;held=false;current=r.paths.findIndex((l,k)=>l.length&&!connected(k))},
    tip:()=>'같은 별을 이어 모든 칸을 채우세요.',
    bar:()=>'<span>연결 '+r.paths.filter((l,k)=>connected(k)).length+' / '+r.lines.length+'</span>',
    draw(){
      const n=r.n;
      stage.innerHTML=grid(n,range(n*n).map(i=>{
        const k=endpoint(i),j=r.paths.findIndex(line=>line.includes(i)),idx=k>=0?k:j;
        const line=r.paths[j]||[],p=line.indexOf(i);
        const bars=p<0?'':[line[p-1],line[p+1]].filter(x=>x!=null).map(x=>'<i class="dir'+(x-i)+'"></i>').join('');
        return cell(i,(k>=0?'endpoint ':'')+(p>=0?'path ':'')+(current>=0&&idx===current&&p===line.length-1?'last':''),bars+(k>=0?'<b>'+['★','●','◆','▲','♥','✚'][k]+'</b>':''),pos(i,n)+(idx>=0?' 별 '+(idx+1):''),'style="--color:'+hues[idx]+'"');
      }).join(''),'links');
    },
    tools:()=>undoButton(r,btn)+btn('clear','길 지우기')+btn('hint','한 쌍 힌트'),
    action(a,v,e){
      if(a==='cell'){if(e.detail===0&&e.pointerType!=='touch')choose(+v);return}
      if(a==='undo'&&r.history.length)r.paths=r.history.pop();
      else if(a==='clear'){remember(r,r.paths);r.paths=r.lines.map(()=>[])}
      else if(a==='hint'){
        const k=r.lines.findIndex((l,i)=>!connected(i)||l.some(j=>!r.paths[i].includes(j)));
        if(k<0)return;
        remember(r,r.paths);
        r.paths=r.paths.map((p,i)=>i===k?r.lines[k].slice():p.some(j=>r.lines[k].includes(j))?[]:p);
        msg('한 쌍을 이었어요. 겹친 길은 지웠어요.');
      }
      current=-1;save();draw();verify();
    }
  };
};
GameModules.block=({g,stage,grid,btn,msg,draw,beep,finish,save,publish})=>{
  let r,pick=0,drag=null;
  function put(i){
    const piece=r.pieces[pick];
    if(!piece)return;
    const lines=Puzzles.place(r.board,piece,i);
    if(!lines)return msg('빈칸에 블록 전체가 들어가야 해요.','bad');
    r.pieces[pick]=null;r.lines+=lines.length;r.count++;
    const best=g.best||0;g.best=Math.max(best,r.lines);
    if(!r.pieces.some(Boolean))r.pieces=Puzzles.deal();
    pick=r.pieces.findIndex(Boolean);
    const stuck=!r.pieces.some(piece=>piece&&range(64).some(k=>Puzzles.fit(r.board,piece,k)));
    draw();beep(lines.length?'good':'tap');
    msg(lines.length?lines.length+'줄을 없앴어요!':'블록을 고르고 놓을 위치를 누르세요.',lines.length?'good':'');
    if(stuck)finish('놓을 자리가 없어요',r.lines+'줄 완성 · 최고 '+g.best+'줄',{advance:false,win:false,label:'새 판 시작'});
    else if(g.best>best)publish();else save();
  }
  function preview(i){
    const cells=Puzzles.fit(r.board,r.pieces[pick],i)||[];
    stage.querySelectorAll('.blocks button').forEach((e,k)=>e.classList.toggle('preview',cells.includes(k)));
  }
  function index(e){
    // The frame has padding. Use the centers of the actual cells for drag snapping.
    const grid=stage.querySelector('.blocks');
    const first=grid.firstElementChild.getBoundingClientRect(),last=grid.lastElementChild.getBoundingClientRect();
    const x=Math.round((e.clientX-first.left-first.width/2)*7/(last.left-first.left));
    const y=Math.round((e.clientY-first.top-first.height/2)*7/(last.top-first.top));
    return x>=0&&x<8&&y>=0&&y<8?y*8+x:-1;
  }
  stage.onpointerdown=e=>{
    const el=e.target.closest('[data-act=piece]');
    if(!el||el.disabled||!e.isPrimary)return;
    pick=+el.dataset.val;drag=[e.clientX,e.clientY];stage.setPointerCapture(e.pointerId);draw();
  };
  stage.onpointermove=e=>{if(drag||e.pointerType==='mouse')preview(index(e))};
  stage.onpointerup=e=>{
    if(!drag)return;
    const i=index(e);drag=null;if(i>=0)put(i);else preview(-1);
  };
  stage.onpointercancel=()=>{drag=null;preview(-1)};
  stage.onpointerleave=()=>{if(!drag)preview(-1)};
  return {
    help:'아래 블록을 골라 놓을 자리의 왼쪽 위 칸을 누르거나, 블록을 끌어 놓으세요. 가로나 세로가 꽉 차면 그 줄이 사라져요. 세 조각을 모두 쓰면 새 조각을 받아요. 놓을 곳이 없을 때까지 최고 줄 수에 도전하세요.',
    create:()=>({board:Array(64).fill(0),pieces:Puzzles.deal(),lines:0,count:0}),
    enter(){r=g.round;pick=r.pieces.findIndex(Boolean)},
    tip:()=>'블록을 골라 놓을 자리의 왼쪽 위를 누르세요.',
    bar:()=>'<span>완성 '+r.lines+'줄</span><b>최고 '+(g.best||0)+'줄</b>',
    draw(){
      stage.innerHTML=grid(8,r.board.map((k,i)=>cell(i,k?'filled':'','',pos(i,8)+(k?' 블록':''),'style="--tile:'+hues[k-1]+'"')).join(''),'blocks')+
        '<div class="pieces">'+r.pieces.map((p,i)=>!p?'<button disabled aria-label="사용함">✓</button>':
          btn('piece','<span style="--w:'+p.shape[0].length+';--tile:'+hues[p.tone-1]+'">'+p.shape.join('').split('').map(c=>'<i class="'+(+c?'filled':'')+'"></i>').join('')+'</span>',i,'aria-label="'+(i+1)+'번 블록" aria-pressed="'+(i===pick)+'"')).join('')+'</div>';
    },
    tools:()=>btn('hint','놓을 자리 찾기'),
    action(a,v){
      if(a==='piece'){pick=+v;draw()}
      if(a==='cell')put(+v);
      if(a==='hint'){
        for(const j of [pick,0,1,2]){
          const k=range(64).find(i=>Puzzles.fit(r.board,r.pieces[j],i));
          if(k!=null){pick=j;draw();preview(k);msg(pos(k,8)+'을 누르면 놓을 수 있어요.');break}
        }
      }
    }
  };
};
GameModules.memory=({g,stage,grid,btn,msg,draw,beep,finish,save})=>{
  let r,first=-1,second=-1,timer;
  const symbols=['★','♥','◆','☀','☂','♣','♬','✿','☾','▲','♜','✉'];
  function flip(i){
    if(i===first||second>=0||r.open[i])return;
    beep();
    const card=stage.querySelector('.pairs').children[i];
    card.classList.add('turn');
    if(first<0){first=i;draw();msg('같은 무늬의 카드 한 장을 더 고르세요.');return}
    r.turns++;
    if(r.deck[first]===r.deck[i]){
      r.open[first]=r.open[i]=1;first=-1;draw();save();beep('good');msg('한 쌍을 찾았어요!','good');
      if(r.open.every(Boolean))finish('모두 찾았어요!',r.turns+'번 만에 '+r.deck.length/2+'쌍을 맞혔어요.');
    }else{
      second=i;draw();save();msg('위치를 기억해 두세요.');
      timer=setTimeout(()=>{first=second=-1;draw();msg('다른 짝을 찾아보세요.')},720);
    }
  }
  return {
    modes:['6쌍','8쌍','10쌍'],help:'카드 두 장을 차례로 뒤집어 같은 무늬를 찾으세요. 맞지 않는 카드는 잠시 후 다시 닫혀요. 적은 횟수로 모두 찾는 데 도전해 보세요.',
    create(l,m){
      const random=Puzzles.rng('pair'+l+'-'+m),set=shuffle(range(symbols.length),random).slice(0,6+2*m);
      return {deck:shuffle(set.concat(set),random),open:Array(2*set.length).fill(0),turns:0};
    },
    enter(){
      clearTimeout(timer);r=g.round;first=second=-1;
      // Keep each card in place until this round ends or the board size changes.
      stage.innerHTML=grid(4,r.deck.map((v,i)=>cell(i,'backside','✦',(i+1)+'번 카드 닫힘','style="--tile:'+hues[v%6]+'"')).join(''),'pairs');
    },
    tip:()=>'카드 두 장을 눌러 같은 무늬를 찾으세요.',
    bar:()=>'<span>시도 '+r.turns+'회</span>',
    draw(){
      const cards=stage.querySelector('.pairs').children;
      r.deck.forEach((v,i)=>{
        const card=cards[i],found=!!r.open[i],open=found||i===first||i===second;
        const side=found?'found':open?'face':'backside';
        if(card.classList.contains(side))return;
        card.className=side+(open&&card.classList.contains('turn')?' turn':'');
        card.textContent=open?symbols[v]:'✦';
        card.setAttribute('aria-label',(i+1)+'번 카드 '+(open?symbols[v]:'닫힘')+(found?' · 짝 완성':''));
        card.setAttribute('aria-disabled',String(open));
      });
    },
    tools:()=>'<span>찾은 짝 '+r.open.filter(Boolean).length/2+' / '+r.deck.length/2+'</span>',
    action(a,v){if(a==='cell')flip(+v)}
  };
};
GameModules.box=({g,stage,grid,btn,msg,draw,beep,finish,save})=>{
  let r,down;
  function step(d){
    const next=Puzzles.shift(r,d);
    if(!next)return msg('상자를 두 개 밀거나 벽을 지날 수 없어요.','bad');
    remember(r,{p:r.p,crates:r.crates,moves:r.moves,trace:r.trace});
    Object.assign(r,next);r.moves++;
    if(r.trace.length<=r.route.length)r.trace+=String.fromCharCode(65+d+10);
    draw();beep();save();msg('황금 고리 위에 상자를 놓으세요.');
    if(r.crates.every(k=>r.goals.includes(k)))finish('배달 완료!',r.moves+'번 움직여 상자를 모두 옮겼어요.');
  }
  stage.onpointerdown=e=>{
    if(e.isPrimary)down=[e.clientX,e.clientY];
  };
  stage.onpointercancel=()=>{down=null};
  stage.onpointerup=e=>{
    if(!down||!e.isPrimary)return;
    const x=e.clientX-down[0],y=e.clientY-down[1];down=null;
    if(Math.max(Math.abs(x),Math.abs(y))>20){
      // Swiping on an adjacent square must not also count as tapping it.
      const cancelClick=event=>event.stopImmediatePropagation();
      stage.addEventListener('click',cancelClick,{once:true,capture:true});
      setTimeout(()=>stage.removeEventListener('click',cancelClick,true),0);
      step(Math.abs(x)>Math.abs(y)?Math.sign(x):Math.sign(y)*r.n);
    }
  };
  function action(a,v){
    if(a==='move')step(+v);
    if(a==='cell'&&around(r.p,r.n).includes(+v))step(+v-r.p);
    if(a==='undo'&&r.history.length){Object.assign(r,r.history.pop());draw();save();msg('한 칸 되돌렸어요.')}
    if(a==='hint'){
      const dirs=[-r.n,-1,1,r.n],arrows=['위','왼쪽','오른쪽','아래'];
      const prefix=r.route.map(d=>String.fromCharCode(65+d+10)).join('');
      const d=Puzzles.route(r,14000)||(prefix.startsWith(r.trace)?r.route[r.moves]:0);
      msg(d?arrows[dirs.indexOf(d)]+' 방향으로 한 칸 이동해 보세요.':'길을 찾지 못했어요. 되돌리거나 다시 시작해 보세요.');
    }
  }
  return {
    modes:levels,help:'별을 움직여 나무 상자를 황금 고리 위로 밀어 주세요. 한 번에 한 개만 밀 수 있고, 당길 수는 없어요. 방향키와 화면 쓸기, 별 옆 칸을 누르는 방법 모두 가능해요.',
    create(l,m){return {...Puzzles.warehouse(l,m),moves:0,history:[],trace:''}},
    enter(){r=g.round;down=null},tip:()=>'별을 움직여 상자를 황금 고리 위로 밀어요.',
    bar:()=>'<span>이동 '+r.moves+'회</span>',
    draw(){
      stage.innerHTML=grid(r.n,range(r.n*r.n).map(i=>{
        const crate=r.crates.includes(i),wall=r.walls.includes(i),goal=r.goals.includes(i);
        return cell(i,(wall?'wall ':'')+(goal?'goal ':'')+(crate?'crate ':''),crate?'<i>×</i>':i===r.p?'<b>★</b>':'',pos(i,r.n)+(wall?' 벽':crate?' 상자':i===r.p?' 나':goal?' 목표':''));
      }).join(''),'warehouse');
    },
    tools:()=>undoButton(r,btn)+'<div class="arrows">'+[-r.n,-1,r.n,1].map((v,i)=>btn('move',['↑','←','↓','→'][i],v)).join('')+'</div>'+btn('hint','힌트'),
    key(e){const d={ArrowUp:-r.n,ArrowDown:r.n,ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();step(d)}},
    action
  };
};
})();
