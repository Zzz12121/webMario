@echo off
cd /d "%~dp0"
if not exist "build\web-mobile\index.html" (
  echo build\web-mobile was not found. Build Web Mobile in Cocos Creator first.
  pause
  exit /b 1
)
echo This serves the current Cocos build output. Rebuild in Cocos Creator after source changes.
echo Opening WebMario at http://127.0.0.1:8080/
start "" "http://127.0.0.1:8080/"
py -3 -m http.server 8080 --bind 127.0.0.1 --directory build\web-mobile
