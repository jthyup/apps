'use strict';
(()=>{
const {letters,grade,entries,pool}=StarWords;
const day=()=>Math.floor((Date.now()+32400000)/86400000);
const nextItem=(list,seen)=>{const fresh=list.filter(x=>!seen.includes(x.word)),choices=fresh.length?fresh:list;return choices[Math.floor(Math.random()*choices.length)]};
const share=async(text,msg)=>{
  try{await navigator.clipboard.writeText(text);msg('복사했어요. 친구에게 보내 보세요.','good')}
  catch{window.prompt('길게 눌러 복사하세요.',text)}
};
GameModules.word=({g,stage,params,btn,draw,beep,save,publish,msg,dialog,closeDialog})=>{
  const choices=entries.filter(x=>[4,6,8].includes(x.letters.length));
  const list=pool(6);
  const daily=()=>list[(day()*71)%list.length];
  let r,typed='',answer;
  const keyboard=['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ','ㅁㄴㅇㄹㅎㅗㅓㅏㅣ','ㅋㅌㅊㅍㅠㅜㅡㅒㅖ'];
  const map='qwertyuiopasdfghjklzxcvbnm';
  const entry=k=>entries.find(x=>x.word===k);
  const fromLink=()=>/^\d+$/.test(params.get('challenge')||'')?choices[Number(params.get('challenge'))]:null;
  const round=(kind,target)=>({kind,word:target.word,guesses:[],day:day(),done:false});
  const title=()=>r.kind==='daily'?'오늘의 낱말':r.kind==='friend'?'친구의 문제':'무한 도전';
  function enter(){
    r=g.round;
    if(r.kind==='daily'&&r.day!==day())r=g.round=round('daily',daily());
    if(g.lastDay<day()-1)g.streak=0;
    answer=entry(r.word);typed='';
  }
  function remember(board){
    if(board.kind==='daily')g.daily=board;
    if(board.kind==='free'){
      const n=entry(board.word).letters.length;
      if(board.done)delete g.free[n];else g.free[n]=board;
    }
  }
  function change(kind,target,fresh=false){
    const n=target.letters.length;
    if(!fresh&&kind===r.kind&&(kind==='daily'?r.day===day():!r.done&&answer.letters.length===n)){
      closeDialog();return;
    }
    remember(r);
    if(kind==='daily')g.round=g.daily?.day===day()?g.daily:round(kind,target);
    else g.round=!fresh&&g.free[n]||round(kind,target);
    if(params.has('challenge'))history.replaceState(null,'','?game=word');
    delete g.returnTo;
    enter();closeDialog();draw();save();msg(tip());
  }
  function tip(){
    if(r.done)return (r.win?'정답! ':'정답은 ')+r.word+' · '+r.guesses.length+'번 도전';
    return '초록은 제자리, 노랑은 다른 자리예요.';
  }
  function keyboardHTML(){
    const known={};
    for(const word of r.guesses){
      grade(word,answer.letters).forEach((kind,i)=>{
        const prev=known[word[i]];
        if(!prev||kind==='hit'||kind==='near'&&prev!=='hit')known[word[i]]=kind;
      });
    }
    return keyboard.map(row=>'<div>'+Array.from(row,c=>btn('jamo',c,c,'class="'+(known[c]||'')+'"')).join('')+'</div>').join('');
  }
  function paint(){
    const preview=stage.querySelectorAll('.guess.current i');
    preview.forEach((el,i)=>{el.textContent=typed[i]||'';el.classList.toggle('typing',i===typed.length)});
    const input=$('hangul');
    if(input&&document.activeElement!==input)input.value='';
  }
  function submit(){
    if(r.done)return;
    if(r.kind==='daily'&&r.day!==day()){change('daily',daily());return}
    if(typed.length!==answer.letters.length)return msg('자음과 모음을 '+answer.letters.length+'칸 모두 채워 주세요.','bad');
    if(r.guesses.includes(typed))return msg('이미 제출한 조합이에요.','bad');
    r.guesses.push(typed);r.win=typed===answer.letters;r.done=r.win||r.guesses.length===6;
    typed='';
    if(r.done&&r.kind!=='friend'){
      g.tries=(g.tries||0)+1;
      if(r.win){
        g.solved=(g.solved||0)+1;g.attempts=(g.attempts||0)+r.guesses.length;
        if(!g.found.includes(r.word))g.found.push(r.word);
        g.wins=g.found.length;
      }
      if(r.kind==='daily'){
        g.streak=r.win?(g.lastDay===day()-1?(g.streak||0)+1:1):0;
        g.lastDay=day();
      }
    }
    if(r.kind==='daily')g.daily=r;
    draw();msg(tip(),r.done&&r.win?'good':'');beep(r.win?'win':'tap');
    if(r.done)publish();else save();
  }
  function keycap(c){
    if(r.done)return;
    const input=$('hangul');
    if(input)input.value='';
    if(c==='erase')typed=typed.slice(0,-1);
    else if(typed.length<answer.letters.length)typed+=c;
    paint();
  }
  function invite(){
    const sorted=choices.slice().sort((a,b)=>a.word.localeCompare(b.word,'ko'));
    dialog('친구에게 문제 내기','<p>정답을 검색하거나 목록에서 골라 링크를 보내세요. 친구 문제는 개인 점수에 포함되지 않아요.</p><input id="searchWord" placeholder="낱말 검색" aria-label="낱말 검색" autocomplete="off"><select id="chosen" size="5" aria-label="보낼 낱말"></select>'+btn('invite','문제 링크 복사')+'<p id="copyState" role="status"></p>');
    const filter=()=>{
      const items=sorted.filter(x=>x.word.includes($('searchWord').value.trim()));
      $('chosen').replaceChildren(...items.map(x=>new Option(x.word+' · '+x.letters.length+'칸',choices.indexOf(x))));
      $('chosen').selectedIndex=0;popButton().disabled=!items.length;
      $('copyState').textContent=items.length?'':'목록에 있는 낱말로 골라 주세요.';
    };
    const popButton=()=>$('pop').querySelector('[data-act=invite]');
    $('searchWord').oninput=filter;filter();
  }
  function action(a,v){
    if(a==='daily')return change('daily',daily());
    if(a==='free')return change('free',nextItem(pool(+v),g.found));
    if(a==='skipWord'){
      const others=pool(answer.letters.length).filter(x=>x.word!==r.word);
      if(!r.guesses.length&&!typed||confirm('이 문제를 그만두고 다른 낱말을 풀까요?'))change('free',nextItem(others,g.found),true);
      return;
    }
    if(a==='jamo'||a==='erase')return keycap(a==='erase'?a:v);
    if(a==='submit')return submit();
    if(a==='hint')return msg('정답의 주제는 ‘'+answer.category+'’, 첫 글자의 초성은 '+answer.initial[0]+'이에요.');
    if(a==='send')return invite();
    if(a==='invite'){
      const link=new URL('?game=word&challenge='+$('chosen').value,location.href);
      return share(link.href,t=>$('copyState').textContent=t);
    }
    if(a==='share'){
      const cells=r.guesses.map(word=>grade(word,answer.letters).map(k=>({hit:'🟩',near:'🟨',miss:'⬛'})[k]).join('')).join('\n');
      return share('별빛 낱말추리 · '+title()+' '+(r.win?r.guesses.length:'X')+'/6\n'+cells+'\n'+location.href,msg);
    }
    if(a==='stats')dialog('나의 낱말 기록','<p>성공 '+(g.solved||0)+' / '+(g.tries||0)+'판 · 성공률 '+(g.tries?Math.round((g.solved||0)*100/g.tries):0)+'%</p><p>성공한 판 평균 '+(g.solved?(g.attempts/g.solved).toFixed(1)+'회':'–')+' · 오늘의 낱말 '+(g.lastDay>=day()-1?g.streak:0)+'일 연속 성공</p>'+btn('close','돌아가기'));
  }
  return {
    help:'자음과 모음을 칸마다 하나씩 넣고 여섯 번 안에 낱말을 맞혀요. 별빛은 ㅂ ㅕ ㄹ ㅂ ㅣ ㅊ으로 나눠요. 쌍자음과 겹받침, ㅘ처럼 합친 모음은 나눠 입력해요. 초록은 정확한 자리, 노랑은 다른 자리, 회색은 남은 자모에 없다는 뜻이에요. 연습용 자모 조합도 입력할 수 있어요. 오늘의 낱말은 한국 시간 자정에 바뀌어요.',
    create(){return round('daily',daily())},
    enter(){
      g.found??=[];g.free??={};
      const friend=fromLink();
      if(friend&&(g.round.kind!=='friend'||g.round.word!==friend.word)){
        if(g.round.kind!=='friend'){remember(g.round);g.returnTo=g.round}
        g.round=round('friend',friend);
      }else if(!friend&&g.round.kind==='friend'){
        g.round=g.returnTo||g.daily||round('daily',daily());
        delete g.returnTo;
      }
      enter();
      $('resetGame').textContent='놀이 방식';
    },
    reset(){
      dialog('놀이 방식','<div class="mode-list">'+btn('daily','오늘의 낱말 · 6칸')+[4,6,8].map(n=>btn('free','무한 도전 · '+n+'칸',n)).join('')+btn('send','친구에게 문제 내기')+'</div>');
    },tip,
    bar:()=>btn('daily','오늘','','aria-pressed="'+(r.kind==='daily')+'"')+'<span>무한</span>'+[4,6,8].map(n=>btn('free',n+'칸',n,'aria-pressed="'+(r.kind==='free'&&answer.letters.length===n)+'"')).join(''),
    draw(){
      let body='';
      for(let i=0;i<6;i++){
        const word=r.guesses[i]||'',marks=grade(word,answer.letters);
        const current=!r.done&&i===r.guesses.length;
        body+='<div class="guess'+(current?' current':'')+'">'+Puzzles.range(answer.letters.length).map(j=>'<i class="'+(marks[j]||'')+'">'+(word[j]||'')+'</i>').join('')+'</div>';
      }
      stage.innerHTML='<div class="word-label">'+title()+' · '+answer.letters.length+'칸</div><div class="guesses" style="--letters:'+answer.letters.length+'">'+body+'</div>'+
        (r.done?'<div class="word-end"><strong>'+r.word+'</strong>'+btn('share','결과 복사')+btn('free','다음 낱말',answer.letters.length)+'</div>':
          '<form id="wordForm"><input id="hangul" lang="ko" placeholder="한글로 입력" aria-label="한글 낱말" autocomplete="off" maxlength="12">'+btn('erase','⌫','','type="button" aria-label="한 칸 지우기"')+'<button type="submit">확인</button></form><div class="keys">'+keyboardHTML()+'</div>');
      if(!r.done){
        $('hangul').oninput=e=>{typed=letters(e.target.value);paint();if(typed.length>answer.letters.length)msg('자모가 너무 많아요. 한 칸씩 지워 주세요.')};
        $('wordForm').onsubmit=e=>{e.preventDefault();submit()};paint();
      }
    },
    tools:()=>btn('send','친구 문제')+btn('stats','내 기록')+(!r.done?btn('hint','힌트'):'')+
      (r.kind==='free'&&!r.done?btn('skipWord','다른 낱말'):''),
    key(e){
      if(e.target.tagName==='INPUT'||r.done)return;
      if(e.key==='Enter'&&e.target.tagName!=='BUTTON')submit();
      if(e.key==='Backspace')keycap('erase');
      if(e.key==='O'||e.key==='P')return keycap(e.key==='O'?'ㅒ':'ㅖ');
      const k=map.indexOf(e.key.toLowerCase());
      if(e.key.length===1&&k!==-1)keycap(keyboard.join('')[k]);
    },action
  };
};

GameModules.quiz=({g,stage,btn,draw,beep,msg,finish,save,busy})=>{
  let r,last=0,lastSave=0,draft='';
  const question=()=>entries[r.order[r.index]];
  function renderQuestion(){
    const q=question(),{theme,clue}=QuizClues.get(q.word);
    $('theme').textContent=theme+' · '+q.word.length+'글자';
    $('question').textContent=q.initial;
    $('clue').textContent=clue;
  }
  const renderClock=()=>{
    const clock=$('timeLeft');
    if(clock){clock.textContent=Math.ceil(r.left/1000)+'초';clock.classList.toggle('urgent',r.left<=10000)}
  };
  function end(){
    r.running=false;g.best=Math.max(g.best||0,r.score);
    finish('시간이 다 됐어요!',r.score+'개 정답 · 최고 '+g.best+'개<br>마지막 문제의 정답 · '+question().word,{advance:false,label:'한 판 더'});
  }
  setInterval(()=>{
    const now=performance.now();
    if(r?.running&&!busy()){
      if(last)r.left=Math.max(0,r.left-(now-last));
      if(!r.left)end();else{
        renderClock();
        if(now-lastSave>5000){lastSave=now;save()}
      }
      last=now;
    }else last=0;
  },100);
  document.addEventListener('visibilitychange',()=>{last=0;if(r?.running&&document.hidden)save()});
  function next(pass=false){
    const q=question(),value=$('guessInput').value.trim().normalize('NFC');
    if(!pass&&value!==q.word){
      $('guessInput').select();msg('단서에 맞는 낱말을 찾아보세요. 첫 글자도 볼 수 있어요.','bad');return;
    }
    if(!pass){
      r.score++;beep('good');
      if(!g.found.includes(value))g.found.push(value);
      g.wins=g.found.length;
      g.best=Math.max(g.best||0,r.score);
    }
    r.index=(r.index+1)%r.order.length;
    $('guessInput').value='';$('guessInput').focus({preventScroll:true});
    draft='';renderQuestion();
    $('quizScore').textContent='정답 '+r.score+'개';
    msg(pass?'정답 · '+q.word:'맞았어요! 다음 문제에 도전하세요.',pass?'':'good');save();
  }
  return {
    help:'60초 안에 주제와 초성, 아래 단서를 보고 낱말을 맞혀요. 같은 초성도 단서에 따라 정답이 달라져요. ‘첫 글자’를 누르면 첫 음절을 보여 줘요. ‘넘기기’를 누르면 정답을 보고 다음 문제로 넘어가요.',
    create(){
      const seen=new Set();
      const order=Puzzles.shuffle(Puzzles.range(entries.length)).filter(i=>{
        const key=QuizClues.get(entries[i].word).theme+'-'+entries[i].initial;
        if(seen.has(key))return false;
        seen.add(key);return true;
      });
      return {order,index:0,score:0,left:60000,running:false};
    },
    enter(){r=g.round;g.found??=[];r.running=false;last=0;draft=''},
    onLeave(){if(r.running){r.running=false;last=0;draw();save()}},
    tip:()=>'주제와 단서를 보고 초성에 맞는 낱말을 입력해요.',
    bar:()=>'<span id="timeLeft">'+Math.ceil(r.left/1000)+'초</span><b id="quizScore">정답 '+r.score+'개</b><span>최고 '+(g.best||0)+'개</span>',
    draw(){
      stage.innerHTML=r.running?'<div class="quiz-card live-quiz" aria-live="polite" aria-atomic="true"><span id="theme"></span><b id="question"></b><p id="clue"></p></div><form id="quizForm"><input id="guessInput" aria-label="정답 입력" aria-describedby="theme question clue" placeholder="정답을 입력하세요" maxlength="12" autocomplete="off" lang="ko"><button>확인</button></form>':
        '<div class="quiz-card">'+gameArt('quiz')+'<b>초성퀴즈</b><span>60초 동안 몇 개나 맞힐 수 있을까요?</span>'+btn('run',r.left<60000?'이어하기':'퀴즈 시작')+'</div>';
      if(r.running){
        renderQuestion();
        $('guessInput').value=draft;
        $('quizForm').onsubmit=e=>{e.preventDefault();next()};
        $('guessInput').focus({preventScroll:true});
      }
    },
    tools:()=>r.running?btn('hint','첫 글자')+btn('pass','넘기기')+btn('pause','잠시 멈춤'):'',
    action(a){
      if(a==='pause')draft=$('guessInput').value;
      if(a==='run'||a==='pause'){r.running=a==='run';last=0;draw();save()}
      if(a==='pass')next(true);
      if(a==='hint')msg('첫 글자 · '+question().word[0]);
    }
  };
};
})();
