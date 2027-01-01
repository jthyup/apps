// One home screen icon opens the arcade, including games added in the future.
(() => {
  'use strict';
  const ua=navigator.userAgent;
  const ios=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(window.top!==window||new URLSearchParams(location.search).has('game')||location.hash==='#rank')return;
  if(!ios&&!/Android/i.test(ua)&&!navigator.userAgentData?.mobile)return;
  const standalone=matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)');
  if(navigator.standalone||standalone.matches)return;

  const embedded=/KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|; wv\)/i.test(ua);
  const app=document.querySelector('meta[name="apple-mobile-web-app-title"]').content;
  const saved='starlight.installed.'+document.querySelector('link[rel="manifest"]').href;
  const snooze='starlight.shortcut.next';
  const root=document.documentElement;
  const read=key=>{try{return localStorage.getItem(key)}catch{return null}};
  const write=(key,value)=>{try{localStorage.setItem(key,String(value))}catch{}};
  let invitation=null,box=null,installed=read(saved)==='1';
  if(!installed)root.classList.add('shortcut-ready');

  function close(days){
    if(days)write(snooze,Date.now()+days*86400000);
    if(box?.open)box.close();
  }
  function finish(){
    installed=true;
    invitation=null;
    root.classList.remove('shortcut-ready');
    write(saved,1);
    close(7);
  }
  function build(){
    box=document.createElement('dialog');
    box.id='shortcutDialog';
    box.setAttribute('aria-labelledby','shortcutTitle');
    box.setAttribute('aria-describedby','shortcutText');
    box.innerHTML=`
      <img width="76" height="76" alt="">
      <h2 id="shortcutTitle" tabindex="-1" autofocus>홈 화면에 추가할까요?</h2>
      <p id="shortcutText"><strong></strong> 아이콘 하나로<br>모든 게임을 열 수 있어요.</p>
      <ol id="shortcutSteps"></ol>
      <div class="shortcut-actions">
        <button type="button" id="shortcutLater">나중에</button>
        <button type="button" id="shortcutGo"></button>
      </div>`;
    box.querySelector('img').src=document.querySelector('link[rel="apple-touch-icon"]').href;
    box.querySelector('strong').textContent=app;
    box.querySelector('#shortcutLater').onclick=()=>close(7);
    box.querySelector('#shortcutGo').onclick=async()=>{
      const request=invitation;
      if(!request){close(30);return}
      invitation=null;
      close(7);
      try{
        const result=await request.prompt();
        const choice=result||await request.userChoice;
        if(choice?.outcome==='accepted')finish();
      }catch{
        // A stale browser prompt cannot be reused. Show the menu route instead.
        if(!installed&&!document.hidden)show();
      }
    };
    box.oncancel=e=>{e.preventDefault();close(7)};
    box.onclick=e=>{
      if(e.target!==box)return;
      const r=box.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close(7);
    };
    box.onkeydown=e=>e.stopPropagation();
    document.body.append(box);
  }
  function render(){
    const steps=box.querySelector('#shortcutSteps');
    steps.hidden=!!invitation;
    box.querySelector('#shortcutGo').textContent=invitation?'설치하기':'알겠어요';
    if(invitation)return;
    const openBrowser=embedded?'<li>이 페이지를 <b>'+(ios?'Safari':'Chrome')+'</b>에서 열어요.</li>':'';
    steps.innerHTML=openBrowser+(ios?
      '<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V2m-5 5 5-5 5 5M7 10H4v12h16V10h-3"/></svg> <b>공유</b> 버튼을 눌러요.</li>'+
      '<li><b>홈 화면에 추가</b>를 선택해요.</li>'+
      '<li>마지막으로 <b>추가</b>를 눌러요.</li>':
      '<li><b>⋮ 더보기</b> 메뉴를 열어요.</li>'+
      '<li><b>홈 화면에 추가</b> 또는 <b>설치 및 바로가기 만들기</b>를 선택해요.</li>'+
      '<li><b>설치</b> 또는 <b>추가</b>를 눌러요.</li>');
  }
  function show(){
    if(installed||standalone.matches||box?.open)return;
    if(!box)build();
    render();
    box.showModal();
  }
  window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();
    invitation=e;
    // A fresh offer can also mean the user removed an earlier installation.
    if(installed){installed=false;write(saved,0)}
    root.classList.add('shortcut-ready');
    if(box?.open)render();
  });
  window.addEventListener('appinstalled',finish);
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-shortcut]'))show();
  });

  // Avoid interrupting an account dialog or an interaction already in progress.
  const timer=setTimeout(()=>{
    if(document.hidden||document.querySelector('dialog[open],#account:disabled'))return;
    if(Date.now()<Number(read(snooze)))return;
    show();
  },1200);
  for(const type of ['pointerdown','keydown','pagehide']){
    window.addEventListener(type,()=>clearTimeout(timer),{once:true,capture:true});
  }
})();
