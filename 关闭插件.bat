@echo off
rem Force-close the running LOL CD Tracker overlay.
rem The native window has no title bar, no close button, and is hidden from the taskbar.
echo.
echo   Closing LOL CD Tracker...
taskkill /f /im lol-cd-tracker.exe >nul 2>&1
if %errorlevel%==0 (
  echo   [OK] Plugin closed.
) else (
  echo   [INFO] Plugin is not running right now.
)
echo.
echo   You can close this window now.
timeout /t 5 >nul
