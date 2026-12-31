$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '../..')
$root = (Resolve-Path '.fdm').Path
$env:EMSDK = "$root/emsdk-4.0.21"
$emscripten = "$env:EMSDK/upstream/emscripten"
$env:EM_CONFIG = "$env:EMSDK/.emscripten"
$env:Path = "$root/host/cmake/data/bin;$root/host/bin;$emscripten;$env:Path"
cmake.exe -S tools/fdm -B .fdm/b -G Ninja -DCMAKE_BUILD_TYPE=Release "-DCMAKE_TOOLCHAIN_FILE=$emscripten/cmake/Modules/Platform/Emscripten.cmake"
if ($LASTEXITCODE) { exit $LASTEXITCODE }
cmake.exe --build .fdm/b --target fdm --parallel 6
exit $LASTEXITCODE
