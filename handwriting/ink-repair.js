// The single-font and classroom workers stringify this function. All geometry
// is derived from this writer's masks after normalization, before vectorizing.
function repairInk({D,P,variants,ends,tops,finalTops,symbols,fix}){
  const fill=a=>a.reduce((s,row)=>s+row.reduce((n,v)=>n+v,0),0)/(a.w*a.h)
  function runs(row){
    const parts=[]
    for(let i=0;i<row.length;i++)if(row[i]){
      const left=i
      while(row[i+1])i++
      parts.push([left,i])
    }
    return parts
  }

  // A cut through 먹 may leave just a vertical stroke. Rescaling it to
  // final-consonant width then produces a solid block, especially after ㅘ.
  function corner(a){
    if(!a||a.w<12||a.h<9||a.w<a.h*.58||a.w>a.h*3||fill(a)>.59)return false
    const head=trim(a.slice(0,R(a.h*.47))),tail=trim(a.slice(R(a.h*.65)))
    return head&&tail&&head.w>a.w*.56&&tail.w<a.w*.64&&cleanGiyeok(a)
  }
  const endG=[ends['ㄱ1'],ends['ㄱ0'],P['Tㄱ'],P['Bㄱ'],P['Aㄱ']].find(corner)
  if(endG){
    if(!corner(P['Tㄱ']))P['Tㄱ']=endG
    // Manual ㄱ correction intentionally clears the context overrides.
    if(!fix)for(const g of [0,1,2])if(!corner(ends['ㄱ'+g]))ends['ㄱ'+g]=endG
  }

  // A slanted vowel sometimes remains on the right of ㅁ. Prefer a clean
  // closed form over a mask with three vertical strokes at mid-height.
  function square(a){
    if(!a||a.w<14||a.h<14||fill(a)>.60)return false
    let open=0,extra=0
    for(const row of a.slice(R(a.h*.20),R(a.h*.8))){
      const spans=runs(row)
      if(spans.length===2&&spans[1][0]-spans[0][1]>=a.w*.20)open++
      if(spans.length>2)extra++
    }
    return open>=a.h*.21&&extra<a.h*.13
  }
  const m=[variants['ㅁ01'],variants['ㅁ00'],P['Aㅁ'],ends['ㅁ1'],P['Tㅁ']].find(square)
  if(m){
    for(const key of ['Aㅁ','Bㅁ','Tㅁ'])if(!square(P[key]))P[key]=m
    for(const key of ['ㅁ00','ㅁ01','ㅁ10','ㅁ11'])if(variants[key]&&!square(variants[key]))delete variants[key]
  }

  // Tiny stacked initials become much heavier than the rest when scaled.
  // finalQuality counts the turns of ㄹ, so a cropped chevron is rejected.
  for(const l of ['ㄴ','ㄹ']){
    const good=a=>a&&a.w>=18&&a.h>=15&&fill(a)<.55&&finalQuality(a,l)>=0
    const backup=[P['A'+l],variants[l+'01'],variants[l+'00'],P['T'+l],ends[l+'1']].find(good)
    if(!backup)continue
    const poor=a=>!good(a)||weight(a)/min(a.w,a.h)>max(.165,1.38*weight(backup)/min(backup.w,backup.h))
    if(poor(P['B'+l]))P['B'+l]=backup
    for(const n of ['10','11'])if(variants[l+n]&&poor(variants[l+n]))delete variants[l+n]
  }

  // A gap ABOVE ㅡ or ㅜ is sometimes mistaken for the start of the final
  // consonant (e.g. 름, 쁜, 붙). Only reuse a top with a separate vowel.
  // Deleting a suspect top makes layout use the writer's whole open syllable
  // or compose the initial, vowel and final individually. Keep direct samples.
  for(const table of [tops,finalTops])for(const [key,a] of Object.entries(table)){
    if(key[1]==='ㅡ'||key[1]==='ㅜ'){
      const vowel=key[1]==='ㅡ'?cut(a,.68,false,.26,true)[1]:stackedPair(a,'ㅜ')[1]
      if(!vowel||vowel.w<a.w*.65||(key[1]==='ㅡ'?vowel.w<vowel.h*2.2:!Number.isFinite(vowelScore(vowel,'ㅜ'))))delete table[key]
    }
  }

  // Look for two sufficiently long, separated arms centered on the bar.
  // If 요 touched the bar, rebuild only the shared ㅛ with the writer's ㅡ and ㅣ.
  const yo=P['ㅛ']
  if(yo&&P['ㅡ']&&P['ㅣ']){
    let paired=0
    for(const row of yo.slice(0,R(yo.h*.62))){
      const parts=runs(row)
      if(parts.length!==2)continue
      const [a,b]=parts.map(([l,r])=>(l+r+1)/(2*yo.w))
      if(b-a>.17&&a>.14&&b<.88&&abs((a+b)/2-.5)<.125)paired++
    }
    if(paired<yo.h*.27||yo.h<yo.w*.36){
      const w=clamp(P['ㅡ'].w,55,95),h=R(w*.46),bh=clamp(R(w*P['ㅡ'].h/P['ㅡ'].w),5,R(w*.19))
      const bar=resize(P['ㅡ'],w,bh)
      const rows=[...Array.from({length:h-bh},()=>new Uint8Array(w)),...bar]
      for(const x of [R(w*.34),R(w*.65)]){
        let bottom=rows.findIndex(row=>row[x])
        if(bottom<0)bottom=h-R(bh/2)
        const wide=clamp(R(w*P['ㅣ'].w/P['ㅣ'].h),4,R(w*.107))
        const stem=resize(P['ㅣ'],wide,bottom+2)
        for(let y=0;y<min(h,stem.h);y++)for(let j=0;j<wide;j++)if(stem[y][j])rows[y][x+j-R(wide/2)]=1
      }
      const rebuilt=trim(rows)
      if(Number.isFinite(vowelScore(rebuilt,'ㅛ')))P['ㅛ']=rebuilt
    }
  }

  // Keep the upper pair of quotation marks only if there is a second,
  // crossed-out attempt below them. Preserve ordinary pairs intact.
  const q=symbols?.['“']
  if(q&&q.h>q.w*1.28){
    const [above,below]=cut(q,.5,false,.18,true)
    if(above&&below&&above.w>q.w*.7&&below.h>=above.h*.5){
      const [l,r]=cut(above,.5,true,.2,true)
      if(l&&r&&min(l.h,r.h)>above.h*.58)symbols['“']=above
    }
  }

  // Very small handwriting on a few individual cells should still be legible.
  for(const [c,a] of Object.entries(D)){
    if(a.h<28||a.h>60||a.w<18||a.w>=76)continue
    const k=min(1.4,66/a.h,76/a.w)
    if(k>1.06)D[c]=resize(a,R(a.w*k),R(a.h*k),0)
  }
}
