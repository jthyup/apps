'use strict';
const $=id=>document.getElementById(id), session=document.querySelector('meta[name=session]').content;
const map=factoryMap($('canvas'));
let data,save,custom,item,center=null,job,historyJobs=[],busy=false,picking=false,timer;
let quick=['advanced-circuit','steel-plate','copper-plate','low-density-structure','utility-science-pack','electronic-circuit'];
const alias={'advanced-circuit':'빨간칩 빨강칩 빨간회로 적회로 고급회로 레드칩 빨칩','electronic-circuit':'초록칩 초록회로 녹회로 전자회로 그린칩','copper-cable':'구리선 전선 구리케이블','iron-gear-wheel':'톱니 기어','automation-science-pack':'레드팩 빨강팩 빨간팩 적팩 자동화과학팩','logistic-science-pack':'초록팩 녹팩 물류과학팩','chemical-science-pack':'파란팩 파랑팩 화학과학팩','production-science-pack':'보라팩 생산과학팩','utility-science-pack':'노란팩 노랑팩 다용도과학팩','military-science-pack':'검정팩 검은팩 흑팩','steel-plate':'강철 제강','copper-plate':'동판 구리제련','low-density-structure':'저밀도 저밀구 LDS'};
const num=n=>Number(n||0).toLocaleString('ko-KR',{maximumFractionDigits:1});
function el(tag,txt,cl){const z=document.createElement(tag);if(txt!==undefined)z.textContent=txt;if(cl)z.className=cl;return z}
function btn(text,fn,cl){const b=el('button',text,cl);b.onclick=fn;return b}
function put(id,msg='',cl=''){let a=$(id);a.textContent=msg;a.className=cl}
function toast(msg){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=msg;timer=setTimeout(()=>$('toast').hidden=true,3500)}
function row(where,k,v,cl=''){let a=el('div',undefined,'metricRow');a.append(el('span',k),el('b',v,cl));where.append(a)}
const nameOf=n=>data?.labels[n]||n;
async function api(path,payload){
 const file=payload instanceof File;
 const r=await fetch('/api/'+path,{method:payload?'POST':'GET',headers:{'X-Key':session,'Content-Type':file?'application/zip':'application/json'},body:payload?(file?payload:JSON.stringify(payload)):undefined});
 const v=await r.json();
 if(!r.ok||v.error)throw Error(v.error||'다시 시도해 줘.');return v
}
function err(e){return e.message==='Failed to fetch'?'연결이 끊겼어. 제작소 실행 파일을 다시 열어 줘.':e.message}
function saveButton(file,label,selected){
 const b=btn('',()=>{
  if(busy)return;
  save=file;document.querySelectorAll('.save').forEach(x=>x.classList.toggle('selected',x===b));$('scan').disabled=false;put('scanStatus')
 },'save'+(selected?' selected':''));
 const a=el('div');a.append(el('b',file.name),el('small',label));b.append(a,el('span',((file.bytes||file.size||0)/1048576).toFixed(1)+' MB'));return b
}
async function list(){
 if(busy)return;
 save=custom=null;$('saves').replaceChildren();$('scan').disabled=true;put('scanStatus');
 try{
  let entries=(await api('list')).saves;
  for(const [i,e] of entries.entries()){
   let t=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(e.time);
   $('saves').append(saveButton(e,(i===0?'최근 저장　':'')+t,i===0));
  }
  if(entries.length){save=entries[0];$('scan').disabled=false}
  else $('saves').append(el('p','목록이 비어 있어. 아래에서 세이브 ZIP을 선택해 줘.','note'))
 }catch(e){put('scanStatus',err(e),'error')}
}
$('pick').onclick=()=>$('upload').click();
$('upload').onchange=()=>{
 let f=$('upload').files[0];if(!f)return;
 custom?.remove();custom=saveButton(f,'직접 선택',false);$('saves').prepend(custom);custom.click();$('saves').scrollTop=0;$('upload').value=''
};
$('refresh').onclick=list;
function lock(v){
 busy=v;for(let id of ['scan','refresh','pick','home','analyze','codex','question','build','locate','connect','machine','search','clear','qty','auto','retry'])$(id).disabled=v;
 for(let b of document.querySelectorAll('#quick button,#historyList button,.save,#advice button,#examples button'))b.disabled=v;
 if(item?.category==='smelting')$('machine').disabled=true; if(!v&&$('codex').dataset.available==='false')$('codex').disabled=true;
}
$('scan').onclick=async()=>{
 if(!save||busy)return;lock(true);
 put('scanStatus','저장 복사본에서 배치와 연구를 읽고 있어…','loading');
 try{
  const d=save instanceof File?await api('file',save):await api('scan',{save:save.id});
  data=d;item=null;historyJobs=[];center=null;$('history').hidden=true;$('historyList').replaceChildren();$('history').open=false;
  $('start').hidden=true;$('desk').hidden=false;$('home').hidden=false;$('fileName').hidden=false;
  $('fileName').textContent=save.name;
  $('played').textContent=Math.floor(d.played/216000)+'시간 '+Math.floor(d.played/3600%60)+'분　·　품목 '+d.recipes.length+'개';
  map.load(d);resetAssistant();$('connect').checked=true;position(null);
  choose(d.recipes.find(r=>r.name==='advanced-circuit')||d.recipes.find(r=>r.name==='iron-plate')||d.recipes[0]);
  document.querySelector('aside').scrollTop=0;window.scrollTo(0,0);put('scanStatus')
 }catch(e){put('scanStatus',err(e),'error')}finally{lock(false)}
};
$('home').onclick=()=>{if(busy)return;$('start').hidden=false;$('desk').hidden=true;$('home').hidden=$('fileName').hidden=true;list()};
function cancel(){
 job=null;$('result').hidden=$('bar').hidden=$('manual').hidden=true;map.show(null);put('buildStatus');
 $('guide').textContent='드래그로 이동 · 휠로 확대 · 시설에 마우스를 올려 정보 확인'
}
function choose(r,qty){
 cancel();item=r;$('choice').replaceChildren();$('search').value=nameOf(r.name);
 $('machine').value=r.category==='smelting'?'electric-furnace':$('machine').value==='electric-furnace'?'assembling-machine-2':$('machine').value;
 $('machine').disabled=r.category==='smelting';
 for(const o of $('machine').options)o.hidden=(o.value==='electric-furnace')!==(r.category==='smelting');
 $('qty').value=qty||({'advanced-circuit':120,'steel-plate':450,'iron-plate':900,'copper-plate':900,'electronic-circuit':300,'low-density-structure':36}[r.name]||30);
 let [made,used]=r.rates;
 $('trend').replaceChildren(el('span','최근 10분 평균　·　기존 기계 '+r.active+'대'));
 row($('trend'),'생산 '+num(made)+'　소비 '+num(used), (made>used?'+':'')+num(made-used)+' /분', made<used?'warn':'ok');
 $('quick').replaceChildren();
 for(const n of quick){
  const s=data.recipes.find(a=>a.name===n);if(s)$('quick').append(btn(nameOf(n),()=>choose(s),s===r?'active':''))
 }
}
function search(){
 cancel();item=null;$('trend').replaceChildren();$('choice').replaceChildren();
 const s=$('search').value.toLowerCase().trim();
 const match=s.match(/(?:분당|추가|목표)\s*([0-9,.]+)/)||s.match(/([0-9,.]+)\s*(?:개|장|팩|\/분|spm|씩)/)||s.match(/\s([0-9]{2,})$/);
 const amount=match?Number(match[1].replaceAll(',','')):undefined;
 const key=(match?s.replace(match[0],'').replace(/(개씩|개|장|씩)\s*$/,''):s).replace(/추가|생산량|생산|만들어줘|만들기|분당|증설|제련소|\s/g,'');
 let a=data.recipes.filter(r=>(nameOf(r.name)+' '+(r.label||'')+' '+r.name+' '+(alias[r.name]||'')).toLowerCase().replaceAll(' ','').includes(key));
 a.sort((a,b)=>Number(nameOf(b.name).replaceAll(' ','')===key)-Number(nameOf(a.name).replaceAll(' ','')===key)||nameOf(a.name).localeCompare(nameOf(b.name),'ko'));
 if(!a.length){$('choice').append(el('p','지원 품목에 없어. 미연구 품목과 유체가 필요한 제작법은 제외돼.','note'));return}
 for(const r of a){let name=nameOf(r.name);$('choice').append(btn(name+((r.label&&name!==r.label)?' · '+r.label:'')+(amount?'　'+num(amount)+'/분':''),()=>choose(r,amount)))}
}
$('search').oninput=search;$('search').onfocus=()=>$('search').select();
$('clear').onclick=()=>{$('search').value='';search();$('search').focus()};
$('search').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if($('choice').firstElementChild?.tagName==='BUTTON')$('choice').firstElementChild.click();else if(item)$('build').click()}};
for(let id of ['qty','machine','connect'])$(id).oninput=cancel;
function position(point){
 cancel();center=point;picking=false;map.select(null);$('locate').classList.toggle('active',!!center);
 $('locate').textContent=center?'⌖　X '+center[0]+'　Y '+center[1]+'　· 위치 변경':'⌖　지도에서 직접 지정';
 $('auto').textContent=center?'자동 추천으로 변경':'자동 추천'
}
$('auto').onclick=()=>position(null);
$('locate').onclick=()=>{
 if(picking)return position(null);
 cancel();picking=true;$('locate').textContent='지도를 클릭해 줘　·　취소';$('locate').classList.add('active');
 $('guide').textContent='생산 기계가 들어갈 빈터 중앙을 클릭해 줘.';
 map.select(p=>{position(p);toast('위치 지정 완료 · 청사진 만들기를 눌러 줘.');if(innerWidth<736)$('build').scrollIntoView({block:'center'})});
 if(innerWidth<736)$('stage').scrollIntoView({block:'start'})
};
function show(a){
 job=a;const p=a.plan;map.show(a);$('bar').hidden=$('result').hidden=false;$('manual').hidden=true;$('raw').value=a.code;
 $('guide').textContent='흰 십자에 맞춰 회전 없이 Shift + 왼쪽 클릭　·　X '+a.anchor[0]+'　Y '+a.anchor[1];
 const metrics=$('metrics');metrics.replaceChildren();
 for(const [label,n] of [['예상 추가 생산량',num(p.rate)+'개/분'],[nameOf(a.machine),p.count+'대']]){
  let node=el('div');node.append(el('p',label),el('strong',n));metrics.append(node)
 }
 $('costs').replaceChildren();for(let [n,v] of Object.entries(p.cost))row($('costs'),nameOf(n),num(v)+'개/분');
 $('ports').replaceChildren();
 p.ports.forEach((q,i)=>{
  const b=btn('',()=>{map.port(q);if(innerWidth<736)$('stage').scrollIntoView({block:'start'})});
  let n=q.kind==='power'?'전력':nameOf(q.items[0]);
  b.append(el('span',(i+1)+'. '+n),el('b',q.kind==='out'?'출구 →':q.connected?'연결 경로':'직접 연결',q.kind==='out'?'':q.connected?'ok':'warn'));
  b.title='X '+q.x+'　Y '+q.y+(q.rate?'　'+num(q.rate)+'/분':'')+(q.source?'　출발 '+q.source.join(', '):'');$('ports').append(b)
 });
 $('parts').replaceChildren();let short=0;
 for(let [n,v] of Object.entries(a.parts).sort((a,b)=>b[1]-a[1])){
  let stock=data.inventory[n]||0,lack=v-stock;short+=Number(lack>0);
  row($('parts'),nameOf(n),v+'개'+(lack>0?' ('+lack+' 부족)':''),lack>0?'warn':'');
 }
 $('partsTitle').textContent='건설 자재　·　'+(short?'가방에 '+short+'종 부족':'가방에 모두 있음');
 $('retry').hidden=true;$('copy').disabled=$('download').disabled=true;put('testResult','실제 세이브 복사본에 배치 중…','loading');put('testDetail','겹치는 시설, 제작법과 전력망을 검사해.');
 if(innerWidth<736)$('stage').scrollIntoView({block:'start'});
}
function verified(a){
 const v=a.validation;
 $('retry').hidden=a!==historyJobs[0]||v.ok;
 $('copy').disabled=$('download').disabled=!v.ok;
 let ins=a.plan.ports.filter(p=>p.kind==='in'),n=ins.filter(p=>p.connected).length;
 put('testResult',v.ok?'배치 확인　·　재료 '+n+'/'+ins.length+' 연결　·　'+(v.power?'전력 연결':'전력 필요'):'배치 재확인 필요',v.ok&&v.power&&n===ins.length?'ok':'warn');
 put('testDetail',v.ok?('새 설비 '+v.built+'개　·　'+(v.cleared?'나무·바위 '+v.cleared+'개 제거　·　':'')+(n<ins.length?'남은 입구와 ':'')+'완제품 출구를 직접 이어 줘.'):v.message+(v.blockers?.[0]?' '+nameOf(v.blockers[0].n)+' X '+Math.floor(v.blockers[0].x)+' Y '+Math.floor(v.blockers[0].y):''))
}
async function verify(){
 let pending=job;
 try{pending.validation=await api('test',{id:data.id,key:pending.key})}
 catch(e){pending.validation={ok:false,message:err(e)}}
 if(job===pending)verified(pending)
}
function remember(a){
 historyJobs.unshift(a);historyJobs=historyJobs.slice(0,10);$('history').hidden=false;$('historyList').replaceChildren();
 for(let h of historyJobs){
  $('historyList').append(btn(nameOf(h.item)+'　'+num(h.target)+'/분　('+h.anchor.join(', ')+')',()=>{
   position(h.custom);choose(data.recipes.find(r=>r.name===h.item),h.target);$('machine').value=h.machine;$('connect').checked=h.connect;
   show(h);verified(h)
  }))
 }
}
$('build').onclick=async()=>{
 if(!item&&$('choice').childElementCount===1&&$('choice').firstElementChild.tagName==='BUTTON')$('choice').firstElementChild.click();
 if(!item){put('buildStatus','검색 결과에서 품목을 골라 줘.','error');return}
 if(picking){put('buildStatus','지도에서 빈터를 누르거나 자동 추천을 선택해 줘.','error');return}
 cancel();lock(true);put('buildStatus','빈터와 벨트 경로를 찾고 있어…','loading');
 try{
  let connect=$('connect').checked;
  let a=await api('plan',{id:data.id,item:item.name,target:Number($('qty').value),machine:$('machine').value,center,connect});
  a.custom=center;a.connect=connect;show(a);put('buildStatus');
  remember(a);for(let b of document.querySelectorAll('#historyList button'))b.disabled=true;
  await verify();
 }catch(e){put('buildStatus',err(e),'error')}finally{lock(false)}
};
$('retry').onclick=async()=>{lock(true);show(job);try{await verify()}finally{lock(false)}};
$('download').onclick=()=>{
 if(!job?.validation?.ok)return;
 const a=el('a'),u=URL.createObjectURL(new Blob([job.code],{type:'text/plain'}));
 a.href=u;a.download='Nauvis-'+job.item+'-'+job.target+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),10000)
};
$('copy').onclick=async()=>{
 if(!job?.validation?.ok)return;
 const c=job.code;
 try{await navigator.clipboard.writeText(c)}catch{
  $('manual').hidden=false;$('raw').value=c;$('raw').select();
  try{if(!document.execCommand('copy'))throw Error()}catch{toast('선택된 문자열을 Ctrl+C로 복사해 줘.');return}
  $('manual').hidden=true
 }
 toast('복사 완료 · 팩토리오의 문자열 가져오기에 붙여넣어.')
};
list();
