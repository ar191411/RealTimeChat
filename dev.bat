@echo off
setlocal

:: Check if MongoDB is running
tasklist /FI "IMAGENAME eq mongod.exe" 2>NUL | find /I "mongod.exe" >NUL
if errorlevel 1 (
    echo ERROR: MongoDB is not running. Please start it first:
    echo   net start MongoDB
    echo   or run: mongod --dbpath C:\data\db
    exit /b 1
)
echo MongoDB is running.

:: Free port 3001 if in use
for /f "tokens=5" %%a in ('netstat -aon ^| find ":3001 " ^| find "LISTENING"') do (
    echo Port 3001 in use by PID %%a -- killing...
    taskkill /PID %%a /F >NUL 2>&1
)

:: Free port 5173 if in use
for /f "tokens=5" %%a in ('netstat -aon ^| find ":5173 " ^| find "LISTENING"') do (
    echo Port 5173 in use by PID %%a -- killing...
    taskkill /PID %%a /F >NUL 2>&1
)

:: Install backend dependencies if missing
if not exist "%~dp0backend\node_modules" (
    echo Installing backend dependencies...
    pushd "%~dp0backend"
    call npm install
    popd
)

:: Install frontend dependencies if missing
if not exist "%~dp0frontend\node_modules" (
    echo Installing frontend dependencies...
    pushd "%~dp0frontend"
    call npm install
    popd
)

echo Starting backend...
start "Backend" cmd /k "cd /d "%~dp0backend" && npm run dev"

echo Starting frontend...
start "Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo Both servers started in separate windows.
echo Close those windows or press Ctrl+C in each to stop.
