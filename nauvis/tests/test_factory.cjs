/* Run with Node.js 20+ from any directory, no third-party modules. */
'use strict';
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
require('../factory.js');
const {recipes,labels,generate,encode}=globalThis.Factory;
const near=(a,b)=>assert.ok(Math.abs(a-b)<0.001,a+' vs '+b);

function check(r,machine,target,hand=1) {
  const p=generate(r.name,target,machine,hand);
  assert.equal(p.machine,machine);
  assert.ok(p.rate+1e-6>=target && p.rate<=p.nominal+1e-6);
  assert.ok(p.count>=1 && p.count<=240);
  assert.equal(p.parts[machine],p.count);
  assert.equal(p.parts['medium-electric-pole'],p.count);
  assert.equal(p.wires.length,p.count-1);
  assert.equal(p.ports.filter(q=>q.kind==='power').length,1);
  assert.equal(p.ports.length,p.rows*(Object.keys(r.inputs).length+1)+1);
  assert.equal(p.entities.length,Object.values(p.parts).reduce((a,b)=>a+b,0));
  const tiles=new Map(), partCounts={}, arms=[];
  for(const [i,e] of p.entities.entries()){
    const x=e.position.x-.5,y=e.position.y-.5;
    assert.equal(e.entity_number,i+1);
    assert.ok(Number.isInteger(x)&&Number.isInteger(y));
    assert.ok(labels[e.name]);
    partCounts[e.name]=(partCounts[e.name]||0)+1;
    const size=e.name===machine?1:0;
    if(size)assert.equal(e.recipe,r.category==='smelting'?undefined:r.name);
    if(e.name.includes('inserter'))arms.push(e);
    for(let a=x-size;a<=x+size;a++)for(let b=y-size;b<=y+size;b++){
      assert.ok(a>=0 && b>=0 && a<p.bounds[2] && b<p.bounds[3]);
      const key=a+','+b;
      assert.ok(!tiles.has(key),'overlap '+key);
      tiles.set(key,e);
    }
  }
  assert.deepEqual(partCounts,p.parts);
  const connections=new Map();
  for(const arm of arms){
    const x=arm.position.x-.5, y=arm.position.y-.5;
    const dist=arm.name==='long-handed-inserter'?2:1;
    const dy=arm.direction===8?dist:-dist;
    const from=tiles.get(x+','+(y+dy)),to=tiles.get(x+','+(y-dy));
    assert.ok(from && to);
    const input=from.name==='fast-transport-belt';
    const machineEntity=input?to:from;
    assert.equal(machineEntity.name,machine);
    const belt=input?from:to;
    assert.equal(belt.name,'fast-transport-belt');
    assert.equal(belt.direction,4);
    const port=p.ports.find(q=>q.y===belt.position.y-.5&&q.kind===(input?'in':'out'));
    assert.ok(port);
    if(!connections.has(machineEntity))connections.set(machineEntity,new Set());
    connections.get(machineEntity).add(port.items[0]);
  }
  assert.equal(connections.size,p.count);
  for(const link of connections.values())assert.deepEqual(link,new Set([...Object.keys(r.inputs),r.name]));
  for(const [start,one,end,two] of p.wires){
    assert.equal(one,5);assert.equal(two,5);
    let a=p.entities[start-1],b=p.entities[end-1];
    assert.equal(a.name,'medium-electric-pole');assert.equal(b.name,a.name);
    assert.ok(Math.hypot(a.position.x-b.position.x,a.position.y-b.position.y)<=9);
  }
  const total={};
  for(const port of p.ports){
    const at=tiles.get(port.x+','+port.y);
    if(port.kind==='power'){assert.equal(at.name,'medium-electric-pole');continue}
    assert.equal(at.name,'fast-transport-belt');
    assert.ok(port.rate<=900.000001);
    const item=port.items[0];
    assert.ok(labels[item]);
    total[item]=(total[item]||0)+port.rate;
  }
  near(total[r.name],p.rate);
  for(const [n,k] of Object.entries(r.inputs)){
    near(total[n],p.cost[n]);near(p.cost[n],p.rate*k/r.amount);
  }
  return p;
}
async function main(){
  assert.equal(new Set(recipes.map(r=>r.name)).size,recipes.length);
  let checked=0, imports=0;
  for(const r of recipes){
    const machines=r.category==='smelting'?['electric-furnace']:['assembling-machine-2','assembling-machine-3'];
    for(const m of machines){
      for(const hand of [1,2,3])for(const target of [.1,r.defaultTarget,2.5*r.defaultTarget]){
        const p=check(r,m,target,hand);checked++;
        if(hand!==1||target!==r.defaultTarget)continue;
        const s=await encode(p,r.name);
        assert.match(s,/^0[A-Za-z0-9+/]+={0,2}$/);
        const bp=JSON.parse(zlib.inflateSync(Buffer.from(s.slice(1),'base64')).toString('utf8')).blueprint;
        assert.equal(bp.item,'blueprint');
        assert.equal(bp.icons[0].signal.name,r.name);
        assert.ok(!bp['absolute-snapping']&&!bp['snap-to-grid']);
        assert.deepEqual(bp.entities,p.entities);
        assert.deepEqual(bp.wires,p.wires);imports++;
      }
    }
  }
  const red=generate('advanced-circuit',120);
  assert.equal(red.count,16);
  assert.deepEqual(red.cost,{'plastic-bar':240,'electronic-circuit':240,'copper-cable':480});
  assert.equal(generate('copper-plate',1800).count,48);
  assert.equal(generate('steel-plate',450).rows,3);
  assert.equal(generate('utility-science-pack',30).count,5);
  for(const x of [0,-1,NaN,Infinity,1e18,{},true,null])assert.throws(()=>generate('advanced-circuit',x));
  assert.throws(()=>generate('unknown',120));
  assert.throws(()=>generate('advanced-circuit',120,'electric-furnace'));
  assert.throws(()=>generate('advanced-circuit',120,'assembling-machine-2',4));
  await assert.rejects(encode(red,'iron-plate'));
  console.log('Factory OK · '+recipes.length+' recipes · '+checked+' layout checks · '+imports+' encoding checks');
}
main().catch(e=>{console.error(e);process.exitCode=1});

