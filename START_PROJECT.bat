@echo off
color 0A
title SIRQMS - Project Startup

echo.
echo ========================================
echo   SIRQMS Project Launcher
echo ========================================
echo.

echo [1/3] Checking Apache and MySQL...
tasklist | find /I "httpd.exe" >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Apache is not running
    echo Please start XAMPP Control Panel and start Apache
    pause
    exit /b 1
)

tasklist | find /I "mysqld.exe" >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: MySQL is not running
    echo Please start XAMPP Control Panel and start MySQL
    pause
    exit /b 1
)

echo [OK] Apache and MySQL are running
echo.

echo [2/3] Verifying Backend API...
powershell -Command "try { $r = Invoke-WebRequest -Uri 'http://192.168.11.24/sirqms/backend/api/auth/login' -Method POST -ContentType 'application/json' -Body '{\"login\":\"admin\",\"password\":\"Admin@IUG2026\"}' -UseBasicParsing -ErrorAction Stop; if ($r.StatusCode -eq 200) { Write-Host '[OK] Backend API is working' } } catch { Write-Host '[ERROR] Backend API is not accessible'; exit 1 }"

echo.
echo [3/3] Starting Mobile App (Expo)...
echo Your Computer IP: 192.168.11.24
echo Backend URL: http://192.168.11.24/sirqms/backend/api
echo.
echo Starting Expo development server...
echo When the server starts:
echo   - Press 'w' to open web version in browser
echo   - Press 'a' to open Android emulator
echo   - Press 'i' to open iOS simulator
echo   - Scan QR code with Expo Go app on your phone
echo.

cd /d c:\sirqms\mobile
npm start

pause
