"""Nauvis Foundry – single-user localhost server, stdlib only."""
from pathlib import Path
import sys
sys.dont_write_bytecode=True
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
import os,webbrowser,threading,hashlib,secrets,time,tempfile,copy,traceback,gzip,json,zipfile,shutil
from engine import Engine
import advisor
from planner import generate,preview
ROOT=Path(__file__).resolve().parent
SAVES=Path(os.environ.get('FACTORIO_SAVES',str(Path(os.environ.get('APPDATA',''))/'Factorio'/'saves'))).resolve()
KEY=secrets.token_urlsafe(24)
MAX=256*1024*1024
LOCK=threading.Lock()
LAST=time.monotonic()
state={}
def saved():
 if not SAVES.is_dir():return {}
 out={}
 for p in SAVES.glob('*.zip'):
  try:
   if not p.is_file() or p.is_symlink() or p.resolve().parent!=SAVES:continue
   a=p.stat()
   key=hashlib.sha256((p.name+':'+str(a.st_mtime_ns)+KEY).encode()).hexdigest()[:20]
   out[key]=(p,{'id':key,'name':p.name,'bytes':a.st_size,'time':int(a.st_mtime*1000)})
  except OSError:pass
 return dict(sorted(out.items(),key=lambda it:-it[1][1]['time']))

def checksave(z):
 if z.stat().st_size>MAX: raise ValueError('256MB 이하의 세이브를 선택해 줘.')
 if not zipfile.is_zipfile(z):raise ValueError('팩토리오 세이브 ZIP을 선택해 줘.')
 with zipfile.ZipFile(z) as f:
  names=f.infolist()
  if len(names)>10000 or sum(i.file_size for i in names)>1024**3 or any(i.flag_bits&1 for i in names):raise ValueError('이 압축 파일은 용량이나 형식 때문에 읽을 수 없어.')
  if any('..' in Path(i.filename).parts or ':' in i.filename or i.filename.startswith(('/','\\')) for i in names):raise ValueError('잘못된 압축 파일 경로야.')
  if not any(i.filename.endswith(('/level.dat','/level.dat0')) for i in names):raise ValueError('이 ZIP에서 팩토리오 월드 데이터를 찾을 수 없어.')

