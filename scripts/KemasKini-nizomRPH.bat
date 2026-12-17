@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================
echo   nizom RPH — Alat Pemasangan & Kemas Kini Automatik
echo ============================================================
echo.
echo   [1] Kemas Kini ke GitHub Release Terkini (Update)
echo   [2] Pemasangan Baharu & Cipta 2 Deployment (Install)
echo   [3] Pulih Sandaran Terdahulu (Rollback)
echo   [4] Keluar
echo.
set /p PILIH=Pilih nombor tindakan [1-4]: 

if "%PILIH%"=="1" goto DO_UPDATE
if "%PILIH%"=="2" goto DO_INSTALL
if "%PILIH%"=="3" goto DO_ROLLBACK
goto END

:DO_UPDATE
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0nizom-deploy.ps1" -Mode Update
pause
goto END

:DO_INSTALL
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0nizom-deploy.ps1" -Mode Install
pause
goto END

:DO_ROLLBACK
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0nizom-deploy.ps1" -Mode Rollback
pause
goto END

:END
