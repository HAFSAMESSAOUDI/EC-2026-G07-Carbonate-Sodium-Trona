@echo off
cd /d "%~dp0"
set PY=py
where py >nul 2>nul || set PY=python
%PY% -c "import flask, numpy" >nul 2>nul || %PY% -m pip install -r requirements.txt
if errorlevel 1 goto erreur
start "" /b cmd /c "timeout /t 3 >nul & start http://127.0.0.1:5000"
echo Ne fermez pas cette fenetre pendant l'utilisation.
%PY% app.py
:erreur
echo.
echo Une erreur est survenue : envoyez une capture de cette fenetre.
pause