def encode(a):return json.dumps(a,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode('utf8')
def scan(path,display):
 checksave(path)
 work=tempfile.TemporaryDirectory(prefix='nauvis_',ignore_cleanup_errors=True)
 try:
  root=Path(work.name)
  fixed=root/'chosen.zip'
  shutil.copyfile(path,fixed)
  checksave(fixed)
  eng=Engine(root)
  scene=eng.scan(fixed)
  info=preview(scene)
  if not info['recipes']:raise ValueError('이 월드에서 지원하는 제작법을 찾지 못했어. 나우비스의 연구 상태를 확인해 줘.')
  token=secrets.token_urlsafe(12)
  info.update({'id':token,'file':display})
  data=gzip.compress(encode(info),compresslevel=2)
  old=state.get('temp')
  state.clear()
  state.update(temp=work,scene=scene,info=info,eng=eng,token=token)
  if old: old.cleanup()
  return data
 except Exception:
  work.cleanup()
  raise
def execute(op,p):
 if op=='scan':
  x=saved().get(p.get('save'))
  if not x:raise ValueError('저장 목록이 바뀌었어. 목록을 새로고침한 뒤 다시 골라 줘.')
  return scan(x[0],x[1]['name'])
 if not state or p.get('id')!=state.get('token'):raise ValueError('현재 세이브를 다시 분석해 줘.')
 if op=='advice':
  return advisor.advise(state['info'],p.get('question',''))
 if op=='plan':
  a=generate(state['scene'],state['info'],p)
  a['key']=secrets.token_urlsafe(10)
  state['last']=a
  return a
 if op=='test':
  a=state.get('last')
  if not a or a['key']!=p.get('key'):raise ValueError('최근에 만든 청사진을 선택해 줘.')
  return state['eng'].validate(a['code'],a['anchor'],a['offset'])
 raise ValueError('알 수 없는 요청이야.')

class Handler(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def send(self,content,status=200,mime='application/json; charset=utf-8',gz=False):
  if not isinstance(content,bytes): content=encode(content)
  self.send_response(status)
  self.send_header('Content-Type',mime)
  self.send_header('Content-Length',str(len(content)))
  self.send_header('Cache-Control','no-store')
  self.send_header('X-Content-Type-Options','nosniff')
  self.send_header('Referrer-Policy','no-referrer')
  self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
  if gz:self.send_header('Content-Encoding','gzip')
  self.end_headers()
  self.wfile.write(content)
 def same(self):
  return self.headers.get('Host')==self.server.addr and self.headers.get('Origin',self.server.url)==self.server.url
 def do_GET(self):
  global LAST
  if not self.same():return self.send({},403)
  LAST=time.monotonic()
  path=urlsplit(self.path).path
  if path=='/':return self.send((ROOT/'index.html').read_bytes().replace(b'__SESSION_KEY__',KEY.encode()),mime='text/html; charset=utf-8')
  if path=='/api/provider' and self.headers.get('X-Key')==KEY:return self.send(advisor.status())
  if path=='/intent.js':
   source=ROOT/'intent.js'
   if not source.exists():source=ROOT.parent/'intent.js'
   return self.send(source.read_bytes(),mime='text/javascript; charset=utf-8')
  if path in ['/style.css','/ui.js','/map.js','/assist.js']:return self.send((ROOT/path[1:]).read_bytes(),mime=('text/css' if path.endswith('.css') else 'text/javascript')+'; charset=utf-8')
  if path=='/api/list' and self.headers.get('X-Key')==KEY:return self.send({'saves':[u for _,u in saved().values()]})
  return self.send({},404)
 def do_POST(self):
  global LAST
  if not self.same() or self.headers.get('X-Key')!=KEY:return self.send({},403)
  LAST=time.monotonic()
  op=self.path.split('/')[-1]
  if self.path not in ('/api/scan','/api/plan','/api/test','/api/file','/api/advice'):return self.send({},404)
  if not LOCK.acquire(False):return self.send({'error':'다른 분석이 진행 중이야. 잠깐 뒤에 다시 시도해 줘.'},409)
  try:
   n=int(self.headers.get('Content-Length','-1'))
   if not 0<n<=(MAX if op=='file' else 20000):raise ValueError('올바른 크기의 저장 파일을 선택해 줘. 최대 256MB까지 지원해.')
   if op=='file':
    with tempfile.TemporaryDirectory(prefix='nauvis_in_') as tmp:
     z=Path(tmp)/'local.zip'
     with z.open('wb') as o:
      while n:
       buf=self.rfile.read(min(n,1024*1024))
       if not buf:raise ValueError('파일을 끝까지 읽지 못했어.')
       o.write(buf);n-=len(buf)
     r=scan(z,'직접 선택한 세이브')
   else:
    params=json.loads(self.rfile.read(n))
    if not isinstance(params,dict):raise ValueError('잘못된 요청 형식')
    r=execute(op,params)
   if isinstance(r,bytes):self.send(r,gz=True)
   else:self.send(r)
  except (ConnectionAbortedError,BrokenPipeError,ConnectionResetError):pass
  except Exception as exc:
   if op!='advice' and sys.stderr:traceback.print_exc()
   msg=str(exc) if isinstance(exc,(RuntimeError,ValueError,FileNotFoundError)) else '처리하지 못했어. 파일 상태와 현재 사용 중인 게임 버전, 모드 설정을 확인해 줘.'
   self.send({'error':msg[:440]},400)
  finally:LOCK.release()
def main():
 start=int(os.environ.get('FOUNDRY_PORT','0'))
 for port in [start,0]:
  try:srv=ThreadingHTTPServer(('127.0.0.1',port),Handler);break
  except OSError:
   if port==0:raise
 srv.addr='127.0.0.1:'+str(srv.server_port)
 srv.url='http://'+srv.addr
 srv.timeout=1
 print('Nauvis Studio  |  '+srv.url+'  |  Press Ctrl+C to close.',flush=True)
 if '--no-browser' not in sys.argv:webbrowser.open(srv.url)
 try:
  while time.monotonic()-LAST<7200 or LOCK.locked():srv.handle_request()
 except KeyboardInterrupt:pass
 finally:
  srv.server_close()
  if state.get('temp') and not LOCK.locked():state['temp'].cleanup()
if __name__=='__main__':main()

