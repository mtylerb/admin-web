"""Run from a clean build of the pinned source. Arguments: official .deb and output directory."""
from pathlib import Path
import hashlib, os, shutil, subprocess as sp, sys, tempfile
pkg = 'grommunio-admin-web'
version = '6.0.0.34.cf317d5e-1+251.1'
custom = version + '+draco1'
source, out = map(lambda p: Path(p).resolve(), sys.argv[1:])
assert hashlib.sha256(source.read_bytes()).hexdigest() == '442bd0289a9c1fc94238feeb9266592f0ec855bac1969e2dea91e3cf16f5480d'
assert sp.check_output(['git','rev-parse','HEAD'],text=True).strip() == '6e25fc45605c259d37c5aa0010af1d51d10e59c7'
sp.run(['git','diff','--exit-code','HEAD'],check=True)
out.mkdir(parents=True,exist_ok=True)
deb = out / f'{pkg}_{custom}_all.deb'
os.environ['SOURCE_DATE_EPOCH'] = '1797524416'
def md5(p):
    return hashlib.md5(p.read_bytes()).hexdigest()
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)/'root'
    sp.run(['dpkg-deb','-R',source,root],check=True)
    app = root/'usr/share'/pkg
    meta = root/'DEBIAN'
    scripts = {p.name:(p.read_bytes(),p.stat().st_mode) for p in meta.iterdir() if p.name not in ('control','md5sums')}
    def units():
        return sum((p.stat().st_size+1023)//1024 if p.is_file() else 1 for p in (root/'usr').rglob('*'))
    before = units()
    # Replace only the Vite JS graph and its entry HTML. Retain distro-optimized images.
    for f in (app/'static').rglob('*.js'):
        f.unlink()
    for f in Path('build/static').rglob('*.js'):
        target = app/f.relative_to('build')
        shutil.copyfile(f,target)
        target.chmod(0o644)
    shutil.copyfile('build/index.html',app/'index.html')
    assert len(list((app/'static').rglob('*.js'))) == len(list(Path('build/static').rglob('*.js'))) > 0
    assert {f.relative_to(app) for f in app.rglob('*')} == {f.relative_to('build') for f in Path('build').rglob('*')}
    for f in app.rglob('*'):
        if f.is_file() and f.name != 'panik-BOEPKtjy.png':
            assert f.read_bytes() == (Path('build')/f.relative_to(app)).read_bytes(), f
    control = (meta/'control').read_text().replace('Version: '+version,'Version: '+custom)
    control = control.replace('Installed-Size: 19449','Installed-Size: '+str(19449+units()-before))
    (meta/'control').write_text(control)
    files = sorted(p for p in (root/'usr').rglob('*') if p.is_file())
    (meta/'md5sums').write_text(''.join(f'{md5(p)}  {p.relative_to(root)}\n' for p in files))
    sp.run(['dpkg-deb','--root-owner-group','-Zxz','-z6','--build',root,deb],check=True)
    check = Path(tmp)/'check'
    sp.run(['dpkg-deb','-R',deb,check],check=True)
    sp.run(['md5sum','--quiet','-c','DEBIAN/md5sums'],cwd=check,check=True)
    for name,(data,mode) in scripts.items():
        p = check/'DEBIAN'/name
        assert p.read_bytes()==data and p.stat().st_mode==mode
    assert (check/'DEBIAN/control').read_text()==control
    for p in files:
        q=check/p.relative_to(root)
        assert q.stat().st_mode==p.stat().st_mode and q.read_bytes()==p.read_bytes()
    print(len(files),'files verified')
