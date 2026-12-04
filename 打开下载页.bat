@echo off
rem Open the GitHub build result page in your normal desktop browser.
rem The WorkBuddy preview panel is read-only and cannot download files.
echo.
echo   Opening the download page in your default browser...
echo.
echo   1) If GitHub asks you to sign in, log in with the same account
echo      you used to create the repository.
echo   2) Scroll to the very bottom, find "Artifacts".
echo   3) Click "lol-cd-tracker-exe" to download the zip.
echo.
start "" "https://github.com/shangdaxu511-design/lol-cd-tracker/actions/runs/47336837917"
echo   Done. You can close this window.
echo.
timeout /t 5 >nul
