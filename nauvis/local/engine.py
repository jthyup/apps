"""Isolate local Factorio --benchmark runs from the user's game and saves."""
from __future__ import annotations
import base64
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import threading
from zipfile import ZipFile, BadZipFile
import zlib

ROOT=Path(__file__).resolve().parent
def installation():
    roots=[os.environ.get("FACTORIO_DIR"),r"C:\Program Files (x86)\Steam\steamapps\common\Factorio",
           r"C:\Program Files\Factorio",r"C:\Games\Factorio"]
    for root in roots:
        if root and (Path(root)/'bin/x64/factorio.exe').is_file():
            return Path(root).resolve()
    raise RuntimeError("팩토리오를 찾지 못했어. FACTORIO_DIR 환경 변수에 게임 설치 폴더를 지정해 줘.")


def korean(game):
    names={}
    for package in ('base','space-age','quality','elevated-rails'):
        for file in (game/'data'/package/'locale/ko').glob('*.cfg'):
            active=False
            for line in file.read_text(encoding='utf-8-sig').splitlines():
                if line.startswith('['):
                    active=line.strip() in ('[item-name]','[entity-name]','[equipment-name]')
                elif active and '=' in line and not line.startswith(';'):
                    k,v=line.split('=',1)
                    if v and '__' not in v:
                        names[k]=v
    return names


def prepare_snapshot(source, dest):
    # Never extract an uploaded archive. Preserve only Factorio's level data,
    # excluding all scenario scripts, locale, imported mods and unknown paths.
    try:
        with ZipFile(source) as z, ZipFile(dest,'w') as new:
            parts=[i for i in z.infolist() if re.fullmatch(r'[^/\\]+/(?:level-init\.dat|level\.dat(?:[0-9]+|metadata)?|script\.dat)',i.filename)]
            if (not parts or len(parts)>4096 or len({p.filename.split('/')[0] for p in parts})!=1 or
                len({p.filename for p in parts})!=len(parts) or not any(p.filename.endswith(('/level.dat0','/level.dat')) for p in parts)):
                raise ValueError("일반 팩토리오 세이브 ZIP 파일을 선택해 줘.")
            if sum(p.file_size for p in parts)>1_500_000_000:
                raise ValueError("압축 해제 후 1.5GB를 넘는 세이브는 지원하지 않아.")
            for item in parts:
                new.writestr('copy/'+item.filename.split('/')[1],z.read(item))
    except BadZipFile as e:
        raise ValueError("세이브 ZIP을 읽지 못했어. 자동 저장이 끝난 뒤 다시 선택해 줘.") from e


