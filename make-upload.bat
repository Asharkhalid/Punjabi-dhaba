@echo off
rem Copies only the website files into the "upload" folder, ready to put online.
rem Anything old inside the "upload" folder is replaced. Nothing else is changed.
cd /d "%~dp0"
if not exist "index.html" goto failed
if not exist "data\menu.json" goto failed
robocopy "%cd%" "%cd%\upload" index.html menu.html rooms.html gallery.html contact.html admin.html /NJH /NJS /NDL /NFL >nul
if errorlevel 8 goto failed
for %%F in (css data fonts images js) do (
  robocopy "%cd%\%%F" "%cd%\upload\%%F" /MIR /NJH /NJS /NDL /NFL >nul
  if errorlevel 8 goto failed
)
echo.
echo Done. Drag the "upload" folder into Cloudflare Pages.
echo.
if not "%1"=="quiet" pause
exit /b 0
:failed
echo.
echo Something went wrong. Keep this file in the main website folder and try again.
echo.
if not "%1"=="quiet" pause
exit /b 1
