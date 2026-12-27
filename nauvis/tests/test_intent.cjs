'use strict';
// No save, external APIs or third-party dependencies needed.
const assert=require('node:assert/strict');
require('../factory.js');
require('../intent.js');
const {plan}=globalThis.Advisor;
const catalog=globalThis.Factory;
const id='advanced-circuit',green='electronic-circuit',lds='low-density-structure';
function query(text,rates={}){
  const info={recipes:catalog.recipes,rates,labels:catalog.labels};
  const p=plan(text,info);
  assert.equal(typeof p.summary,'string');
  assert.ok(Array.isArray(p.cautions));
  assert.equal(p.provider,'기기 내 목표 분류');
  assert.ok(p.steps.length<=5);
  for(const step of p.steps){
    assert.ok(info.recipes.some(r=>r.name===step.item));
    assert.ok(step.target>=.1&&step.target<=5400);
    assert.equal(typeof step.reason,'string');
  }
  return p;
}
const amounts=p=>Object.fromEntries(p.steps.map(s=>[s.item,s.target]));
const stock={'low-density-structure':[32,29],'rocket-fuel':[30,3],'processing-unit':[29,9]};
assert.deepEqual(amounts(query('빨간 칩 분당 120개 더')),{
  [id]:120,[green]:240,'copper-cable':1200,'iron-plate':240,'copper-plate':600
});
assert.equal(amounts(query('빨간 칩 120개/분 추가',{[green]:[130,30],'copper-cable':[90,40]}))['copper-cable'],850);
assert.equal(amounts(query('빨간칩 120개/분',{[id]:[80,90]}))[id],120);
assert.equal(amounts(query('고급 회로 총 120개로 맞춰',{[id]:[80,90]}))[id],40);
assert.equal(amounts(query('고급회로가 부족해',{[id]:[122,187]}))[id],65);
assert.deepEqual(query('고급회로가 부족해',{[id]:[189,187]}).steps,[]);
assert.equal(amounts(query('로켓 10분마다 한 번 발사'))[lds],5);
assert.equal(amounts(query('로켓 5분에 1회',stock))[lds],7);
assert.equal(amounts(query('분당 2회 로켓 발사'))[lds],100);
assert.equal(amounts(query('노란팩 30개 + 로켓 5분마다 2회',stock))[lds],47);
assert.equal(amounts(query('로켓 발사랑 노란팩 30개/분'))[lds],35);
assert.equal(amounts(query('로켓 발사 준비, 노란팩 분당 30개 추가'))[lds],35);
assert.ok(query('로켓 준비').cautions.some(s=>s.includes('파란 칩')&&s.includes('로켓 연료')));
assert.ok(query('로켓 0분마다 1회').steps.length===0);
assert.ok(query('로켓연료 10개/분').steps.length===0);
assert.equal(amounts(query('구리판 1,800장'))['copper-plate'],1800);
assert.equal(amounts(query('강철판 450장/분'))['iron-plate'],2250);
assert.equal(amounts(query('빨강 초록 과학팩 분당 30개씩'))['logistic-science-pack'],30);
assert.equal(amounts(query('노란 과학팩 30개/분'))['copper-plate'],600);
assert.equal(amounts(query('빨간 칩 2개/초'))[id],120);
assert.equal(amounts(query('분당 120개 빨강칩'))[id],120);
assert.ok(query('철판 -1').steps.length===0);
assert.deepEqual(query('공장 병목 분석').steps,[]);
assert.match(query('공장 병목 분석').summary,/세이브/);
const lack={'steel-plate':[75,150],'copper-plate':[150,250]};
assert.deepEqual(amounts(query('병목 봐줘',lack)),{'copper-plate':100,'steel-plate':75});
assert.equal(query('어디부터 손봐야 하나',lack).steps.length,2);
assert.equal(query('무슨 색이 좋아?').steps.length,0);
assert.ok(query('구리판 999999개').cautions.some(c=>c.includes('라인')));
const mock={...catalog.recipes[0],inputs:{'iron-plate':1},time:1};
const more={recipes:[...catalog.recipes,{...mock,name:'rocket',label:'로켓'},{...mock,name:'rocket-launcher',label:'로켓 발사기'}]};
assert.equal(plan('로켓 발사기 분당 30개 증설',more).steps[0].item,'rocket-launcher');
assert.equal(plan('로켓 탄약 10발 추가',more).steps[0].item,'rocket');
assert.equal(plan('로켓 발사 준비',more).steps[0].item,lds);
for(const recipe of catalog.recipes){
  assert.equal(query(recipe.label+' 분당 30개 추가').steps[0].item,recipe.name);
}
console.log('OK · local goal classifier, rates, launch cadence, shared dependencies and '+catalog.recipes.length+' recipes');

