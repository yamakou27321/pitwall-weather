@echo off
rem PITWALL WEATHER: start a local server and open the browser. Close this window to stop.
cd /d "%~dp0"
start "" http://localhost:8765
python -m http.server 8765 --bind 127.0.0.1
pause
