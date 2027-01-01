'use strict';
// One encrypted puzzle file per account. The profile and the water game have
// their own revision, so playing the other game can never invalidate this file.
class PuzzleSave {
  constructor(account,remote){
    this.account=account;
    this.rev=remote.rev;
    this.values=remote.values;
    this.key=Arcade.puzzleDraft(account.uid);
    this.sequence=0;
    this.status='저장 완료';
    this.online=()=>this.flush();
    window.addEventListener('online',this.online);
    window.addEventListener('storage',e=>{
      if(e.key==='starlight-potions.save.1.removing.'+account.uid&&e.newValue)location.reload();
    });
  }
  static async open(){
    const account=await Arcade.restore();
    if(!account)return null;
    const remote=await Arcade.puzzles(account);
    const save=new PuzzleSave(account,remote);
    let draft;
    try{draft=JSON.parse(localStorage.getItem(save.key))}catch{}
    if(draft?.data===remote.data)save.clear(remote.data);
    else if(draft?.data){
      const {values}=await Arcade.unseal(account.puzzle,draft.data);
      if(!values)throw Error('draft');
      save.values=values;
      save.pending=draft.data;
      if(draft.rev!==remote.rev&&draft.sending!==remote.data)save.conflict=remote;
      else save.flush();
    }
    return save;
  }
  state(text,error=false){
    this.status=text;
    const button=document.getElementById('login');
    button.title=this.account.name+' · '+text;
    button.setAttribute('aria-label',button.title);
    button.dataset.cloud=error?'error':text==='저장 완료'?'ok':'busy';
    const label=document.getElementById('syncStatus');
    if(label)label.textContent=text;
  }
  clear(data){
    try{if(JSON.parse(localStorage.getItem(this.key))?.data===data)localStorage.removeItem(this.key)}catch{}
  }
  draft(){
    try{localStorage.setItem(this.key,JSON.stringify({data:this.pending,rev:this.rev,sending:this.sending}))}catch{}
  }
  put(k,value){
    if(this.closed||JSON.stringify(this.values[k])===JSON.stringify(value))return;
    this.values[k]=structuredClone(value);
    this.queue();
  }
  queue(){
    const seq=++this.sequence;
    clearTimeout(this.timer);
    this.dirty=true;
    if(!this.conflict)this.state('저장 중…');
    // Preserve undo for the active board. Bound the file even if every level
    // has long drag histories and the browser cannot compress the snapshot.
    const active=this.values.last?.join('-');
    const values={...this.values};
    for(const key in values){
      if(key===active||!values[key]?.history)continue;
      values[key]={...values[key],history:[]};
    }
    if(values[active]?.history)values[active]={...values[active],history:values[active].history.slice(-80).filter(turn=>turn.length<=900)};
    this.preparing=Arcade.seal(this.account.puzzle,JSON.stringify({v:1,values})).then(data=>{
      if(seq!==this.sequence||this.closed)return;
      this.dirty=false;
      this.pending=data;
      this.draft();
      if(!this.conflict)this.timer=setTimeout(()=>this.flush(),550);
    }).catch(()=>this.state('암호화하지 못했어요. 다시 시도해 주세요.',true));
  }
  async flush(){
    await this.preparing;
    if(this.closed||this.conflict||this.dirty)return false;
    if(this.upload)return this.upload;
    if(!this.pending)return true;
    clearTimeout(this.timer);
    this.upload=this.send().finally(()=>{this.upload=null});
    return this.upload;
  }
  async send(){
    const {uid,fb:{auth,db,D}}=this.account;
    while(this.pending&&!this.closed&&!this.conflict){
      const data=this.sending=this.pending;
      this.state('저장 중…');
      try{
        if(Arcade.session().uid!==uid||auth.currentUser?.uid!==uid)throw Error('account');
        if(data.length>840000)throw Error('size');
        await Arcade.inTime(D.update(D.ref(db,'nonograms/'+uid),{data,rev:this.rev+1,updated:D.serverTimestamp()}));
        this.rev++;
      }catch{
        let remote;
        try{remote=await Arcade.puzzles(this.account)}catch{}
        if(!remote||remote.data!==data){
          if(remote&&remote.rev!==this.rev){
            this.conflict=remote;
            this.state('다른 기기에도 기록이 있어요. 이어갈 기록을 선택하세요.',true);
          }else this.state('저장 대기 중 · 연결을 확인하고 다시 시도해 주세요.',true);
          return false;
        }
        this.rev=remote.rev;
      }finally{this.sending=null}
      if(this.pending===data){this.pending=null;this.clear(data)}
      else this.draft();
      await this.preparing;
    }
    if(!this.dirty&&!this.conflict)this.state('저장 완료');
    return !this.dirty&&!this.conflict;
  }
  useRemote(){
    this.closed=true;
    this.clear(this.pending);
    location.reload();
  }
  useLocal(){
    this.rev=this.conflict.rev;
    this.conflict=null;
    this.queue();
    return this.flush();
  }
}
