/* Independent Nauvis layouts. All rates are units per minute; coordinates are tiles. */
(() => {
  'use strict';

  const recipes = [];
  const labels = {
    'copper-ore': '구리 광석', 'iron-ore': '철 광석', stone: '돌',
    'plastic-bar': '플라스틱 막대', 'flying-robot-frame': '비행 로봇 프레임',
    'processing-unit': '파란 칩', 'rocket-fuel': '로켓 연료', grenade: '수류탄', sulfur: '황',
    'medium-electric-pole': '중형 전신주', 'long-handed-inserter': '긴 팔 투입기',
    'assembling-machine-2': '조립 기계 2', 'assembling-machine-3': '조립 기계 3'
  };
  function recipe(group, name, label, time, amount, defaultTarget, inputs) {
    labels[name] = label;
    recipes.push(Object.freeze({
      name, label, time, amount, inputs: Object.freeze(inputs),
      defaultTarget, group, category: group === '제련' ? 'smelting' : 'crafting'
    }));
  }

  recipe('중간재', 'advanced-circuit', '빨간 칩', 6, 1, 120, {'electronic-circuit':2,'plastic-bar':2,'copper-cable':4});
  recipe('중간재', 'electronic-circuit', '초록 칩', .5, 1, 300, {'iron-plate':1,'copper-cable':3});
  recipe('중간재', 'low-density-structure', '저밀도 구조물', 15, 1, 36, {'copper-plate':20,'steel-plate':2,'plastic-bar':5});
  recipe('중간재', 'copper-cable', '구리 전선', .5, 2, 900, {'copper-plate':1});
  recipe('중간재', 'iron-gear-wheel', '철 톱니바퀴', .5, 1, 450, {'iron-plate':2});
  recipe('중간재', 'iron-stick', '철 막대', .5, 2, 300, {'iron-plate':1});
  recipe('중간재', 'engine-unit', '엔진 유닛', 10, 1, 45, {'steel-plate':1,'iron-gear-wheel':1,pipe:2});
  recipe('제련', 'iron-plate', '철판', 3.2, 1, 900, {'iron-ore':1});
  recipe('제련', 'copper-plate', '구리판', 3.2, 1, 900, {'copper-ore':1});
  recipe('제련', 'steel-plate', '강철판', 16, 1, 180, {'iron-plate':5});
  recipe('제련', 'stone-brick', '벽돌', 3.2, 1, 450, {stone:2});
  recipe('과학 팩', 'automation-science-pack', '빨간 과학 팩', 5, 1, 30, {'copper-plate':1,'iron-gear-wheel':1});
  recipe('과학 팩', 'logistic-science-pack', '초록 과학 팩', 6, 1, 30, {'transport-belt':1,inserter:1});
  recipe('과학 팩', 'military-science-pack', '군사 과학 팩', 10, 2, 30, {'piercing-rounds-magazine':1,grenade:1,'stone-wall':2});
  recipe('과학 팩', 'chemical-science-pack', '파란 과학 팩', 24, 2, 30, {sulfur:1,'advanced-circuit':3,'engine-unit':2});
  recipe('과학 팩', 'production-science-pack', '보라 과학 팩', 21, 3, 30, {rail:30,'electric-furnace':1,'productivity-module':1});
  recipe('과학 팩', 'utility-science-pack', '노란 과학 팩', 21, 3, 30, {'processing-unit':2,'flying-robot-frame':1,'low-density-structure':3});
  recipe('물류', 'transport-belt', '운송 벨트', .5, 2, 180, {'iron-plate':1,'iron-gear-wheel':1});
  recipe('물류', 'fast-transport-belt', '빠른 운송 벨트', .5, 1, 120, {'transport-belt':1,'iron-gear-wheel':5});
  recipe('물류', 'inserter', '투입기', .5, 1, 90, {'iron-plate':1,'iron-gear-wheel':1,'electronic-circuit':1});
  recipe('물류', 'fast-inserter', '빠른 투입기', .5, 1, 90, {'iron-plate':2,'electronic-circuit':2,inserter:1});
  recipe('물류', 'pipe', '파이프', .5, 1, 180, {'iron-plate':1});
  recipe('물류', 'rail', '철도', .5, 2, 300, {stone:1,'steel-plate':1,'iron-stick':1});
  recipe('생산 설비', 'speed-module', '속도 모듈', 15, 1, 30, {'electronic-circuit':5,'advanced-circuit':5});
  recipe('생산 설비', 'productivity-module', '생산 모듈', 15, 1, 30, {'electronic-circuit':5,'advanced-circuit':5});
  recipe('생산 설비', 'electric-furnace', '전기 용광로', 5, 1, 18, {'steel-plate':10,'advanced-circuit':5,'stone-brick':10});
  recipe('군사', 'firearm-magazine', '탄창', 1, 1, 90, {'iron-plate':4});
  recipe('군사', 'piercing-rounds-magazine', '관통형 탄창', 6, 2, 60, {'copper-plate':2,'steel-plate':1,'firearm-magazine':2});
  recipe('군사', 'stone-wall', '돌 벽', .5, 1, 120, {'stone-brick':5});

  const speed = {'assembling-machine-2':.75,'assembling-machine-3':1.25,'electric-furnace':2};
  const NORTH=0, EAST=4, SOUTH=8, WEST=12;
  const round = v => Math.round(v*1e6)/1e6;
  const slots = [
    {short:[0],long:[]}, {short:[-1,1],long:[]}, {short:[-1,0,1],long:[]},
    {short:[-1],long:[1]}, {short:[-1,1],long:[0]}, {short:[0],long:[-1,1]}
  ];

  // Estimate hand throughput. Pulling from moving belts can reduce the actual rate.
  function pack(near,far,stack) {
    const fast=1.95*stack, long=stack;
    if (!far) {
      const arms=Math.min(3,Math.max(1,Math.ceil(near/fast-1e-10)));
      return {...slots[arms-1],ratio:3*fast/near};
    }
    const options = slots.slice(3).map(p => ({
      ...p,ratio:Math.min(p.short.length*fast/near,p.long.length*long/far)
    }));
    return options.sort((a,b)=>Math.min(1,b.ratio)-Math.min(1,a.ratio)
      || (a.short.length+a.long.length)-(b.short.length+b.long.length)
      || b.ratio-a.ratio || b.short.length-a.short.length)[0];
  }

  function generate(name,target,machine='assembling-machine-2',hand=1) {
    const r=recipes.find(v=>v.name===name);
    if(!r)throw Error('생산할 품목을 선택해 줘.');
    const smelt=r.category==='smelting';
    if(smelt)machine='electric-furnace';
    else if(!['assembling-machine-2','assembling-machine-3'].includes(machine))throw Error('조립 기계 2 또는 3을 골라 줘.');
    if(!['string','number'].includes(typeof target)||!Number.isFinite(Number(target))||Number(target)<=0)
      throw Error('분당 생산 목표는 0보다 큰 숫자로 입력해 줘.');
    target=Number(target);
    if(![1,2,3].includes(Number(hand)))throw Error('투입기 용량은 1~3개로 정해 줘.');
    const stack=1+.8*(Number(hand)-1);
    const items=Object.keys(r.inputs).sort((a,b)=>r.inputs[b]-r.inputs[a] || (a<b?-1:1));
    const [near,lower,upper]=items;
    const perSec=speed[machine]/r.time;
    const need=i=>i?r.inputs[i]*perSec:0;
    const top=pack(need(near),need(upper),stack);
    const bottom=pack(r.amount*perSec,need(lower),stack);
    // Each belt reserves one lane. Additional rows receive individual inputs.
    const nominal=perSec*r.amount*60, factor=Math.max(1,r.inputs[near]/r.amount);
    const unit=Math.min(nominal*Math.min(1,top.ratio,bottom.ratio),900/factor);
    const count=Math.max(1,Math.ceil(target/unit-1e-8));
    if(count>240)throw Error('기계 240대를 넘어. 한 번에 만드는 양을 줄여 줘.');
    const limit=Math.max(1,Math.min(24,Math.floor(900/(unit*factor)+1e-8)));
    const rows=Math.ceil(count/limit), rate=unit*count;
    const entities=[],wires=[],ports=[],parts={},cost={};
    function add(kind,x,y,dir=NORTH,recipe) {
      const id=entities.length+1;
      const e={entity_number:id,name:kind,position:{x:x+.5,y:y+.5}};
      if(dir)e.direction=dir;
      if(recipe)e.recipe=recipe;
      parts[kind]=(parts[kind]||0)+1;
      entities.push(e);
      return id;
    }
    function strip(x0,x1,y,kind,item,n) {
      for(let x=x0;x<=x1;x++)add('fast-transport-belt',x,y,EAST);
      ports.push({x:kind==='in'?x0:x1,y,kind,dir:EAST,items:[item],
        rate:round(unit*n*(kind==='in'?r.inputs[item]/r.amount:1))});
    }
    function arms(x,y,north,arm) {
      const ay=y+(north?-2:2);
      for(const dx of arm.short)add('fast-inserter',x+dx,ay,NORTH);
      for(const dx of arm.long)add('long-handed-inserter',x+dx,ay,north?NORTH:SOUTH);
    }
    const offsetY=upper?4:3,pitch=offsetY+(lower?4:3)+1;
    let previous;
    for(let row=0;row<rows;row++){
      const width=Math.floor(count/rows)+(row<count%rows?1:0);
      const end=width*4, y=offsetY+row*pitch;
      if(upper)strip(0,end-1,y-4,'in',upper,width);
      strip(0,end-1,y-3,'in',near,width);
      if(lower)strip(0,end-1,y+4,'in',lower,width);
      strip(1,end,y+3,'out',name,width);
      let left;
      for(let i=0;i<width;i++){
        const x=2+i*4;
        const pole=add('medium-electric-pole',x-2,y);
        if(left)wires.push([left,5,pole,5]);
        else if(previous)wires.push([previous,5,pole,5]);
        else ports.push({x:0,y,kind:'power',dir:WEST,items:[]});
        if(!i)previous=pole;
        left=pole;
        add(machine,x,y,NORTH,smelt?undefined:name);
        arms(x,y,true,top);
        arms(x,y,false,bottom);
      }
    }
    for(const key of items)cost[key]=round(rate*r.inputs[key]/r.amount);
    return {name,label:r.label,machine,target,entities,wires,ports,parts,cost,count,rows,
      bounds:[0,0,4*Math.ceil(count/rows)+1,pitch*rows],rate:round(rate),nominal:round(nominal*count)};
  }

  async function encode(plan,name=plan.name) {
    const r=recipes.find(v=>v.name===name);
    if(!r||plan.name!==name||!Array.isArray(plan.entities)||!plan.entities.length)throw Error('먼저 생산 라인을 계산해 줘.');
    if(typeof CompressionStream==='undefined')throw Error('최신 브라우저에서 청사진 압축을 지원해. 크롬이나 엣지에서 다시 열어 줘.');
    const label=r.label+' · 분당 '+Number(plan.rate.toFixed(2))+'개';
    const inputs=plan.ports.filter(p=>p.kind==='in').slice(0,Object.keys(r.inputs).length).map(p=>labels[p.items[0]]);
    const description='왼쪽 위부터 '+inputs.join(', ')+' 순서로 공급해. 각 줄 오른쪽이 완제품 출구야. 전신주에 전력을 연결해 줘.';
    const blueprint={item:'blueprint',version:2*2**48+2**32,label,description,entities:plan.entities,wires:plan.wires,
      icons:[{index:1,signal:{type:'item',name}}]};
    const stream=new Blob([JSON.stringify({blueprint})]).stream().pipeThrough(new CompressionStream('deflate'));
    const compressed=new Uint8Array(await new Response(stream).arrayBuffer());
    let binary='';
    for(let i=0;i<compressed.length;i+=16384)binary+=String.fromCharCode(...compressed.subarray(i,i+16384));
    return '0'+btoa(binary);
  }
  globalThis.Factory=Object.freeze({recipes:Object.freeze(recipes),labels:Object.freeze(labels),generate,encode});
})();
