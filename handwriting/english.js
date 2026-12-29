// 기존 폰트에 영어 추가 (하루 완성 전용). 모든 처리는 이 브라우저 안에서만 해요.
// Uses the page's unpack, readPage, registration, hasEnglishMark and engSheet,
// and runs the unchanged #engine source in a separate worker.
(()=>{
'use strict'

// Serialized into the worker after the engine. Only engine globals are visible here.
function englishWorker(){
 const TAGS=['OS/2','cmap','glyf','head','hhea','hmtx','loca','maxp','name','post']
 const LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
 const isLetter=cp=>cp>=65&&cp<=90||cp>=97&&cp<=122
 const FOREIGN='손글씨 공방에서 만든 TTF가 아니거나 손상·변환된 파일이에요. 이 앱에서 내려받은 원본 TTF를 넣어 주세요.'
 const check=ok=>{if(!ok)throw Error(FOREIGN)}
 const padded=n=>(n+3)&~3
 const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength)
 function sum(v,start,len){let s=0;for(let i=start;i<start+len;i+=4)s=(s+v.getUint32(i))>>>0;return s}

 // Accept exactly the layout written by buildFont, so appending is lossless.
 function parse(bytes,merged=false){
  check(bytes.length>172&&bytes.length%4===0)
  const file=view(bytes),t={},d={}
  check(file.getUint32(0)===0x10000&&file.getUint16(4)===10)
  let at=172
  TAGS.forEach((tag,i)=>{
   const p=12+16*i,o=file.getUint32(p+8),len=file.getUint32(p+12)
   check(String.fromCharCode(...bytes.subarray(p,p+4))===tag&&o===at&&o+padded(len)<=bytes.length)
   t[tag]=bytes.subarray(o,o+len);d[tag]=view(t[tag])
   // The head checksum is defined with checkSumAdjustment set to zero.
   const actual=sum(file,o,padded(len))-(tag==='head'?file.getUint32(o+8):0)
   check(actual>>>0===file.getUint32(p+4))
   at=o+padded(len)
  })
  check(at===bytes.length)
  const {head,hhea,maxp,loca,cmap,name}=d,glyf=d.glyf,n=maxp.getUint16(4)
  check(t.head.length===54&&head.getUint32(12)===0x5f0f3cf5&&head.getUint16(18)===1000&&head.getUint16(50)===1&&head.getUint16(52)===0)
  check(t.hhea.length===36&&hhea.getUint16(34)===n&&t.hmtx.length===4*n)
  check(t.maxp.length===32&&maxp.getUint32(0)===0x10000&&maxp.getUint16(26)===0)
  check(t['OS/2'].length===96&&t.post.length===32&&d.post.getUint32(0)===0x30000)
  check(n>11172&&t.loca.length===4*(n+1)&&loca.getUint32(0)===0&&loca.getUint32(4*n)===t.glyf.length)

  const names={}
  check(name.getUint16(0)===0)
  for(let i=0,store=name.getUint16(4);i<name.getUint16(2);i++){
   const p=6+12*i;let s=''
   if(name.getUint16(p)!==3)continue
   for(let j=0;j<name.getUint16(p+8);j+=2)s+=String.fromCharCode(name.getUint16(store+name.getUint16(p+10)+j))
   names[name.getUint16(p+6)]=s
  }
  check(names[1]&&/^Ink\d+$/.test(names[3]||'')&&names[6]===names[3]+'-Regular')

  check(cmap.getUint16(2)===1&&cmap.getUint16(4)===3&&cmap.getUint16(6)===1&&cmap.getUint32(8)===12&&cmap.getUint16(12)===4)
  const m=cmap.getUint16(18)/2,pairs=[]
  check(t.cmap.length===28+8*m&&cmap.getUint16(14)===16+8*m)
  for(let i=0;i<m;i++){
   const end=cmap.getUint16(26+2*i),start=cmap.getUint16(28+2*m+2*i),delta=cmap.getUint16(28+4*m+2*i)
   check(cmap.getUint16(28+6*m+2*i)===0&&start<=end)
   if(i===m-1){check(start===65535);break}
   for(let cp=start;cp<=end;cp++)pairs.push([cp,cp+delta&65535])
   check(pairs.length<n)
  }
  check(pairs.length===n-1&&pairs.every(([cp,id],i)=>id>0&&id<n&&(!i||cp>=pairs[i-1][0])))
  const ids=new Map(pairs)
  for(let cp=44032;cp<=55203;cp++)check(ids.has(cp))
  if(!merged){
   if(pairs.some(([cp])=>isLetter(cp)))throw Error('이미 영어가 들어 있는 폰트예요. 영어를 넣기 전의 원본 TTF를 넣어 주세요.')
   check(pairs.every(([,id],i)=>id===i+1))
  }

  // Simple outlines only: on-curve points, 16-bit deltas and no instructions.
  for(let id=0;id<n;id++){
   const o=loca.getUint32(4*id),len=loca.getUint32(4*id+4)-o
   if(!len){check(id===ids.get(32));continue}
   check(len>=20&&o+len<=t.glyf.length)
   const nc=glyf.getInt16(o);check(nc>0&&12+2*nc<len)
   let last=-1
   for(let i=0;i<nc;i++){const end=glyf.getUint16(o+10+2*i);check(end>last);last=end}
   const flags=o+12+2*nc
   check(glyf.getUint16(flags-2)===0&&padded(12+2*nc+5*(last+1))===len)
   for(let i=0;i<=last;i++)check(t.glyf[flags+i]===1)
  }
  return {t,d,n,pairs,ids,family:names[1]}
 }

 // Recover the stroke weight that natural() used, so the new letters match the old ones.
 function strokeTarget({d,ids}){
  const list=[]
  for(let cp=44032;cp<=55203;cp+=37){
   const g=d.glyf,o=d.loca.getUint32(4*ids.get(cp)),nc=g.getInt16(o),np=g.getUint16(o+8+2*nc)+1
   const px=o+12+2*nc+np,py=px+2*np
   let x=0,y=0,k=0,area=0,edge=0
   for(let c=0;c<nc;c++){
    const end=g.getUint16(o+10+2*c),ring=[]
    for(;k<=end;k++){x+=g.getInt16(px+2*k);y+=g.getInt16(py+2*k);ring.push([x,y])}
    ring.forEach(([u,v],i)=>{const [s,w]=ring[(i+1)%ring.length];area+=u*w-s*v;edge+=abs(s-u)+abs(w-v)})
   }
   if(edge)list.push(abs(area)/edge/8.43)
  }
  return list.sort((a,b)=>a-b)[Math.floor(list.length/2)]||0
 }

 // Same baseline, x-height and descender fitting as the Latin block in natural().
 function letterGlyph(c,a,target){
  const low='gpqy'.includes(c)?-200:c==='j'?-190:c==='Q'?-40:0
  const top='bdfhkl'.includes(c)?760:'ij'.includes(c)?690:c==='t'?650:c>='a'?510:730
  const k=min((top-low)/a.h,('MWmw'.includes(c)?850:640)/a.w),w=max(40,a.w*k),h=a.h*k
  let rings=vector(resize(a,2*max(1,R(w/8.43)),2*max(1,R(h/8.43)),1.4,target))
  if(!rings.length)rings=vector(a)
  rings=rings.map(r=>r.map(([u,z])=>[R(60+w*u),R(low+h-h*z)])).filter(r=>r.length>2)
  return rings.length?[c.charCodeAt(0),R(w+120),rings]:null
 }

 function cmapTable(pairs){
  const seg=[]
  for(const [cp,id] of pairs){
   const delta=(id-cp)&65535,last=seg.at(-1)
   if(last&&last[1]+1===cp&&last[2]===delta)last[1]++;else seg.push([cp,cp,delta])
  }
  seg.push([65535,65535,1])
  const m=seg.length,p=Math.floor(Math.log2(m)),out=new Uint8Array(28+8*m),v=view(out)
  const words=[0,1,3,1,0,12,4,16+8*m,0,2*m,2<<p,p,2*m-(2<<p),...seg.map(s=>s[1]),0,...seg.map(s=>s[0]),...seg.map(s=>s[2])]
  words.forEach((n,i)=>v.setUint16(2*i,n))
  return out
 }

 function assemble(t){
  const out=new Uint8Array(172+TAGS.reduce((n,k)=>n+padded(t[k].length),0)),v=view(out)
  out.set([0,1,0,0,0,10,0,128,0,3,0,32])
  let o=172,adjust=0
  TAGS.forEach((tag,i)=>{
   const p=12+16*i,a=t[tag]
   out.set(a,o);for(let j=0;j<4;j++)out[p+j]=tag.charCodeAt(j)
   if(tag==='head'){adjust=o+8;v.setUint32(adjust,0)}
   v.setUint32(p+4,sum(v,o,padded(a.length)));v.setUint32(p+8,o);v.setUint32(p+12,a.length)
   o+=padded(a.length)
  })
  v.setUint32(adjust,(0xb1b0afba-sum(v,0,out.length))>>>0)
  return out
 }

 function join(a,b){const out=new Uint8Array(a.length+b.length);out.set(a);out.set(b,a.length);return out}

 function merge(old,name,letters){
  // buildFont writes .notdef and space first. Drop both and keep the letters.
  const latin=buildFont(name,[[0,900,[[[100,0],[100,700],[800,700],[800,0]]]],[32,400,[]],...letters])
  const file=view(latin),t={},d={},skip=2,count=letters.length,n=old.n+count
  TAGS.forEach((tag,i)=>{const o=file.getUint32(20+16*i);t[tag]=latin.subarray(o,o+file.getUint32(24+16*i));d[tag]=view(t[tag])})
  if(n>65535)throw Error('글자 수가 너무 많아 영어를 더할 수 없어요.')

  const from=d.loca.getUint32(4*skip),base=old.t.glyf.length
  const loca=join(old.t.loca,new Uint8Array(4*count)),lv=view(loca)
  for(let i=1;i<=count;i++)lv.setUint32(4*(old.n+i),base+d.loca.getUint32(4*(skip+i))-from)

  const maxp=old.t.maxp.slice(),mv=view(maxp)
  mv.setUint16(4,n);for(const i of [6,8])mv.setUint16(i,max(mv.getUint16(i),d.maxp.getUint16(i)))
  const head=old.t.head.slice(),hv=view(head)
  for(const [i,pick] of [[36,min],[38,min],[40,max],[42,max]])hv.setInt16(i,pick(hv.getInt16(i),d.head.getInt16(i)))
  const hhea=old.t.hhea.slice(),ev=view(hhea)
  ev.setUint16(10,max(ev.getUint16(10),d.hhea.getUint16(10)))
  for(const [i,pick] of [[12,min],[14,min],[16,max]])ev.setInt16(i,pick(ev.getInt16(i),d.hhea.getInt16(i)))
  ev.setUint16(34,n)
  const os2=old.t['OS/2'].slice();os2[45]|=1 // Basic Latin

  // letters was sorted by code point inside this function's caller.
  const pairs=[...old.pairs,...letters.map(([cp],i)=>[cp,old.n+i])].sort((a,b)=>a[0]-b[0])
  const out=assemble({
   'OS/2':os2,cmap:cmapTable(pairs),glyf:join(old.t.glyf,t.glyf.subarray(from)),head,hhea,
   hmtx:join(old.t.hmtx,t.hmtx.subarray(4*skip)),loca,maxp,name:t.name,post:old.t.post
  })

  // Read the result back and compare every original outline, offset and width byte.
  let same=true
  try{
   const next=parse(out,true)
   for(const tag of ['glyf','hmtx','loca'])for(let i=0;same&&i<old.t[tag].length;i++)same=old.t[tag][i]===next.t[tag][i]
   same=same&&next.n===n&&old.pairs.every(([cp,id])=>next.ids.get(cp)===old.ids.get(cp)&&id<old.n)&&letters.every(([cp],i)=>next.ids.get(cp)===old.n+i)
  }catch{same=false}
  if(!same)throw Error('합친 폰트를 검사하지 못해 저장하지 않았어요. 원본 파일은 그대로예요.')
  return out
 }

 self.onmessage=async e=>{
  try{
   const {op,font,blob,turn,name}=e.data
   let old
   try{old=parse(new Uint8Array(await font.arrayBuffer()))}
   catch(err){throw err instanceof RangeError?Error(FOREIGN):err}
   if(op==='check'){postMessage({family:old.family});return}
   const page=await readPage(blob,turn),cells=scan(page,5);page.width=1
   const target=strokeTarget(old),letters=[]
   for(const [c,a] of cells){const g=letterGlyph(c,a,target);if(g)letters.push(g)}
   if(!letters.length)throw Error('영어 칸에서 손글씨를 찾지 못했어요. 글자를 쓴 영어 활동지를 넣어 주세요.')
   letters.sort((a,b)=>a[0]-b[0])
   const found=new Set(letters.map(g=>String.fromCharCode(g[0])))
   const bytes=merge(old,name,letters)
   postMessage({bytes,missing:[...LETTERS].filter(c=>!found.has(c))},[bytes.buffer])
  }catch(err){postMessage({error:err.message||'폰트를 만들지 못했어요.'})}
 }
}

const el=id=>document.getElementById('eng-'+id)
const fontInput=el('font'),scanInput=el('scan'),nameInput=el('name'),make=el('make'),save=el('save')
let font=null,sheet=null,fontTurn=0,scanTurn=0,version=0,job=null,face=null,suggested=''

function run(data){
 const url=URL.createObjectURL(new Blob([
  document.querySelector('#engine').textContent,'\nsheets[5]=',JSON.stringify(engSheet),'\n;(',englishWorker.toString(),')()'
 ],{type:'text/javascript'}))
 const worker=new Worker(url);URL.revokeObjectURL(url)
 const promise=new Promise((resolve,reject)=>{
  worker.onmessage=({data})=>{worker.terminate();data.error?reject(Error(data.error)):resolve(data)}
  worker.onerror=e=>{worker.terminate();reject(Error(e.message||'최신 크롬 또는 엣지에서 다시 열어 주세요.'))}
 })
 worker.postMessage(data)
 return {worker,promise}
}
function update(){
 make.disabled=!job&&!(font&&sheet)
 make.textContent=job?'만들기 취소':'영어를 더한 새 폰트 만들기　→'
}
// Any changed input makes the previous result stale.
function reset(){
 version++;job?.worker.terminate();job=null
 el('result').hidden=true;el('error').textContent=el('status').textContent=''
 if(save.href)URL.revokeObjectURL(save.href);save.removeAttribute('href')
 if(face)document.fonts.delete(face);face=null
 update()
}
function state(id,text,bad=false){const box=el(id+'-state');box.textContent=text;box.classList.toggle('bad',bad)}

fontInput.onchange=async()=>{
 const file=fontInput.files[0],turn=++fontTurn
 font=null;reset()
 if(!file){state('font','');return}
 state('font','폰트를 확인하고 있어요…')
 try{
  if(!/\.ttf$/i.test(file.name))throw Error('.ttf 파일을 넣어 주세요.')
  if(file.size>32*1024*1024)throw Error('32MB 이내의 TTF를 넣어 주세요.')
  const {family}=await run({op:'check',font:file}).promise
  if(turn!==fontTurn)return
  font={file,family};state('font','✓ '+family+' · 영어를 더할 수 있어요.')
  if(!nameInput.value.trim()||nameInput.value===suggested)nameInput.value=suggested=family.slice(0,28)+' 영어'
 }catch(e){if(turn===fontTurn)state('font',e.message,true)}
 update()
}

async function locate(file){
 if(!/\.(pdf|jpe?g|png)$/i.test(file.name))throw Error('PDF, JPG 또는 PNG를 넣어 주세요.')
 if(file.size>100*1024*1024)throw Error('100MB 이내의 스캔을 넣어 주세요.')
 const pages=await unpack(file)
 if(pages.length!==1)throw Error('영어 활동지 한 장만 들어 있는 파일을 넣어 주세요.')
 const blob=pages[0],pic=await createImageBitmap(blob).catch(()=>{throw Error('이미지를 열지 못했어요. 다른 파일로 다시 시도해 주세요.')})
 const turns=pic.width>pic.height?[1,0]:[0,1];pic.close()
 let marked=false
 for(const turn of turns){
  const page=await readPage(blob,turn)
  try{
   let info
   try{info=registration(page,0)}catch{continue}
   marked=true
   const upright=hasEnglishMark(info)
   if(!upright&&!hasEnglishMark(info,true))continue
   const c=document.createElement('canvas');c.width=260;c.height=368
   const g=c.getContext('2d')
   if(!upright){g.translate(c.width,c.height);g.rotate(Math.PI)}
   g.drawImage(page,0,0,c.width,c.height)
   return {blob,turn:upright?turn:turn+2,thumb:c.toDataURL('image/jpeg',.85)}
  }finally{page.width=1}
 }
 throw Error(marked?'영어 활동지가 아니에요. 위아래 검은 띠가 있는 영어 활동지를 넣어 주세요.':'검은 네모를 찾지 못했어요. 영어 활동지의 모서리 네모가 세 개 이상 보이게 다시 스캔해 주세요.')
}
scanInput.onchange=async()=>{
 const file=scanInput.files[0],turn=++scanTurn
 sheet=null;reset();el('thumb').hidden=true
 if(!file){state('scan','');return}
 state('scan','영어 활동지를 확인하고 있어요…')
 try{
  const found=await locate(file)
  if(turn!==scanTurn)return
  sheet=found;state('scan','✓ 영어 활동지를 확인했어요.')
  el('thumb').src=found.thumb;el('thumb').hidden=false
 }catch(e){if(turn===scanTurn)state('scan',e.message,true)}
 update()
}
nameInput.oninput=reset

make.onclick=async()=>{
 if(job){reset();return}
 if(!font||!sheet)return
 reset()
 const v=version,name=nameInput.value.trim().normalize('NFC')
 if(!/^[가-힣ㄱ-ㅣa-zA-Z0-9 _-]{1,31}$/.test(name)||/^(con|nul|aux|prn|com\d|lpt\d)$/i.test(name)){el('error').textContent='이름은 한글, 영문, 숫자, 띄어쓰기, - 또는 _ 로 31자 이내로 적어 주세요.';return}
 if(name.toLowerCase()===font.family.normalize('NFC').toLowerCase()){el('error').textContent='원본과 구분되도록 새 이름을 적어 주세요.';return}
 el('status').textContent='영어 손글씨를 읽어 폰트에 더하고 있어요…'
 try{
  job=run({op:'merge',font:font.file,blob:sheet.blob,turn:sheet.turn,name});update()
  const {bytes,missing}=await job.promise
  if(v!==version)return
  const family='EnglishPreview'+v,next=await new FontFace(family,bytes.buffer).load()
  if(v!==version)return
  document.fonts.add(next);face=next
  el('example').style.fontFamily=family+', sans-serif'
  save.href=URL.createObjectURL(new Blob([bytes],{type:'font/ttf'}));save.download=name+'.ttf'
  el('missing').textContent=missing.length?'영어 '+(52-missing.length)+'/52자 반영 · 빠진 글자: '+missing.join(', ')+' — 미리보기에서 이 글자는 다른 글꼴로 보여요. 채우려면 활동지에 더 쓰고 원본 TTF로 다시 만들어 주세요.':'영어 52/52자를 모두 반영했어요.'
  el('missing').classList.toggle('bad',!!missing.length)
  job=null;el('status').textContent=name+' 완성 · 기존 글자는 그대로예요.'
  el('result').hidden=false;update()
 }catch(e){
  if(v!==version)return
  reset();el('error').textContent=e.message
 }
}
el('example').value='우리 학교 친구들, 오늘도 힘내요!\n'+engLine
update()
// A browser may restore the chosen files after a reload.
if(fontInput.files.length)fontInput.onchange()
if(scanInput.files.length)scanInput.onchange()
})()
