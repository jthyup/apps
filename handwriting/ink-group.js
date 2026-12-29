// Paginate first, draw one A4 sheet at a time. Fonts and images are ready before pages() runs.
window.InkGroup = (() => {
  'use strict'
  const W = 1654, H = 2339, mid = W/2
  const ui = '"Malgun Gothic","Apple SD Gothic Neo",sans-serif'
  const colors = {
    mint:  ['#195949','#62bba0','#e4f4ec','#f8bf6f'],
    rose:  ['#823b57','#dc8299','#fbe7ed','#f4bb62'],
    sky:   ['#244f7b','#6ca6dc','#e3effb','#f6a264'],
    cream: ['#6c492a','#e3a24a','#fff2d1','#78b9a5']
  }
  const measure = document.createElement('canvas').getContext('2d')
  const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter('ko',{granularity:'grapheme'})
  const clean = s => String(s ?? '').normalize('NFC').trim()
  const face = (font, size) => (font === ui ? '600 ' : '') + size+'px '+font
  function lines(text,font,size,width) {
    measure.font = face(font,size)
    const result = []
    for (let p of text.replace(/\r\n?/g,'\n').split('\n')) {
      if (!p.length) { result.push(''); continue }
      const chars = segmenter ? Array.from(segmenter.segment(p),item=>item.segment) : Array.from(p)
      for (let i=0; i<chars.length;) {
        let k = i, length = 0, space = 0
        while (k<chars.length && length<width && k-i<300) {
          length += measure.measureText(chars[k]).width
          k++
        }
        while (k>i+1 && measure.measureText(chars.slice(i,k).join('')).width>width) k--
        if (k<chars.length) {
          for (let j=k-1; j>i; j--) if (/\s/.test(chars[j])) { space=j+1; break }
          if (space>i+(k-i)*.68) k=space
          else if (k>i+1 && /[.,!?…。，”’%)\]}]/.test(chars[k])) k--
        }
        result.push(chars.slice(i,k).join('').trimEnd())
        i=k
        while (i<chars.length && /\s/.test(chars[i])) i++
      }
    }
    return result
  }
  function fit(str,font,size,width,field='제목') {
    measure.font=face(font,size)
    const px=Math.min(size,Math.floor(size*width/Math.max(1,measure.measureText(str).width)))
    if (px<Math.min(size,25)) throw Error(field+'이 너무 길어요. 조금 줄여 주세요.')
    return px
  }
  function text(g,str,x,y,size,font,color,align='left') {
    g.fillStyle=color; g.font=face(font,size); g.textAlign=align; g.textBaseline='middle'
    g.fillText(str,x,y)
  }
  function box(g,x,y,w,h,color,r=0) {
    g.fillStyle=color; g.beginPath()
    if (r && g.roundRect) g.roundRect(x,y,w,h,r)
    else g.rect(x,y,w,h)
    g.fill()
  }
  function line(g,x,y,r,t,color,weight=2) {
    g.strokeStyle=color; g.lineWidth=weight; g.beginPath();g.moveTo(x,y);g.lineTo(r,t);g.stroke()
  }
  function shape(g,path,color) {
    g.fillStyle=color; g.fill(new Path2D(path))
  }
  function picture(g,img,x,y,w,h) {
    const scale=Math.min(w/img.width,h/img.height)
    const iw=scale*img.width, ih=scale*img.height
    g.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih)
  }
  function plane(g,x,y,scale,palette) {
    const [dark,pen,pale,accent]=palette
    g.save();g.translate(x,y);g.scale(scale,scale)
    g.strokeStyle=pen;g.lineWidth=5;g.setLineDash([13,13]);g.lineCap='round'
    g.stroke(new Path2D('M-236 102 C-147 120 -90 -12 -146 -16 C-200 -20 -188 124 -30 55'))
    shape(g,'M-78 14 L160 -82 L40 118 L3 47 Z',pen)
    shape(g,'M3 47 L160 -82 L27 73 L-6 98 Z',dark)
    shape(g,'M27 73 L160 -82 L40 118 Z',accent)
    shape(g,'M-32 -87 Q-34 -56 -59 -54 Q-33 -52 -32 -21 Q-29 -52 -5 -54 Q-28 -56 -32 -87 M144 52 Q142 73 125 76 Q142 79 144 99 Q147 79 164 76 Q146 73 144 52',accent)
    g.restore()
  }
  function bookArt(g,palette) {
    const [dark,pen,pale,accent]=palette
    g.save();g.translate(mid,1445)
    plane(g,150,-198,2,palette)
    shape(g,'M-514 -23 Q-285 -70 -22 58 Q0 78 22 58 Q285 -70 514 -23 L548 322 Q244 263 35 391 Q0 414 -35 391 Q-244 263 -548 322 Z',dark)
    for (const d of [1,-1]) {
      g.save();g.scale(d,1)
      shape(g,'M0 90 Q214 -90 470 -70 L501 278 Q250 232 0 364 Z',pen)
      shape(g,'M0 85 Q217 -114 434 -115 L464 237 Q249 211 0 362 Z','#fff')
      for (const y of [0,60,120,180]) {
        g.lineWidth=9;g.strokeStyle=pale;g.lineCap='round'
        g.stroke(new Path2D('M73 '+(95+y)+' Q236 '+(-2+y)+' 371 '+(-22+y)))
      }
      g.restore()
    }
    shape(g,'M-365 219 L-278 231 L-283 401 L-327 369 L-371 388 Z',accent)
    g.restore()
  }
  function envelope(g,y,palette) {
    const [dark,pen,pale,accent]=palette
    g.save();g.translate(mid,y)
    g.rotate(-.085)
    box(g,-196,-122,392,244,pen,18)
    shape(g,'M-193 -105 L0 34 L193 -105 L193 104 Q193 120 178 120 L-180 120 Q-193 120 -193 104 Z',pale)
    shape(g,'M-185 119 L0 -8 L185 119 Z',pen)
    shape(g,'M-185 -119 L0 34 L185 -119 Z',dark)
    shape(g,'M0 62 C-107 -13 -12 -48 0 -7 C15 -48 106 -13 0 62 Z',accent)
    g.restore()
  }
  function pages(type,data) {
    const rolling=type==='rolling'
    if (!rolling && type!=='book') throw Error('만들 수 없는 작품이에요.')
    const palette=colors[data.theme] || colors.mint
    const [dark,pen,pale,accent]=palette, ink=data.color || '#24333c'
    const font=data.font || ui, ratio=Math.min(160,Math.max(60,Number(data.size)||100))/100
    const title=clean(data.title) || (rolling?'너에게 전하는 마음':'우리 반 문집')
    const to=clean(data.to), by=clean(data.author)
    const list=data.entries?.length ? data.entries : clean(data.body) ? [{...data,title:''}] : []
    if (!list.length) throw Error(rolling?'친구에게 전할 글을 적어 주세요.':'문집에 실을 작품을 추가해 주세요.')
    const items=list.map((e,i)=>{
      const body=clean(e.body)
      if (!body && (rolling || !e.photo)) throw Error((i+1)+'번째 '+(rolling?'메시지를 입력해 주세요.':'작품에 글이나 그림을 넣어 주세요.'))
      if (body.length>50000) throw Error((i+1)+'번째 글이 너무 길어요. 5만 자 이내로 나누어 주세요.')
      return {author:clean(e.author), title:clean(e.title)||'작품 '+(i+1), body, photo:e.photo, font:e.font || font}
    })
    const result=[]
    function page(draw) {
      const n=result.length+1
      result.push({width:W,height:H,draw(g){
        g.save()
        try {
          box(g,0,0,W,H,'#fff')
          draw(g,n)
          if (!rolling && n===1) return
          line(g,102,2198,W-102,2198,pen,2)
          text(g,title,106,2243,fit(title,ui,26,1110),ui,dark)
          text(g,n+'   /   '+result.length,W-106,2243,27,ui,dark,'right')
        } finally { g.restore() }
      }})
    }
    if (rolling) {
      const heading=fit(title,font,100,1030), sub=fit(to,ui,39,990,'받는 사람 이름')
      const cols=items.length<=4?1:2, cw=cols===1?1390:707
      const px=Math.round((cols===1?55:43)*ratio), leading=Math.ceil(px*1.42)
      const rows=[], baseHeight=Math.max(326,leading*3+130)
      for (let i=0;i<items.length;i+=cols) {
        let height=baseHeight
        const cards=items.slice(i,i+cols).map((item,j)=>{
          const body=lines(item.body,item.font,px,cw-101)
          height=Math.max(height,leading*body.length+138)
          if (height>1790) throw Error((i+j+1)+'번째 메시지가 한 쪽을 넘어요. 글씨를 줄이거나 글을 나눠 주세요.')
          return {...item,body,number:i+j,sign:fit(item.author,item.font,39,cw-148,'보낸 사람 이름')}
        })
        rows.push({cards,height})
      }
      const sheets=[]
      for (let a=0;a<rows.length;) {
        let h=0
        const sheet=[]
        while (a<rows.length && h+rows[a].height<=1790) {
          sheet.push(rows[a]); h+=rows[a++].height+35
        }
        sheets.push(sheet)
      }
      const total=sheet=>sheet.reduce((s,row)=>s+row.height+35,-35)
      if(sheets.length>1){
        const last=sheets.at(-1), prev=sheets.at(-2)
        while (prev.length>last.length+1 && total(last)+35+prev.at(-1).height<=1790) last.unshift(prev.pop())
      }
      for (const sheet of sheets) {
        const extra=Math.min(365,(1790-total(sheet))/sheet.length)
        const space=1790-total(sheet)-sheet.length*extra
        page(g=>{
          text(g,title,104,to?157:203,heading,font,dark)
          if(to) text(g,to,109,266,sub,ui,dark)
          plane(g,1345,174,1.08,palette)
          line(g,102,334,W-102,334,pen,3)
          let y=380+(space>=535 ? space*.21 : space*.5)
          for(const {cards,height} of sheet) {
            const ch=height+extra
            cards.forEach((m,j)=>{
              const x=cards.length===1?(W-cw)/2:103+j*(cw+34)
              const bg=[pale,'#fff4d9','#fbeaec','#eaf1fc'][m.number%4]
              box(g,x,y,cw,ch,bg,24)
              g.save();g.translate(x+cw/2,y);g.rotate(m.number%2?.054:-.048)
              box(g,-85,-12,170,34,m.number%2?pen:accent,3);g.restore()
              const top=y+(ch-leading*m.body.length-58)/2+leading/2
              m.body.forEach((s,i)=>text(g,s,x+51,top+i*leading,px,m.font,ink))
              text(g,m.author,x+cw-52,y+ch-55,m.sign,m.font,dark,'right')
              line(g,x+50,y+ch-55,x+83,y+ch-55,pen,5)
            })
            y+=ch+35
          }
          if(space>=535) envelope(g,(y+2135)/2,palette)
        })
        result.at(-1).indices=sheet.flatMap(row=>row.cards.map(card=>card.number))
      }
      return result
    }
    const cover=fit(title,font,142,1260)
    const school=fit(by,ui,42,1200,'학급 이름')
    page(g=>{
      box(g,72,72,W-144,H-144,pale,32)
      text(g,title,mid,475,cover,font,dark,'center')
      if (by) text(g,by,mid,671,school,ui,dark,'center')
      if (data.photo) {
        box(g,180,861,W-360,1090,'#fff',12)
        picture(g,data.photo,221,904,W-442,1004)
        box(g,mid-154,837,308,54,accent,4)
      } else bookArt(g,palette)
      box(g,mid-43,2078,86,9,pen,4)
    })
    const toc=15
    for (let i=0;i<items.length;i+=toc) {
      const chapter=items.slice(i,i+toc)
      page(g=>{
        text(g,'차례',125,193,92,font,dark)
        plane(g,1372,164,.88,palette)
        line(g,107,320,W-107,320,pen,4)
        chapter.forEach((e,j)=>{
          const y=393+j*117
          text(g,String(i+j+1).padStart(2,'0'),129,y,30,ui,dark)
          text(g,e.title,242,y,e.tocTitle,e.font,ink)
          text(g,e.author,1341,y,e.tocAuthor,e.font,dark,'right')
          text(g,String(e.page),1518,y,33,ui,dark,'right')
          line(g,107,y+57,W-107,y+57,pale,3)
        })
      })
    }
    const px=Math.round(48*ratio), leading=Math.ceil(px*1.62)
    items.forEach((e,i)=>{
      e.page=result.length+1
      e.tocAuthor=fit(e.author,e.font,42,320,'글쓴이 이름')
      e.tocTitle=fit(e.title,e.font,49,743,(i+1)+'번째 작품 제목')
      const heading=fit(e.title,e.font,85,1250), sign=fit(e.author,e.font,45,980,'글쓴이 이름')
      const body=lines(e.body,e.font,px,1324)
      for(let start=0;start<body.length;) {
        const first=start===0
        const y=first ? e.photo ? 1180 : 492 : 272
        const section=body.slice(start,start+Math.floor((2150-y)/leading))
        start+=section.length
        page(g=>{
          box(g,112,110,75,55,pale,14)
          text(g,String(i+1).padStart(2,'0'),149,137,29,ui,dark,'center')
          if(first) {
            text(g,e.title,mid,236,heading,e.font,dark,'center')
            text(g,e.author,mid,365,sign,e.font,dark,'center')
            if(e.photo) picture(g,e.photo,160,474,1334,638)
          } else {
            text(g,e.title,231,139,e.tocTitle,e.font,dark)
            text(g,e.author,W-123,139,e.tocAuthor,e.font,dark,'right')
          }
          line(g,122,y-24,W-122,y-24,pen,3)
          section.forEach((s,j)=>{
            text(g,s,162,y+(j+.5)*leading,px,e.font,ink)
            line(g,122,y+(j+1)*leading,W-122,y+(j+1)*leading,pale,2)
          })
        })
        result.at(-1).entryIndex=i
      }
    })
    return result
  }
  return {pages}
})();
