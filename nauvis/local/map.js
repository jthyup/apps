'use strict';
function factoryMap(canvas){
 const box=canvas.parentElement,ctx=canvas.getContext('2d'),tip=document.getElementById('tip');
 let data,plan,anchor,rows=[],extra=[],rect,world,view={x:0,y:0,z:1},W,H,pending=false,drag,pick=null,old=false,selected=null;
 const col={c:'#ae7154',i:'#89aaba',s:'#bcc6cc',r:'#cd6656',g:'#5ca480',u:'#6283c3',a:'#678b99',t:'#61899d',p:'#c29c65',b:'#4a6573'};
 const cats={'copper-plate':'c','copper-cable':'c','copper-ore':'c','iron-plate':'i','iron-ore':'i','steel-plate':'s','advanced-circuit':'r','electronic-circuit':'g','processing-unit':'u'};
 const label=n=>data.labels[n]||n;
 const isBig=n=>n.startsWith('assembling-machine')||n==='electric-furnace';
 const X=x=>(x-view.x)*view.z+W/2,Y=y=>(y-view.y)*view.z+H/2;
 const tx=x=>view.x+(x-W/2)/view.z,ty=y=>view.y+(y-H/2)/view.z;
 function envelope(es){
  let a=1e8,b=a,c=-a,d=c;
  for(const [x,y,n,h,w,k] of es){a=Math.min(a,x-w/2);b=Math.min(b,y-k/2);c=Math.max(c,x+w/2);d=Math.max(d,y+k/2)}
  return es.length?[a,b,c,d]:[-55,-42,55,42]
 }
 function fit(b,m=60){
  if(!b)return;
  const [x,y,r,t]=b;
  view={x:(x+r)/2,y:(y+t)/2,z:Math.max(.008,Math.min(31,Math.max(120,W-2*m)/(r-x+3),Math.max(120,H-2*m)/(t-y+3)))};
  draw()
 }
 function resize(){
  const dpr=Math.min(window.devicePixelRatio||1,2);W=box.clientWidth;H=box.clientHeight;
  if(!W||!H)return;
  canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);draw()
 }
 function draw(){if(!pending){pending=true;requestAnimationFrame(render)}}
 function render(){
  pending=false;if(!W||!data)return;
  const z=view.z,l=tx(0),t=ty(0),r=tx(W),b=ty(H);
  ctx.fillStyle='#0e171c';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#17394a';
  for(const [a,y,c] of data.water)if(y+1>t&&y<b&&c>=l&&a<r)ctx.fillRect(X(a),Y(y),(c-a+1)*z,z+.5)
  let step=1;while(step*z<10)step*=2;
  for(const k of [step,step*5]){
   ctx.lineWidth=1;ctx.strokeStyle=k===step?'#25394578':'#30465395';ctx.beginPath();
   for(let i=Math.floor(l/k)*k;i<=r;i+=k){let j=Math.floor(X(i))+.5;ctx.moveTo(j,0);ctx.lineTo(j,H)}
   for(let i=Math.floor(t/k)*k;i<=b;i+=k){let j=Math.floor(Y(i))+.5;ctx.moveTo(0,j);ctx.lineTo(W,j)}
   ctx.stroke()
  }
  function layer(es,fresh){
   ctx.globalAlpha=fresh?1:plan&&!old?.61:1;
   for(const [x,y,n,d,w,h,q,status,items,gh,ink] of es){
    if(x<l-w||x>r+w||y<t-h||y>b+h)continue;
    const u=X(x),v=Y(y),a=w*z,c=h*z,gap=z<4?0:Math.min(1.7,z*.057);
    ctx.fillStyle=gh?'#3d5550':fresh?(isBig(n)?'#f5b95e':n.includes('inserter')?'#81bec2':n.includes('pole')?'#e6d3a2':'#cc9142'):ink;
    ctx.fillRect(u-a/2+gap,v-c/2+gap,Math.max(.9,a-gap*2),Math.max(.9,c-gap*2));
    if(z>3&&Math.min(w,h)>1.5){
     ctx.fillStyle=fresh?'#4c3a26':'#1d2a32';ctx.fillRect(u-a*.43,v-c*.43,a*.86,c*.86);
     if(z>12){
      const txt=(q?label(q):label(n)),size=Math.min(13,z*.74);
      ctx.textAlign='center';ctx.fillStyle=fresh?'#f6ca85':'#b8d2db';ctx.font='600 '+size+'px "Malgun Gothic",sans-serif';
      ctx.fillText(txt,u,v+size*.35,a*.8);
     }
    }else if(z>8&&(n.includes('belt')||n.includes('inserter'))){
     ctx.save();ctx.translate(u,v);ctx.rotate(d*Math.PI/8+(n.includes('inserter')?Math.PI:0));ctx.fillStyle=fresh?'#30291e':'#0e2028';
     ctx.beginPath();ctx.moveTo(0,-.29*z);ctx.lineTo(z*.27,.18*z);ctx.lineTo(-z*.27,.18*z);ctx.closePath();ctx.fill();ctx.restore()
    }
   }
   ctx.globalAlpha=1;
  }
  layer(rows,false);
  if(plan&&!old){
   layer(extra,true);
   if(z>2){
    ctx.strokeStyle='#d8b68e9e';ctx.lineWidth=1.15;ctx.beginPath();
    for(const [a,aa,b,bb] of plan.wires||[]){
     let p=extra[a-1],q=extra[b-1];if(!p||!q)continue;
     ctx.moveTo(X(p[0]),Y(p[1]));ctx.lineTo(X(q[0]),Y(q[1]))
    }
    ctx.stroke()
   }
   let [x,y]=anchor,ax=X(x+.5),ay=Y(y+.5);
   ctx.strokeStyle='#f9f5de';ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(ax,ay,7,0,Math.PI*2);ctx.moveTo(ax-11,ay);ctx.lineTo(ax+11,ay);ctx.moveTo(ax,ay-11);ctx.lineTo(ax,ay+11);ctx.stroke();
   let drawn=[];
   plan.ports.forEach((p,i)=>{
    let u=X(p.x+.5),v=Y(p.y+.5),match=selected===p;
    if(u<-10||u>W+10||v<-10||v>H+10)return;
    let ink=p.connected?'#80e5bf':p.kind==='out'?'#bdd6ff':'#ffca76';
    ctx.fillStyle=ink;ctx.strokeStyle='#0c161c';ctx.lineWidth=1.3;
    ctx.beginPath();ctx.arc(u,v,match?8:4.3,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(z<2.5&&!match)return;
    let title=(i+1)+' '+(p.kind==='power'?'전력':p.kind==='out'?'출력':label(p.items[0]));
    ctx.font='600 12px "Malgun Gothic",sans-serif';let width=ctx.measureText(title).width+16;
    let left=p.kind==='out'?u+13:u-width-13,top=v-11;
    left=Math.max(4,Math.min(W-width-4,left));
    for(let j=0;j<10&&drawn.some(([a,b,c])=>a<left+width&&left<a+c&&Math.abs(b-top)<23);j++)top+=23;
    if(top+22>H-20&&!match)return;
    drawn.push([left,top,width]);ctx.strokeStyle=ink;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(left+width*.5,top+11);ctx.stroke();
    ctx.fillStyle=ink;ctx.beginPath();ctx.roundRect(left,top,width,21,4);ctx.fill();ctx.fillStyle='#10171e';ctx.textAlign='center';ctx.fillText(title,left+width/2,top+15)
   })
  }
 }
 function zoom(f,x=W/2,y=H/2){
  let a=tx(x),b=ty(y);
  view.z=Math.min(53,Math.max(.009,view.z*f));
  view.x=a-(x-W/2)/view.z;view.y=b-(y-H/2)/view.z;draw()
 }
 function pos(e){const a=canvas.getBoundingClientRect();return [e.clientX-a.left,e.clientY-a.top]}
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-Math.max(-160,Math.min(160,e.deltaY))*.0028),...pos(e));tip.hidden=true};
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);drag=[...pos(e),view.x,view.y];tip.hidden=true;canvas.classList.add('drag')
 };
 canvas.onpointermove=e=>{
  let [x,y]=pos(e);const a=tx(x),b=ty(y);
  document.getElementById('coords').textContent='X '+Math.floor(a)+'　Y '+Math.floor(b);
  if(drag){view.x=drag[2]+(drag[0]-x)/view.z;view.y=drag[3]+(drag[1]-y)/view.z;draw();return}
  if(!data||pick||view.z<1.45){tip.hidden=true;return}
  const hit=r=>Math.abs(a-r[0])<r[4]/2&&Math.abs(b-r[1])<r[5]/2;
  const row=(!old&&extra.find(hit))||rows.find(hit);
  if(!row){tip.hidden=true;return}
  const [u,v,n,d,w,h,q,s,it]=row;
  let lines=[label(n),q&&label(q),it&&it.split(',').map(label).join(' · '),({working:'작동 중',full_output:'출력 대기',item_ingredient_shortage:'재료 부족',no_power:'전력 없음'})[s]];
  tip.textContent=lines.filter(Boolean).join(' · ');tip.hidden=false;
  tip.style.left=Math.max(2,Math.min(W-tip.offsetWidth-5,x+17))+'px';tip.style.top=Math.max(2,Math.min(H-tip.offsetHeight-4,y+14))+'px'
 };
 canvas.onpointerup=e=>{
  let [x,y]=pos(e);if(pick&&drag&&Math.hypot(x-drag[0],y-drag[1])<5)pick([Math.floor(tx(x)),Math.floor(ty(y))]);
  drag=null;canvas.classList.remove('drag')
 };
 canvas.onpointercancel=()=>{drag=null;canvas.classList.remove('drag')};
 canvas.onpointerleave=()=>tip.hidden=true;
 new ResizeObserver(resize).observe(box);
 function toggle(v){old=v;document.getElementById('layer').classList.toggle('active',v);document.getElementById('layer').textContent=v?'새 설계도 표시':'기존 공장만';draw()}
 function full(){selected=null;fit(world,30)}
 function focus(){if(!plan)return full();selected=null;toggle(false);fit(rect,46)}
 document.getElementById('full').onclick=full;document.getElementById('fit').onclick=focus;
 document.getElementById('plus').onclick=()=>zoom(1.45);document.getElementById('minus').onclick=()=>zoom(1/1.45);
 document.getElementById('layer').onclick=()=>toggle(!old);
 return {
  load(d){data=d;rows=d.factory;plan=null;extra=[];pick=null;selected=null;
   for(const row of rows){const n=row[2],q=row[6]||row[8];row[10]=col[cats[q]||(n.includes('pole')?'p':n.includes('belt')?'b':n.includes('inserter')?'t':'a')]}
   world=envelope(rows);toggle(false);resize();full()},
  show(obj){extra=[];plan=obj?.plan;selected=null;toggle(false);
   if(!obj)return;
   anchor=obj.anchor;
   extra=plan.entities.map(e=>{const n=e.name,k=isBig(n)?3:n==='substation'||n==='big-electric-pole'?2:1;return [e.position.x,e.position.y,n,e.direction||0,k,k,e.recipe||'','','',0]});
   rect=envelope(extra);focus()
  },
  select(fn){pick=fn;canvas.classList.toggle('picking',!!fn);tip.hidden=true},
  port(p){selected=p;toggle(false);view={x:p.x+.5,y:p.y+.5,z:Math.min(26,W/27,H/18)};draw()},
  focus,full
 }
}
