'use strict';
// Preserve the original app name, login alias and encrypted saves.
const Arcade = (() => {
const storeKey='starlight-potions.save.1';
const firebaseConfig={"apiKey":"AIzaSyABuJvHiVt6Z6cMIbNrxNJllU0UgGjsiAo","authDomain":"starlight-water-sort.firebaseapp.com","projectId":"starlight-water-sort","databaseURL":"https://starlight-water-sort-default-rtdb.asia-southeast1.firebasedatabase.app","appId":"1:34331964936:web:206cfd6f3b963c0c1043bd","messagingSenderId":"34331964936"};
const remembered=storeKey+'.firebase.remember';
// The previous login marker alone cannot trigger a connection before consent.
const consentVersion='arcade-2027-01';
const utf8=str=>new TextEncoder().encode(str);
const asHex=arr=>Array.from(new Uint8Array(arr),b=>b.toString(16).padStart(2,'0')).join('');
const randomBytes=n=>crypto.getRandomValues(new Uint8Array(n));
const loginAlias=async name=>asHex(await crypto.subtle.digest('SHA-256',utf8('potions-login-v2:'+name)))+'@player.invalid';
let fbReady,fb;
async function startFirebase(){
  const base='https://www.gstatic.com/firebasejs/13.5.1/firebase-';
  const [{initializeApp},A,D]=await Promise.all([import(base+'app.js'),import(base+'auth.js'),import(base+'database.js')]);
  const app=initializeApp(firebaseConfig,'starlight-potions-2');
  const {uid,keep}=session();
  const persistence=uid?(keep?A.indexedDBLocalPersistence:A.browserSessionPersistence):A.inMemoryPersistence;
  const auth=A.initializeAuth(app,{persistence,popupRedirectResolver:A.browserPopupRedirectResolver});
  await auth.authStateReady();
  const db=D.getDatabase(app);
  return {A,D,auth,db};
}
function initializeCloud(){
  if(!fbReady)fbReady=startFirebase().then(client=>{fb=client;return client}).catch(err=>{fbReady=null;throw err});
  return fbReady;
}
const hasGoogle=person=>!!person?.providerData.some(p=>p.providerId==='google.com');
function googleProvider(){
  const provider=new fb.A.GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  return provider;
}
function inTime(request,ms=15000){
  let stop;
  return Promise.race([request,new Promise((_,fail)=>{stop=setTimeout(()=>fail(Error('timeout')),ms)})]).finally(()=>clearTimeout(stop));
}
function gameRef(uid){
  if(!uid||fb.auth.currentUser?.uid!==uid)throw Error('user changed');
  return fb.D.ref(fb.db,'games/'+uid);
}
async function readSlot(uid){
  const data=await inTime(fb.D.get(gameRef(uid)));
  if(fb.auth.currentUser?.uid!==uid)throw Error('user changed');
  return data.val();
}
async function slotKey(uid,name,hex){
  if(!/^[0-9a-f]{64}$/.test(hex))throw Error('key');
  const bytes=Uint8Array.from(hex.match(/../g),h=>parseInt(h,16));
  const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']);
  return {id:uid,key,name};
}
async function seal(u,plain){
  // The payload contains level IDs and moves only. Use compression for long runs.
  let bytes=utf8(plain),mode=0;
  if(bytes.length>16000 && typeof CompressionStream==='function' && typeof DecompressionStream==='function'){
    const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    bytes=new Uint8Array(await new Response(stream).arrayBuffer());mode=1;
  }
  const iv=randomBytes(12),buf=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8(u.id+':'+mode)},u.key,bytes);
  const packed=new Uint8Array(buf.byteLength+13);
  packed[0]=mode;packed.set(iv,1);packed.set(new Uint8Array(buf),13);
  let raw='';
  for(let i=0;i<packed.length;i+=8192)raw+=String.fromCharCode(...packed.subarray(i,i+8192));
  return btoa(raw);
}
async function unseal(u,data){
  const buf=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  let bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(1,13),additionalData:utf8(u.id+':'+buf[0])},u.key,buf.slice(13));
  if(buf[0]===1)bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const value=JSON.parse(new TextDecoder().decode(bytes));
  if(value.v!==1)throw Error('save');
  return value;
}
function session(){
  try{
    const tab=sessionStorage.getItem(remembered);
    const marker=tab||localStorage.getItem(remembered)||'';
    const uid=marker.startsWith(consentVersion+':')?marker.slice(consentVersion.length+1):'';
    if(uid&&localStorage.getItem(storeKey+'.removing.'+uid))return {};
    return {marker,uid,keep:!tab};
  }catch{return {}}
}
function forget(uid){
  for(const kind of ['localStorage','sessionStorage'])try{
    const store=window[kind];
    if(!uid||store.getItem(remembered)===consentVersion+':'+uid)store.removeItem(remembered);
  }catch{}
}
async function persist(uid,keep){
  const {A,auth}=fb;
  const current=session();
  if(current.uid===uid&&current.keep===keep)return keep;
  forget();
  for(const local of keep?[true,false]:[false]){
    try{
      await A.setPersistence(auth,local?A.indexedDBLocalPersistence:A.browserSessionPersistence);
      if(auth.currentUser?.uid!==uid)throw Error('user changed');
      (local?localStorage:sessionStorage).setItem(remembered,consentVersion+':'+uid);
      return local;
    }catch{}
  }
  await A.setPersistence(auth,A.inMemoryPersistence);
  return false;
}
function watch(current){
  const check=()=>{
    const uid=current();
    if(uid&&session().uid!==uid)location.reload();
  };
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  window.addEventListener('storage',e=>{
    if(e.key===remembered||e.key===null)check();
  });
}
const puzzleDraft=uid=>'starlight.nonogram.v1.pending.'+uid;
async function restore(){
  const {uid,keep}=session();
  if(!uid)return null;
  const {auth}=await inTime(initializeCloud());
  if(auth.currentUser?.uid!==uid){forget(uid);return null}
  const row=await readSlot(uid);
  if(!row)throw Error('missing profile');
  const keys=await slotKey(uid,row.name,row.key);
  return {uid,name:keys.name,keep,fb,row,keys,puzzle:{...keys,id:uid+':nonograms'}};
}
async function puzzles(account){
  const {uid,fb:{auth,D,db}}=account;
  if(auth.currentUser?.uid!==uid||session().uid!==uid)throw Error('user changed');
  const row=(await inTime(D.get(D.ref(db,'nonograms/'+uid)))).val();
  if(!row)return {rev:0,values:{}};
  const payload=await unseal(account.puzzle,row.data);
  if(!payload.values||typeof payload.values!=='object')throw Error('invalid save');
  return {rev:row.rev,values:payload.values,data:row.data};
}
async function logout(){
  const client=await inTime(initializeCloud());
  await client.A.signOut(client.auth);
  forget();
}
return {consentVersion,remembered,loginAlias,asHex,randomBytes,slotKey,gameRef,readSlot,inTime,seal,unseal,googleProvider,hasGoogle,initializeCloud,session,forget,persist,watch,restore,puzzles,puzzleDraft,logout};
})();
