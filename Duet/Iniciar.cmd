@echo off
cd /d "%~dp0"
rem If Dueto is already running, just open the room.
powershell -NoProfile -Command "foreach ($port in 8765,8766) { try { $site='http://127.0.0.1:'+$port; $status=Invoke-RestMethod ($site+'/api/web/status') -TimeoutSec 2; if ($null -ne $status.A) {Start-Process $site; exit 0} } catch {} }; exit 1"
if not errorlevel 1 exit /b
rem Port 8765 taken by another program: use 8766.
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue) {exit 0}; exit 1"
if errorlevel 1 (python dueto.py) else (python dueto.py --side-by-side)
if errorlevel 1 pause
