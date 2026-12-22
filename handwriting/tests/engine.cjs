// Node 20+ and @napi-rs/canvas. Run against trusted local project code only.
const {Canvas,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const assert=require('node:assert/strict')
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8')
const html=read('../index.html')
const demo=read('review.html')
const script=(s,id)=>s.split('id="'+id+'">')[1].split('</script>')[0]
const layouts=JSON.parse(script(html,'layouts'))
const app=html.split('</script><script>const W=')[1].split('</script>')[0]
for(const s of [html,demo])for(const m of s.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 if(!m[1].includes('application/json'))new vm.Script(m[2])
}
function engine(source){
 // Fix only the randomized family identifier for deterministic byte comparisons.
 const scope={TextEncoder,crypto:{getRandomValues:a=>a.fill(1234)},OffscreenCanvas:Canvas,atob,console,createImageBitmap:async blob=>{
  const pic=await loadImage(blob);pic.close=()=>{};return pic
 }}
 const code=(source.includes('id="cellTools"')?script(source,'cellTools')+'\n':'')+script(source,'engine')
 return vm.runInNewContext(code+'\n;({make,registration,readPage,scan,sheets,'+
  'reviewPages:typeof reviewPages==="function"&&reviewPages,'+
  'extra:typeof representatives==="function"&&{extractMask,analyzeMask,representatives}})',scope)
}
const worker=engine(html)
const order=vm.runInNewContext('const W=2482,H=3510;'+app.slice(app.indexOf('function identify'),app.indexOf('const pageLabels'))+
 app.slice(app.indexOf('const promptMasks='),app.indexOf('async function inspectPage'))+
 app.slice(app.indexOf('function decide'),app.indexOf('async function render'))+
 ';({decide,rankPages,pageEvidence})',{layouts,atob})
const fixture=vm.runInNewContext('('+demo.slice(demo.indexOf('async function fixture('),demo.indexOf('async function load('))+')',{
 document:{createElement:()=>{
  const c=new Canvas(1,1)
  c.toBlob=cb=>cb(c.toBuffer('image/jpeg',93))
  return c
 }},
 File:class{constructor([blob]){return blob}}
})
const noop=()=>{}
async function run(){
 assert.equal(JSON.stringify(worker.sheets),JSON.stringify(layouts))
 const files=[],scores=[]
 for(const [i,boxes] of layouts.entries()){
  const blob=await fixture(i,boxes)
  files.push({blob,turn:0})
  const page=await worker.readPage(blob),info=worker.registration(page,i)
  assert.equal(info.recovered,i===2)
  scores.push(order.pageEvidence(info).score)
  page.width=1
 }
 const rank=indices=>order.rankPages(indices.map(i=>scores[i]))
 const shuffled=rank([2,0,4,3,1])
 assert.ok(shuffled.every(c=>c.clear))
 assert.deepEqual(Array.from(shuffled,c=>c.best),[2,0,4,3,1])
 for(const [ids,state] of [[[0,1,2,3],'ok'],[[0,1,2,3,4],'ok'],[[0,1,2,4],'missing'],[[0,1,1,3],'duplicate'],[[2,1,3,0],'mismatch']]){
  assert.equal(order.decide(rank(ids)),state)
 }
 assert.equal(order.decide(order.rankPages(Array(4).fill([0,0,0,0,0]))),'review')
 console.log('PASS order, mixed symbols, duplicates, uncertainty, tilt, missing corner')
 const cells=await worker.reviewPages(files,noop)
 if(process.env.DEMO_JSON)fs.writeFileSync(process.env.DEMO_JSON,JSON.stringify(cells.map(c=>[c.char,Buffer.from(c.gray).toString('base64')])))
 assert.equal(cells.length,400)
 assert.equal(cells.map(c=>c.char).join(''),layouts.slice(0,4).flat().map(b=>b[0]).join(''))
 assert.equal(cells[2].warning,'빈칸')
 assert.equal(cells[7].warning,'작은 글씨')
 assert.equal(cells[11].warning,'가장자리')
 const {analyzeMask,extractMask,representatives}=worker.extra
 for(const c of cells)c.edit=0
 const changed=cells.map((c,i)=>i===2?{...c,...analyzeMask(extractMask(c.gray,200)),edit:1}:c)
 assert.equal(changed[2].warning,'')
 assert.equal(changed[2].char,'급')
 assert.deepEqual(Array.from(changed,(c,i)=>Buffer.compare(c.mask,cells[i].mask)?i:-1).filter(i=>i!==-1),[2])
 const twins=cells.filter(c=>c.char==='은').map(c=>({...c}))
 twins[1].edit=1
 assert.equal(representatives(twins).get('은'),twins[1])
 twins[1].skip=true
 assert.notEqual(representatives(twins).get('은'),twins[1])
 const request=(set,symbol=true)=>({cells:set.map(({mask,edit,skip})=>({mask,edit,skip})),symbolPage:symbol?files[4]:null,name:'검수체',fix:false})
 await assert.rejects(worker.make(request(cells.slice(1)),noop),/다시 확인/)
 await assert.rejects(worker.make(request(cells.map((c,i)=>({...c,skip:i<36}))),noop),/65칸/)
 console.log('PASS 400 aligned cells, 3 warnings, one edit, 399 unchanged, duplicate preference, exclusion, minimum')
 const baseline=await worker.make(request(cells),noop)
 const corrected=await worker.make(request(changed),noop)
 const four=await worker.make(request(changed,false),noop)
 assert.equal(baseline.counts[0],99)
 assert.ok(baseline.counts[4]>0)
 assert.equal(corrected.counts[0],100)
 assert.equal(corrected.count,224)
 assert.equal(four.counts.length,4)
 assert.notEqual(Buffer.compare(baseline.bytes,corrected.bytes),0)
 assert.equal(Buffer.from(corrected.bytes).readUInt32BE(0),65536)
 console.log('PASS TTF, 4/5 pages, edit reflected in output',corrected.bytes.length)
 if(process.env.REFERENCE_HTML){
  const old=engine(fs.readFileSync(process.env.REFERENCE_HTML,'utf8'))
  const reference=await old.make({files,name:'검수체',fix:false},noop)
  assert.equal(Buffer.compare(reference.bytes,baseline.bytes),0)
  console.log('PASS untouched font matches the reference byte for byte')
 }
 if(process.env.OUT_TTF)fs.writeFileSync(process.env.OUT_TTF,corrected.bytes)
}
run().catch(e=>{console.error(e);process.exitCode=1})
