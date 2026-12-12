"""One recovery point: no live locks, credentials, OAuth caches or activity projections."""
from pathlib import Path
import os,sys,sqlite3,subprocess,tempfile,datetime,hashlib,shutil,re,fcntl,json
os.umask(0o077)
root,dest=map(Path,sys.argv[1:3])
peer=sys.argv[3]
if not re.fullmatch('[a-zA-Z0-9._-]+:/[-/a-zA-Z0-9_.]+',peer) or '..' in peer:raise ValueError('Invalid host binding')
host,remote=peer.split(':')
lock=(dest/'.backup.lock').open('a')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
live=(root/'live').resolve(strict=True)
if live.parent!=root/'releases' or not re.fullmatch('[a-f0-9]{40}',live.name):raise ValueError('Unknown release')
def sha(file):
    with file.open('rb') as src:return hashlib.file_digest(src,'sha256').hexdigest()
def verify(db):
    with sqlite3.connect(db.as_uri()+'?mode=ro&immutable=1',uri=True) as conn:
        if conn.execute('pragma integrity_check').fetchall()!=[('ok',)]:raise RuntimeError('Invalid database')
def ssh(cmd,file=None):
    return subprocess.check_output(['ssh','-oBatchMode=yes','-oStrictHostKeyChecking=yes','-oConnectTimeout=12',host,cmd],stdin=file,timeout=180).decode().strip()
name=datetime.datetime.now(datetime.timezone.utc).strftime('office-%Y%m%dT%H%M%SZ-')+live.name[:12]+'.tar.zst'
with tempfile.TemporaryDirectory(dir=dest) as t:
    tmp=Path(t); image=tmp/'image';image.mkdir()
    shutil.copytree(live,image/'release')
    src=root/'installation';target=image/'installation';target.mkdir()
    shutil.copy2(src/'install.json',target/'install.json')
    shutil.copytree(src/'bundle',target/'bundle')
    units=image/'units';units.mkdir()
    for part in ['', '-backup', '-calendar','-activity']:
        for suffix in (['service','timer'] if part else ['service']):
            filename='focusa-operators'+part+'.'+suffix
            shutil.copy2(Path('/etc/systemd/system')/filename,units/filename)
    if (src/'runtime').exists():
        dbdir=target/'runtime';dbdir.mkdir()
        shutil.copy2(src/'runtime/installation.private.json',dbdir)
        if (src/'runtime/logs').is_dir():shutil.copytree(src/'runtime/logs',dbdir/'logs')
        for key in ['board.sqlite','cms.sqlite']:
            db=src/'runtime'/key
            with sqlite3.connect(db.as_uri()+'?mode=ro',uri=True,timeout=5) as a, sqlite3.connect(dbdir/key) as b:
                a.backup(b,pages=256)
            verify(dbdir/key)
    if (root/'live').resolve()!=live:raise RuntimeError('Release moved while copying')
    digest={str(p.relative_to(image)):sha(p) for p in image.rglob('*') if p.is_file()}
    (image/'contents.json').write_text(json.dumps(dict(commit=live.name,files=digest),sort_keys=True))
    subprocess.run(['tar','--zstd','-cf',tmp/name,'-C',image,'.'],check=True)
    restored=tmp/'restore';restored.mkdir()
    subprocess.run(['tar','--zstd','-xf',tmp/name,'-C',restored],check=True)
    if any(sha(restored/key)!=value for key,value in digest.items()):raise RuntimeError('Restore mismatch')
    for db in (restored/'installation/runtime').glob('*.sqlite'):verify(db)
    subprocess.run(['node', restored/'release/ops/restore-check.mjs', restored],check=True,timeout=40)
    result=dest/name
    if result.exists():raise RuntimeError('Duplicate backup')
    (tmp/name).rename(result)
checksum=sha(result)
(dest/(name+'.sha256')).write_text(checksum+'  '+name+'\n')
with result.open('rb') as src:
    seen=ssh(f"set -eu; umask 077; mkdir -p {remote}; cd {remote}; test ! -e {name}; cat >.{name}.part; test \"$(sha256sum .{name}.part|cut -d' ' -f1)\" = {checksum}; mv .{name}.part {name}; sha256sum {name}",src)
if seen.split()[0]!=checksum:raise RuntimeError('Destination checksum mismatch')
print('Restored and verified',name,len(digest),'files,',len(list((root/'installation/runtime').glob('*.sqlite'))),'databases; independent host matches')
