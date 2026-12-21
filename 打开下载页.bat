@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Stage 18: locate the LATEST build run (no hard-coded run id) and open it
rem in your normal browser. Artifact download requires a signed-in GitHub session.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0open-download.ps1" %*
echo.
if "%~1"=="--check" goto :eof
pause
