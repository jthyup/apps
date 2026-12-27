/* Factory coordinates are in tiles. All diagram primitives are original. */
'use strict';
function createDraft(canvas){
 const c=canvas.getContext('2d'), parent=canvas.parentElement, scale=document.getElementById('scale');
 let w=0,h=0,z=1,cx=0,cy=0,plan,drag=null,pending=false;
 const sx=x=>w/2+(x-cx)*z,sy=y=>h/2+(y-cy)*z;
 const rect=(x,y,a,b,fill,r=0)=>{c.fillStyle=fill;if(r){c.beginPath();c.roundRect(x,y,a,b,r);c.fill()}else c.fillRect(x,y,a,b)};
 function line(x,y,a,b,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
 function circle(x,y,r,ink){c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 function text(s,x,y,size,ink,align='center',font='Consolas,monospace'){
  c.font='600 '+size+'px '+font;c.textAlign=align;c.textBaseline='middle';c.fillStyle=ink;c.fillText(s,x,y)
 }
 function drawMachine(x,y,n){
  c.save();c.translate(x,y);c.scale(z,z);
  const furnace=n==='electric-furnace',ink=furnace?'#fdac64':n.endsWith('3')?'#78ceaf':'#86bade';
  rect(-1.43,-1.43,2.86,2.86,ink,.15);rect(-1.36,-1.36,2.72,2.72,'#1e394b',.12);
  rect(-1.18,-1.18,2.36,2.36,'#315267',.09);rect(-1.02,-1.02,2.04,2.04,'#102832',.07);
  if(z>4){
   for(const u of [-1,1])for(const v of [-1,1])circle(1.19*u,1.19*v,.068,ink);
   if(furnace){
    for(let i=-1;i<=1;i++)rect(-.67,i*.39-.09,1.34,.18,ink,.08)
   }else{
    for(let i=0;i<8;i++){c.rotate(Math.PI/4);rect(-.115,-.76,.23,.25,ink,.025)}
    circle(0,0,.62,ink);circle(0,0,.41,'#1c3541');circle(0,0,.23,ink)
   }
  }
  c.restore()
 }
 function draw(){
  pending=false; c.clearRect(0,0,w,h);
  if(!plan||!w)return;
  let step=1;
  while(z*step<9)step*=2;
  for(const u of [step,step*5]){
   c.beginPath();c.strokeStyle=u===step?'#192e3c':'#233d4d';c.lineWidth=1;
   for(let i=Math.floor((cx-w/2/z)/u)*u;i<cx+w/2/z;i+=u){let a=Math.round(sx(i))+.5;c.moveTo(a,0);c.lineTo(a,h)}
   for(let i=Math.floor((cy-h/2/z)/u)*u;i<cy+h/2/z;i+=u){let a=Math.round(sy(i))+.5;c.moveTo(0,a);c.lineTo(w,a)}
   c.stroke()
  }
  const outs=new Set(plan.ports.filter(a=>a.kind==='out').map(a=>a.y));
  for(const e of plan.entities){
   const n=e.name,x=sx(e.position.x),y=sy(e.position.y);
   if(x<-2*z||x>w+2*z||y<-2*z||y>h+2*z)continue;
   if(n.endsWith('belt')){
    const o=outs.has(Math.floor(e.position.y)),ink=o?'#81e3c0':'#efb05b';
    rect(x-z*.5,y-z*.42,z+.3,z*.84,o?'#224b49':'#45382e');
    if(z>3){
     line(x-.5*z,y-.42*z,x+.5*z,y-.42*z,ink,.8);line(x-.5*z,y+.42*z,x+.5*z,y+.42*z,ink,.8);
     line(x-.15*z,y-z*.21,x+.115*z,y,ink,Math.max(1,z*.09));line(x-.15*z,y+z*.21,x+.115*z,y,ink,Math.max(1,z*.09))
    }
   }else if(n.endsWith('inserter')){
    const ink=n==='fast-inserter'?'#a8d8f1':'#ff8c79',d=e.direction===8?-1:1;
    circle(x,y,.27*z,ink);circle(x,y,.145*z,'#152531');line(x,y-z*.1*d,x,y+z*.36*d,ink,z*.105);
    line(x-z*.18,y+z*.22*d,x,y+z*.41*d,ink,z*.1);line(x+z*.18,y+z*.22*d,x,y+z*.41*d,ink,z*.1)
   }else if(n.endsWith('pole')){
    rect(x-z*.24,y-z*.24,z*.48,z*.48,'#acd1ff',.08*z);
    rect(x-z*.12,y-z*.12,z*.24,z*.24,'#203750')
   }else drawMachine(x,y,n)
  }
  if(z>2)for(const [i,,j] of plan.wires){
   const a=plan.entities[i-1].position,b=plan.entities[j-1].position;
   c.strokeStyle='#a6cfff7a';c.lineWidth=1;c.beginPath();c.moveTo(sx(a.x),sy(a.y));
   c.quadraticCurveTo(sx((a.x+b.x)/2)+.35*z,sy((a.y+b.y)/2)+.4*z,sx(b.x),sy(b.y));c.stroke()
  }
  const labelSize=Math.min(11,Math.max(8,z*.65));
  const inputs=plan.ports.filter(a=>a.kind==='in'),n=inputs.length/plan.rows;
  for(const [i,p] of inputs.entries()){
   const x=sx(p.x)-14,y=sy(p.y+.5);
   if(z<8&&i%n)continue;
   const radius=Math.max(3,Math.min(z*.425,9));circle(x,y,radius,'#ffc266');
   if(z>9)text(i%n+1,x,y+.4,labelSize,'#292016')
  }
  for(const p of plan.ports.filter(a=>a.kind==='out')){
   const x=sx(p.x+1)+8,y=sy(p.y+.5);
   line(x,y,x+12,y,'#83e2c3',2);line(x+12,y,x+7,y-5,'#83e2c3',2);line(x+12,y,x+7,y+5,'#83e2c3',2)
  }
  scale.textContent=plan.bounds[2]+' × '+plan.bounds[3]+' 칸'
 }
 function repaint(){if(!pending){pending=true;requestAnimationFrame(draw)}}
 function fit(){
  if(!plan)return;
  const [, ,a,b]=plan.bounds;
  z=Math.max(.05,Math.min(46,(w-82)/a,(h-91)/b));
  cx=a/2;cy=b/2+10/z;repaint()
 }
 function resize(){
  w=parent.clientWidth;h=parent.clientHeight;
  const s=Math.min(2,devicePixelRatio||1);
  canvas.width=w*s;canvas.height=h*s;c.setTransform(s,0,0,s,0,0);fit()
 }
 function zoom(r,x=w/2,y=h/2){
  const next=Math.max(.08,Math.min(z*r,84));cx+=(x-w/2)*(1/z-1/next);cy+=(y-h/2)*(1/z-1/next);z=next;repaint()
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,cx,cy];canvas.classList.add('drag')};
 canvas.onpointermove=e=>{if(drag){cx=drag[2]+(drag[0]-e.clientX)/z;cy=drag[3]+(drag[1]-e.clientY)/z;repaint()}};
 canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;canvas.classList.remove('drag')};
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.003),e.offsetX,e.offsetY)},{passive:false});
 document.getElementById('in').onclick=()=>zoom(1.35);document.getElementById('out').onclick=()=>zoom(1/1.35);document.getElementById('fit').onclick=fit;
 new ResizeObserver(resize).observe(parent);resize();
 return {show(p){plan=p;fit();repaint()}}
}
