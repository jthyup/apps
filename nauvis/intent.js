/* Korean production planner. All training and inference run in this page.
   The classifier chooses a task. Only the recipe graph computes quantities. */
(function (root) {
  'use strict';
  const examples = {
    launch: ['로켓 발사를 준비해 줘', '우주에 나가려면', '우주로 보내고 싶어', '로켓 몇 분마다 발사', '화물 발사 준비', '첫 발사까지 필요한 것', '위성 쏘고 싶어', '로켓 쏘고 싶다', '로켓 발사에 모자란 재료', 'launch rockets', 'space platform'],
    audit: ['지금 공장의 병목을 분석해 줘', '뭐가 모자라는지 봐줘', '어느 라인부터 손볼까','어디부터 손봐야 하나','지금 뭐가 문제지','지금 공장 쭉 훑어줘','공장 진단','무엇이 부족해', '생산과 소비를 비교해 줘', '부족한 품목을 찾아 줘', '공장이 멈췄어', '재고가 떨어져', '버스 끝까지 안 가', '순위가 궁금해', '공급이 달려', '잘 안 돌아가', '수요를 못 따라가', '공장이 놀고 있어', '최적화', 'bottleneck', 'shortage'],
    total: ['현재 생산 합쳐서 맞춰', '지금보다 늘려 총 생산', '생산량까지 끌어올려', '전체 생산 목표', '최종 생산량', '합계로 맞춰 줘', '목표에 도달하려면', 'total output'],
    add: ['추가로 생산해 줘', '공장 하나 더 지어줘', '몇 개씩 더', '생산량을 늘리자', '증설하고 싶어', '새로 만들고 싶어', '자동화해 줘', '제작해 줘', '설계도를 뽑아 줘', '생산라인 만들어줘', 'blueprint', 'expand production']
  };
  const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  function features(s) {
    const t=norm(s).replace(/[^가-힣a-z]/g,''), f=new Map();
    for(let n=1;n<=3;n++) for(let i=0;i<=t.length-n;i++){
      const k=t.slice(i,i+n);
      f.set(k,(f.get(k)||0)+1);
    }
    return f;
  }
  // TF-IDF weighted nearest-centroid classifier, trained on examples above.
  function train() {
    const docs=[],freq=new Map(),models=new Map();
    for(const [label,list] of Object.entries(examples)) for(const s of list){
      const v=features(s);docs.push([label,v]);
      for(const k of v.keys()) freq.set(k,(freq.get(k)||0)+1);
    }
    function unit(v) {
      const size=Math.hypot(...v.values()) || 1;
      for(const [k,n] of v)v.set(k,n/size);
      return v;
    }
    function weight(v) {
      for(const [k,n] of v){
        if(!freq.has(k)){v.delete(k);continue;}
        v.set(k,Math.log1p(n)*Math.log(1+docs.length/freq.get(k))*(k.length===1 ? .42 : 1));
      }
      return unit(v);
    }
    for(const [label,v] of docs){
      const ctr=models.get(label)||new Map();
      for(const [k,n] of weight(v))ctr.set(k,(ctr.get(k)||0)+n);
      models.set(label,ctr);
    }
    for(const v of models.values())unit(v);
    return s=>{
      const v=weight(features(s));let score=.13,best='';
      for(const [label,model] of models){
        let dot=0;for(const [k,n] of v)dot+=n*(model.get(k)||0);
        if(dot>score){best=label;score=dot;}
      }
      return best;
    };
  }
  const classify=train();
  const lds='low-density-structure',blue='processing-unit',fuel='rocket-fuel';
  const alias={
    'advanced-circuit':'빨간칩 빨강칩 빨간회로 적회로 적색회로 고급회로 레드칩 레드서킷 빨칩 빨간색칩 redchips redcircuits',
    'electronic-circuit':'초록칩 초록회로 녹회로 녹색회로 전자회로 그린칩 그린서킷 초록색칩 greenchips',
    [blue]:'파란칩 파랑칩 처리유닛 파란회로 청회로 블루칩 bluechips',
    'iron-plate':'철판 철제련 ironplates','steel-plate':'강철판 강철 강판 제강 steelplates',
    'copper-plate':'구리판 동판 구리제련 구리 copperplates','copper-cable':'구리전선 구리선 구리케이블 전선',
    'iron-gear-wheel':'철톱니바퀴 톱니바퀴 기어 톱니','iron-stick':'철막대',
    [lds]:'저밀도구조물 저밀도구조체 저밀도 lds','rocket-fuel':'로켓연료 rocketfuel',
    'rocket-launcher':'로켓발사기','explosive-rocket':'폭발형로켓','space-platform-foundation':'우주플랫폼토대','space-platform-starter-pack':'우주플랫폼스타터팩',
    'automation-science-pack':'빨간색과학팩 빨간과학팩 빨강과학팩 빨간팩 빨강팩 적팩 자동화과학팩',
    'logistic-science-pack':'초록과학팩 초록팩 녹팩 물류과학팩',
    'military-science-pack':'군사과학팩 군사팩 검정팩 검은팩 흑팩',
    'chemical-science-pack':'파란과학팩 파랑과학팩 파란팩 파랑팩 청팩 화학과학팩',
    'production-science-pack':'보라색과학팩 보라과학팩 보라팩 보라색팩 생산과학팩 퍼플팩',
    'utility-science-pack':'노란색과학팩 노란과학팩 노랑과학팩 노란팩 노랑팩 황팩 다용도과학팩 유틸리티과학팩',
    'electric-furnace':'전기용광로 전기로','plastic-bar':'플라스틱 플라스틱막대',
    'flying-robot-frame':'비행로봇프레임 로봇프레임','copper-ore':'구리광석 구리광산','iron-ore':'철광석 철광산',
    'transport-belt':'노란벨트 노랑벨트 운송벨트','fast-transport-belt':'빨간벨트 빨강벨트 빠른벨트 빠른운송벨트',
    inserter:'투입기 노란투입기','fast-inserter':'파란투입기 빠른투입기'
  };
  const names={
    [blue]:'파란 칩',[fuel]:'로켓 연료',[lds]:'저밀도 구조물',
    'plastic-bar':'플라스틱','copper-ore':'구리 광석','iron-ore':'철 광석',
    'flying-robot-frame':'비행 로봇 프레임','advanced-circuit':'빨간 칩','electronic-circuit':'초록 칩',
    'steel-plate':'강철판','copper-plate':'구리판','iron-plate':'철판','copper-cable':'구리 전선'
  };
  const defaults={'advanced-circuit':120,'steel-plate':450,'iron-plate':900,'copper-plate':900,'electronic-circuit':300,[lds]:36};
  const fmt=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2});
  const roundUp=v=>Math.ceil(v*10-1e-8)/10;
  function findItems(s,recipes,labels){
    const dict=new Map();
    function put(w,id){const a=norm(w);if(a&&(a.length>=2||a==="벽")&&!dict.has(a))dict.set(a,id);}
    for(const r of recipes.values()){put(r.name,r.name);put(r.label,r.name);put(labels[r.name],r.name);}
    for(const [id,text] of Object.entries(alias)){
      put(id,id);put(labels[id],id);
      for(const w of text.split(' '))put(w,id);
    }
    const entries=[...dict].sort((a,b)=>b[0].length-a[0].length),hits=[];
    for(let i=0;i<s.length;){
      const pair=entries.find(([w])=>s.startsWith(w,i));
      if(!pair){i++;continue;}
      hits.push({id:pair[1],start:i,end:i+pair[0].length});
      i+=pair[0].length;
    }
    return hits;
  }
  function amount(text){
    const m=text.match(/(?:분당|초당|시간당|\+|추가|목표)?(-?\d+(?:\.\d+)?)(?![\d.]|분(?:에|마다|간)|시간|회|번|기씩)/);
    if(!m)return null;
    const n=Number(m[1]);
    return n*(/초당|\/초|\/sec|\/s\b/.test(text)?60:/시간당|\/시간/.test(text)?1/60:1);
  }
  function cadence(s) {
    const interval=s.match(/(\d+(?:\.\d+)?)(분|시간|초)(?:마다|당|에|간격)?/);
    const per=s.match(/(\d+(?:\.\d+)?)(?:회|번|발|대|기|개)/);
    const rate=s.match(/(분당|시간당)(\d+(?:\.\d+)?)/);
    const mins=interval?+interval[1]*({분:1,초:1/60,시간:60}[interval[2]]):s.includes('시간당')?60:s.includes('분당')?1:10;
    const count=per?+per[1]:rate?+rate[2]:1;
    return {mins,count};
  }
  function plan(question,info={}){
    const text=norm(question).replace(/(빨강|빨간|초록|파란|파랑|보라|노랑|노란)(?:색)?(?=(?:이랑|하고|및|와|과|,|\+)?(?:빨강|빨간|초록|파란|파랑|보라|노랑|노란)(?:색)?(?:과학)?팩)/g,'$1팩').replace(/(\d),(?=\d{3}(?!\d))/g,'$1').slice(0,500);
    const {labels={},rates={}}=info;
    const recipes=new Map((info.recipes||[]).filter(r=>r&&r.enabled!==false&&r.name).map(r=>[r.name,r]));
    const title=n=>labels[n]||recipes.get(n)?.label||names[n]||alias[n]?.split(' ')[0]||n;
    const get=n=>{
      const a=rates[n];return Array.isArray(a)&&a.length>=2&&a.slice(0,2).every(v=>Number.isFinite(v)&&v>=0)?a:null;
    };
    const spare=n=>{const a=get(n);return a?Math.max(0,a[0]-a[1]):0;};
    const measured=Object.keys(rates).some(k=>get(k));
    const steps=[],cautions=[],model=classify(text);
    const out=summary=>({summary,steps,cautions:[...new Set(cautions)],provider:'기기 내 목표 분류'});
    const ask='품목과 분당 수량을 알려 줘. 예를 들어 “빨간 칩 분당 120개 추가”처럼 입력하면 돼.';
    if(!text)return out(ask);
    const add=(item,n,reason)=>{
      const r=recipes.get(item);if(!r||n<=1e-7||!Number.isFinite(n))return;
      const speed=r.category==='smelting'?2:.75;
      const max=Math.floor(Math.min(5400,144*60*speed*(r.amount||1)/(r.time||1),12500*(r.amount||1)/Math.max(1,...Object.values(r.inputs||{})))*10)/10;
      let target=roundUp(n);
      if(max<.1||steps.length>=5)return;
      if(target>max){
        const batches=Math.ceil(target/max);
        target=Math.min(max,roundUp(target/batches));
        cautions.push(title(item)+' 목표는 '+fmt(n)+'개/분이야. 아래 수량은 '+fmt(batches)+'개 라인 중 한 라인 기준이야.');
      }
      if(steps.length<5)steps.push({item,target,reason});
    };
    const hits=findItems(text,recipes,labels);
    // The ammunition and launcher have their own solid recipes.
    const hardware=hits.some(h=>[fuel,'rocket-launcher','explosive-rocket','space-platform-foundation','space-platform-starter-pack'].includes(h.id))
      || /로켓발사기|폭발형로켓|우주플랫폼토대|우주플랫폼스타터팩/.test(text);
    const ammo=hits.some(h=>h.id==='rocket')&&/(?:분당|초당|탄약|무기|추가|생산|증설|\d+(?:개|발|\/분))/.test(text)
      && !/(?:발사(?!기)|발사준비|준비|우주|쏘|마다|\d+(?:회|번))/.test(text);
    const launch=/발사(?!기)|우주진출|우주로나가/.test(text)||
      (!hardware&&!ammo&&(/로켓|rocket|우주플랫폼/.test(text)||model==='launch'));
    const audit=/손봐|손볼|진단|훑어|부족|모자|병목|부족분|막혀|안가|떨어|적자|고갈|달려|딸려|최적화|안와|굶|진단/.test(text)||model==='audit';
    const total=/총|합계|전체|까지늘|까지올|로맞|에맞|까지맞|최종/.test(text)||model==='total';
    const extra=/추가|더만들|더늘|증설|\+/.test(text);
    if(!launch&&!hits.length){
      if(!audit)return out(ask);
      if(!measured)return out('실제 병목은 저장된 생산·소비 기록이 필요해. PC 버전에서 세이브를 분석하거나, 여기에 품목과 목표량을 입력해 줘.');
      const gaps=[];
      for(let item of recipes.keys()){
        const a=get(item);if(!a||a[1]-a[0]<.05)continue;
        gaps.push({item,gap:a[1]-a[0],used:a[1],made:a[0]});
      }
      gaps.sort((a,b)=>b.gap-a.gap);
      for(const g of gaps.slice(0,5))add(g.item,g.gap,'분당 생산 '+fmt(g.made)+'개, 소비 '+fmt(g.used)+'개로 재고가 '+fmt(g.gap)+'개씩 줄어들어.');
      cautions.push('재고 감소만으로 원인을 확정할 수 없어. 배출이 막힌 설비, 비축 상자, 벨트 분배도 확인해 줘.');
      return out(gaps.length?'최근 10분 평균에서 소비가 더 많은 지원 품목 '+gaps.length+'종을 찾았어. 분당 재고 감소량이 큰 순서야.':'기록이 있는 지원 품목에서는 뚜렷한 순감소가 안 보여.');
    }
    const requested=new Map(),explain=new Map(),summary=[],need=new Map(),missing=new Map();
    const inc=(m,k,v)=>m.set(k,(m.get(k)||0)+v);
    if(launch){
      // Space Age, standard rocket recipe, no productivity bonuses.
      // Ignore quantities attached to science when launch and science share a prompt.
      const pack=hits.find(h=>h.id.endsWith('science-pack'));
      const launchAt=text.search(/로켓|발사|rocket/);
      let phrase=text;
      if(pack&&launchAt!==-1){
        if(launchAt<pack.start)phrase=text.slice(0,pack.start).replace(/(?:분당|시간당)$/,'');
        else phrase=text.slice(0,launchAt).replace(/^.*?(?:[,;+]|그리고|이랑|만들고|동시에)/,'').replace(/^.*?(?:개씩|개|팩\/분|개\/분|spm)/,'')+text.slice(launchAt);
      }
      const {mins,count}=cadence(phrase);
      if(![mins,count].every(n=>n>0&&Number.isFinite(n)&&n<1e7)||count/mins>1e4)return out('로켓 발사 간격과 횟수를 양수로 적어 줘.');
      const perMinute=50*count/mins;
      summary.push('우주 시대 기준, '+fmt(mins)+'분에 로켓 '+fmt(count)+'회라면 저밀도 구조물·파란 칩·로켓 연료가 각각 분당 '+fmt(perMinute)+'개 필요해.');
      for(const id of [lds,blue,fuel])inc(need,id,perMinute);
      cautions.push('로켓 격납고가 있다고 가정했어. 발사 1회에 부품 50개로 계산했고 생산성 보너스와 화물은 제외했어.');
    }
    const wanted=launch?hits.filter(h=>h.id.endsWith('science-pack')):hits;
    const rawAmounts=wanted.map((h,i)=>amount(text.slice(h.end,wanted[i+1]?.start)));
    const specified=rawAmounts.filter(n=>n!==null);
    const shared=(!launch&&wanted.length)?(specified.length===1?specified[0]:amount(text.slice(0,wanted[0].start))):null;
    const explicit=extra||specified.length>0||shared!==null;
    for(const [i,h] of wanted.entries()){
      const id=h.id;
      if(!recipes.has(id)){
        cautions.push(title(id)+'은 이 버전 또는 연구 상태에서 직접 설계할 수 없어. 재료로 쓰려면 별도로 공급해 줘.');
        continue;
      }
      const recipe=recipes.get(id),actual=get(id);
      const goal=rawAmounts[i]??shared;
      let n=goal,reason='';
      if(n!==null&&(!Number.isFinite(n)||n<=0||n>1e7))return out('생산 목표를 양수로 적어 줘. 예시로 분당 120개를 입력할 수 있어.');
      if(n===null&&audit&&!extra){
        if(!actual){cautions.push(title(id)+'의 생산·소비 기록이 없어. PC 버전에서 세이브를 읽거나 추가 생산량을 지정해 줘.');continue;}
        n=Math.max(0,actual[1]-actual[0]);
        reason='최근 10분 평균 생산 '+fmt(actual[0])+'개/분, 소비 '+fmt(actual[1])+'개/분의 차이를 보충해.';
        if(!n){summary.push(title(id)+'은 분당 생산 '+fmt(actual[0])+'개, 소비 '+fmt(actual[1])+'개야. 먼저 분배기와 비축 상자를 확인해 줘.');continue;}
      }else if(n===null){
        n=recipe.defaultTarget||defaults[id]||30;
        reason='수량이 없어서 '+fmt(n)+'개/분을 시작값으로 잡았어.';
      }else if(total&&!extra){
        const existing=actual?.[0]||0;
        reason=actual?'총 '+fmt(n)+'개/분에서 현재 생산 '+fmt(existing)+'개/분을 뺐어.':'생산 기록이 없어 목표 전량을 새로 만드는 기준이야.';
        if(existing>=n){summary.push(title(id)+'은 이미 분당 '+fmt(existing)+'개를 만들어서 목표에 도달했어.');continue;}
        n-=existing;
      }else reason='기존 생산에 분당 '+fmt(n)+'개를 추가하는 기준이야.';
      requested.set(id,n);explain.set(id,reason);
    }
    if(!need.size&&!requested.size){
      return out(summary.join(' ')||(audit&&!explicit?'이 품목은 실적에서 부족량을 계산하기 어려워.':'요청한 품목에 맞는 청사진을 바로 만들 수 없어.'));
    }
    // Expand a small dependency DAG. Shared components are summed before
    // applying a single measured surplus. No stock is assumed for public use.
    const depths=new Map(),roots=[...new Set([...requested.keys(),...need.keys()])];
    const maxDepth=4;
    const inspect=(id,depth,path)=>{
      if(depth>maxDepth||path.includes(id)||!recipes.has(id))return;
      if((depths.get(id)??-1)>=depth)return;
      depths.set(id,depth);
      for(const child of Object.keys(recipes.get(id).inputs||{}))inspect(child,depth+1,path.concat(id));
    };
    for(const id of roots)inspect(id,0,[]);
    const seen=new Set(),order=[];
    function visit(id){
      if(seen.has(id)||!depths.has(id))return;
      seen.add(id);
      for(const key of Object.keys(recipes.get(id).inputs||{}))visit(key);
      order.unshift(id);
    }
    for(const id of roots)visit(id);
    const resolved=new Map();
    for(const id of order){
      const use=need.get(id)||0,extraDemand=Math.max(0,use-spare(id));
      const n=(requested.get(id)||0)+extraDemand;
      if(n<=1e-7)continue;
      const recipe=recipes.get(id);
      resolved.set(id,n);
      for(const [k,a] of Object.entries(recipe.inputs||{}))inc(need,k,n*a/(recipe.amount||1));
    }
    const priority=[...new Set([...roots,...order.slice().sort((a,b)=>depths.get(a)-depths.get(b))])];
    for(const id of priority){
      const n=resolved.get(id);
      if(!n)continue;
      const use=need.get(id)||0;
      const deduction=Math.min(spare(id),use);
      const covered=deduction>0?' 기존 순생산 '+fmt(deduction)+'개/분을 활용해.':'';
      let reason=explain.get(id)||'추가로 필요한 재료는 '+fmt(use)+'개/분이야.'+covered;
      if(requested.has(id)&&use>deduction)reason+=' 다른 라인에서 쓸 '+fmt(use-deduction)+'개/분도 합쳤어.';
      if(requested.has(id)){
        const r=recipes.get(id);
        const mats=Object.entries(r.inputs||{}).map(([item,qty])=>title(item)+' '+fmt(n*qty/(r.amount||1)));
        summary.push(title(id)+' +'+fmt(n)+'개/분'+(mats.length?'에 필요한 분당 재료는 '+mats.join(' · ')+'개야.':'.'));
      }
      add(id,n,reason);
    }
    for(const [k,n] of need){
      const deficit=n-spare(k);
      if(!recipes.has(k)&&deficit>.0001)missing.set(k,deficit);
    }
    if(missing.size){
      const list=[...missing].slice(0,5).map(([k,n])=>title(k)+' '+fmt(n));
      cautions.push('별도 공급이 필요한 품목은 분당 '+list.join(' · ')+'개'+(missing.size>5?' 외 '+(missing.size-5)+'종이야.':'야.'));
    }
    if(!steps.length&&launch)cautions.push('기록상 추가로 설계할 수 있는 부족 품목이 없어. 실제 격납고 유입량을 확인해 줘.');
    if(resolved.size>steps.length)cautions.push('주요 설계 후보 5개를 먼저 표시했어. 세부 재료는 품목별로 다시 조회해 줘.');
    if(steps.length){
      cautions.push(measured?'최근 10분 순생산을 재료로 돌릴 수 있다고 가정했어. 각 설계는 따로 배치하고 벨트 유입량을 확인해 줘.':'세이브 실적 없이 기본 제작법으로 계산했어. 이미 공급되는 재료 라인은 건너뛰어도 돼.');
    }
    return out(summary.join(' ')||ask);
  }
  root.Advisor=Object.freeze({plan});
})(globalThis);
