@echo off
setlocal
cd /d "%~dp0"

if not exist "node_modules\\typescript\\bin\\tsc" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed. Fix errors and try again.
    pause
    exit /b 1
  )
)

call npm run build
if errorlevel 1 (
  echo Build failed. Fix errors and try again.
  pause
  exit /b 1
)

set "PY_CMD=python"
where python >nul 2>nul
if errorlevel 1 (
  where py >nul 2>nul
  if errorlevel 1 (
    echo Python not found. Install Python or use npx serve instead.
    pause
    exit /b 1
  ) else (
    set "PY_CMD=py"
  )
)

start "Klondike Server" /D "%~dp0" cmd /k "%PY_CMD% -m http.server 8000"

timeout /t 2 /nobreak >nul
start "" http://localhost:8000
