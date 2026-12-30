@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ======================================================
echo   Bingo Musical - MODO OFFLINE (Casa Rural)
echo ======================================================
echo.
if not exist "client\dist\index.html" (
  echo AVISO: No existe client\dist. Ejecuta primero download-offline.bat con internet.
  pause
  exit /b 1
)
if not exist "offline-cache\manifest.json" (
  echo AVISO: No existe offline-cache\manifest.json.
  echo Ejecuta primero download-offline.bat con internet para descargar los audios.
  pause
  exit /b 1
)
call npm.cmd run offline:start
pause
