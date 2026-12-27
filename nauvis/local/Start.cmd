@echo off
setlocal
pushd "%~dp0"
where py.exe >nul 2>nul
if errorlevel 1 goto fallback
py -3 -B -X utf8 app.py
goto done
:fallback
python -B -X utf8 app.py
:done
if errorlevel 1 pause
popd
endlocal
