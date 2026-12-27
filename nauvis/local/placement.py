"""Collision-aware, non-destructive placement for ordinary cardinal belt modules."""
from copy import deepcopy
from collections import defaultdict
from bisect import bisect_left
from math import floor, hypot, isfinite
from heapq import heappush, heappop, nsmallest

DIR={0:(0,-1),4:(1,0),8:(0,1),12:(-1,0)}
POLES={'small-electric-pole':7.5,'big-electric-pole':30,'medium-electric-pole':9,'substation':18}
def plus(pt,d,i=1):
    v=DIR[d]
    return pt[0]+v[0]*i,pt[1]+v[1]*i
def man(a,b):return abs(a[0]-b[0])+abs(a[1]-b[1])
def cell(p):return floor(p['x']),floor(p['y'])

def box(e):
    p=e.get('position',e)
    n=e.get('name') or e.get('n','')
    h=w=1
    if n.startswith(('assembling-machine-','electric-furnace','chemical-plant','lab','beacon','radar','electric-mining-drill','storage-tank','pumpjack')):h=w=3
    elif n in ('big-electric-pole','substation','steel-furnace','stone-furnace','accumulator','straight-rail','train-stop'):h=w=2
    elif n.endswith('splitter'):w,h=(1,2)
    elif n=='steam-engine':w,h=3,5
    elif n=='boiler':w,h=3,2
    elif n in ('roboport','curved-rail-a','curved-rail-b'):w=h=4
    elif n=='oil-refinery':w=h=5
    elif n=='rocket-silo':w=h=9
    if e.get('d',e.get('direction',0))%8==4:w,h=h,w
    w,h=int(e.get('w') or w),int(e.get('h') or h)
    x,y=floor(p['x']-w/2+.001),floor(p['y']-h/2+.001)
    return x,y,x+w,y+h

def tiles(e):
    l,t,r,b=box(e)
    for y in range(t,b):
        for x in range(l,r):yield x,y

def bounds(entities):
    l,t,r,b=zip(*(box(e) for e in entities))
    return min(l),min(t),max(r),max(b)

def scene_index(scene):
    blocked=set()
    polelist=[]; reserves=set(); ends=defaultdict(list); active={}
    arm_cells=set()
    incoming=defaultdict(list)
    for raw in scene.get('water',[]):
        if len(raw)>2:
            l,y,r=raw
            blocked.update((x,y) for x in range(l,r+1))
        else:blocked.add(tuple(raw))
    for e in scene.get('geo',[]):
        if e.get('t') not in ('tree','simple-entity'):blocked.update(tiles(e))
    for e in scene['entities']:
        n=e['n'];t=e.get('t');d=e.get('d',0)
        blocked.update(tiles(e))
        if d not in DIR:continue
        if t=='electric-pole' and n in POLES and not e.get('ghost') and e.get('live',True):
            polelist.append(e)
        elif t in ('transport-belt','splitter','underground-belt','loader','loader-1x1'):
            if t=='underground-belt' and e.get('u')=='input':continue
            for p in tiles(e):
                q=plus(p,d)
                reserves.add(q)
                incoming[q].append((p,e))
                if t=='transport-belt' and not e.get('ghost') and e.get('belt_end',False):
                    names=set(e.get('items') or [])
                    if len(names)==1:active[p]=q,d,next(iter(names))
        elif t=='inserter':
            k=2 if n=='long-handed-inserter' else 1
            arm_cells.update((plus(cell(e),d,k),plus(cell(e),d,-k)))
    reserves.update(arm_cells)
    for p,(q,d,name) in active.items():
        if q in blocked or q in arm_cells:continue
        # A free corner shared by two belt ends must never become an accidental merger.
        if len(incoming[q])!=1:continue
        # A single visible product on the last tile can hide a mixed belt upstream.
        frontier={p};seen=set()
        for _ in range(12):
            if not frontier or name is None:break
            seen.update(frontier)
            behind=set()
            for here in frontier:
                for src,belt in incoming.get(here,()):
                    if any(i!=name for i in belt.get('items',[])):
                        name=None
                        break
                    if src not in seen and belt['t']=='transport-belt':behind.add(src)
            frontier=behind
        if name:ends[name].append((p,q,d))
    return blocked,reserves,ends,polelist

