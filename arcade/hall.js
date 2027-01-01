'use strict';
const $=id=>document.getElementById(id),dialog=document.querySelector('dialog');
let account,failed;
function guest(k){
  try{return JSON.parse(localStorage.getItem(k))}catch{return null}
}
function showWater(data){
  const count=Object.keys(data?.records||{}).length;
  if(!data?.level||!(count||data.level>1||data.saves?.[1]?.[0]||data.saves?.[1]?.[1]?.length))return;
  $('waterText').textContent='레벨 '+data.level+' · '+count+'개 완성';
  $('water').querySelector('.play span').textContent='이어하기';
}
function showPuzzles(read){
  const last=read('last');
  if(!last)return;
  let count=0;
  for(const n of [5,10,15,20,25,30])for(let i=0;i<20;i++)if(read(n+'-'+i)?.record!=null)count++;
  if(!count&&!read(last.join('-'))?.started)return;
  $('puzzleText').textContent=last[0]+'×'+last[0]+' '+(last[1]+1)+'단계 · 그림 '+count+'개';
  $('puzzle').querySelector('.play span').textContent='이어하기';
}
function showGuest(){
  $('who').textContent='로그인';
  showWater(guest('starlight-potions.save.1'));
  showPuzzles(k=>guest('starlight.nonogram.v1.'+k));
}
$('account').onclick=()=>{
  if(!account&&!failed){location.href='../watersort/?account=arcade';return}
  $('details').textContent=failed?'접속을 확인하고 다시 시도해 주세요.':account.name+' · 두 게임에 로그인했어요.';
  $('manage').textContent=failed?'다시 연결':'계정 관리';
  if(failed)$('manage').href='./';
  dialog.showModal();
};
$('close').onclick=()=>dialog.close();
$('out').onclick=async()=>{
  $('out').disabled=true;
  try{await Arcade.logout();location.reload()}
  catch{$('details').textContent='로그아웃하지 못했어요. 다시 시도해 주세요.';$('out').disabled=false}
};
Arcade.watch(()=>account?.uid);
async function load(){
  if(!Arcade.session().uid)return showGuest();
  $('who').textContent='연결 중…';$('account').disabled=true;
  try{
    account=await Arcade.restore();
    if(!account)return showGuest();
    $('who').textContent=account.name;
    $('account').setAttribute('aria-label',account.name+' · 내 계정');
    $('intro').textContent='두 게임의 기록이 내 계정에 저장돼요.';
    $('scope').textContent=account.keep?'이 기기에서 로그인을 유지해요.':'이 탭에서 로그인이 유지돼요.';
    showWater(await Arcade.unseal(account.keys,account.row.data));
    const puzzles=await Arcade.puzzles(account);
    showPuzzles(k=>puzzles.values[k]);
    if(guest(Arcade.puzzleDraft(account.uid)))$('puzzleText').textContent='저장 대기 중 · 게임에서 확인';
  }catch{
    failed=true;$('who').textContent='연결 확인';
    $('intro').textContent='기록을 불러오지 못했어요. 연결을 확인해 주세요.';
    $('scope').textContent='';
  }finally{$('account').disabled=false}
}
load();
