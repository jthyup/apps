/* Public edition. No model credentials or saves in this frontend. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const view=createDraft($('canvas')), labels=Factory.labels;
 const fmt=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:2});
 const create=(tag,txt='',cls='')=>{const e=document.createElement(tag); e.className=cls; e.textContent=txt; return e};
 const button=(txt,fn,cls='')=>{const b=create('button',txt,cls); b.onclick=fn; return b};
 const recipes=new Map(Factory.recipes.map(x=>[x.name,x]));
 let assembly='assembling-machine-2', plan=null, timer, generation=0;
 const groups=new Map();
 for(const r of recipes.values()){
  if(!groups.has(r.group)){
   const group=create('optgroup'); group.label=r.group;
   groups.set(r.group,group);$('item').append(group)
  }
  groups.get(r.group).append(new Option(r.label,r.name))
 }
 function toast(msg){
  clearTimeout(timer); $('toast').textContent=msg; $('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,3100)
 }
 function metric(label,n,unit){
  const box=create('div'), value=create('strong',fmt(n));value.append(create('span',unit));
  box.append(create('small',label),value);$('metrics').append(box)
 }
 function listing(id,title,amount,hint){
  const line=create('div'), name=create('span',title);
  if(hint)name.append(create('small',hint,'distribution'));
  line.append(create('i','','dot'),name,create('b',fmt(amount)));$(id).append(line)
 }
 function draw(){
  ++generation; $('manualCopy').hidden=true; $('raw').value=''; $('bad').hidden=true;
  const id=$('item').value, qty=Number($('amount').value);
  for(const b of $('quick').children)b.classList.toggle('active',b.dataset.id===id);
  for(const b of $('preset').children)b.classList.toggle('active',Number(b.dataset.qty)===qty);
  for(const id of ['metrics','costs','materials','scale','total','info'])$(id).replaceChildren();
  $('title').textContent=labels[id]||'생산 라인';
  try{
   plan=Factory.generate(id,qty,$('machine').value,Number($('hand').value));
   view.show(plan);$('copy').disabled=$('export').disabled=false;
  }catch(e){
   plan=null; view.show(null); $('copy').disabled=$('export').disabled=true;
   $('bad').textContent=e.message;$('bad').hidden=false;return
  }
  const p=plan;
  metric('예상 생산량',p.rate,'개/분'); metric(labels[p.machine],p.count,'대'); metric('생산 라인',p.rows,'줄');
  const inputs=p.ports.filter(x=>x.kind==='in');
  inputs.slice(0,Object.keys(p.cost).length).forEach(({items:[key]},i)=>{
   const distribution=new Map();
   for(const x of inputs)if(x.items[0]===key)distribution.set(x.rate,(distribution.get(x.rate)||0)+1);
   const hint=p.rows===1?'':[...distribution].map(([rate,n])=>fmt(rate)+'개 × '+n+'줄').join(' + ');
   listing('costs',(i+1)+'. '+labels[key],p.cost[key],hint)
  });
  let total=0;
  for(const [key,n] of Object.entries(p.parts).sort((a,b)=>b[1]-a[1])){
   total+=n;listing('materials',labels[key]||key,n)
  }
  $('total').textContent='총 '+fmt(total)+'개';
  $('info').textContent=(p.rate<p.nominal-.001?'투입기와 벨트 처리량을 고려해 기계 수를 늘렸어요. ':'')+
    '일반 품질과 모듈 없는 설비 기준이에요. 목표량에 맞춰 기계 수를 올림해요.'
 }
 function changeQty(n){$('amount').value=n;draw()}
 function choose(id,n){
  const r=recipes.get(id),smelt=r.category==='smelting';
  $('item').value=id;
  $('machine').disabled=smelt;$('machine').options[2].disabled=!smelt;
  $('machine').value=smelt?'electric-furnace':assembly;
  const presets=smelt?[180,450,900,1800]:[30,60,120,300];
  $('preset').replaceChildren(...presets.map(q=>{
   const b=button(fmt(q),()=>changeQty(q));b.dataset.qty=q;return b
  }));
  changeQty(n??r.defaultTarget)
 }
 for(const [id,name] of [['advanced-circuit','빨간 칩'],['copper-plate','구리판'],['steel-plate','강철판'],['utility-science-pack','노란 팩']]){
  const b=button(name,()=>choose(id));b.dataset.id=id;$('quick').append(b)
 }
 $('item').onchange=()=>choose($('item').value);
 $('amount').oninput=draw;
 $('hand').onchange=draw;
 $('machine').onchange=()=>{assembly=$('machine').value;draw()};
 function adjust(d){
  const n=Number($('amount').value)||0;
  const step=n>=450?30:n>=30?5:1;
  changeQty(Number(Math.max(n<1&&n>0?n:1,n+d*step).toFixed(3)))
 }
 $('increase').onclick=()=>adjust(1);$('decrease').onclick=()=>adjust(-1);
 async function copyText(code,success){
  try{await navigator.clipboard.writeText(code);toast(success);return}catch{}
  $('manualCopy').hidden=false; $('raw').value=code; $('raw').focus(); $('raw').select();
  try{if(document.execCommand('copy')){$('manualCopy').hidden=true;toast(success);return}}catch{}
  toast('선택된 문자열을 직접 복사하세요.')
 }
 async function perform(btn,task){
  const rev=generation;btn.disabled=true;
  try{await task(rev)}catch(e){toast(e.message)}
  finally{btn.disabled=(btn===$('copy')||btn===$('export'))&&!plan}
 }
 $('copy').onclick=()=>perform($('copy'),async rev=>{
  const code=await Factory.encode(plan);
  if(rev===generation)await copyText(code,'청사진을 복사했어요. 게임에서 문자열 가져오기를 열어 주세요.')
 });
 $('export').onclick=()=>perform($('export'),async rev=>{
  const code=await Factory.encode(plan);if(rev!==generation)return;
  const a=create('a'),url=URL.createObjectURL(new Blob([code],{type:'text/plain'}));
  a.href=url;a.download=plan.label+'-'+plan.target+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
 });
 async function book(steps){
  const blueprints=[],machine=assembly,hand=Number($('hand').value);
  for(const [index,step] of steps.entries()){
   const code=await Factory.encode(Factory.generate(step.item,step.target,machine,hand));
   const bytes=Uint8Array.from(atob(code.slice(1)),s=>s.charCodeAt(0));
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
   const {blueprint}=await new Response(stream).json();blueprints.push({index,blueprint})
  }
  const blueprint_book={item:'blueprint-book',version:blueprints[0].blueprint.version,active_index:0,
   label:'나우비스 · '+labels[steps[0].item]+(steps.length>1?' 외 '+(steps.length-1)+'종':''),blueprints};
  const stream=new Blob([JSON.stringify({blueprint_book})]).stream().pipeThrough(new CompressionStream('deflate'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());let s='';
  for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return '0'+btoa(s)
 }
 function clearSuggestion(){
  ++generation;plan=null;view.show(null);$('bad').hidden=false;
  $('title').textContent='생산 라인';$('bad').textContent='생산 목표를 입력하고 분석해 주세요.';
  $('copy').disabled=$('export').disabled=true;$('manualCopy').hidden=true;
  for(const id of ['metrics','costs','materials','scale','total','raw'])$(id).replaceChildren()
 }
 function advise(){
  clearSuggestion();
  const box=$('answers'),q=$('question').value.trim();box.replaceChildren();
  if(!q){box.append(create('p','목표를 먼저 입력하세요.'));return}
  let response;
  try{response=Advisor.plan(q,Factory)}catch(e){box.append(create('p',e.message));return}
  const {provider,summary,steps,cautions}=response;
  box.append(create('small',provider),create('p',summary));
  const buttons=[],checks=[],lines=steps.filter(s=>recipes.has(s.item));
  for(const step of lines){
   const b=button('',()=>{for(const x of buttons)x.classList.toggle('active',x===b);choose(step.item,step.target)});
   const span=create('span',labels[step.item]+' · '+fmt(step.target)+'개/분');
   if(!step.reason.startsWith('추가로 필요한 재료는'))span.append(create('small',step.reason));
   b.append(span,create('span','→'));buttons.push(b);
   if(lines.length>1){
    const row=create('div','','pick'),c=create('input');
    c.type='checkbox';c.checked=true;c.setAttribute('aria-label',labels[step.item]+' 청사진 책에 포함');
    checks.push(c);row.append(c,b);box.append(row)
   }else box.append(b)
  }
  if(lines.length>1){
   const picked=()=>lines.filter((_,i)=>checks[i].checked);
   const copyBook=button('',async()=>{
    await perform(copyBook,async rev=>{const code=await book(picked());if(rev===generation)await copyText(code,'청사진 책을 복사했어요. 각 라인을 따로 배치하세요.')});
    sync()
   },'book');
   const sync=()=>{const n=picked().length;copyBook.textContent='청사진 책 복사 · '+n+'종';copyBook.disabled=!n};
   for(const c of checks)c.onchange=()=>{generation++;$('manualCopy').hidden=true;$('raw').value='';sync()};
   sync();
   box.append(copyBook,create('small','이미 공급 중인 재료는 체크 해제하세요. 목표량 기준의 개별 라인이라 라인 사이의 벨트는 직접 연결해야 해요.'))
  }
  if(cautions.length){
   const notes=create('details');notes.append(create('summary','별도 공급과 계산 조건'));
   for(const line of cautions)notes.append(create('p',line));
   notes.open=true;box.append(notes)
  }
  if(buttons.length)buttons[0].click()
 }
 function mode(ai){
  $('aiBox').hidden=!ai;$('manualBox').hidden=ai;
  $('aiTab').setAttribute('aria-pressed',String(ai));$('manualTab').setAttribute('aria-pressed',String(!ai));
  if(!ai)draw();
  if(ai){if(!$('answers').children.length)advise();else $('answers').querySelector('button.active')?.click()}
 }
 $('manualTab').onclick=()=>mode(false);$('aiTab').onclick=()=>mode(true);
 $('advise').onclick=advise;
 $('question').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();advise()}};
 $('question').oninput=()=>{clearSuggestion();$('answers').replaceChildren()};
 for(const b of $('goals').children)b.onclick=()=>{
  $('question').value=b===$('goals').firstElementChild?'로켓을 10분마다 한 번 발사하고 싶어':b.textContent;advise()
 };
 for(const b of document.querySelectorAll('[data-open]'))b.onclick=()=>{
  b.closest('dialog')?.close(); $(b.dataset.open).showModal()
 };
 for(const b of document.querySelectorAll('.exit'))b.onclick=()=>b.closest('dialog').close();
 choose('advanced-circuit',60)
})();