class Engine:
    def __init__(self,workdir: Path):
        self.work=Path(workdir).resolve()
        self.work.mkdir(exist_ok=True,parents=True)
        self.game=installation()
        self.lock=threading.RLock()
        self.mods=self.work/'mods'
        self.mods.mkdir(exist_ok=True)
        self.saves=self.work/'saves'
        self.saves.mkdir(exist_ok=True)
        self.src=self.saves/'baseline.zip'
        self.config=self.work/'config.ini'
        self.config.write_text(f'[path]\nread-data={self.game/"data"}\nwrite-data={self.work}\n[other]\ncheck-updates=false\n',encoding='utf8')
        self._mods()

    def _mods(self):
        # Use only locally installed, enabled mods. Never honor paths in a save.
        base=Path(os.environ['APPDATA'])/'Factorio'/'mods'
        path=base/'mod-list.json'
        if not path.is_file():return
        enabled=[m for m in json.loads(path.read_text(encoding='utf-8-sig'))['mods'] if m.get('enabled')]
        for m in enabled:
            name=m['name']
            if not re.fullmatch(r'[\w .-]+',name) or name in ('.','..'):
                raise ValueError("사용 중인 모드의 이름을 확인해 줘.")
            if (self.game/'data'/name).is_dir():continue
            pattern=re.compile(re.escape(name)+r'_([0-9]+(?:\.[0-9]+)*)\.zip')
            candidates=[(tuple(map(int,match.group(1).split('.'))),f) for f in base.glob('*.zip') if (match:=pattern.fullmatch(f.name))]
            if not candidates:
                raise ValueError(f'{name} 모드 ZIP을 찾지 못했어. 설치된 모드를 확인해 줘.')
            f=max(candidates)[1]
            shutil.copyfile(f,self.mods/f.name)
        (self.mods/'mod-list.json').write_text(json.dumps({'mods':enabled}),encoding='utf8')
        if (base/'mod-settings.dat').is_file():shutil.copyfile(base/'mod-settings.dat',self.mods/'mod-settings.dat')

    def _run(self,script,output="result.json"):
        dst=self.saves/'analysis.zip'
        shutil.copyfile(self.src,dst)
        with ZipFile(dst,'a') as z:z.writestr('copy/control.lua',script.encode('utf8'))
        out=self.work/'script-output'/output
        out.unlink(missing_ok=True)
        args=[self.game/'bin/x64/factorio.exe','--config',self.config,'--mod-directory',self.mods,
              '--benchmark',dst,'--benchmark-ticks','3','--benchmark-runs','1']
        try:
            r=subprocess.run(args,creationflags=subprocess.CREATE_NO_WINDOW|subprocess.BELOW_NORMAL_PRIORITY_CLASS,
                cwd=self.work,timeout=120,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        except subprocess.TimeoutExpired as err:
            raise RuntimeError('팩토리오 분석에 2분 넘게 걸려 중단했어. 게임 버전과 모드 구성을 확인해 줘.') from err
        if r.returncode or not out.exists():
            raise RuntimeError('이 세이브를 읽거나 청사진을 시험하지 못했어. 설치한 게임 및 활성 모드가 세이브와 호환되는지 확인해 줘.')
        return json.loads(out.read_bytes())

    def scan(self,path: Path):
        with self.lock:
            prepare_snapshot(Path(path),self.src)
            data=self._run((ROOT/'scan.lua').read_text(encoding='utf-8-sig'))
        if data.get('error'):raise ValueError(data['error'])
        names=korean(self.game)
        for key in ('entities','recipes','geo','water'):
            if not data.get(key):data[key]=[]
        for r in data['recipes']:
            r['label']=names.get(r['name'],r['name'])
            r['hand']=data.get('hand',1)
        data['labels']={i:names[i] for i in ({r['name'] for r in data['recipes']}|{i for r in data['recipes'] for i in r['inputs']}|set(data['counts'])) if i in names}
        return data

    def validate(self,code: str,anchor,offset=None):
        if not self.src.is_file():raise ValueError('먼저 세이브를 분석해 줘.')
        if len(code)>1_500_000 or not re.fullmatch(r'0[A-Za-z0-9+/]+={0,2}',code):raise ValueError('설계도 문자열이 올바르지 않아.')
        dec=zlib.decompressobj()
        value=dec.decompress(base64.b64decode(code[1:],validate=True),20_000_000)
        if not dec.eof:raise ValueError('설계도 크기를 확인해 줘.')
        bp=json.loads(value)['blueprint']
        parts=bp['entities']
        if not 0<len(parts)<=12000:raise ValueError('설계도의 시설 수를 확인해 줘.')
        def point(v):
            x,y=map(float,v)
            if not (abs(x)<=2000000 and abs(y)<=2000000):raise ValueError('좌표가 올바르지 않아.')
            return (x,y)
        anchor=point(anchor)
        if offset is None:
            g=bp.get('snap-to-grid',{})
            off=bp.get('position-relative-to-grid',{})
            if not bp.get('absolute-snapping'):raise ValueError('절대 좌표 설계도가 필요해.')
            offset=[math.floor((anchor[i]-off.get(k,0))/g[k])*g[k]+off.get(k,0) for i,k in enumerate('xy')]
        dx,dy=point(offset)
        expected=[]
        for q in parts:
            x,y=point([q['position']['x'],q['position']['y']])
            recipe=q.get('recipe','')
            if isinstance(recipe,dict):recipe=recipe['name']
            expected.append([q['name'],x+dx,y+dy,q.get('direction',0),recipe,q.get('type','')])
        # JSON literal is converted to a numeric byte escape sequence. No part
        # of a user-provided label, name or coordinate can become Lua code.
        def value_lua(obj):
            raw=json.dumps(obj,separators=(',',':')).encode('ascii')
            return 'helpers.json_to_table("'+''.join('\\%03d'%c for c in raw)+'")'
        src=(ROOT/'validate.lua').read_text(encoding='utf-8-sig')
        src='local code="'+code+'"\nlocal function get_data() return '+value_lua([anchor,expected])+' end\n'+src
        with self.lock:
            v=self._run(src,"validation.json")
        if not v.get('blockers'):v['blockers']=[]
        v['message']='배치 확인 완료' if v['ok'] else '기존 시설이나 지형과 겹치는 곳이 있어.'
        if v.get('locked'):v['message']='아직 연구되지 않은 조립법이 있어.'
        if v['ok'] and not v['power']:v['message']+=' · 전력 연결 필요'
        return v
