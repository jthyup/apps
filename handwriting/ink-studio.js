// All work, including typesetting and exporting, stays in the current browser.
window.InkStudio=(()=>{
'use strict'
const tools={
 letter:['편지','편지 쓰기','M3 5h18v14H3z M3 6l9 7 9-7M3 19l6-8m12 8-6-8'],
 poem:['동시집','나만의 동시집','M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9h4m-4 4h3m7-4h4m-4 4h3'],
 label:['이름 스티커','이름 스티커','M3 5Q3 3 5 3h14q2 0 2 2v10l-6 6H5q-2 0-2-2zM15 21v-6h6M7 9h10M7 13h4'],
 wall:['배경화면','배경화면 만들기','M5 4q0-2 2-2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2zM6 15l5-6 3 4 2-2 3 4M10 19h4'],
 card:['축하 카드','축하 카드','M2 9h20v4H2zM4 13v8h16v-8M12 9v12M12 9C1 9 5-2 10 5ZM12 9c11 0 7-11 2-4Z'],
 calendar:['달력','사진 달력','M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M7 14h1m4 0h1m4 0h1M7 17h1m4 0h1'],
 rolling:['롤링페이퍼','롤링페이퍼','M2 5h15v10H8l-5 4v-4H2zM20 9h2v10h-2v3l-4-3h-5M6 9h7M6 12h3'],
 png:['투명 PNG','손글씨 이미지','M4 3h5m6 0h5m1 1v5m0 6v5m-1 1h-5m-6 0H4m-1-1v-5M3 9V4M7 16l2-4 7-7 3 3-7 7z'],
 book:['학급 문집','학급 문집','M6 3h14v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM3 18q0-3 3-3h14M8 3v12M12 7h5m-5 4h3']
}
const fallback='"Malgun Gothic","Apple SD Gothic Neo",sans-serif'
const names={letter:'편지',poem:'동시집',label:'이름 스티커',wall:'배경화면',card:'축하 카드',calendar:'달력',rolling:'롤링페이퍼',png:'손글씨',book:'학급 문집'}
const sample={
 letter:{title:'미래의 나에게',to:'열 해 뒤의 나',body:'안녕, 잘 지내고 있어?\n\n나는 요즘 쉬는 시간마다 운동장을 달려.\n어제는 처음으로 줄넘기를 스무 번이나 했어.\n\n지금 너는 어떤 일을 제일 좋아하니?',author:'오늘의 나'},
 label:{title:'김하늘',body:'3학년 4반',label:'24',count:24,start:1},
 wall:{title:'오늘의 약속',body:'나답게, 천천히',format:'phone'},
 card:{occasion:'birthday',title:'생일 축하해!',to:'소중한 친구에게',body:'너와 함께 웃는 날이 참 많아.\n오늘은 네가 제일 많이 웃는 날이길!',author:'짝꿍이'},
 calendar:{title:'우리 반의 한 해',year:new Date().getFullYear(),month:new Date().getMonth()+1,body:'이번 달에는 어떤 일이 기다릴까?'},
 png:{body:'오늘도 수고했어 ♡'},
 rolling:{title:'함께해서 즐거웠어',to:'우리 반 친구에게'},
 book:{title:'우리들의 작은 이야기',author:'3학년 4반'},
 poem:{title:'나의 동시집'}
}
const example={poem:{title:'우산',author:'김하늘',body:'톡 톡 토독\n빗방울이 연주를 한다\n\n엄마랑 나란히\n작은 지붕을 쓰고\n음악회를 걸어간다'},rolling:{author:'김하늘',body:'내가 넘어졌을 때 가장 먼저 달려와 줘서 고마워!'},book:{author:'김하늘',title:'운동장 한 바퀴',body:'오늘은 친구와 운동장을 한 바퀴 걸었다. 어제는 못 보던 작은 꽃이 축구 골대 옆에 피어 있었다.\n\n내일은 돋보기를 가져와야겠다.'}}
const cardWords={birthday:['생일 축하해!','너와 함께 웃는 날이 참 많아.\n오늘은 네가 제일 많이 웃는 날이길!','소중한 친구에게','짝꿍이'],parents:['사랑하고 감사해요','꼭 안아 주실 때마다 마음이 따뜻해져요.\n오늘은 제가 먼저 안아 드릴게요.','부모님께','사랑을 담아'],christmas:['메리 크리스마스','반짝이는 불빛처럼 환하게 웃는\n따뜻한 겨울 보내세요!','',''],general:['고마운 마음을 담아','오늘도 네 덕분에 힘이 났어.\n고마워!','','']}
const escaping={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>escaping[c])
const safe=s=>s.replace(/[\\/:*?"<>|\x00-\x1f]/g,'').trim().slice(0,50)||'손글씨'
const option=(v,t,sel)=>'<option value="'+esc(v)+'"'+(String(v)===String(sel)?' selected':'')+'>'+esc(t)+'</option>'
const tick=()=>new Promise(r=>setTimeout(r,0))
const imageBlob=(canvas,mime)=>new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('이미지 저장에 실패했어요. 사진이나 글씨 크기를 줄여 보세요.')),mime,.96))
function paint(page,maxSide=Infinity){
 const c=document.createElement('canvas')
 const scale=Math.min(1,maxSide/Math.max(page.width,page.height))
 c.width=Math.round(page.width*scale);c.height=Math.round(page.height*scale)
 const g=c.getContext('2d');g.scale(scale,scale);page.draw(g)
 return c
}
// Rasterize one page at a time. Match physical dimensions even with printer scaling off.
async function pdf(pages,card,progress){
 const objs=[null],add=x=>(objs.push(new Blob([x])),objs.length-1)
 const stream=(body,opts='')=>new Blob(['<< '+opts+' /Length '+body.size+' >>\nstream\n',body,'\nendstream'])
 add('<< /Type /Catalog /Pages 2 0 R >>');add('')
 const refs=[],[pw,ph]=(card?[148,105]:[210,297]).map(n=>(n*72/25.4).toFixed(4))
 for(const page of pages){
  progress(refs.length+1);await tick()
  const c=paint(page),file=await imageBlob(c,'image/jpeg')
  const img=add(stream(file,'/Type /XObject /Subtype /Image /Width '+c.width+' /Height '+c.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode'))
  c.width=c.height=1
  const draw=add(stream(new Blob(['q '+pw+' 0 0 '+ph+' 0 0 cm /I Do Q\n'])))
  refs.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /Resources << /XObject << /I '+img+' 0 R >> >> /Contents '+draw+' 0 R >>'))
 }
 objs[2]=new Blob(['<< /Type /Pages /Count '+refs.length+' /Kids ['+refs.map(i=>i+' 0 R').join(' ')+'] >>'])
 const parts=['%PDF-1.4\n'];let pos=9,table='0000000000 65535 f \n'
 for(let i=1;i<objs.length;i++){
  table+=String(pos).padStart(10,'0')+' 00000 n \n'
  const row=new Blob([i+' 0 obj\n',objs[i],'\nendobj\n'])
  parts.push(row);pos+=row.size
 }
 parts.push('xref\n0 '+objs.length+'\n'+table+'trailer\n<< /Size '+objs.length+' /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF\n')
 return new Blob(parts,{type:'application/pdf'})
}
// Class project ZIPs are stored, not deflated. Read only the selected font.
async function filesIn(file){
 if(!/\.zip$/i.test(file.name))return [file]
 const items=[];let p=0
 while(p+30<file.size){
  const hdr=new DataView(await file.slice(p,p+30).arrayBuffer())
  if(hdr.getUint32(0,true)!==0x04034b50)break
  const v=i=>hdr.getUint16(i,true),size=hdr.getUint32(18,true)
  const start=p+30+v(26)+v(28),end=start+size
  if((v(6)&9)||v(8)||end>file.size||items.length>=80)throw Error('공방에서 받은 원본 ZIP을 선택하거나 압축을 풀고 글꼴만 열어 주세요.')
  const name=(await file.slice(p+30,p+30+v(26)).text()).split('/').pop()
  if(/\.(ttf|otf)$/i.test(name))items.push(new File([file.slice(start,end)],name))
  p=end
 }
 if(!items.length)throw Error('ZIP 안에서 공방 글꼴을 찾지 못했어요.')
 return items
}
async function photoFile(file){
 if(!file||file.size>32*1024*1024||!/^image\/(png|jpeg|webp|gif|bmp)$/i.test(file.type))throw Error('32MB 이하의 JPG, PNG, GIF, BMP, WebP 그림을 선택해 주세요.')
 const pic=await createImageBitmap(file).catch(()=>{throw Error('사진을 읽지 못했어요.')})
 const scale=Math.min(1,2048/Math.max(pic.width,pic.height)),c=document.createElement('canvas')
 c.width=Math.max(1,Math.round(pic.width*scale));c.height=Math.max(1,Math.round(pic.height*scale))
 c.getContext('2d').drawImage(pic,0,0,c.width,c.height);pic.close()
 const img=new Image();img.src=c.toDataURL(file.type==='image/png'?'image/png':'image/jpeg',.92)
 await img.decode();return img
}
function mount(root,{roster,saveAs}){
 const q=s=>root.querySelector(s)
 const fonts=new Map([['',{name:'기본 글꼴',family:fallback}]])
 let nextFont=0,activeFont='',generated='',type='letter',pages=[],page=0,timer,renderID=0,saving=false,dirty=false,large=false
 const models={},changed=new Set()
 const state=()=>models[type],entry=()=>state().entries[state().index]
 const group=()=>type==='rolling'||type==='book',multi=()=>!!example[type]
 const blank=()=>({author:'',title:'',body:'',fontId:'',photo:null})
 const copy=()=>({...sample[type],align:['letter','poem'].includes(type)?'left':'center',theme:'mint',color:'#203d35',size:100,photo:null,index:0,entries:multi()?[{...blank(),...example[type],sample:true}]:[],sheet:{cols:3,rows:8,w:70,h:37,left:0,top:.5,gapX:0,gapY:0}})
 root.innerHTML='<div class="flex lead spread"><h1>내 글씨로 만드는 <em>작품</em></h1><div class="fontbar"><select id="inkFont" aria-label="기본 작품 글꼴"></select><button id="inkLoad">글꼴 열기</button><button id="inkClass">학급 글꼴 연결</button><input type="file" id="inkFiles" accept=".ttf,.otf,.zip" multiple hidden></div></div>'+
 '<div id="inkInfo" role="status" class="info"></div>'+
 '<div class="tools" role="group" aria-label="작품 종류">'+Object.entries(tools).map(([k,[t,,path]])=>'<button data-tool="'+k+'" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor"><path d="'+path+'"/></svg>'+t+'</button>').join('')+'</div>'+
 '<div class="desk"><div class="box editor"></div><div class="box preview"><div class="flex spread previewbar"><h3>미리보기</h3><div class="pagebar"><button class="quiet" id="inkZoom">확대</button><button id="inkPrev" aria-label="이전 쪽">‹</button><span id="inkPage"></span><button id="inkNext" aria-label="다음 쪽">›</button></div></div><div class="stage"></div><div class="export flex"><button id="inkPNG">PNG 저장</button><button id="inkPDF" class="primary">PDF 저장</button></div><div role="alert"></div><p class="tip"></p></div></div>'+
 '<div class="flex bottomline spread"><small>글과 사진은 이 기기에서만 편집해요. 창을 닫기 전에 작업 파일을 저장하세요.</small><div class="flex"><button id="inkDraft">작업 파일 저장</button><button id="inkRestore">이어서 열기</button><input type="file" id="inkImport" accept=".json" hidden></div></div>'+
 '<dialog id="inkDialog"><div class="flex spread"><h2></h2><button data-close>닫기 ×</button></div><div class="inside"></div></dialog>'
 const editor=q('.editor'),dialog=q('dialog'),msg=q('#inkInfo'),alert=q('[role=alert]'),stage=q('.stage')
 function say(s,bad=false){msg.textContent=s;msg.dataset.danger=bad}
 function error(e){say(e.message||String(e),true)}
 function fontOptions(sel,auto=false){
  return [...fonts].map(([id,f])=>option(id,id?f.name:auto?'작성자에 맞춰 자동 선택':f.name,sel)).join('')
 }
 function list(){q('#inkFont').innerHTML=fontOptions(activeFont)}
 function addFont(name,read,meta={}){
  const key='InkLocal'+(++nextFont)
  fonts.set(key,{name,read,...meta});return key
 }
 async function loadFont(id){
  const f=fonts.get(id)
  if(!f)throw Error('글꼴을 다시 선택해 주세요.')
  if(f.family)return f.family
  if(!f.pending)f.pending=(async()=>{
   const data=await f.read()
   if(!data.byteLength||data.byteLength>48*1024*1024)throw Error('글꼴 한 개의 크기는 48MB까지예요.')
   const face=await new FontFace(id,data).load().catch(()=>{throw Error(f.name+' 글꼴을 읽지 못했어요. 다른 파일을 선택하세요.')})
   document.fonts.add(face);f.family='"'+id+'",'+fallback
   return f.family
  })().finally(()=>{f.pending=null})
  return f.pending
 }
 function match(e){
  if(e.fontId)return e.fontId
  const author=e.author.trim().normalize('NFC')
  if(author){
   const matches=[...fonts].filter(([key,f])=>key&&(f.author===author||f.n&&[f.n+'번',String(f.n)].includes(author)||f.short===author||f.short===author+'체'))
   if(matches.length===1)return matches[0][0]
   if(matches.length>1)return matches.some(([key])=>key===activeFont)?activeFont:null
  }
  return activeFont
 }
 function describe(){
  if(!multi())return
  const el=q('#inkMatched'),id=match(entry())
  if(el)el.textContent=id===null?'같은 이름이 있어요. 글꼴을 지정해 주세요.':'적용 글꼴 · '+fonts.get(id).name
 }
 function select(id){activeFont=id;list();if(multi())editorUI();refresh()}
 async function openFonts(files){
  let first='',n=0
  try{
   for(const file of files)for(const f of await filesIn(file)){
    if(!/\.(ttf|otf)$/i.test(f.name)||f.size>48*1024*1024)throw Error('48MB 이하 TTF, OTF 또는 학급 글꼴 ZIP을 선택해 주세요.')
    const name=f.name.normalize('NFC').replace(/\.(ttf|otf)$/i,''),m=name.match(/^(\d+)_/)
    const key=addFont(f.name.normalize('NFC'),()=>f.arrayBuffer(),{n:m?+m[1]:null,short:name.replace(/^\d+_/,'')})
    first||=key;n++
   }
  }finally{if(n){select(first);say(n+'개 글꼴을 추가했어요. 작성자별 글꼴도 따로 고를 수 있어요.')}}
 }
 q('#inkLoad').onclick=()=>q('#inkFiles').click()
 q('#inkFiles').onchange=e=>{openFonts([...e.target.files]).catch(error);e.target.value=''}
 q('#inkClass').onclick=async()=>{
  try{
   const choices=await roster()
   for(const f of choices){
    const key='class'+f.id+'n'+f.n
    fonts.set(key,{...f,short:f.name,name:f.room+' · '+f.n+'번 '+f.author+' / '+f.name,read:f.load})
   }
   list();if(multi())editorUI();refresh()
   say(choices[0].room+' · '+choices.length+'명 연결 완료. 작성자 이름이나 번호를 입력하면 해당 글꼴로 바뀌어요. 다른 작품은 위에서 글꼴을 골라 주세요.')
  }catch(e){error(e)}
 }
 q('#inkFont').onchange=e=>select(e.target.value)
 function modal(title,html){dialog.querySelector('h2').textContent=title;q('.inside').innerHTML=html;dialog.showModal()}
 q('[data-close]').onclick=()=>dialog.close()
 function guide(){modal('내 글씨 활용하기','<ol><li>하루 완성에서 만든 글꼴은 바로 연결돼요. TTF나 OTF 여러 개 또는 공방의 학급 ZIP도 열 수 있어요.</li><li>학급 프로젝트에서 반을 고른 뒤 학급 글꼴 연결을 누르세요. 1~4일차를 마친 학생부터 선택할 수 있어요.</li><li>동시집, 롤링페이퍼, 문집은 작성자 이름이나 번호로 글꼴을 맞춰요. 동명이인은 각자의 글꼴을 직접 선택하세요.</li><li>여러 쪽은 PDF로, 현재 쪽은 PNG로 저장해요. 글꼴에 없는 문자는 기기의 기본 글꼴을 사용해요.</li><li>작업 파일에는 글과 사진이 들어가요. 다시 열 때 글꼴을 따로 연결하세요. 공용 기기에서는 저장한 파일을 잘 관리해 주세요.</li></ol>')}

 function editorUI(){
  const s=state()
  const val=(k)=>k.startsWith('e.')?entry()[k.slice(2)]:k.startsWith('s.')?s.sheet[k.slice(2)]:s[k]
  const field=(label,k,mode='text',attr='')=>'<label>'+label+'<input class="field" type="'+mode+'" data-key="'+k+'" value="'+esc(val(k))+'" '+attr+'></label>'
  const words=(label,k,rows=4)=>'<label>'+label+'<textarea class="field" data-key="'+k+'" rows="'+rows+'" maxlength="50000">'+esc(val(k))+'</textarea></label>'
  const pick=(label,k,options)=>'<label>'+label+'<select class="field" data-key="'+k+'">'+options.map(([v,t])=>option(v,t,val(k))).join('')+'</select></label>'
  const photo=(obj,key='photo',label='사진·그림 넣기')=>'<div class="photos flex">'+(obj.photo?'<img alt="선택한 그림"><button data-remove="'+key+'">그림 빼기</button>':'')+'<button data-photo="'+key+'">'+(obj.photo?'그림 바꾸기':label)+'</button></div>'
  const row=(l,r)=>'<div class="row2">'+l+r+'</div>'
  let html='<div class="flex spread"><h2>'+tools[type][1]+'</h2><button class="quiet" data-do="reset">처음부터</button></div>'
  if(type==='calendar')html+=row(field('연도','year','number','min="1900" max="2199"'),pick('월','month',Array.from({length:13},(_,m)=>[m,m?m+'월':'1~12월 전체'])))
  if(type==='card')html+=pick('카드 종류','occasion',[['birthday','생일'],['parents','어버이날'],['christmas','크리스마스'],['general','감사·응원']])
  if(type==='wall')html+=pick('화면 크기','format',[['phone','휴대폰 · 1080 × 1920'],['tall','긴 휴대폰 · 1080 × 2400'],['desktop','컴퓨터 · 1920 × 1080']])
  if(type==='label'){
   html+=row(field('이름','title'),field('학년·반 또는 짧은 문구','body'))+
    pick('A4 라벨지 규격','label',[['24','24칸 · 3 × 8 · 70 × 37 mm'],['21','21칸 · 3 × 7 · 63.5 × 38.1 mm'],['14','14칸 · 2 × 7 · 99.1 × 38.1 mm'],['custom','직접 입력 · mm']])
   if(s.label==='custom')for(const [a,b] of [[['가로 칸 수','cols'],['세로 칸 수','rows']],[['한 칸 너비','w'],['한 칸 높이','h']],[['왼쪽 여백','left'],['위 여백','top']],[['가로 간격','gapX'],['세로 간격','gapY']]])html+=row(...[a,b].map(([n,k])=>field(n,'s.'+k,'number','min="0" step="any"')))
   html+=row(field('스티커 수','count','number','min="1"'),field('시작 칸 번호','start','number','min="1"'))
  }else if(type==='png')html+=words('투명 배경에 쓸 글','body')
  else if(multi()){
   if(type==='rolling')html+=row(field('제목','title'),field('받는 사람','to'))
   if(type==='book')html+=row(field('문집 제목','title'),field('학급 이름','author'))+photo(s,'photo','표지 그림 넣기')
   const unit=type==='rolling'?'메시지':'작품'
   html+='<div class="part"><div class="flex spread mini"><h3>'+unit+' '+s.entries.length+(type==='rolling'?'개':'편')+'</h3><div class="flex"><button data-do="paste">표 붙여넣기</button><button class="primary" data-do="add">+ '+unit+' 추가</button></div></div><div class="roster">'+s.entries.map((e,i)=>'<button data-i="'+i+'" aria-pressed="'+(i===s.index)+'">'+(i+1)+'. '+esc(e.sample?'예시':e.author||e.title||unit)+'</button>').join('')+'</div>'
   html+='<div class="flex mini spread"><div class="flex"><button data-do="prev" '+(!s.index?'disabled':'')+'>← 앞으로</button><button data-do="next" '+(s.index===s.entries.length-1?'disabled':'')+'>뒤로 →</button></div><button class="quiet" data-do="del">'+(entry().sample?'예시 비우기':'삭제')+'</button></div>'
   html+=row(field('작성자','e.author'),'<label>작성자 글꼴<select class="field" data-key="e.fontId">'+fontOptions(entry().fontId,true)+'</select></label>')+'<small id="inkMatched"></small>'
   if(type!=='rolling')html+=field(type==='poem'?'동시 제목':'작품 제목','e.title')
   html+=words(type==='rolling'?'친구에게 보내는 말':type==='poem'?'동시':'작품 내용','e.body',type==='rolling'?3:6)
   if(type!=='rolling')html+=photo(entry(),'e.photo')
   html+='</div>'
  }else{
   html+=field('제목','title')
   if(['letter','card'].includes(type))html+=row(field('받는 사람','to'),field('보내는 사람','author'))
   html+=words(type==='calendar'?'이달의 한마디':'내용','body',type==='letter'?6:3)
   if(['calendar','wall'].includes(type))html+=field('서명','author')
   html+=photo(s)
  }
  html+='<div class="part"><h3>꾸미기</h3>'
  if(type!=='png')html+='<div class="choices">'+[['mint','민트','#bce5d5'],['rose','장미','#facad3'],['sky','하늘','#c9e4fa'],['cream','크림','#fae3aa']].map(([v,t,c])=>'<button data-theme="'+v+'" aria-pressed="'+(s.theme===v)+'"><span style="background:'+c+'"></span>'+t+'</button>').join('')+'</div>'
  html+=row(field('글씨 색','color','color'),group()?'':pick('글 정렬','align',[['left','왼쪽'],['center','가운데'],['right','오른쪽']]))+
  '<label>글씨 크기<div class="ruler"><input data-key="size" type="range" min="60" max="160" step="5" value="'+s.size+'"><output>'+s.size+'%</output></div></label></div>'
  editor.innerHTML=html
  for(const img of editor.querySelectorAll('.photos img'))img.src=(img.nextElementSibling.dataset.remove.startsWith('e.')?entry():s).photo.src
  const roster=editor.querySelector('.roster')
  if(roster)roster.scrollLeft=Math.max(0,roster.children[s.index].offsetLeft-roster.children[0].offsetLeft-30)
  describe()
 }
 function updateSlot(){
  const btn=q('.roster button[aria-pressed=true]')
  if(btn)btn.textContent=(state().index+1)+'. '+(entry().author||entry().title||'작성 중')
 }
 function touch(){dirty=true;changed.add(type)}
 function mark(){touch();if(multi()&&entry()?.sample){entry().sample=false;updateSlot()}}
 function mutate(redraw=false){touch();if(redraw)editorUI();refresh(120,multi())}
 editor.oninput=e=>{
  const el=e.target,k=el.dataset.key;if(!k)return
  let s=state(),v=['number','range'].includes(el.type)?Number(el.value):el.value
  if(k==='occasion'){
   const old=cardWords[s.occasion],now=cardWords[v]
   ;['title','body','to','author'].forEach((key,i)=>{if(s[key]===old[i]||!s[key])s[key]=now[i]})
  }
  if(k==='label'){if(+s.label===s.count&&+v)s.count=+v;s.start=1}
  if(k.startsWith('e.')){entry()[k.slice(2)]=v;mark();updateSlot();describe()}
  else if(k.startsWith('s.'))s.sheet[k.slice(2)]=v
  else s[k]=v
  if(k==='size')q('output').textContent=v+'%'
  if(k==='month'||k==='year'||k==='label'||k==='occasion')page=0
  touch();if(['label','occasion'].includes(k))editorUI();refresh(140,k.startsWith('e.'))
 }
 function importTable(){
  const isRoll=type==='rolling'
  modal('표에서 글 가져오기','<p>엑셀이나 구글 시트에서 '+(isRoll?'작성자, 메시지 두 열':'작성자, 제목, 내용 세 열')+'을 복사해 붙여 넣으세요. 머리글은 빼고 한 사람씩 한 줄에 넣어요. 글 안의 줄 바꿈은 \\n으로 적어도 돼요.</p><textarea class="field" rows="7" aria-label="표 붙여넣기" placeholder="'+(isRoll?'김하늘&#9;친구야 고마워':'김하늘&#9;첫눈&#9;하얀 눈이 온다')+'"></textarea><p role="status"></p><button class="primary">한꺼번에 추가</button>')
  q('.inside button').onclick=()=>{
   try{
    const rows=[];let fields=[],cell='',quoted=false
    const data=q('.inside textarea').value.replace(/\r\n?/g,'\n')+'\n'
    for(let i=0;i<data.length;i++){
     const c=data[i]
     if(c==='"'&&(quoted||!cell)){
      if(quoted&&data[i+1]==='"'){cell+='"';i++}else quoted=!quoted
     }else if(!quoted&&(c==='\t'||c==='\n')){
      fields.push(cell.trim().replace(/\\n/g,'\n'));cell=''
      if(c==='\n'){
       if(fields.some(Boolean)){
        if(fields.length!==(isRoll?2:3)||!fields[0]||!fields.at(-1))throw Error((rows.length+1)+'번째 줄의 열 수와 작성자, 내용을 확인하세요.')
        rows.push({...blank(),author:fields[0],title:isRoll?'':fields[1],body:fields.at(-1)})
       }
       fields=[]
      }
     }else cell+=c
    }
    if(quoted||!rows.length)throw Error('표의 따옴표와 입력 내용을 확인해 주세요.')
    const s=state()
    if(rows.length+(entry().sample?0:s.entries.length)>200)throw Error('한 작품에 최대 200개까지 추가할 수 있어요.')
    if(s.entries.length===1&&(entry().sample||(!entry().body&&!entry().author&&!entry().title&&!entry().photo)))s.entries=[]
    s.index=s.entries.length;s.entries.push(...rows);page=0
    dialog.close();mutate(true);say(rows.length+'개의 글을 가져왔어요. 작성자별 글꼴을 확인해 주세요.')
   }catch(e){q('.inside [role=status]').textContent=e.message}
  }
 }
 editor.onclick=async ev=>{
  const b=ev.target.closest('button');if(!b)return
  const s=state(),d=b.dataset,i=s.index
  if(d.theme){s.theme=d.theme;mutate(true);return}
  if(d.i!==undefined){s.index=+d.i;editorUI();if(pages.length){jump();preview()}else refresh(0,true);return}
  if(d.photo||d.remove){
   const obj=(d.photo||d.remove).startsWith('e.')?entry():s
   if(d.remove){obj.photo=null;mutate(true);return}
   const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp,image/gif,image/bmp'
   input.onchange=async()=>{try{obj.photo=await photoFile(input.files[0]);if(obj!==s)obj.sample=false;mutate(true)}catch(e){error(e)}}
   input.click();return
  }
  switch(d.do){
   case 'reset':if(!confirm('현재 작품을 처음 예시로 되돌릴까요?'))return;models[type]=copy();page=0;break
   case 'paste':importTable();return
   case 'add':
    if(s.entries.length>=200)return say('한 작품에 최대 200개까지 추가할 수 있어요.',true)
    if(entry().sample)s.entries.splice(i,1)
    else if(!entry().body.trim()&&!(entry().photo&&type!=='rolling')){say('작성 중인 글을 먼저 입력하세요.',true);q('[data-key="e.body"]').focus();return}
    s.index=s.entries.push(blank())-1;break
   case 'del':
    if(!entry().sample&&(entry().body||entry().author||entry().photo)&&!confirm('선택한 글을 지울까요?'))return
    s.entries.splice(i,1);if(!s.entries.length)s.entries=[blank()]
    s.index=Math.min(i,s.entries.length-1);break
   case 'prev':case 'next':
    s.index+=d.do==='prev'?-1:1
    ;[s.entries[i],s.entries[s.index]]=[s.entries[s.index],s.entries[i]];break
   default:return
  }
  mutate(true)
  if(d.do==='add')q('[data-key="e.author"]').focus()
 }
 function show(k){
  type=k;models[k]??=copy();page=0;large=false;say('')
  for(const b of root.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',b.dataset.tool===k)
  q('#inkPDF').hidden=['wall','png'].includes(k);q('#inkPNG').className=q('#inkPDF').hidden?'primary':''
  q('.preview .tip').textContent=({label:'PDF를 A4 실제 크기(100%)로 인쇄해요. 먼저 빈 종이에 출력해 라벨지의 여백과 대조하세요.',wall:'선택한 해상도 그대로 PNG로 저장해요.',png:'격자무늬는 투명한 부분이에요. 저장한 PNG에는 글씨만 남아요.',card:'가로형 A6 카드예요. PNG로 저장하거나 PDF로 인쇄하세요.',rolling:'작성자가 여러 명이면 페이지를 나눠요. 모든 메시지는 PDF 한 파일에 담겨요.',book:'표지와 차례를 포함해 모든 작품을 PDF 한 권으로 저장해요.'})[k]||'A4로 인쇄할 수 있어요. PNG는 현재 쪽만, PDF는 전체를 저장해요.'
  list();editorUI();refresh(0)
 }
 root.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>show(b.dataset.tool))

 function buttons(){
  const off=!pages.length||saving
  q('#inkPrev').disabled=off||page<=0;q('#inkNext').disabled=off||page>=pages.length-1
  q('#inkPNG').disabled=q('#inkPDF').disabled=q('#inkZoom').disabled=off
 }
 function preview(){
  page=Math.max(0,Math.min(page,pages.length-1))
  const p=pages[page]
  stage.classList.toggle('alpha',type==='png');stage.classList.toggle('zoomed',large)
  const c=paint(p,large?2700:1400);c.setAttribute('aria-label',names[type]+' '+(page+1)+'쪽 미리보기')
  if(large)c.style.width=Math.max(850,stage.clientWidth*1.6)+'px'
  stage.replaceChildren(c);q('#inkZoom').textContent=large?'축소':'확대'
  q('#inkPage').textContent=(page+1)+' / '+pages.length
  q('#inkPNG').textContent=pages.length>1?'현재 쪽 PNG':'PNG 저장'
  q('#inkPDF').textContent=pages.length>1?'전체 PDF 저장':'PDF 저장'
  buttons()
 }
 function jump(){
  const i=state().index
  const target=pages.findIndex(p=>p.entryIndex===i||p.indices?.includes(i))
  if(target>=0)page=target
 }
 function refresh(wait=140,focus=false){
  const id=++renderID
  clearTimeout(timer);pages=[];buttons();alert.textContent=''
  q('#inkPage').textContent='준비 중'
  timer=setTimeout(async()=>{
   try{
    const s=state(),data={...s,entries:[]}
    const ready=async key=>{
     if(key===null)throw Error('이름이 겹치는 작성자가 있어요. 각 글의 글꼴을 선택해 주세요.')
     if(!fonts.get(key).family)q('#inkPage').textContent='글꼴 준비 중'
     return loadFont(key)
    }
    data.font=await ready(activeFont)
    if(id!==renderID)return
    for(const e of s.entries){
     const font=await ready(match(e))
     if(id!==renderID)return
     data.entries.push({...e,font})
    }
    pages=(group()?InkGroup:InkPaper).pages(type,data)
    if(!pages.length)throw Error('내용을 입력해 주세요.')
    if(focus)jump()
    preview()
   }catch(e){
    if(id!==renderID)return
    pages=[];stage.replaceChildren();alert.textContent=e.message||String(e);q('#inkPage').textContent='–';buttons()
   }
  },wait)
 }
 q('#inkPrev').onclick=()=>{page--;preview()}
 q('#inkNext').onclick=()=>{page++;preview()}
 q('#inkZoom').onclick=()=>{large=!large;preview()}
 async function output(isPDF){
  if(saving||!pages.length)return
  const s=state(),current=pages,n=page
  const name=safe(names[type]+'_'+(s.title||s.to||s.body?.slice(0,18)||'내 작품'))
  const b=q(isPDF?'#inkPDF':'#inkPNG')
  saving=true;buttons()
  try{
   if(isPDF){
    const blob=await pdf(current,type==='card',i=>b.textContent=i+' / '+current.length+'쪽 저장 중')
    saveAs(blob,name+'.pdf')
   }else{
    const c=paint(current[n]);const blob=await imageBlob(c,'image/png')
    saveAs(blob,name+(current.length>1?'_'+(n+1):'')+'.png')
    c.width=c.height=1
   }
  }catch(e){alert.textContent=e.message||String(e)}
  finally{saving=false;buttons();q('#inkPDF').textContent=pages.length>1?'전체 PDF 저장':'PDF 저장'}
 }
 q('#inkPNG').onclick=()=>output(false);q('#inkPDF').onclick=()=>output(true)
 // Portable drafts contain the current design and photos, but no executable markup or font data.
 q('#inkDraft').onclick=()=>{
  const s=state()
  const item=e=>({...e,photo:e.photo?.src||null,fontId:fonts.get(e.fontId)?.name||''})
  const doc={version:'handwriting-art-1',type,face:fonts.get(activeFont).name,design:{...s,photo:s.photo?.src||null,entries:s.entries.map(item)}}
  saveAs(new Blob([JSON.stringify(doc)],{type:'application/json'}),safe(names[type]+'_'+(s.title||'작업'))+'.json')
  changed.delete(type);dirty=!!changed.size
  say('현재 작품의 글과 사진을 작업 파일에 담았어요. 다른 기기에서 열 때는 글꼴도 함께 가져가세요.')
 }
 q('#inkRestore').onclick=()=>q('#inkImport').click()
 q('#inkImport').onchange=async ev=>{
  const file=ev.target.files[0];ev.target.value='';if(!file)return
  try{
   const invalid=()=>{throw Error('손글씨 공방에서 저장한 작업 파일을 선택해 주세요.')}
   if(file.size>200*1024*1024)throw Error('작업 파일 크기가 200MB를 넘어요.')
   const doc=JSON.parse(await file.text()),k=doc.type,d=doc.design
   if(typeof k!=='string'||doc.version!=='handwriting-art-1'||!Object.hasOwn(tools,k)||!Array.isArray(d?.entries)||d.entries.length>200||!!example[k]!==!!d.entries.length)invalid()
   if(models[k]&&!confirm('편집 중인 '+names[k]+' 대신 저장한 작품을 열까요?'))return
   const missing=new Set()
   const lookup=name=>{
    if(!name)return ''
    const found=[...fonts].filter(([,f])=>f.name===name)
    if(found.length===1)return found[0][0]
    missing.add(String(name));return ''
   }
   const photo=async uri=>{
    if(!uri)return null
    if(typeof uri!=='string'||!/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(uri))invalid()
    const img=new Image();img.src=uri;await img.decode();return img
   }
   const design={entries:[],index:0,sheet:{}}
   for(const prop of ['title','body','to','author','theme','color','align','label','format','occasion']){
    if(d[prop]!=null&&typeof d[prop]!=='string')invalid()
    if(d[prop]!=null)design[prop]=d[prop]
   }
   if(!/^#[0-9a-f]{6}$/i.test(d.color)||!['mint','rose','sky','cream'].includes(d.theme)||!['left','center','right'].includes(d.align))invalid()
   if(k==='card'&&!Object.hasOwn(cardWords,d.occasion))invalid()
   for(const prop of ['size','year','month','count','start'])if(Number.isFinite(d[prop]))design[prop]=d[prop]
   if(!(design.size>=60&&design.size<=160))invalid()
   for(const p of ['cols','rows','left','top','gapX','gapY','w','h'])if(Number.isFinite(d.sheet?.[p]))design.sheet[p]=d.sheet[p]
   design.photo=await photo(d.photo)
   for(const e of d.entries){
    if(![e.author,e.title,e.body].every(x=>typeof x==='string'&&x.length<=50000))invalid()
    design.entries.push({author:e.author,title:e.title,body:e.body,fontId:lookup(e.fontId),photo:await photo(e.photo)})
   }
   activeFont=lookup(doc.face);models[k]=design;show(k);changed.delete(k);dirty=!!changed.size
   say(missing.size?'연결되지 않은 글꼴이 있어요. 글꼴을 추가한 뒤 작업 파일을 다시 열어 주세요. '+[...missing].join(', '):'저장한 작품을 열었어요.',!!missing.size)
  }catch(e){error(e)}
 }
 addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
 async function open(save){
  if(!models[type])show(type)
  if(save&&generated!==save.href){
   try{
    const url=save.href,filename=save.download.replace(/\.ttf$/i,'')
    const blob=await (await fetch(url)).blob()
    generated=url
    select(addFont(filename+' · 하루 완성',()=>blob.arrayBuffer(),{short:filename}))
    say(filename+' 글꼴을 연결했어요. 아래에서 만들 작품을 골라 보세요.')
   }catch{say('완성한 TTF를 글꼴 열기로 불러와 주세요.',true)}
  }else if(fonts.size===1)say('지금은 기본 글꼴로 보여요. TTF·OTF 파일 또는 학급 글꼴 ZIP을 열거나 학급 프로젝트를 연결하세요.')
 }
 return {guide,open}
}
return {mount}
})()

