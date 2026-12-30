@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ======================================================
echo   Bingo Musical - Preparar modo OFFLINE
echo ======================================================
echo.
echo [1/2] Compilando la web y el servidor...
call npm.cmd run build
if errorlevel 1 (
  echo.
  echo ERROR: No se pudo compilar el proyecto.
  pause
  exit /b 1
)
echo.
echo [2/2] Descargando audios y caratulas para jugar sin internet...
echo (Si se corta, puedes volver a abrir este archivo y seguira donde lo dejo)
echo.
call npm.cmd run offline:download
echo.
echo Ya puedes probar el modo offline abriendo: start-offline.bat
pause
