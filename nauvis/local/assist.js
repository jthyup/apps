'use strict';
function resetAssistant(){
 $('question').value='병목 찾아줘';
 put('advice');
 $('assist').open=true
}
async function checkProvider(){
 let ok=false;
 try{ok=!!(await api('provider')).available}catch{}
 $('codex').dataset.available=String(ok);$('codex').disabled=busy||!ok;
 put('provider',ok?'PC 분석은 기기 안에서 실행돼. Codex는 별도 로그인과 사용량이 필요해.':'Codex CLI를 찾지 못했어. 이 PC에서 분석하거나 Codex CLI를 설치하고 로그인해 줘.','note')
}
function present(result){
 const dest=$('advice');put('advice');
 dest.append(el('strong',result.provider),el('p',result.summary));
 for(const [i,s] of result.steps.entries()){
  const r=data.recipes.find(v=>v.name===s.item);
  if(!r||!Number.isFinite(s.target)||s.target<=0)continue;
  const b=btn((i+1)+'. '+nameOf(s.item)+'　+'+num(s.target)+'/분　→',()=>{
   if(busy)return;
   position(null);choose(r,s.target);
   $('assist').open=false;
   $('build').scrollIntoView({block:'center'});
   $('build').click()
  });
  dest.append(b,el('small',s.reason))
 }
 for(const note of result.cautions||[])dest.append(el('small','· '+note,'warn'))
}
async function askAI(external){
 if(busy||!data)return;
 const question=$('question').value.trim();
 if(!question){put('advice','목표나 궁금한 점을 먼저 입력해 줘.','error');return}
 if(external&&!confirm('입력한 질문과 품목별 생산·소비량, 기계 수를 로그인된 Codex로 보낼까? 세이브 ZIP과 지도 좌표는 보내지 않아. 계정 사용량이 차감될 수 있어.'))return;
 lock(true);
 put('advice',external?'Codex에 질문하는 중…':'공장 흐름을 계산하는 중…','loading');
 try{
  const result=external?await api('advice',{id:data.id,question}):Advisor.plan(question,data);
  present(result)
 }catch(e){
  put('advice',err(e),'error');
  if(external)$('advice').append(btn('내 PC에서 다시 분석',()=>askAI(false)))
 }finally{lock(false)}
}
$('analyze').onclick=()=>askAI(false);
$('codex').onclick=()=>askAI(true);
$('question').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey){e.preventDefault();askAI(false)}};
for(const b of document.querySelectorAll('#examples button'))b.onclick=()=>{$('question').value=b.textContent;askAI(false)};
checkProvider();

