/* 손글씨 공방 · print layout in page pixels. Keep canvas allocation in the caller.
   A4 2480 × 3508, A6 landscape 1748 × 1240, images at their native resolution. */
(() => {
  'use strict'
  const A4 = [2480,3508], CARD = [1748,1240]
  const palettes = {
    mint:  ['#eff7ef','#bddfca','#39785f','#ffbc87','#ffdc79'],
    rose:  ['#fff1ed','#ffd2c6','#aa5366','#93bea7','#ffcf75'],
    sky:   ['#edf6ff','#b8d8f5','#386792','#f6ad99','#ffda7e'],
    cream: ['#fdf4dd','#f8d58b','#93613c','#9dc3af','#f6a288']
  }
  const ui = '"Malgun Gothic","Apple SD Gothic Neo",sans-serif'
  const measure = document.createElement('canvas').getContext('2d')
  const str = t => String(t ?? '').replace(/\r\n?/g,'\n').normalize('NFC')
  const single = t => str(t).trim().replace(/\n/g,' ')
  const fail = s => { throw Error(s) }
  const tooLong = () => fail('글이 칸보다 길어요. 글자 크기를 줄이거나 문장을 나눠 주세요.')
  function settings(d) {
    const [bg,light,ink,accent,gold] = palettes[d.theme] || palettes.mint
    return {...d, bg, light, ink, accent, gold,
      body:str(d.body), title:single(d.title), author:single(d.author), to:single(d.to),
      scale:Math.max(.6,Math.min(1.6,(Number(d.size)||100)/100)),
      color:d.color || '#263931', font:d.font || ui,
      align:['left','center','right'].includes(d.align)?d.align:'center'}
  }
  function page([width,height],render,background='#ffffff') {
    return {width,height,draw(c) {
      c.save()
      try {
        c.clearRect(0,0,width,height)
        if (background) { c.fillStyle=background; c.fillRect(0,0,width,height) }
        c.imageSmoothingQuality=true
        c.lineJoin='round'; c.lineCap='round'
        render(c)
      } finally { c.restore() }
    }}
  }
  function setFont(c,sz,font,weight=400) {
    c.font=weight+' '+sz+'px '+font
    c.textAlign='left'; c.textBaseline='alphabetic'
  }
  function metrics(s,sz,font,weight) {
    setFont(measure,sz,font,weight)
    const m=measure.measureText(s)
    const l=Math.max(0,m.actualBoundingBoxLeft), r=Math.max(m.width,m.actualBoundingBoxRight)
    return {w:l+r, l, top:m.actualBoundingBoxAscent, bottom:m.actualBoundingBoxDescent}
  }
  function text(c,s,x,y,w,size,font,color,align='center',weight=400) {
    if (!s) return
    setFont(c,size,font,weight)
    const m=metrics(s,size,font,weight)
    c.fillStyle=color
    c.fillText(s,x+m.l+(w-m.w)*(align==='left'?0:align==='right'?1:.5),y)
  }
  function fitted(s,w,size,font,minimum=.56,weight=400) {
    if (!s) return size
    const result=Math.min(size,size*w/Math.max(1,metrics(s,size,font,weight).w))
    if (result<size*minimum) tooLong()
    return result
  }
  function line(c,x,y,X,Y,color,t=3) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(X,Y); c.strokeStyle=color; c.lineWidth=t; c.stroke()
  }
  function rect(c,x,y,w,h,r,fill,stroke,t=3) {
    c.beginPath(); c.roundRect(x,y,w,h,r)
    if(fill) { c.fillStyle=fill;c.fill() }
    if(stroke) { c.lineWidth=t;c.strokeStyle=stroke;c.stroke() }
  }
  function oval(c,x,y,rx,ry,fill,angle=0) {
    c.beginPath();c.ellipse(x,y,rx,ry,angle,0,2*Math.PI);c.fillStyle=fill;c.fill()
  }
  function motif(c,x,y,r,color,center,n=7) {
    for(let i=0;i<n;i++) {
      const a=i*Math.PI*2/n
      oval(c,x+Math.cos(a)*r*.565,y+Math.sin(a)*r*.565,r*.45,r*.302,color,a)
    }
    oval(c,x,y,.30*r,.30*r,center)
  }
  function sprig(c,x,y,r,d) {
    c.save(); c.translate(x,y); c.scale(r/100,r/100)
    line(c,-8,105,0,0,d.ink,5)
    oval(c,-30,67,30,13,d.ink,.63); oval(c,19,83,28,12,d.ink,-.7)
    motif(c,0,0,54,d.accent,d.gold)
    motif(c,-78,32,27,d.gold,'#fff')
    oval(c,68,-24,8,8,d.gold);oval(c,72,14,5,5,d.ink)
    c.restore()
  }
  function photo(c,img,x,y,w,h,r=30) {
    const a=img.naturalWidth||img.width,b=img.naturalHeight||img.height
    if (!a||!b) fail('사진이 다 열리지 않았어요. 다른 사진을 선택해 주세요.')
    const z=Math.min(a/w,b/h)
    c.save(); c.beginPath(); c.roundRect(x,y,w,h,r); c.clip()
    c.drawImage(img,(a-w*z)/2,(b-h*z)/2,w*z,h*z,x,y,w,h); c.restore()
  }
  // Respect explicit line and stanza breaks; avoid splitting a word if it fits.
  const segment=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ko',{granularity:'grapheme'}):null
  function wrap(s,w,sz,font) {
    setFont(measure,sz,font)
    const rows=[]
    if(s.length>50000) fail('한 작품에 5만 자까지 담을 수 있어요. 여러 작품으로 나누어 주세요.')
    for(const paragraph of s.split('\n')) {
      let row=''
      for(const t of paragraph.match(/\s+|\S+/gu)||[]) {
        const space=/^\s+$/.test(t)
        if(row && measure.measureText(row+t).width>w && !space && measure.measureText(t).width<=w &&
           !/^[,，.。?!…’”」』)】]/.test(t) && measure.measureText(row).width>w*.58) {
          rows.push(row.trimEnd());row=''
        }
        if(measure.measureText(row+t).width<=w) {row+=t;continue}
        if(space) {if(row){rows.push(row.trimEnd());row=''};continue}
        const units=segment?segment.segment(t):Array.from(t)
        for(const it of units) {
          const ch=it.segment??it
          if(row && measure.measureText(row+ch).width>w) {rows.push(row.trimEnd());row=''}
          if(measure.measureText(ch).width>w) tooLong()
          row+=ch
        }
      }
      rows.push(row.trimEnd())
    }
    return rows
  }
  function flow(d,x,y,w,h,preferred) {
    // A reusable fitted block for cards, wallpaper and short captions.
    if(d.body.length>5000)tooLong()
    for (let i=0;i<=12;i++) {
      const sz=preferred*(1-i*.04)
      const rows=wrap(d.body,w,sz,d.font), step=sz*1.45, total=rows.length*step
      if(total>h) continue
      return c=>rows.forEach((s,j)=>text(c,s,x,y+(h-total)/2+sz*1.05+step*j,w,sz,d.font,d.color,d.align))
    }
    tooLong()
  }

  function stationery(d,poem) {
    const w=1910, x=(A4[0]-w)/2
    const name=d.title, from=d.author, to=poem?'':d.to
    const titleWidth=poem?1880:1410
    const ts=fitted(name,titleWidth,128*d.scale,d.font,.46)
    const as=fitted(from,1350,72*d.scale,d.font,.5)
    const rs=fitted(to,1450,86*d.scale,d.font,.5)
    const size=(poem?91:79)*d.scale, step=Math.ceil(size*(poem?1.68:1.62))
    const lines=wrap(d.body,w-10,size,d.font)
    const result=[]
    for(let i=0;i<lines.length;) {
      const index=result.length, img=index===0 && d.photo
      const head=poem ? (name?180+ts:170)+(from?as+70:45) : Math.max(451,(name?190+ts:190)+(to?rs+92:42))
      const artH=img?(poem?820:650):0
      const firstY=head+(poem&&!img?272:180)+artH+size
      const bottom=poem?3080:2910
      const limit=Math.max(1,Math.floor((bottom-firstY)/step)+1)
      const chunk=lines.slice(i,i+limit)
      i+=chunk.length
      result.push(page(A4,c=>{
        rect(c,96,96,2288,3316,52,'#fffefd')
        if(poem){
          rect(c,185,173,66,236,33,d.light)
          rect(c,185,173,66,90,33,d.ink)
          text(c,name,300,194+ts,1880,ts,d.font,d.color)
          text(c,from,565,head-4,1350,as,d.font,d.ink)
        } else {
          if(name)text(c,name,x,190+ts,titleWidth,ts,d.font,d.color,'left')
          text(c,to,x,head,1450,rs,d.font,d.ink,'left')
          // Postage stamp and cancellation lines.
          c.save();c.translate(2070,314);c.rotate(.12)
          rect(c,-122,-135,244,270,6,d.bg,d.light,5)
          c.setLineDash([8,16]);rect(c,-106,-119,212,238,5,null,d.ink,4);c.setLineDash([])
          sprig(c,5,-16,84,d)
          c.restore()
          for(let j=0;j<3;j++){
            const y=360+j*30
            c.beginPath(); c.moveTo(1725,y)
            c.bezierCurveTo(1810,y-80,1870,y+35,1990,y-35)
            c.lineWidth=4;c.strokeStyle=d.ink+'82';c.stroke()
          }
        }
        const divider=head+72
        if(!poem)line(c,x,divider,x+w,divider,d.light,6)
        if(img) {
          // Keep drawings and handwritten image captions intact, including their edges.
          const ratio=(img.naturalWidth||img.width)/(img.naturalHeight||img.height)
          const pw=Math.min(w,(artH-60)*ratio),ph=pw/ratio,py=divider+64+(artH-60-ph)/2
          c.drawImage(img,(2480-pw)/2,py,pw,ph)
          c.save();c.translate(1240,py-27);c.rotate(-.035)
          const tape=Math.min(161,pw*.4)
          rect(c,-tape,-24,tape*2,50,3,d.gold+'be');c.restore()
        }
        if(!poem)for(let k=0;k<limit;k++)line(c,x,firstY+k*step+size*.36,x+w,firstY+k*step+size*.36,'#dfe8e5',3)
        chunk.forEach((s,k)=>text(c,s,x,firstY+k*step,w,size,d.font,d.color,d.align))
        if(poem&&!img&&firstY+(chunk.length-1)*step+size*.35<2380) {
          garden(c,d,231,2480,2018,720)
        } else if(poem) {
          sprig(c,1240,3202,95,d)
          line(c,300,3210,990,3210,d.light,4);line(c,1490,3210,2180,3210,d.light,4)
        } else {
          sprig(c,435,3090,150,d)
          if(index===result.length-1)text(c,from,845,3160,1350,as,d.font,d.ink,'right')
        }
        if(result.length>1)text(c,(index+1)+' / '+result.length,1740,3320,455,38,ui,d.ink,'right',600)
      },d.bg))
    }
    return result
  }

  // All coordinates are measured from the paper's top-left corner in mm.
  const sheets={
    '24':{cols:3,rows:8,w:70,h:37,left:0,top:.5,gapX:0,gapY:0},
    '21':{cols:3,rows:7,w:63.5,h:38.1,left:7.25,top:15.15,gapX:2.5,gapY:0},
    '14':{cols:2,rows:7,w:99.1,h:38.1,left:4.65,top:15.15,gapX:2.5,gapY:0}
  }
  function labels(d) {
    const sheet=d.label==='custom'?d.sheet:sheets[d.label||'24']
    if(!sheet)fail('라벨 용지를 선택해 주세요.')
    const [cols,rows,w,h,left,top,gapX,gapY]=Object.keys(sheets['24']).map(k=>Number(sheet[k]??0))
    if(![cols,rows,w,h,left,top,gapX,gapY].every(n=>Number.isFinite(n)&&n>=0) ||
       !Number.isInteger(cols)||!Number.isInteger(rows)||!cols||!rows||w<19||h<10||
       left+w*cols+gapX*(cols-1)>210.001||top+h*rows+gapY*(rows-1)>297.001)
      fail('A4 안에 라벨이 들어오도록 크기와 여백을 확인해 주세요. 라벨은 최소 19 × 10 mm예요.')
    const n=cols*rows, skip=Number(d.start??1)-1, count=Number(d.count??n)
    if(!Number.isInteger(skip)||skip<0||skip>=n)fail('시작 칸은 1부터 '+n+'까지 선택해 주세요.')
    if(!Number.isInteger(count)||count<1||count>1000)fail('라벨 개수는 1부터 1,000까지 입력해 주세요.')
    const title=d.title||d.author, caption=single(d.body)
    if(!title)fail('스티커에 넣을 이름을 입력해 주세요.')
    const px=A4[0]/210, py=A4[1]/297, W=w*px, H=h*py, k=Math.min(W/2,H)
    const pad=k*.065, icon=Math.min(W*.14,k*.28), tw=W-4*pad-icon*1.28
    const ts=fitted(title,tw,Math.min(H*(caption ? .41 : .59),k*.43*d.scale),d.font,.45)
    const cs=fitted(caption,tw,Math.min(H*.22,k*.16*d.scale),d.font,.6)
    return Array.from({length:Math.ceil((skip+count)/n)},(_,index)=>page(A4,c=>{
      for(let j=0;j<n;j++){
        const idx=index*n+j-skip
        if(idx<0||idx>=count)continue
        const x=(left+(j%cols)*(w+gapX))*px,y=(top+Math.floor(j/cols)*(h+gapY))*py
        rect(c,x+pad,y+pad,W-2*pad,H-2*pad,k*.11,d.bg,d.light,Math.max(1,k*.009))
        const cx=x+pad+icon*.72, tx=x+2*pad+icon*1.28
        motif(c,cx,y+H*.5,icon*.42,d.ink,d.gold)
        oval(c,cx-icon*.3,y+H*.5-icon*.53,k*.024,k*.024,d.accent)
        text(c,title,tx,y+H*(caption ? .39 : .5)+ts*.33,tw,ts,d.font,d.color,d.align)
        text(c,caption,tx,y+H*.75+cs*.27,tw,cs,d.font,d.ink,d.align)
      }
    }))
  }

  function calendar(d) {
    const now=new Date(),year=Number(d.year??now.getFullYear()), month=Number(d.month??now.getMonth()+1)
    if(!Number.isInteger(year)||year<1000||year>9999||!Number.isInteger(month)||month<0||month>12)
      fail('연도와 월을 다시 확인해 주세요.')
    const size=Math.min(116,88*d.scale)
    const titleSize=fitted(d.title,1580,112*d.scale,d.font)
    const as=fitted(d.author,1280,62*d.scale,d.font)
    const msg=flow(d,240,2865,2000,284,73*d.scale)
    const render=m=>{
      const first=new Date(year,m-1,1).getDay(),last=new Date(year,m,0).getDate()
      const weeks=Math.max(5,Math.ceil((first+last)/7)), rowHeight=1220/weeks
      return page(A4,c=>{
        rect(c,110,110,2260,3288,55,'#fff')
        rect(c,212,209,2056,980,42,d.light)
        if(d.photo) photo(c,d.photo,212,209,2056,980,42)
        else garden(c,d,212,209,2056,980)
        text(c,String(year),230,1305,370,67,ui,d.ink,'left',600)
        text(c,m+'월',230,1460,396,125,d.font,d.color,'left')
        text(c,d.title,640,1437,1580,titleSize,d.font,d.color,d.align)
        const x=218,y=1635, cw=2044/7
        rect(c,x,1510,2044,125,30,d.bg)
        for(let j=0;j<7;j++){
          const dayColor=j===0?'#bf4f55':j===6?'#356ca5':d.ink
          text(c,'일월화수목금토'[j],x+j*cw,1596,cw,58,ui,dayColor,'center',600)
        }
        for(let i=0;i<weeks;i++) line(c,x,y+(i+1)*rowHeight,x+2044,y+(i+1)*rowHeight,d.light,3)
        for(let day=1;day<=last;day++){
          const n=first+day-1, col=n%7, row=Math.floor(n/7)
          text(c,String(day),x+col*cw,y+rowHeight*(row+.5)+size*.33,cw,size,d.font,
            col===0?'#bf4f55':col===6?'#356ca5':d.color)
        }
        msg(c); text(c,d.author,943,3266,1280,as,d.font,d.ink,'right')
        if(!d.author)motif(c,1240,3253,47,d.accent,d.gold)
      },d.bg)
    }
    return month?[render(month)]:Array.from({length:12},(_,i)=>render(i+1))
  }

  function garden(c,d,x,y,w,h) {
    c.save();c.translate(x,y)
    c.beginPath(); c.roundRect(0,0,w,h,Math.min(w,h)*.045); c.clip()
    c.fillStyle=d.bg;c.fillRect(0,0,w,h)
    const k=Math.min(h,w*.74)
    const sunX=w*.69,sunY=h*.285
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,dx=Math.cos(a)*k,dy=Math.sin(a)*k
      line(c,sunX+dx*.15,sunY+dy*.15,sunX+dx*.185,sunY+dy*.185,d.gold,k*.012)
    }
    oval(c,sunX,sunY,k*.115,k*.115,d.gold)
    for (const [cx,cy,r] of [[.18,.26,.094],[.35,.39,.059],[.9,.51,.066]]) {
      oval(c,w*cx,h*cy,k*r,k*r,'#ffffff')
      oval(c,w*cx-k*r*.9,h*cy+k*r*.32,k*r*.8,k*r*.7,'#ffffff')
      oval(c,w*cx+k*r*.89,h*cy+k*r*.34,k*r*.69,k*r*.66,'#ffffff')
    }
    oval(c,.85*w,1.24*h,.78*w,.62*h,d.accent)
    oval(c,.24*w,1.36*h,.75*w,.75*h,d.light)
    for(let i=0;i<7;i++){
      const cx=(.058+i*.146)*w,cy=h*(.77+Math.sin(i*1.84)*.118),sz=(i%3===0?.078:i%2?.055:.043)*k
      line(c,cx,cy,cx-k*.018,h,d.ink,k*.008)
      oval(c,cx-sz*.2,cy+sz*1.57,sz*.65,sz*.28,d.ink,.5)
      motif(c,cx,cy,sz,i%2?'#fff':d.ink,d.gold,6)
    }
    c.restore()
  }
  function wall(d) {
    const dims=d.format==='desktop'?[1920,1080]:d.format==='tall'?[1080,2400]:[1080,1920]
    const [w,h]=dims, wide=w>h
    const left=wide?117:84, top=h*(wide?.14:.235),tw=wide?774:w-2*left
    const ts=fitted(d.title,tw,95*d.scale,d.font,.4)
    const as=fitted(d.author,tw,47*d.scale,d.font,.5)
    const bodyY=top+(d.title?ts+60:0)
    const margin=wide?h*.8:h*.536
    const msg=flow(d,left,bodyY,tw,margin-bodyY,67*d.scale)
    return [page(dims,c=>{
      const x=wide?996:0, y=wide?0:h*.604
      if(d.photo) {
        const r=wide?[62,0,0,62]:[64,64,0,0]
        photo(c,d.photo,x,y,w-x,h-y,r)
      } else garden(c,d,x,y,w-x,h-y)
      text(c,d.title,left,top+ts,tw,ts,d.font,d.color,d.align)
      msg(c)
      text(c,d.author,left,margin+as,tw,as,d.font,d.ink,d.align)
      motif(c,left+24,top-40,27,d.accent,d.gold)
    },d.bg)]
  }

  function greeting(c,d) {
    c.save();c.translate(422,605)
    if(d.occasion==='birthday') {
      const items=[[-136,-110,-.28,d.ink],[111,-110,.25,d.accent],[0,-210,0,d.gold]]
      for(const [x,y] of items){
        c.beginPath();c.moveTo(x,y+128);c.bezierCurveTo(x*.88,156,-26,182,20,330)
        c.strokeStyle=d.ink;c.lineWidth=5;c.stroke()
      }
      for(const [x,y,rot,paint] of items){
        oval(c,x,y,108,139,paint,rot)
        oval(c,x-51,y-57,13,33,'#ffffffb0',rot+.37)
      }
      oval(c,-21,197,45,21,d.ink,.45);oval(c,56,197,45,21,d.ink,-.45)
    } else if(d.occasion==='christmas'){
      rect(c,-39,174,78,156,13,'#805841')
      for(let i=0;i<3;i++){
        const y=214-162*i,w=235-45*i
        c.fillStyle=['#1f6656','#32836a','#4c9473'][i]
        c.beginPath(); c.moveTo(-w,y);c.quadraticCurveTo(0,y+45,w,y); c.lineTo(0,y-258); c.fill()
        for(let j=-1;j<2;j++)oval(c,w*.52*j,y-63+27*Math.cos(2*j+i),19,19,j===0?d.gold:'#fff')
      }
      motif(c,0,-356,65,d.gold,'#fff',5)
    } else if(d.occasion==='parents'){
      for(const [x,y,r] of [[-139,-93,101],[132,-115,109],[0,-225,123]]){
        line(c,x,y,-x*.3,295,'#47684a',10)
        oval(c,x*.64-50,103,88,33,'#417756',.72)
        oval(c,x*.64+47,51,91,32,'#5e966d',-.65)
        motif(c,x,y,r,'#dc6870','#ffb9a2',12)
        motif(c,x,y,r*.75,'#ffc3ab','#bb3b52',8)
        motif(c,x,y,r*.49,'#ba4557','#ff9993',9)
      }
      oval(c,-53,212,66,30,d.gold,.5);oval(c,53,212,66,30,d.gold,-.5)
    } else {
      sprig(c,0,-62,332,d)
    }
    c.restore()
  }
  function card(d) {
    const x=784,w=796
    const ts=fitted(d.title,w,85*d.scale,d.font,.39)
    const rs=fitted(d.to,w,46*d.scale,d.font)
    const as=fitted(d.author,w,49*d.scale,d.font)
    const start=180+(d.to?rs+54:0)
    const bodyY=start+(d.title?ts+42:0)
    const msg=flow(d,x,bodyY,w,1050-bodyY-(d.author?as+36:0),57*d.scale)
    return [page(CARD,c=>{
      rect(c,55,55,1638,1130,49,'#fffefd')
      rect(c,111,111,611,1018,36,d.bg)
      if(d.photo) {
        photo(c,d.photo,111,111,611,1018,36)
        motif(c,662,1068,74,d.accent,d.gold)
      } else greeting(c,d)
      text(c,d.to,x,180+rs,w,rs,d.font,d.ink,'left')
      text(c,d.title,x,start+ts,w,ts,d.font,d.color,d.align)
      msg(c)
      text(c,d.author,x,1050,w,as,d.font,d.ink,'right')
    },d.light)]
  }

  function lettering(d) {
    const phrase=d.body.trim()?d.body:d.title
    if(!phrase)fail('이미지에 담을 글을 입력해 주세요.')
    const lines=phrase.split('\n'), sz=Math.round(225*d.scale),pad=Math.ceil(sz*.12)
    const step=Math.round(sz*1.35)
    if(lines.length>110||phrase.length>15000)tooLong()
    const boxes=lines.map(t=>metrics(t,sz,d.font))
    const top=Math.max(0,...boxes.map((b,i)=>b.top-i*step))
    const bottom=Math.max(sz*.15,...boxes.map((b,i)=>b.bottom+i*step))
    const max=Math.max(sz*.25,...boxes.map(b=>b.w))
    const width=Math.ceil(max+2*pad), height=Math.ceil(top+bottom+2*pad)
    if(width>8192||height>8192||width*height>22000000)
      fail('이미지가 너무 커요. 글자 크기를 줄이거나 길게 쓴 문장을 여러 줄로 나눠 주세요.')
    return [page([width,height],c=>{
      lines.forEach((s,i)=>text(c,s,pad,pad+top+i*step,max,sz,d.font,d.color,d.align))
    },null)]
  }
  function pages(type,data={}) {
    const d=settings(data)
    switch(type){
      case 'letter': return stationery(d,false)
      case 'poem': return data.entries?.length
        ? data.entries.flatMap((e,entryIndex)=>stationery(settings({...data,...e}),true).map(p=>({...p,entryIndex})))
        : stationery(d,true)
      case 'label': return labels(d)
      case 'calendar': return calendar(d)
      case 'wall': return wall(d)
      case 'card': return card(d)
      case 'png': return lettering(d)
      default: fail('만들 작품을 골라 주세요.')
    }
  }
  window.InkPaper={pages}
})()

