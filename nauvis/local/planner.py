"""Translate a factory plan to an absolute, locally aligned Factorio blueprint."""
import json,base64,zlib,math,copy
from collections import Counter
from modules import gen
from placement import place

NAMES={'advanced-circuit':'빨간 칩','electronic-circuit':'초록 칩','processing-unit':'파란 칩','iron-plate':'철판','steel-plate':'강철판','copper-plate':'구리판','copper-ore':'구리 광석','iron-ore':'철 광석','stone':'돌','stone-brick':'벽돌','iron-gear-wheel':'철 톱니바퀴','copper-cable':'구리 전선','iron-stick':'철 막대','plastic-bar':'플라스틱 막대','engine-unit':'엔진 유닛','electric-engine-unit':'전기 엔진','flying-robot-frame':'비행 로봇 프레임','automation-science-pack':'빨간 과학 팩','logistic-science-pack':'초록 과학 팩','chemical-science-pack':'파란 과학 팩','production-science-pack':'보라 과학 팩','military-science-pack':'군사 과학 팩','utility-science-pack':'노란 과학 팩','low-density-structure':'저밀도 구조물','speed-module':'속도 모듈','productivity-module':'생산 모듈','electric-furnace':'전기 용광로','steel-furnace':'강철 용광로','stone-furnace':'돌 용광로','assembling-machine-1':'조립 기계 1','assembling-machine-2':'조립 기계 2','assembling-machine-3':'조립 기계 3','inserter':'투입기','fast-inserter':'빠른 투입기','long-handed-inserter':'긴 팔 투입기','bulk-inserter':'대용량 투입기','medium-electric-pole':'중형 전신주','small-electric-pole':'소형 전신주','big-electric-pole':'대형 전신주','transport-belt':'운송 벨트','fast-transport-belt':'빠른 운송 벨트','fast-underground-belt':'빠른 지하 벨트','fast-splitter':'빠른 분배기','substation':'변전소','sulfur':'황','battery':'건전지','rail':'철도','stone-wall':'돌 벽','steel-chest':'강철 상자','lab':'연구소','chemical-plant':'화학 공장','oil-refinery':'정유 공장','electric-mining-drill':'전기 채광 드릴'}
def metadata(scene):
 labels={**(scene.get('labels') or {})}
 for r in scene['recipes']:
  if r.get('label'): labels[r['name']]=r['label']
 labels.update(NAMES)
 return labels
def preview(scene):
 names=metadata(scene)
 recipes=scene['recipes']
 if isinstance(recipes,dict): recipes=list(recipes.values())
 recipes=[r for r in recipes if r['enabled'] and r['category'] in ('crafting','smelting','advanced-crafting','basic-crafting') and 1<=len(r['inputs'])<=3 and r['time']>0 and r['amount']>0]
 available=scene.get('rates',{})
 nr=Counter(e.get('r') for e in scene['entities'] if e.get('r') and not e.get('ghost'))
 for r in recipes:
  r['hand']=scene.get('hand',1)
  r['active']=nr[r['name']]
  r['rates']=available.get(r['name'],[0,0])
 return dict(labels=names,recipes=recipes,played=scene.get('played',0),surface=scene.get('surface','nauvis'),
  factory=[[e['x'],e['y'],e['n'],e.get('d',0),e.get('w',1),e.get('h',1),e.get('r') or '',e.get('s') or '',','.join(e.get('items') or []) if isinstance(e.get('items'),list) and all(isinstance(i,str) for i in e['items']) else '',int(bool(e.get('ghost')))] for e in scene['entities'] if e.get('t') not in {'character','construction-robot','logistic-robot','item-entity','corpse','resource'}],
  water=scene.get('water',[]), rates=available,inventory=scene.get('inventory',{}))

def encode(plan,item,label):
 ents=copy.deepcopy(plan['entities'])
 anchor=[int(i) for i in plan['center']]
 offsets=[];grid={};rel={}
 for k,c in zip(['x','y'],anchor):
  radius=max(abs(e['position'][k]-c) for e in ents)+5
  v=128
  while v<2*radius:v*=2
  if v>1024: raise ValueError('설계도가 너무 넓어. 목표량을 나눠서 만들어 줘.')
  origin=c-v//2
  grid[k]=v;rel[k]=origin%v;offsets.append(origin)
  for e in ents:e['position'][k]-=origin
 for e in ents:
  for k in list(e):
   if k.startswith('_'):e.pop(k)
 name=label+' · 분당 '+format(plan['rate'],'.1f').rstrip('0').rstrip('.')+'개'
 b={'item':'blueprint','version':(2<<48)+(1<<32),'label':name,'description':f"나우비스 · 회전 없이 X {anchor[0]} Y {anchor[1]} 부근에 배치. 웹 지도의 재료 입구와 전력을 확인하세요.",'entities':ents,'wires':plan.get('wires',[]),'icons':[{'index':1,'signal':{'type':'item','name':item}}],'snap-to-grid':grid,'absolute-snapping':True,'position-relative-to-grid':rel}
 s='0'+base64.b64encode(zlib.compress(json.dumps({'blueprint':b},ensure_ascii=False,separators=(',',':')).encode(),9)).decode()
 return s,anchor,offsets

def generate(scene,info,params):
 name=params.get('item')
 r=next((v for v in info['recipes'] if v['name']==name),None)
 if not r: raise ValueError('이 저장에서 연구가 끝난 지원 품목을 선택해 줘.')
 target=float(params.get('target',0))
 if not math.isfinite(target) or not 0.1<=target<=5400:raise ValueError('분당 생산량을 0.1~5,400 사이로 입력해 줘.')
 machine=params.get('machine','assembling-machine-2')
 if r['category']=='smelting': machine='electric-furnace'
 elif machine not in ('assembling-machine-2','assembling-machine-3'):raise ValueError('사용할 조립 기계를 선택해 줘.')
 if machine not in {a['name'] for a in info['recipes']} and not any(e['n']==machine for e in scene['entities']) and not info['inventory'].get(machine):raise ValueError(NAMES[machine]+' 연구가 필요해. 다른 기계를 골라 줘.')
 cost=target*r['time']/(60*r['amount']*{'electric-furnace':2,'assembling-machine-2':.75,'assembling-machine-3':1.25}[machine])
 if cost>144 or target*max(r['inputs'].values())/r['amount']>12500: raise ValueError('한 번에 만들기엔 너무 커. 목표량을 나눠서 만들어 줘.')
 center=params.get('center')
 if center is not None and (not isinstance(center,list) or len(center)!=2 or any(type(x)!=int or abs(x)>1000000 for x in center)): raise ValueError('지도에서 위치를 다시 골라 줘.')
 m=gen(r,target,machine)
 result=place(scene,m,center=center,connect=params.get('connect',True) is True)
 code,anchor,offset=encode(result,name,info['labels'].get(name,name))
 same={(e['n'],e['x'],e['y']) for e in scene['entities'] if not e.get('ghost')}
 parts=Counter(e['name'] for e in result['entities'] if (e['name'],e['position']['x'],e['position']['y']) not in same)
 return dict(code=code,anchor=anchor,offset=offset,parts=parts,machine=machine,item=name,target=target,
  plan={k:result[k] for k in ('count','cost','rate','entities','ports','wires','bounds','center')})

