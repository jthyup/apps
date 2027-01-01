'use strict';
const GameModules={};
const Sfx=(()=>{
  let audio,muted=guestValue();
  function guestValue(){try{return localStorage.getItem('starlight.arcade.silent')==='1'}catch{return false}}
  function beep(note='tap'){
    if(muted||!window.AudioContext)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')audio.resume();
      const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
      osc.frequency.value={tap:560,good:875,win:1060,no:185}[note]||560;
      osc.type=note==='no'?'triangle':'sine';
      gain.gain.setValueAtTime(.042,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.15);
      osc.connect(gain).connect(audio.destination);osc.start();osc.stop(now+.17);
    }catch{}
  }
  return {beep,get muted(){return muted},toggle(){
    muted=!muted;try{localStorage.setItem('starlight.arcade.silent',muted?'1':'0')}catch{}beep()
  }};
})();
async function startGame(id,account){
  const room=$('room'),pop=$('pop'),params=new URLSearchParams(location.search);
  const [name,,color]=StarGames[id];
  room.style.setProperty('--accent','#'+color);
  room.innerHTML=`<div class="room-title"><button id="helpGame" class="round" aria-label="게임 방법">?</button><h1>별빛 ${name}</h1><button id="soundGame" class="round"></button></div>
    <div id="gameBar"></div>
    <section id="stage" aria-label="${name} 게임판"></section>
    <div id="message" role="status"></div>
    <div id="tools"></div>
    <div class="room-foot"><button id="resetGame">다시 시작</button><button id="saveStatus" disabled></button></div>`;
  $('rank').textContent='종합 랭킹';
  const stage=$('stage');
  const store=await Records.open(account,id,(text,error)=>{
    $('saveStatus').textContent=text;$('saveStatus').disabled=!error;$('saveStatus').classList.toggle('warn',!!error);
  });
  const g=store.state;
  $('saveStatus').onclick=()=>store.conflict?location.reload():store.flush();
  const btn=(action,label,value='',attrs='')=>`<button data-act="${action}" data-val="${value}" ${attrs}>${label}</button>`;
  let game,afterClose=null,lock=false;
  function dialog(title,content,onClose=null){
    afterClose=onClose;
    $('popTitle').textContent=title;$('popBody').innerHTML=content;
    if(!pop.open)pop.showModal();pop.scrollTop=0;
  }
  function closeDialog(){if(pop.open)pop.close()}
  pop.querySelector('.x').onclick=closeDialog;
  pop.onclose=()=>{const fn=afterClose;afterClose=null;fn?.()};
  function msg(text,style=''){
    $('message').textContent=text;$('message').className=style;
    if(style==='bad')Sfx.beep('no');
  }
  function level(){return (g.stage[g.mode]||0)+1}
  function draw(){
    if(!g.round)return;
    room.dataset.kind=id;
    $('gameBar').innerHTML=(game.modes?btn('difficulty',game.modes[g.mode]+' ▾')+'<b>'+level()+'단계</b>':'')+game.bar();
    game.draw();
    $('tools').innerHTML=game.tools?.()||'';
  }
  function start(reset=false,opening=false){
    const saved=opening&&g.round?JSON.stringify(g):null;
    lock=false;
    if(reset||!g.round)g.round=game.create(level(),g.mode);
    game.enter?.();draw();msg(game.tip());
    if(!saved||JSON.stringify(g)!==saved)store.save();
  }
  async function publish(){
    store.save();
    if(account&&await store.flush()){
      try{await League.scoreNewGame(account,id,g)}catch{$('saveStatus').textContent='랭킹은 홈에서 다시 전송해요'}
    }
  }
  function finish(title,desc,{win=true,advance=true,action='next',label=win?'다음 단계':'다시 도전'}={}){
    if(lock)return;
    lock=true;
    if(win&&advance){g.stage[g.mode]=level();g.wins++}
    Sfx.beep(win?'win':'no');
    if(advance||id==='block'||id==='quiz')g.round=null;
    publish();
    room.classList.toggle('cleared',win);
    dialog(title,`<div class="prize">${gameArt(id)}</div><p>${desc}</p><div class="dialog-actions">${btn(action,label)}${btn('home','오락실로')}</div>`,
      ()=>{room.classList.remove('cleared');if(!g.round)start();else{lock=false;draw()}});
  }
  function chooseMode(){
    dialog('난이도 선택','<p>난이도마다 다른 단계를 이어서 풀 수 있어요.</p><div class="mode-list">'+
      game.modes.map((m,i)=>btn('mode',m+' · '+((g.stage[i]||0)+1)+'단계',i,i===g.mode?'aria-pressed="true"':'')).join('')+'</div>');
  }
  function act(action,v,event){
    if(action==='home'){leave('./');return}
    if(action==='close'){closeDialog();return}
    if(action==='next'){closeDialog();return}
    if(action==='restart'){
      afterClose=null;closeDialog();game.beforeReset?.();start(true);return;
    }
    if(action==='difficulty'){chooseMode();return}
    if(action==='mode'){
      if(g.mode!==+v){
        g.paused??={};g.paused[g.mode]=g.round;g.mode=+v;
        g.round=g.paused[g.mode]||null;delete g.paused[g.mode];start();
      }
      closeDialog();return;
    }
    game.action(action,v,event);
  }
  function click(e){
    const button=e.target.closest('[data-act]');
    if(!button||button.disabled)return;
    act(button.dataset.act,button.dataset.val,e);
  }
  room.addEventListener('click',click);
  pop.addEventListener('click',click);
  const api={g,stage,params,btn,draw,msg,finish,dialog,closeDialog,start,publish,save:store.save,level,beep:Sfx.beep,
    grid:(n,html,cls='')=>`<div class="grid ${cls}" style="--n:${n}">${html}</div>`,
    busy:()=>lock||!!document.querySelector('dialog[open]')||document.hidden};
  game=GameModules[id](api);
  $('helpGame').onclick=()=>dialog('게임 방법','<p>'+game.help+'</p>'+btn('close','계속하기'));
  const sound=$('soundGame');
  function icon(){
    sound.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l5-4v16l-5-4H3z${Sfx.muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14'}"/></svg>`;
    sound.setAttribute('aria-label',Sfx.muted?'효과음 켜기':'효과음 끄기');
  }
  sound.onclick=()=>{Sfx.toggle();icon()};icon();
  $('resetGame').onclick=()=>{
    if(game.reset)return game.reset();
    dialog('다시 시작할까요?','<p>진행 중인 판만 초기화해요. 완료한 기록은 남아요.</p><div class="dialog-actions">'+btn('restart','다시 시작')+btn('close','취소')+'</div>');
  };
  document.addEventListener('keydown',e=>{
    if(!api.busy()&&!e.metaKey&&!e.ctrlKey&&!e.altKey)game.key?.(e);
  });
  start(false,true);
  return {...store,flush(){game.onLeave?.();return store.flush()}};
}
