'use strict';
const $=id=>document.getElementById(id),dialog=$('profile');
const requested=new URLSearchParams(location.search).get('game');
const activeGame=gameIds.slice(2).includes(requested)?requested:'';
let account,failed=false,currentRoom=null;
function guest(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
if(activeGame){
  document.body.classList.add('playing');
  $('lobby').hidden=true;
  $('room').hidden=false;
  $('room').textContent='게임을 불러오는 중…';
  document.title='별빛 '+StarGames[activeGame][0]+' · 별빛오락실';
  const back=document.querySelector('.back');back.href='./';back.querySelector('span').textContent='오락실';
}else fillCatalog();
function caption(id,label){
  if(!$(id))return;
  $(id+'Text').textContent=label;
  $(id).querySelector('.play span').textContent='이어하기';
}
async function leave(href){
  if(currentRoom&&!await currentRoom.flush()){
    if(!confirm('저장하지 못한 기록이 있어요. 이 화면을 떠날까요?'))return;
  }
  location.href=href;
}
document.querySelector('.back').onclick=e=>{
  if(!activeGame||e.ctrlKey||e.metaKey)return;
  e.preventDefault();leave('./');
};
$('account').onclick=()=>{
  if(!account&&!failed){leave('../watersort/?account=arcade');return}
  $('details').textContent=failed?'접속을 확인하고 다시 시도해 주세요.':account.name+' · 별빛오락실에 로그인했어요.';
  $('manage').textContent=failed?'다시 연결':'계정 관리';
  $('manage').onclick=e=>{e.preventDefault();leave(failed?location.href:'../watersort/?account=manage')};
  dialog.showModal();
};
$('close').onclick=()=>dialog.close();
$('out').onclick=async()=>{
  $('out').disabled=true;
  try{
    if(currentRoom&&!await currentRoom.flush())throw Error('save');
    await Arcade.logout();location.reload();
  }catch{$('details').textContent='저장 상태와 연결을 확인해 주세요.';$('out').disabled=false}
};
Arcade.watch(()=>account?.uid);
async function load(){
  $('account').disabled=$('rank').disabled=true;
  try{
    if(Arcade.session().uid){
      $('who').textContent='연결 중…';
      account=await Arcade.restore();
    }
    $('who').textContent=account?.name||'로그인';
    if(account){
      $('account').setAttribute('aria-label',account.name+' · 내 계정');
      $('intro').textContent='게임을 골라서 지난 기록부터 이어가세요.';
      $('scope').textContent=account.keep?'이 기기에서 로그인을 유지해요.':'이 탭에서 로그인이 유지돼요.';
    }
    if(activeGame){
      currentRoom=await startGame(activeGame,account);
      return;
    }
    const [water,book,all]=await Promise.all([
      account?Arcade.unseal(account.keys,account.row.data):guest('starlight-potions.save.1'),
      account?Arcade.puzzles(account):null,Records.all(account)
    ]);
    const read=k=>book?book.values[k]:guest('starlight.nonogram.v1.'+k);
    const count=Object.keys(water?.records||{}).length;
    if(water?.level&&(count||water.level>1||water.saves?.[1]?.[0]||water.saves?.[1]?.[1]?.length))
      caption('water','레벨 '+water.level+' · '+count+'개 완성');
    let cleared=0;
    for(const n of [5,10,15,20,25,30])for(let i=0;i<20;i++)if(read(n+'-'+i)?.record!=null)cleared++;
    const last=read('last');
    if(last&&(cleared||read(last.join('-'))?.started))caption('puzzle',last[0]+'×'+last[0]+' '+(last[1]+1)+'단계 · 그림 '+cleared+'개');
    if(account&&guest(Arcade.puzzleDraft(account.uid)))$('puzzleText').textContent='저장 대기 중 · 게임에서 확인';
    for(const [id,g] of Object.entries(all)){
      if(g.round||g.wins||g.best||g.tries)caption(id,g.best?'최고 '+g.best+(id==='block'?'줄':'개'):g.wins?g.wins+'개 완료':'도전 중');
    }
    League.prepare(count,cleared,all);
    if(location.hash==='#rank')League.open();
  }catch(e){
    failed=true;$('who').textContent='연결 확인';
    $('intro').textContent='기록을 불러오지 못했어요. 로그인 상태와 연결을 확인해 주세요.';
    $('scope').textContent='';
    if(activeGame)$('room').innerHTML='<p>게임을 불러오지 못했어요.</p><a href="">다시 연결</a>';
    console.error(e);
  }finally{
    $('account').disabled=false;$('rank').disabled=failed;
  }
}
$('rank').onclick=()=>activeGame?leave('./#rank'):League.open();
load();
