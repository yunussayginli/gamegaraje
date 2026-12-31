"""Windows x64. Bütün araçlar ve kaynaklar yalnızca .fdm altında kalır."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys

work = Path(__file__).resolve().parents[2] / '.fdm'
work.mkdir(exist_ok=True)
os.chdir(work)


def run(*args):
    subprocess.run(args, check=True)


def download(url, path, expected):
    def matches():
        if not path.is_file():
            return False
        with path.open('rb') as archive:
            return hashlib.file_digest(archive, 'sha256').hexdigest() == expected

    if not matches():
        run('curl.exe', '-fsSL', '--retry', '4', '--retry-all-errors', url, '-o', path)
    if not matches():
        raise RuntimeError(f'SHA-256 doğrulanamadı: {path}')


def extract(path, *members):
    run('tar.exe', '-xf', path, *members)


download('https://codeload.github.com/JSBSim-Team/jsbsim/tar.gz/refs/tags/v1.2.4',
         Path('jsbsim.tar.gz'), '73642c2ee698dad426899ef1752300b59ff5b3a3c48efb5aa01d71188970b1e9')
if not Path('jsbsim-1.2.4/.ready').exists():
    extract('jsbsim.tar.gz', 'jsbsim-1.2.4/src', 'jsbsim-1.2.4/COPYING', 'jsbsim-1.2.4/CMakeLists.txt')
    Path('jsbsim-1.2.4/.ready').touch()

packages = ['cmake==3.31.6', 'ninja==1.11.1.4', 'jsbsim==1.2.4', 'numpy==2.3.1']
missing = [pkg for pkg in packages if not (work / 'host' / (pkg.replace('==', '-') + '.dist-info')).exists()]
if missing:
    run(sys.executable, '-m', 'pip', 'install', '--disable-pip-version-check', '--no-deps',
        '--only-binary=:all:', '--target', 'host', *missing)

download('https://codeload.github.com/emscripten-core/emsdk/tar.gz/refs/tags/4.0.21',
         Path('emsdk.tar.gz'), 'af986f9594c68df24a9dc70ba9849eec1e9fbe8ddc2e797d5458cadb58b335b7')
sdk = Path('emsdk-4.0.21')
if not (sdk / 'emsdk.py').is_file():
    extract('emsdk.tar.gz')
os.chdir(sdk)
release = 'd70a5da89b3e673bf6a482724478fc17e81e575e'
if not Path('upstream/emscripten/emcc.bat').is_file():
    Path('downloads').mkdir(exist_ok=True)
    download(f'https://storage.googleapis.com/webassembly/emscripten-releases-builds/win/{release}/wasm-binaries.zip',
             Path(f'downloads/{release}-wasm-binaries.zip'),
             '79b3a6b77cf8015cc07ad25353f17f1828e731b0d8757a046071fffbdd5aaf70')
os.environ['EMSDK_KEEP_DOWNLOADS'] = '1'
run(sys.executable, 'emsdk.py', 'install', '4.0.21')
run(sys.executable, 'emsdk.py', 'activate', '4.0.21')
