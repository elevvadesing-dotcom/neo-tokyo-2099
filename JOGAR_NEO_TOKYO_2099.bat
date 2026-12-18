@echo off
cd /d "%~dp0"
echo Iniciando NEO TOKYO 2099 (Offline) em http://127.0.0.1:8099 ...
start "" http://127.0.0.1:8099
where node >nul 2>nul && (node server.mjs & goto :eof)
where python >nul 2>nul && (python -m http.server 8099 --bind 127.0.0.1 & goto :eof)
echo Instale Node.js ou Python para executar o servidor local offline.
pause
