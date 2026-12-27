@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Instale o Node.js para iniciar o jogo: https://nodejs.org
  pause
  exit /b 1
)
if not exist "dist\game.js" goto build
if not exist "dist\index.html" goto build
goto play
:build
echo Primeira execucao: preparando o jogo. Isso leva cerca de um minuto.
call npm ci
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
:play
node scripts/serve.mjs --open
pause
exit /b 0
:failed
echo Nao foi possivel preparar o jogo. Confira a mensagem acima.
pause
exit /b 1
