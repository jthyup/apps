'use strict';
const Records=(()=>{
  const extra=gameIds.slice(2),fresh=()=>({wins:0,level:1,mode:0,stage:{},round:null});
  const localKey=id=>'starlight.arcade.guest.'+id;
  const draftKey=(uid,id)=>'starlight.arcade.pending.'+uid+'.'+id;
  const parse=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
  const key=(account,id)=>({...account.keys,id:account.uid+':arcade:'+id});
  const ref=(a,path)=>a.fb.D.ref(a.fb.db,path);
  const path=(a,id)=>'arcadeSaves/'+a.uid+'/'+id;
  const unpack=async(a,id,row)=>row?(await Arcade.unseal(key(a,id),row.data)).state:fresh();
  const get=async(a,k)=>(await Arcade.inTime(a.fb.D.get(ref(a,k)))).val();
  async function all(a){
    const data=a?await get(a,'arcadeSaves/'+a.uid):null,states={};
    for(const id of extra)states[id]=a?await unpack(a,id,data?.[id]):parse(localKey(id))||fresh();
    return states;
  }
  async function open(a,id,status){
    const row=a?await get(a,path(a,id)):null;
    const pending=a&&parse(draftKey(a.uid,id));
    let rev=row?.rev||0,changed=0,timer,upload,prepared=Promise.resolve(),queued,conflict=false;
    if(pending&&pending.data!==row?.data){
      if(pending.rev===rev)queued=pending.data;
      else if(pending.sending===row?.data)queued=pending.data;
      else conflict=true;
    }
    const state=a?await unpack(a,id,queued?{data:queued}:row):parse(localKey(id))||fresh();
    function remember(){
      if(!a||!queued)return;
      try{localStorage.setItem(draftKey(a.uid,id),JSON.stringify({rev,data:queued,sending:upload?.data}))}catch{}
    }
    async function send(){
      while(queued){
        const data=queued;
        try{
          if(a.fb.auth.currentUser?.uid!==a.uid||Arcade.session().uid!==a.uid)throw Error('로그인 확인');
          upload.data=data;remember();
          await Arcade.inTime(a.fb.D.update(ref(a,path(a,id)),{data,rev:rev+1,updated:a.fb.D.serverTimestamp()}));
          rev++;
        }catch{
          const current=await get(a,path(a,id)).catch(()=>null);
          if(current?.data!==data){
            if(current&&current.rev!==rev){conflict=true;status('다른 기기에 새 기록이 있어요. 새로고침해 주세요.',true)}
            else status('저장 대기 중 · 다시 시도',true);
            return false;
          }
          rev=current.rev;
        }
        if(queued===data){
          queued=null;
          try{if(parse(draftKey(a.uid,id))?.data===data)localStorage.removeItem(draftKey(a.uid,id))}catch{}
        }else remember();
      }
      status('저장 완료');return true;
    }
    async function flush(){
      if(!a)return true;
      clearTimeout(timer);
      if(!await prepared&&changed)return false;
      if(conflict)return false;
      if(upload)return upload;
      if(!queued)return true;
      upload=Promise.resolve().then(send).finally(()=>{upload=null});
      return upload;
    }
    function save(){
      if(!a){
        try{localStorage.setItem(localKey(id),JSON.stringify(state));status('기기 저장')}catch{status('기기 저장 실패',true)}
        return;
      }
      if(conflict)return;
      const seq=++changed;
      clearTimeout(timer);status('저장 중…');
      prepared=Arcade.seal(key(a,id),JSON.stringify({v:1,state})).then(data=>{
        if(seq!==changed)return true;
        queued=data;remember();
        timer=setTimeout(flush,450);return true;
      }).catch(()=>{status('저장 실패',true);return false});
    }
    if(conflict){
      // The latest server save is authoritative after a second device has advanced.
      status('다른 기기의 최신 기록을 불러왔어요');
      try{localStorage.removeItem(draftKey(a.uid,id))}catch{}
      conflict=false;
    }else if(queued)flush();
    else status(a?'저장 완료':'기기 저장');
    if(a){
      window.addEventListener('online',flush);
      addEventListener('pagehide',flush);
      document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
    }
    return {state,save,flush,get conflict(){return conflict}};
  }
  return {all,open,get,ref};
})();
