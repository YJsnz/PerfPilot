@echo off
setlocal
set "EXAMPLES_DIR=%~dp0"
for %%I in ("%EXAMPLES_DIR%..") do set "PROJECT_DIR=%%~fI"
set "APP_LAUNCHER=%PROJECT_DIR%\启动PerfPilot.bat"

if not exist "%APP_LAUNCHER%" (
  echo 找不到 PerfPilot 启动脚本：
  echo "%APP_LAUNCHER%"
  pause
  exit /b 1
)

call "%APP_LAUNCHER%"
if errorlevel 1 exit /b 1

start "" explorer.exe "%EXAMPLES_DIR%"
endlocal
