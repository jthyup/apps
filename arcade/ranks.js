'use strict';
const League=(()=>{
  let mine={},loading,tag='',enabled=false,stops=[],scores=new Map(),generation=0;
  const safe=x=>Math.min(10000000,Math.max(0,Math.floor(Number(x)||0)));
  const total=row=>gameIds.reduce((sum,id)=>sum+50*Math.min(safe(row[id]),20),0);
  const read=(key)=>Records.get(account,key);
  const ref=(key)=>Records.ref(account,key);
  function prepare(water,puzzle,states){
    mine={water:safe(water),puzzle:safe(puzzle)};
    for(const [id,state] of Object.entries(states))mine[id]=safe(id==='block'?state.best:state.wins);
    for(const k of ['tries','solved','attempts','streak'])mine[k]=safe(states.word[k]);
    if(states.word.lastDay<Math.floor((Date.now()+32400000)/86400000)-1)mine.streak=0;
    loading=sync();
  }
  async function sync(){
    enabled=false;tag='';
    if(!account)return true;
    try{
      const profile=await read('friendNo/'+account.uid);
      if(!profile?.tag)return true;
      tag=profile.tag;
      const path='arcadeRanks/'+tag;
      const prev=await read(path);
      if(!prev)return true;
      enabled=true;
      if(Object.keys(mine).some(k=>prev[k]!==mine[k])){
        const done=await Arcade.inTime(account.fb.D.runTransaction(ref(path),current=>{
          if(!current)return null;
          const next={...current};
          for(const key of Object.keys(mine))next[key]=Math.max(current[key]||0,mine[key]);
          if(mine.tries>=current.tries)for(const k of ['tries','solved','attempts','streak'])next[k]=mine[k];
          return next;
        },{applyLocally:false}));
        enabled=done.committed&&done.snapshot.exists();
      }
      return true;
    }catch{return false}
  }
  async function scoreNewGame(a,id,state){
    if(!a)return;
    const profile=await Records.get(a,'friendNo/'+a.uid);
    if(!profile?.tag)return;
    const path='arcadeRanks/'+profile.tag;
    if(!await Records.get(a,path))return;
    await Arcade.inTime(a.fb.D.runTransaction(Records.ref(a,path),current=>{
      if(!current)return null;
      current[id]=Math.max(current[id],safe(id==='block'?state.best:state.wins));
      if(id==='word'&&state.tries>=current.tries)
        for(const k of ['tries','solved','attempts','streak'])current[k]=safe(state[k]);
      return current;
    },{applyLocally:false}));
  }
  function clear(){
    generation++;stops.splice(0).forEach(off=>off());scores.clear();
  }
  function render(){
    const id=$('category').value,unit=id==='block'?'줄':id?'개':'점';
    const rows=Array.from(scores.values()).filter(r=>r.data&&r.name);
    for(const r of rows)r.value=id?safe(r.data[id]):total(r.data);
    rows.sort((a,b)=>b.value-a.value||Number(b.me)-Number(a.me)||a.name.localeCompare(b.name,'ko'));
    const wrap=$('places');wrap.replaceChildren();
    let place;
    rows.forEach((row,i)=>{
      if(i===0||row.value!==rows[i-1].value)place=i+1;
      row.place=place;
      const line=document.createElement('div');line.className='result'+(row.me?' me':'');
      const label=document.createElement('span'),medal=document.createElement('b'),points=document.createElement('strong');
      label.textContent=row.name+(row.me&&enabled?' (나)':'');
      medal.textContent=place+'위';medal.dataset.place=place;
      points.textContent=row.value.toLocaleString('ko-KR')+unit;
      const detail=document.createElement('small');
      if(id==='word'){
        const {tries,solved,attempts,streak}=row.data;
        detail.textContent=tries?'성공률 '+Math.round(solved*100/tries)+'% · 평균 '+(solved?(attempts/solved).toFixed(1)+'회':'–')+' · '+streak+'일 연속':'첫 낱말에 도전하세요';
      }else if(!id){
        detail.textContent=gameIds.filter(k=>row.data[k]>0).length+'종목 득점';
      }
      if(detail.textContent)label.append(detail);
      line.append(medal,label,points);wrap.append(line);
    });
    const me=rows.find(x=>x.me);
    $('position').textContent=!enabled?'내 기록':!me?'순위 확인 중…':rows.length===1?'참여한 친구가 아직 없어요':rows.length+'명 중 나는 '+(rows.filter(x=>x.value===me.value).length>1?'공동 ':'')+me.place+'위';
    $('howScore').textContent=id?({
      block:'한 판에서 가장 많이 없앤 줄 수예요.',word:'직접 맞힌 서로 다른 낱말 수예요. 친구 문제는 연습용이에요.',
      quiz:'시간 안에 맞힌 서로 다른 낱말 수예요.'
    }[id]||'완료한 단계 수를 비교해요. 같은 단계는 한 번만 세요.'):
      '서로 다른 단계나 낱말 하나당 50점, 블록은 한 판 최고 기록 한 줄당 50점이에요. 게임마다 최대 1,000점, 모두 합해 10,000점이에요.';
  }
  function follow(){
    clear();
    scores.set('self',{me:true,name:'나',data:mine});render();
    if(!enabled)return;
    const D=account.fb.D,run=generation;
    stops.push(D.onValue(ref('friendLinks/'+tag),snapshot=>{
      if(run!==generation)return;
      stops.splice(1).forEach(off=>off());
      scores.clear();
      const peers=Object.keys(snapshot.val()||{}).filter(id=>snapshot.child(id).val()==='ok');
      for(const id of [tag,...peers]){
        const row={me:id===tag,name:'',data:null};
        scores.set(id,row);
        for(const [key,prop] of [['friendNick','name'],['arcadeRanks','data']]){
          stops.push(D.onValue(ref(key+'/'+id),s=>{
            if(scores.get(id)!==row)return;
            row[prop]=s.val();render();
          },()=>{if(scores.get(id)===row){row[prop]=null;render()}}));
        }
      }
      render();
    },()=>{$('position').textContent='친구 목록을 불러오지 못했어요.'}));
  }
  function actions(){
    const area=$('rankActions');area.replaceChildren();
    function action(text,fn){
      const btn=document.createElement('button');btn.textContent=text;btn.onclick=()=>fn(btn);area.append(btn);
    }
    if(!account){
      $('shareInfo').textContent='로그인 후 친구와 종합 순위를 비교할 수 있어요.';
      action('로그인 · 회원 가입',()=>location.href='../watersort/?account=arcade');
    }else if(!tag){
      $('shareInfo').textContent='물약실과 같은 친구 목록을 사용해요. 친구 번호를 만든 뒤 이곳에서 종합 랭킹에 참여하세요.';
      action('친구 번호 만들기',()=>location.href='../watersort/?friends=1');
    }else{
      $('shareInfo').textContent=enabled?'참여한 친구끼리만 기록이 보여요. 참여를 중단하면 공유한 종합 기록만 지워져요.':
        '참여하면 게임별 완료 수, 블록 최고 줄 수, 낱말 도전·성공·시도 횟수와 연속 성공 일수를 싱가포르 Firebase에 저장하고 참여한 친구에게 닉네임과 함께 보여 줘요. 언제든 참여를 중단할 수 있어요.';
      action(enabled?'종합 랭킹 참여 중단':'동의하고 종합 랭킹 참여',async btn=>{
        btn.disabled=true;
        if(enabled&&!confirm('종합 순위에서 내 정보를 지울까요? 게임 저장과 물약실 랭킹은 유지돼요.')){btn.disabled=false;return}
        try{
          await Arcade.inTime(account.fb.D.set(ref('arcadeRanks/'+tag),enabled?null:mine));
          enabled=!enabled;
          if($('league').open){follow();actions()}
        }catch{$('position').textContent='연결을 확인한 뒤 다시 시도해 주세요.';btn.disabled=false}
      });
      action('친구 추가 · 관리',()=>location.href='../watersort/?friends=1');
    }
  }
  async function open(){
    const panel=$('league'),select=$('category');
    if(select.options.length===1){
      for(const id of gameIds)select.add(new Option(StarGames[id][0],id));
      select.onchange=render;panel.querySelector('.x').onclick=()=>panel.close();
      panel.onclose=clear;
    }
    $('position').textContent='기록 확인 중…';
    $('places').replaceChildren();$('rankActions').replaceChildren();$('shareInfo').textContent='';
    if(!panel.open)panel.showModal();
    if(!await loading){
      $('position').textContent='기록을 불러오지 못했어요. 다시 열어 주세요.';loading=sync();return;
    }
    if(panel.open){follow();actions()}
  }
  return {open,prepare,scoreNewGame};
})();
