@echo off
cd /d "%~dp0"
if not exist node_modules\@0x62\jsbsim-wasm\package.json (
  echo Bagimliliklar kuruluyor...
  call npm install
  if errorlevel 1 exit /b 1
)
node server.js
pause
