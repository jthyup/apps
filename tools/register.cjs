// Register a published app and wire its entry point in one local change.
// Does not publish files. Deploy the destination first, then the hub.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{parseArgs}=require('node:util'),vm=require('node:vm');
const {values:args}=parseArgs({options:{
 id:{type:'string'},name:{type:'string'},url:{type:'string'},category:{type:'string'},emoji:{type:'string'},
 html:{type:'string'},js:{type:'string'},link:{type:'boolean'},check:{type:'boolean'}
}});
function requireOk(cond,message){if(!cond)throw Error(message)}
const read=p=>fs.readFileSync(p,'utf8'), page=path.join(__dirname,'..','index.html'),source=read(page);
const tag=/<script id="app-data" type="application\/json">([\s\S]*?)<\/script>/;
const match=source.match(tag);
requireOk(match,'모음 데이터가 없습니다.');
const list=JSON.parse(match[1]);
const logic=source.match(/\/\/ BEGIN catalog visits([\s\S]*?)\/\/ END catalog visits/);
requireOk(logic,'방문 집계 설정을 확인하세요.');
function registry(){
 const ctx=vm.createContext({list});
 return vm.runInContext(logic[1]+'\nplanVisits(list)',ctx,{timeout:500});
}
const address=s=>{
 const u=new URL(s);
 requireOk(u.protocol==='https:'&&!u.username&&!u.password,'공개 HTTPS 주소를 사용하세요.');
 return u;
};
function sameURL(a,b){return a.href.replace(/\/index\.html$/,'/').replace(/\/$/,'')===b.href.replace(/\/index\.html$/,'/').replace(/\/$/,'')}
const id=args.id;
requireOk(/^[a-z][a-z0-9-]{0,49}$/.test(id||'')&&id!=='hub','--id 는 앱의 고정 영문 코드입니다.');
requireOk([args.html,args.js,args.link].filter(Boolean).length===1,'운영 원본 --html, --js 또는 외부 앱 --link 중 하나를 지정하세요.');
const url=address(args.url);
requireOk(!url.search&&!url.hash,'공개용 기본 주소만 지정하세요. 로그인·공유용 값은 제외하세요.');
requireOk(args.name?.trim() && args.name.length<=120,'공개 앱 이름을 지정하세요.');
const old=list.apps.find(a=>a.id===id);
requireOk(!list.apps.some(a=>a.id!==id&&sameURL(new URL(a.url),url)),'이 주소는 이미 다른 앱으로 등록되어 있습니다.');
const a=old||{id,emoji:'🧩',category:'기타',status:'active',pinned:false,memo:'',versions:[]};
if(!old)list.apps.push(a);
a.name=args.name.trim();a.url=url.href;
if(args.category)a.category=args.category;
if(args.emoji)a.emoji=args.emoji;
if(!list.categories.includes(a.category))list.categories.push(a.category);
const entry=registry().find(r=>r.card.id===id);
requireOk(entry&&entry.card.visitNo,'이미 연결된 기존 앱은 원래 집계 코드를 유지하세요.');
const key=entry.key;
let changes=[];
if(!args.link){
 const filename=path.resolve(args.html||args.js);
 requireOk(filename!==page && fs.lstatSync(filename).isFile() && (args.html?/\.html?$/i:/\.[cm]?js$/i).test(filename),'올바른 웹 진입 파일을 지정하세요.');
 const input=read(filename),nl=input.includes('\r\n')?'\r\n':'\n';
 const original=source.match(/function countVisit\(app\) \{[\s\S]*?\n\}/);
 requireOk(original,'집계 코드가 없습니다.');
 const fn=original[0].replaceAll('\r','').replace("'https://jthyup.github.io'",JSON.stringify(url.origin));
 const js=(';('+fn+')('+JSON.stringify(key)+');').replaceAll('\n',nl);
 const block=args.html?'<script data-visit="daily">'+nl+js+nl+'</script>':js;
 if(!input.includes(block)){
  requireOk(!input.includes('webapps.visitDay.')&&!input.includes('data-visit="daily"'),'기존 집계 코드가 있어 중복 추가하지 않았습니다.');
  let updated;
  if(args.html){
    requireOk(!/http-equiv\s*=\s*["']?Content-Security-Policy/i.test(input),'통신 제한을 유지하세요. 허용된 웹 진입 파일을 쓰거나 연결 링크를 사용하세요.');
    requireOk(/<\/title>/i.test(input),'웹 진입 HTML의 제목이 없습니다.');
    updated=input.replace(/<\/title>/i,m=>m+nl+block+nl);
  }else{
    updated=input+nl+block+nl;
  }
  changes.push([filename,updated]);
 }
 a.visitMode='direct';
}else{
 requireOk(!old||old.visitMode!=='direct','직접 집계 중인 앱은 중복 집계하지 않습니다.');
 delete a.visitMode;
}
const nl=source.includes('\r\n')?'\r\n':'\n';
const json=JSON.stringify(list,null,2).replaceAll('<','\\u003c').replaceAll('\n',nl);
const out=source.replace(tag,()=>'<script id="app-data" type="application/json">'+nl+json+nl+'</script>');
if(out!==source)changes.push([page,out]);
if(!args.check) for(const [file,body] of changes)fs.writeFileSync(file,body);
console.log((args.check?'미리 확인':'등록 준비 완료')+' · '+key+' · '+a.name+' · '+(args.link?'모음 및 공유 링크':'앱 직접 방문')+' · 변경 '+changes.length+'개');