def rowindex(points):
    rows=defaultdict(list)
    for x,y in points:rows[y].append(x)
    for row in rows.values():row.sort()
    return rows

def open_area(rows,x,y,w,h):
    for j in range(y,y+h):
        row=rows.get(j)
        if row:
            i=bisect_left(row,x)
            if i<len(row) and row[i]<x+w:return False
    return True

def locations(rows,ends,poles,ports,w,h):
    # Start next to unconnected supply belts. If all must be hand-fed, start near power.
    seeds=[]
    for a in ports[:10]:
        for p,q,d in ends.get(a['items'][0],[]):
            seeds.append((q[0],q[1]-a['y'],d))
    anchors=sorted({(floor(e['x']),floor(e['y'])-h//2,4) for e in poles},
                   key=lambda z:(abs(z[1]),-z[0]))
    if not seeds:seeds=anchors[:14] or [(0,0,4)]
    starts=set()
    for x,y,d in seeds[:75]:
        for dx in (4,11,22,38,58,84):
            for dy in (0,4,-4,h+2,-h-2,h+13,-h-13):
                a,b=x+dx,y+dy
                if (a,b) not in starts and open_area(rows,a-1,b,w+2,h):starts.add((a,b))
    if not starts:
        for x,y,d in seeds[:12]+anchors[:4]:
            for dx in (6,-w-6,0,48,-w-48):
                for dy in (0,h+9,-h-9,h+44,-h-44,h+100,-h-100):
                    a,b=x+dx,y+dy
                    if open_area(rows,a-1,b,w+2,h):starts.add((a,b))
    if not starts:
        x=max((row[-1] for row in rows.values() if row),default=0)+4
        starts.add((x,seeds[0][1]))
    def score(a):
        distances=[]
        for z in ports[:8]:
            pt=(a[0]+z['x']-1,a[1]+z['y'])
            ranks=ends.get(z['items'][0],[])
            if ranks:
                distances.append(min(man(q,pt)+(14 if q[0]>pt[0] else 0)+(0 if d==4 else 5)
                                     for p,q,d in ranks))
        return (-sum(k<95 for k in distances),sum(min(k,150) for k in distances),
                abs(a[1]+h//2)//6,-a[0])
    return nsmallest(24,sorted(starts),key=score)

def path(source,goal,blocked,cap=110):
    """Short surface routes. Both terminal tiles must already have been reserved."""
    p,start,d=source
    if man(start,goal)>cap:return None
    if start==goal:return None if d==12 else [(start,4)]
    frontier=[(man(start,goal)*10,0,start,d)]
    prev={start:None}
    cost={start:0}
    while frontier and len(prev)<3000:
        _,g,pos,last=heappop(frontier)
        if g!=cost.get(pos):continue
        if pos==goal:
            out=[(goal,4)]
            while prev[pos]:
                pos,dr=prev[pos]
                out.append((pos,dr))
            return out[::-1]
        for direction in (last,4,0,8,12):
            if (last-direction)%16==8:continue
            dest=plus(pos,direction)
            if dest==goal:
                if direction==12:continue
            elif dest in blocked:continue
            new=g+10+(direction!=last)*4
            if new>=cost.get(dest,10**8) or new>cap*10:continue
            cost[dest]=new;prev[dest]=(pos,direction)
            heappush(frontier,(new+man(dest,goal)*11,new,dest,direction))
    return None

def grid_link(target,poles,blocked):
    """Make an explicit medium-pole connection when there is a short free corridor."""
    start=(target['x']+.5,target['y']+.5)
    def dist(p):return hypot(p['x']-start[0],p['y']-start[1])
    for p in nsmallest(5,poles,key=dist):
        if dist(p)>105:break
        x,y=start
        lim=min(9,POLES[p['n']])
        route=[]
        while (length:=hypot(p['x']-x,p['y']-y))>lim and len(route)<16:
            ux,uy=(p['x']-x)/length,(p['y']-y)/length
            tx,ty=floor(x+8*ux),floor(y+8*uy)
            choices=[]
            for dx in range(-3,4):
                for dy in range(-3,4):
                    point=(tx+dx,ty+dy)
                    if point in blocked:continue
                    nx,ny=point[0]+.5,point[1]+.5
                    left=hypot(nx-p['x'],ny-p['y'])
                    if left>=length-3 or hypot(nx-x,ny-y)>9:continue
                    choices.append((left+.32*(dx*dx+dy*dy),nx,ny))
            if not choices:break
            _,x,y=min(choices)
            route.append((x,y))
        if hypot(p['x']-x,p['y']-y)<=lim:return p,route
    return None,None

def place(scene,module,center=None,connect=True):
    """Place without overwriting buildings. All returned port coordinates are tile indices."""
    if not module.get('entities'):raise ValueError('먼저 생산할 품목을 골라 줘.')
    obs,protected,ends,poles=scene_index(scene)
    footprint=obs|protected
    rows=rowindex(footprint)
    left,top,right,bottom=bounds(module['entities'])
    w,h=right-left,bottom-top
    inputs=[p for p in module['ports'] if p['kind']=='in']
    if center is not None:
        if (not isinstance(center,(tuple,list)) or len(center)!=2 or
            any(not isinstance(v,(int,float)) or not isfinite(v) or abs(v)>999000 for v in center)):
            raise ValueError('지도에서 설치할 중심 위치를 선택해 줘.')
        x,y=floor(center[0])-w//2,floor(center[1])-h//2
        if not open_area(rows,x-1,y,w+2,h):
            raise ValueError('기존 설비, 열린 벨트 끝, 물 또는 절벽과 겹쳐. 양옆에 한 칸 여유가 있는 빈터를 골라 줘.')
        locations_to_try=[(x,y)]
    else:
        locations_to_try=locations(rows,ends,poles,inputs,w,h)
    best=None
    # Routes cannot pass through the production block or through other unused ports.
    for x,y in locations_to_try[:10]:
        ports=deepcopy(module['ports'])
        for p in ports:
            p['x']+=x-left;p['y']+=y-top
            p['connected']=False
        src_used=set();links=[]
        walls={(i,j) for i in range(x,x+w+1) for j in range(y,y+h)}
        for p in ports:
            if p['kind']=='in':walls.add((p['x']-1,p['y']))
        class Closed:
            def __contains__(self,q):return q in footprint or q in walls
        mask=Closed()
        power=next((p for p in ports if p['kind']=='power'),None)
        if connect:
            for p in ports:
                if p['kind']!='in':continue
                goal=(p['x']-1,p['y'])
                item=p['items'][0]
                options=sorted(ends.get(item,()),key=lambda s:man(s[1],goal))
                tried=0
                for s in options:
                    if s[0] in src_used or s[1] in walls or man(s[1],goal)>108:continue
                    tried+=1
                    if tried>3:break
                    way=path(s,goal,mask)
                    if not way:continue
                    links.append(way)
                    src_used.add(s[0]);walls.update(cell for cell,d in way)
                    p.update(connected=True,source=list(s[0]))
                    break
        pole,wire=grid_link(power,poles,mask) if power and connect else (None,None)
        if pole:power.update(connected=True,source=list(cell(pole)))
        score=(-len(links),-int(bool(pole)),sum(len(r) for r in links)+len(wire or [])*3)
        if best is None or score<best[0]:best=score,x,y,ports,links,pole,wire
        if not connect or (score[0]==-len(inputs) and pole and score[2]<22):break
    _,x,y,ports,links,pole,wire=best
    data=deepcopy(module)
    entities=data['entities']
    for e in entities:
        e['position']['x']+=x-left;e['position']['y']+=y-top
    def append(name,bx,by,d=0):
        obj=dict(entity_number=len(entities)+1,name=name,position=dict(x=bx,y=by))
        if d:obj['direction']=d
        entities.append(obj)
        return len(entities)
    for way in links:
        for (i,j),dr in way:append('fast-transport-belt',i+.5,j+.5,dr)
    if pole:
        pp=next(p for p in ports if p['kind']=='power')
        prev=next(e['entity_number'] for e in entities if e['name'] in POLES and cell(e['position'])==cell(pp))
        for name,bx,by in [('medium-electric-pole',*q) for q in wire]+[(pole['n'],pole['x'],pole['y'])]:
            after=append(name,bx,by)
            data.setdefault('wires',[]).append([prev,5,after,5]);prev=after
    l,t,r,b=bounds(entities)
    data.update(ports=ports,bounds=[x,y,x+w,y+h],full_bounds=[l,t,r,b],
                center=[(l+r)//2,(t+b)//2],module_center=[x+w//2,y+h//2])
    return data
