'use strict';
const StarGames={
  water:['물약실','같은 색 물약을 한 병에 모아요','81eada','../watersort/'],
  puzzle:['네모로직','숫자를 읽고 그림을 완성해요','ffcf70','../nonogram/'],
  word:['낱말추리','여섯 번 안에 낱말을 맞혀요','82ecb8'],
  sudoku:['스도쿠','빈칸에 1부터 9까지 채워요','85c8ff'],
  gem:['보석찾기','숫자를 따라 함정을 피하세요','ffa6d0'],
  link:['연결하기','같은 별을 잇고 길을 채워요','76e4ff'],
  block:['블록퍼즐','가로나 세로 한 줄을 채워요','ffbe80'],
  memory:['기억력','카드를 뒤집어 짝을 찾아요','aebcff'],
  box:['창고지기','상자를 밀어 목표에 놓아요','ffda84'],
  quiz:['초성퀴즈','60초 동안 초성을 풀어요','fcab9a']
};
const gameIds=Object.keys(StarGames);
function gameArt(id){
  const accent='#'+StarGames[id][2];
  const rect=(x,y,w,h,r,fill,edge='none')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${edge}" stroke-width="2"/>`;
  const star=(x,y,s,fill)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0-17 5-6 17-5 8 4 11 16 0 10-11 16-8 4-17-5-5-6Z" fill="${fill}" stroke="#fff6bd" stroke-width="1.6" stroke-linejoin="round"/>`;
  const label=(x,y,word,size,color)=>`<text x="${x}" y="${y}" font-size="${size}" font-family="Jua,sans-serif" text-anchor="middle" fill="${color}" stroke="none">${word}</text>`;
  const tile=(x,y,c,size=25)=>rect(x,y,size,size,5,c,'#d5f4ff99')+rect(x+3,y+3,size-6,4,2,'#ffffff70')+rect(x+3,y+size-5,size-6,3,1,'#081c432e');
  const backdrop=rect(57,11,92,91,15,'#10264c','#98dcff')+rect(62,16,82,81,10,'#23467d');
  let s='';
  if(id==='word')s=[...'별빛'].map((c,i)=>`<g transform="rotate(${i?9:-11} ${75+56*i} 58)">${rect(47+i*56,26,54,65,11,i?'#da8127':'#18818a')}${rect(47+i*56,21,54,64,11,i?'#ffdc7f':'#65e9bc','#ecfcff')}${label(74+i*56,68,c,40,'#12365b')}</g>`).join('');
  if(id==='sudoku')s=backdrop+Array.from('784512936',(v,i)=>{
    const x=64+i%3*26,y=18+Math.floor(i/3)*26;
    return rect(x,y,25,25,4,i===5?'#ffd471':i%2?'#79baf7':'#deeeff')+(i===2||i===7?'':label(x+12,y+20,v,21,'#153464'));
  }).join('');
  if(id==='gem')s='<g stroke="#ffe2f7" stroke-width="2" stroke-linejoin="round"><path d="M46 44 69 16H137L160 44 103 98Z" fill="#ea569b"/><path d="M46 44 69 16 82 44ZM160 44 137 16 124 44Z" fill="#fff2ff"/><path d="M82 44 103 16 124 44 103 98Z" fill="#ffabc1"/><path d="M69 16H137L124 44H82Z" fill="#ffc9ee"/><path d="M46 44H160M82 44 103 16 124 44" fill="none"/></g>';
  if(id==='link')s=backdrop+['#6efae2','#ffd95c','#fc91b9'].map((c,i)=>{
    const line=['70,30 70,81 91,81','92,30 113,30 113,81 136,81','91,55 91,43 135,43 135,27'][i];
    const [x,y,m,k]=[[70,30,91,81],[92,30,136,81],[91,55,135,27]][i];
    return `<polyline points="${line}" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${star(x,y,.47,c)}${star(m,k,.47,c)}`;
  }).join('');
  if(id==='block')s=['00110','30100','30220','33220'].map((l,y)=>Array.from(l,(c,x)=>+c?tile(50+x*22,10+y*23,['','#6bddff','#ffd259','#ff817a'][+c],21):'').join('')).join('');
  if(id==='memory')s=`<g transform="rotate(-13 80 55)">${rect(45,17,63,78,10,'#6585df','#dcfaff')}${rect(51,23,51,66,7,'#4053a0','#9ab4ff')}${label(76,73,'?',43,'#ecfcff')}</g><g transform="rotate(12 130 55)">${rect(97,17,62,78,10,'#d9efff','#fff')}${rect(103,23,50,66,7,'#3593ca')}${star(128,55,1.15,'#ffd66c')}</g>`;
  if(id==='box')s='<path d="M52 30 83 10H155L124 30V99H52Z" fill="#ffd489" stroke="#ffe8b3" stroke-width="3"/><path d="M124 30 155 10V79L124 99Z" fill="#bc6d35" stroke="#ffd68a" stroke-width="3"/>'+rect(55,32,66,64,5,'#cc7736','#ffdfa5')+rect(62,39,52,50,2,'#965239')+'<path d="M63 40 112 88M63 88 112 40" stroke="#ffc275" stroke-width="9"/>'+star(88,65,.85,'#ffe266');
  if(id==='quiz')s='<path d="M58 17H150Q163 17 163 32V66Q163 80 148 80H94L66 99 71 80H58Q43 80 43 65V32Q43 17 58 17Z" fill="#ffa488" stroke="#ffeacc" stroke-width="3"/>'+label(103,62,'ㅂㅊ',35,'#582d3e')+star(154,23,.8,'#ffdc55');
  return `<svg viewBox="0 0 206 115" aria-hidden="true" class="art">${s}<g fill="${accent}"><path d="m28 25 3 8 8 3-8 3-3 8-3-8-8-3 8-3Zm146 37 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z"/><circle cx="42" cy="84" r="3"/><circle cx="176" cy="32" r="2.5"/></g></svg>`;
}
function fillCatalog(){
  const games=document.querySelector('.games');
  for(const id of gameIds){
    const [name,description,color,url]=StarGames[id];
    const item=document.createElement('a');
    item.href=url||'?game='+id;item.id=id;item.className='game';item.style.setProperty('--accent','#'+color);
    item.innerHTML=(url?`<img src="${id==='water'?'water':'pixel'}.svg" width="206" height="115" alt="">`:gameArt(id))+
      `<div><h2>별빛 ${name}</h2><p id="${id}Text">${description}</p></div><span class="play"><span>게임 시작</span><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span>`;
    games.append(item);
  }
}
